/**
 * L1 parser evals (evals.md §4.1–4.2). Expected values come from the spec's
 * §16.1 table and edgecase.md, never from running the code.
 */
import { describe, expect, it } from "vitest";
import library from "@/data/library.json";
import { prepareLibrary } from "@/lib/engine/index";
import { parseLocal } from "@/lib/engine/parseLocal";
import { resolveQuery } from "@/lib/engine/search";
import { EMPTY_COMPOSE, addTerm, derive, enteredText, removeTerm, replaceTerm, setCertainty, setText } from "@/lib/parse/compose";
import type { Library, Term, Value } from "@/lib/engine/types";

const pl = prepareLibrary(library as unknown as Library);

type Want = [Term["facet"], Value[] | Value, ("sure" | "maybe")?];
const simplify = (t: Term) => [t.facet, [...t.values].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)), t.certainty];
const want = (rows: Want[]) =>
  rows.map(([facet, values, c]) => [facet, (Array.isArray(values) ? [...values] : [values]).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)), c ?? "sure"]);
const year = (y: number): Value => ({ kind: "year", year: y });
const month = (y: number, m: number): Value => ({ kind: "month", year: y, month: m });
const monthOnly = (m: number): Value => ({ kind: "monthOnly", month: m });

function expectTerms(text: string, rows: Want[], unmatched?: string[]) {
  const r = parseLocal(text, pl);
  expect(r.terms.map(simplify), text).toEqual(want(rows));
  if (unmatched) expect(r.unmatched, text).toEqual(unmatched);
}

describe("spec §16.1 — the local parser table, verbatim", () => {
  it("goa sunset 2022", () => expectTerms("goa sunset 2022", [["where", "Goa"], ["what", "sunset"], ["when", year(2022)]]));
  it("maybe 2022 goa", () => expectTerms("maybe 2022 goa", [["when", year(2022), "maybe"], ["where", "Goa"]]));
  it("goa 2022?", () => expectTerms("goa 2022?", [["where", "Goa"], ["when", year(2022), "maybe"]]));
  it("goa beach 2021 or 2022", () =>
    expectTerms("goa beach 2021 or 2022", [["where", "Goa"], ["what", "beach"], ["when", [year(2021), year(2022)]]]));
  it("rohans wedding sangeet dance", () =>
    expectTerms("rohans wedding sangeet dance", [["event", "Rohan's wedding"], ["subEvent", "Sangeet"], ["what", "dance"]]));
  it("rohan wedding (one chip, not a separate person)", () => expectTerms("rohan wedding", [["event", "Rohan's wedding"]]));
  it("ac repair bill march", () => expectTerms("ac repair bill march", [["what", "ac repair"], ["what", "bill"], ["when", monthOnly(3)]]));
  it("manali snow dec 2022", () => expectTerms("manali snow dec 2022", [["where", "Manali"], ["what", "snow"], ["when", month(2022, 12)]]));
  it("aarav's bday cake", () => expectTerms("aarav's bday cake", [["event", "Aarav's birthday"], ["what", "cake"]]));
  it("photo of the cake", () => expectTerms("photo of the cake", [["what", "cake"]]));
  it("coolair", () => expectTerms("coolair", [["words", "COOLAIR"]]));
  it("shaadi dance", () => expectTerms("shaadi dance", [["event", ["Rohan's wedding", "Kavya's wedding"]], ["what", "dance"]]));
  it("hawa mahal", () => expectTerms("hawa mahal", [["where", "Hawa Mahal"]]));
  it("~dec 2022 manali", () => expectTerms("~dec 2022 manali", [["when", month(2022, 12), "maybe"], ["where", "Manali"]]));
  it("the photo rohan sent me → 'sent' is left over and matches nothing (ignored)", () => {
    expectTerms("the photo rohan sent me", [["who", "Rohan"]], ["sent"]);
    const q = resolveQuery("the photo rohan sent me", pl);
    expect(q.ignored).toEqual(["sent"]);
    expect(q.terms.map((t) => t.facet)).toEqual(["who"]);
  });
});

describe("edgecase.md rows (evals.md §4.2)", () => {
  it("trailing hedges apply to the previous term (D15)", () => {
    expectTerms("goa 2022 maybe", [["where", "Goa"], ["when", year(2022), "maybe"]]);
    expectTerms("2023 shayad", [["when", year(2023), "maybe"]]);
  });
  it("Hinglish pre-hedge 'lagbhag'", () => expectTerms("lagbhag dec 2022 manali", [["when", month(2022, 12), "maybe"], ["where", "Manali"]]));
  it("hedge + alternative → maybe with both values (D15)", () => expectTerms("maybe 2021 or 2022", [["when", [year(2021), year(2022)], "maybe"]]));
  it("alternatives in other facets", () => expectTerms("goa or gokarna beach", [["where", ["Goa", "Gokarna"]], ["what", "beach"]]));
  it("date alternatives in every spelling", () => {
    for (const q of ["2021-2022", "2021 to 2022", "between 2021 and 2022"]) expectTerms(q, [["when", [year(2021), year(2022)]]]);
  });
  it("two years without a connector stay two terms", () => expectTerms("2021 2022", [["when", year(2021)], ["when", year(2022)]]));
  it("a year outside 2015–2026 is not a date", () => expectTerms("2014 goa", [["where", "Goa"]], ["2014"]));
  it("a year inside the range but outside the library is still a year", () => expectTerms("2018", [["when", year(2018)]]));
  it("relative dates come from DEMO_TODAY, not the clock", () => {
    expectTerms("last year goa", [["when", year(2024)], ["where", "Goa"]]);
    expectTerms("this year", [["when", year(2025)]]);
    expectTerms("last month", [["when", month(2025, 6)]]);
  });
  it("month and year in either order", () => {
    expectTerms("2022 december", [["when", month(2022, 12)]]);
    expectTerms("december, 2022", [["when", month(2022, 12)]]);
  });
  it("partial place names via distinctive-token aliases (D16)", () => {
    expectTerms("koramangala", [["where", "Koramangala flat"]]);
    expectTerms("hsr bill", [["where", "HSR flat"], ["what", "bill"]]);
  });
  it("diacritics fold both ways (D16)", () => expectTerms("cafe indiranagar", [["where", "Café, Indiranagar"]]));
  it("the guarded typo step corrects near misses (D16)", () => {
    expectTerms("haldhi dance", [["subEvent", "Haldi"], ["what", "dance"]]);
    expectTerms("whitebord", [["what", "whiteboard"]]);
  });
  it("…but never 'sent', which has nothing within one edit", () => expectTerms("sent", [], ["sent"]));
  it("…and never an everyday word: 'each' isn't beach, 'other' isn't mother (P5b)", () =>
    expectTerms("snow at each other", [["what", "snow"]], ["each", "other"]));
  it("amounts match however they're written (D16)", () => {
    const q = resolveQuery("2450 bill", pl);
    expect(q.terms.map(simplify)).toEqual(want([["text", "2450"], ["what", "bill"]]));
    expect(resolveQuery("₹2,450", pl).terms.map(simplify)).toEqual(want([["text", "2450"]]));
  });
  it("unknown words are named, not silently dropped (D14)", () => {
    const q = resolveQuery("dog", pl);
    expect(q.terms).toEqual([]);
    expect(q.ignored).toEqual(["dog"]);
  });
  it("stopwords and a lone hedge produce nothing", () => {
    expectTerms("photo of the", [], []);
    expectTerms("maybe", [], []);
  });
  it("duplicates collapse to one chip", () => expectTerms("cake cake", [["what", "cake"]]));
  it("Devanagari is left over, never crashes", () => expectTerms("शादी", [], ["शादी"]));
  it("possessives resolve to the person's event", () => expectTerms("riya's bday", [["event", "Riya's birthday"]]));
  it("case, punctuation and spacing don't matter", () => {
    expect(parseLocal("Goa  SUNSET,  2022!!", pl).terms.map(simplify)).toEqual(parseLocal("goa sunset 2022", pl).terms.map(simplify));
  });
  it("plural and -ing forms of a thing", () => {
    expectTerms("sunsets", [["what", "sunset"]]);
    expectTerms("raining", [["what", "rain"]]);
  });
  it("a title outranks the year inside it", () => expectTerms("roadmap 2024", [["words", "ROADMAP 2024"]]));
});

describe("re-parse model (D13): chips re-form as you type", () => {
  it("'rohan ' is a person until 'wedding' arrives; then exactly one event chip", () => {
    const steps = "rohan wedding".split("").map((_, i, all) => all.slice(0, i + 1).join(""));
    let state = EMPTY_COMPOSE;
    const chipsAt: Record<string, string[]> = {};
    for (const text of steps) {
      state = setText(state, text);
      chipsAt[text] = derive(state, pl).terms.map((t) => `${t.facet}:${t.label}`);
    }
    expect(chipsAt["rohan "]).toEqual(["who:Rohan"]);
    expect(chipsAt["rohan wedding"]).toEqual(["event:Rohan's wedding"]);
  });
  it("'goa or ' waits; 'goa or gokarna' becomes one chip with both", () => {
    expect(derive(setText(EMPTY_COMPOSE, "goa or "), pl).terms.map((t) => t.label)).toEqual(["Goa"]);
    expect(derive(setText(EMPTY_COMPOSE, "goa or gokarna"), pl).terms.map((t) => t.label)).toEqual(["Goa or Gokarna"]);
  });
  it("chips carry the span of what was typed", () => {
    const r = parseLocal("goa sunset 2022", pl);
    expect(r.spans.map((s) => "goa sunset 2022".slice(s.start, s.end))).toEqual(["goa", "sunset", "2022"]);
  });
});

describe("removing a chip (edgecase §10B)", () => {
  const labels = (st: typeof EMPTY_COMPOSE) => derive(st, pl).terms.map((t) => `${t.certainty === "maybe" ? "~" : ""}${t.label}`);
  const remove = (st: typeof EMPTY_COMPOSE, label: string) => removeTerm(st, pl, derive(st, pl).terms.find((t) => t.label === label)!);

  it("cuts the chip's words: nothing hidden stays behind", () => {
    const st = remove(setText(EMPTY_COMPOSE, "goa in december with mom "), "Mom");
    expect(st.rawText).toBe("goa in december with ");
    expect(labels(st)).toEqual(["Goa", "December"]);
  });
  it("the PM's Riya sequence: type, remove, type again, remove again, as often as you like", () => {
    let st = EMPTY_COMPOSE;
    for (let round = 0; round < 3; round++) {
      st = setText(st, st.rawText + "riya ");
      expect(labels(st), `round ${round}`).toEqual(["Riya"]);
      st = remove(st, "Riya");
      expect(labels(st), `round ${round}`).toEqual([]);
      expect(st.rawText).toBe("");
    }
  });
  it("a removed word typed again is a chip, and can be removed again", () => {
    let st = remove(setText(EMPTY_COMPOSE, "goa in december with mom "), "Mom");
    st = setText(st, st.rawText + "mom ");
    expect(labels(st)).toEqual(["Goa", "December", "Mom"]);
    st = remove(st, "Mom");
    expect(labels(st)).toEqual(["Goa", "December"]);
  });
  it("a hedge that made the chip a maybe goes with it, and doesn't move to the next word", () => {
    expect(remove(setText(EMPTY_COMPOSE, "maybe 2022 goa"), "2022").rawText).toBe("goa");
    expect(labels(remove(setText(EMPTY_COMPOSE, "goa 2022 maybe"), "2022"))).toEqual(["Goa"]);
    expect(labels(remove(setText(EMPTY_COMPOSE, "goa 2022?"), "2022"))).toEqual(["Goa"]);
    expect(labels(remove(setText(EMPTY_COMPOSE, "goa ~2022 "), "2022"))).toEqual(["Goa"]);
  });
  it("removing a sure chip leaves another chip's hedge alone", () => {
    expect(labels(remove(setText(EMPTY_COMPOSE, "maybe goa 2022"), "2022"))).toEqual(["~Goa"]);
  });
  it("a middle chip goes; the others keep their certainty edits", () => {
    let st = setText(EMPTY_COMPOSE, "goa sunset 2022 ");
    const goa = derive(st, pl).terms[0];
    st = setCertainty(st, pl, goa, "maybe");
    st = remove(st, "sunset");
    expect(st.rawText).toBe("goa 2022 ");
    expect(labels(st)).toEqual(["~Goa", "2022"]);
  });
  it("a chip Check your guess replaced (Sangeet → Haldi) can be removed", () => {
    let st = setText(EMPTY_COMPOSE, "rohan wedding sangeet dance ");
    const sangeet = derive(st, pl).terms.find((t) => t.label === "Sangeet")!;
    st = replaceTerm(st, pl, sangeet, { ...sangeet, id: "subEvent:Haldi", values: ["Haldi"], label: "Haldi", origin: "check" });
    expect(labels(st)).toEqual(["Rohan's wedding", "Haldi", "dance"]);
    st = remove(st, "Haldi");
    expect(labels(st)).toEqual(["Rohan's wedding", "dance"]);
  });
  it("an added chip (a hint) is dropped without touching the text", () => {
    let st = setText(EMPTY_COMPOSE, "cake ");
    st = addTerm(st, pl, { id: "event:Aarav's birthday", facet: "event", values: ["Aarav's birthday"], certainty: "sure", label: "Aarav's birthday", origin: "hint" });
    st = remove(st, "Aarav's birthday");
    expect(st.rawText).toBe("cake ");
    expect(labels(st)).toEqual(["cake"]);
  });
  it("the Ask title is the words left", () => {
    const st = remove(setText(EMPTY_COMPOSE, "goa in december with mom"), "Goa");
    expect(enteredText(st, derive(st, pl))).toBe("in december with mom");
  });
});

describe("parser speed (spec §8.4: < 5 ms)", () => {
  it("parses every table query with p95 ≤ 2 ms in Node", () => {
    const queries = ["goa sunset 2022", "rohans wedding sangeet dance", "show me photos from the sangeet at rohans wedding where we did the group dance", "manali snow dec 2022", "shaadi wali dance shayad 2023", "view from our old flat balcony when it was raining"];
    const times: number[] = [];
    for (let i = 0; i < 200; i++) {
      for (const q of queries) {
        const t0 = performance.now();
        parseLocal(q, pl);
        times.push(performance.now() - t0);
      }
    }
    times.sort((a, b) => a - b);
    expect(times[Math.floor(times.length * 0.95)]).toBeLessThanOrEqual(2);
  });
});
