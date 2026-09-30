import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { prepareLibrary } from "@/lib/engine/index";
import { resolveQuery } from "@/lib/engine/search";
import { mergeAI, outputSchema, parseWhen, validateAI } from "@/lib/parse/ai";
import { handleParse, resetParseState, type ParseDeps } from "@/lib/parse/server";
import { EMPTY_COMPOSE, derive, setCertainty } from "@/lib/parse/compose";
import type { Library } from "@/lib/engine/types";

/** evals.md §4.9's mocked tests: validation, union merge, freshness, and the route's limits. */
const lib = JSON.parse(readFileSync("data/library.json", "utf8")) as Library;
const pl = prepareLibrary(lib);
const T = (facet: string, value: string, or: string[] = [], certainty = "sure") => ({ facet, value, or, certainty });
const ids = (terms: { facet: string; values: unknown[]; certainty: string }[]) => terms.map((t) => `${t.facet}:${JSON.stringify(t.values)}:${t.certainty}`);

describe("validateAI (vocabulary-bound, all or nothing)", () => {
  it("canonicalises vocabulary values and dates", () => {
    const r = validateAI({ terms: [T("where", "goa"), T("when", "2021", ["2022"], "maybe")], unmatched: [] }, pl, "sunset goa maybe 2021 or 2022")!;
    expect(ids(r.terms)).toEqual([`where:["Goa"]:sure`, `when:[{"kind":"year","year":2021},{"kind":"year","year":2022}]:maybe`]);
    expect(r.terms[1].label).toBe("2021 or 2022");
  });
  it("rejects the whole answer if one value isn't in the vocabulary", () => {
    expect(validateAI({ terms: [T("where", "Goa"), T("where", "Paris")], unmatched: [] }, pl, "goa paris")).toBeNull();
  });
  it("rejects malformed dates", () => {
    for (const d of ["2022-13", "22", "--13", "2023-01/2022-01"]) expect(parseWhen(d)).toBeNull();
    expect(parseWhen("--03")).toEqual({ kind: "monthOnly", month: 3 });
  });
  it("splits 'A and B' packed into one term; keeps real alternatives", () => {
    expect(validateAI({ terms: [T("who", "Mom", ["Dad"])], unmatched: [] }, pl, "mom and dad diwali")!.terms).toHaveLength(2);
    expect(validateAI({ terms: [T("where", "Goa", ["Gokarna"])], unmatched: [] }, pl, "goa or gokarna")!.terms).toHaveLength(1);
  });
  it("drops details the person never mentioned, and a person only named inside an event", () => {
    const r = validateAI({ terms: [T("event", "Kabir's birthday"), T("who", "Kabir"), T("what", "beach")], unmatched: [] }, pl, "kabir bday cake")!;
    expect(ids(r.terms)).toEqual([`event:["Kabir's birthday"]:sure`]);
  });
  it("'maybe' needs a hedge in the text", () => {
    expect(validateAI({ terms: [T("what", "whiteboard", [], "maybe")], unmatched: [] }, pl, "roadmap wala whiteboard")!.terms[0].certainty).toBe("sure");
  });
  it("the schema's enums fit OpenAI's limits (≤ 1000 values, each list defined once)", () => {
    const schema = outputSchema(lib) as { $defs: Record<string, { enum: string[] }> };
    expect(Object.values(schema.$defs).reduce((n, d) => n + d.enum.length, 0)).toBeLessThanOrEqual(1000);
  });
});

describe("mergeAI (D17 union)", () => {
  it("can't delete a detail the local parser recognised", () => {
    const text = "goa sunset 2022";
    const ai = validateAI({ terms: [T("where", "Goa")], unmatched: [] }, pl, text)!;
    expect(mergeAI(resolveQuery(text, pl), ai, text).terms.map((t) => t.label)).toEqual(["Goa", "sunset", "2022"]);
  });
  it("adds and hedges details, marked origin ai", () => {
    const text = "sunset in goa not sure if 2021 or 22";
    const ai = validateAI({ terms: [T("what", "sunset"), T("where", "Goa"), T("when", "2021", ["2022"], "maybe")], unmatched: [] }, pl, text)!;
    const merged = mergeAI(resolveQuery(text, pl), ai, text).terms;
    expect(merged.find((t) => t.facet === "when")).toMatchObject({ label: "2021 or 2022", certainty: "maybe", origin: "ai" });
    expect(merged.some((t) => t.facet === "words")).toBe(false); // "not sure" isn't board text
  });
  it("applies only to the exact text it read", () => {
    const ai = { ...validateAI({ terms: [T("who", "Rohan")], unmatched: ["sent"] }, pl, "rohan sent")!, text: "rohan sent", edits: 0, model: "m", ms: 1 };
    expect(derive({ ...EMPTY_COMPOSE, rawText: "rohan sent", ai }, pl).ignored).toEqual(["sent"]);
    expect(derive({ ...EMPTY_COMPOSE, rawText: "rohan sent me", ai }, pl).terms).toHaveLength(1);
  });
  it("a manual edit bumps the freshness counter", () => {
    const s = { ...EMPTY_COMPOSE, rawText: "goa " };
    const t = derive(s, pl).terms[0];
    expect(setCertainty(s, pl, t, "maybe").edits).toBe(1);
  });
});

describe("handleParse (the route, with a fake model)", () => {
  const deps = (over: Partial<ParseDeps> = {}): ParseDeps => ({
    pl,
    enabled: true,
    model: "fake",
    callModel: async () => ({ terms: [T("where", "Goa")], unmatched: [] }),
    now: () => 0,
    ...over,
  });
  beforeEach(resetParseState);

  it("caps text at 200 characters", async () => expect((await handleParse({ text: "a".repeat(201) }, "c", deps())).status).toBe(400));
  it("the kill switch and a missing key answer 'off'", async () => {
    expect((await handleParse({ text: "goa" }, "c", deps({ enabled: false }))).json).toEqual({ ok: false, reason: "off" });
    expect((await handleParse({ text: "goa" }, "c", deps({ callModel: null }))).json).toEqual({ ok: false, reason: "off" });
  });
  it("invalid output is rejected whole", async () => {
    const r = await handleParse({ text: "goa paris" }, "c", deps({ callModel: async () => ({ terms: [T("where", "Paris")], unmatched: [] }) }));
    expect(r.json).toEqual({ ok: false, reason: "invalid" });
  });
  it("a slow model times out at 2.5 s and the client keeps the local parse", async () => {
    const r = await handleParse({ text: "goa" }, "c", deps({ callModel: (_, signal) => new Promise((_, rej) => signal.addEventListener("abort", () => rej(new Error("aborted")))) }));
    expect(r.json).toEqual({ ok: false, reason: "timeout" });
  }, 5000);
  it("an error (e.g. HTTP 429 from the provider) degrades silently", async () => {
    const r = await handleParse({ text: "goa" }, "c", deps({ callModel: async () => Promise.reject(new Error("429")) }));
    expect(r).toEqual({ status: 200, json: { ok: false, reason: "error" } });
  });
  it("rate-limits at 60 a minute per client, and serves repeats from the cache", async () => {
    let calls = 0;
    const d = deps({ callModel: async () => (calls++, { terms: [], unmatched: [] }) });
    for (let i = 0; i < 60; i++) await handleParse({ text: `goa ${i}` }, "c", d);
    expect((await handleParse({ text: "goa new" }, "c", d)).json).toEqual({ ok: false, reason: "rate" });
    expect((await handleParse({ text: "goa new" }, "other", d)).json).toMatchObject({ ok: true });
    expect((await handleParse({ text: "GOA 1" }, "c", d)).json).toMatchObject({ ok: true }); // cached: no rate hit
    expect(calls).toBe(61);
  });
});

describe("AI labels and leftovers read like the local parser's", () => {
  it("all events of a type keep the keyword's label and id", () => {
    const r = validateAI({ terms: [T("event", "Kavya's wedding", ["Rohan's wedding"])], unmatched: [] }, pl, "shaadi or wedding dance")!;
    const local = resolveQuery("shaadi dance", pl).terms[0];
    expect([r.terms[0].label, r.terms[0].id]).toEqual([local.label, local.id]);
  });
  it("words inside an unmatched phrase are still named as not found", () => {
    const text = "dawai ka parcha from when i had bukhar";
    const ai = validateAI({ terms: [T("what", "prescription")], unmatched: ["dawai ka parcha", "when i had bukhar"] }, pl, text)!;
    expect(mergeAI(resolveQuery(text, pl), ai, text).ignored).toEqual(["parcha", "had", "bukhar"]);
  });
});
