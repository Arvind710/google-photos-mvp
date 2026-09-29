/**
 * L1 engine evals (evals.md §4.3–4.8, §4.10): matching, maybe windows, ranking,
 * state, hints, More, check, rescue, compile and the compose model — on small
 * hand-computed fixtures, then the spec's worked examples on the real library.
 */
import { describe, expect, it } from "vitest";
import library from "@/data/library.json";
import { makeTerm, prepareLibrary, whenLabel } from "@/lib/engine/index";
import { candidates, matchesTerm, score } from "@/lib/engine/match";
import { rank, searchState } from "@/lib/engine/rank";
import { hints, moreRows } from "@/lib/engine/hints";
import { checkGuess } from "@/lib/engine/check";
import { applyRescue, rescue } from "@/lib/engine/rescue";
import { toAskSentence, toRegularQuery } from "@/lib/engine/compile";
import { resolveQuery, runSearch, targetRank } from "@/lib/engine/search";
import { checkLine, rescueLine, statusLine } from "@/lib/engine/describe";
import { EMPTY_COMPOSE, addTerm, derive, rescueAction, setCertainty, setText } from "@/lib/parse/compose";
import { at, fixtureLibrary, item } from "./fixture";
import type { Library, Term, Value } from "@/lib/engine/types";

// A chip labelled the way the parser labels it ("2023", "Dec 2022", "Goa or Gokarna").
const T = (facet: Term["facet"], values: Value[] | Value, certainty: Term["certainty"] = "sure", origin: Term["origin"] = "typed") => {
  const list = Array.isArray(values) ? values : [values];
  const label = list.map((v) => (typeof v === "string" ? v : whenLabel(v))).join(" or ");
  return makeTerm(facet, list, label, certainty, origin);
};
const Y = (y: number): Value => ({ kind: "year", year: y });
const M = (y: number, m: number): Value => ({ kind: "month", year: y, month: m });
const MO = (m: number): Value => ({ kind: "monthOnly", month: m });
const R = (from: string, to: string): Value => ({ kind: "range", from, to });

// ---- Matching (spec §8.6): one test per row ------------------------------------------------

describe("matching (spec §8.6)", () => {
  const lib = fixtureLibrary([
    item({ takenAt: at("2021-12-18"), people: ["Kabir"], place: { name: "Baga Beach", city: "Goa" }, event: { id: "goa", base: "Goa trip", label: "Goa trip · Dec 2021" }, things: ["beach", "sunset"], caption: "Sunset over the sea." }),
    item({ takenAt: at("2023-02-10"), subEvent: "Haldi", event: { id: "w", base: "Rohan's wedding", label: "Rohan's wedding · Feb 2023" }, things: ["dance"], caption: "A cupcake stand." }),
    item({ takenAt: at("2024-02-12"), kind: "document", things: ["bill"], text: ["CoolAir Services", "Total — ₹2,450"], title: "CoolAir Services" }),
    item({ takenAt: at("2024-03-01"), kind: "screenshot", things: ["screenshot"], text: ["PayQuick"] }),
  ]);
  const pl = prepareLibrary(lib);
  const [goa, haldi, bill, shot] = pl.items;
  const m = (p: (typeof pl.items)[number], t: Term) => matchesTerm(p, t, pl);

  it("who", () => expect([m(goa, T("who", "Kabir")), m(haldi, T("who", "Kabir"))]).toEqual([true, false]));
  it("where: place name and city", () => expect([m(goa, T("where", "Baga Beach")), m(goa, T("where", "Goa")), m(bill, T("where", "Goa"))]).toEqual([true, true, false]));
  it("where never matches a screenshot (place null)", () => expect(m(shot, T("where", "Goa"))).toBe(false));
  it("event: base name and occurrence label", () => expect([m(goa, T("event", "Goa trip")), m(goa, T("event", "Goa trip · Dec 2021"))]).toEqual([true, true]));
  it("subEvent", () => expect([m(haldi, T("subEvent", "Haldi")), m(haldi, T("subEvent", "Sangeet"))]).toEqual([true, false]));
  it("what: a tag, or a whole word in the caption — never part of a word", () => {
    expect(m(goa, T("what", "sunset"))).toBe(true);
    expect(m(goa, T("what", "sea"))).toBe(true);    // caption word
    expect(m(haldi, T("what", "cake"))).toBe(false); // "cupcake" is not "cake"
  });
  it("words: a token in the text, or a title exactly", () => {
    expect(m(bill, T("words", "COOLAIR"))).toBe(true);
    expect(m(bill, T("words", "CoolAir Services"))).toBe(true);
  });
  it("kind", () => expect([m(shot, T("kind", "screenshot")), m(bill, T("kind", "screenshot"))]).toEqual([true, false]));
  it("when, sure: year, month, monthOnly, range", () => {
    expect(m(bill, T("when", Y(2024)))).toBe(true);
    expect(m(bill, T("when", M(2024, 2)))).toBe(true);
    expect(m(bill, T("when", M(2024, 3)))).toBe(false);
    expect(m(bill, T("when", MO(2)))).toBe(true);
    expect(m(bill, T("when", R("2023-11", "2024-02")))).toBe(true);
    expect(m(bill, T("when", R("2024-03", "2024-05")))).toBe(false);
  });
  it("text: caption, tags or text, digits normalised", () => {
    expect(m(bill, T("text", "2450"))).toBe(true);
    expect(m(goa, T("text", "sea"))).toBe(true);
  });
  it("a term matches if ANY of its values matches (alternatives)", () => expect(m(goa, T("where", ["Gokarna", "Goa"]))).toBe(true));
});

// ---- Maybe windows and scores (spec §8.7): one test per row -------------------------------------

describe("maybe semantics (spec §8.7)", () => {
  const months = ["2020-11", "2021-10", "2021-12", "2022-01", "2022-02", "2022-06", "2023-01", "2024-12", "2025-02"];
  const lib = fixtureLibrary(months.map((ym) => item({ takenAt: at(`${ym}-15`) })));
  const pl = prepareLibrary(lib);
  const ids = (terms: Term[], escalated?: Set<string>) => candidates(terms, pl, { escalated }).map((p) => p.item.takenAt.slice(0, 7));
  const scoreAt = (ym: string, t: Term, escalated?: Set<string>) => score(pl.items.find((p) => p.item.takenAt.startsWith(ym))!, [t], pl, { escalated });

  it("year Y (maybe): window Y±1; +2 exact, +1 adjacent", () => {
    const t = T("when", Y(2022), "maybe");
    expect(ids([t])).toEqual(["2021-10", "2021-12", "2022-01", "2022-02", "2022-06", "2023-01"]);
    expect([scoreAt("2022-06", t), scoreAt("2021-12", t)]).toEqual([2, 1]);
  });
  it("month M/Y (maybe): ±2 months, across a year boundary; +2 / +1.5 / +1", () => {
    const t = T("when", M(2021, 12), "maybe");
    expect(ids([t])).toEqual(["2021-10", "2021-12", "2022-01", "2022-02"]);
    expect([scoreAt("2021-12", t), scoreAt("2022-01", t), scoreAt("2022-02", t)]).toEqual([2, 1.5, 1]);
    const dec24 = T("when", M(2024, 12), "maybe");
    expect(ids([dec24])).toEqual(["2024-12", "2025-02"]);
  });
  it("monthOnly M (maybe): no filter; +1.5 same, +0.75 ±1 wrapping Dec↔Jan", () => {
    const t = T("when", MO(12), "maybe");
    expect(ids([t]).length).toBe(months.length);
    expect([scoreAt("2021-12", t), scoreAt("2022-01", t), scoreAt("2020-11", t), scoreAt("2022-06", t)]).toEqual([1.5, 0.75, 0.75, 0]);
  });
  it("range (maybe): widened 12 months each side; +2 inside, +1 in the widening", () => {
    const t = T("when", R("2022-01", "2022-02"), "maybe");
    expect(ids([t])).toEqual(["2021-10", "2021-12", "2022-01", "2022-02", "2022-06", "2023-01"]);
    expect([scoreAt("2022-01", t), scoreAt("2023-01", t)]).toEqual([2, 1]);
  });
  it("escalated: no window; +2 × max(0, 1 − |Δmonths|/24)", () => {
    const t = T("when", M(2022, 12), "maybe");
    const esc = new Set([t.id]);
    expect(ids([t], esc).length).toBe(months.length);
    expect(scoreAt("2022-06", t, esc)).toBeCloseTo(2 * (1 - 6 / 24));
    expect(scoreAt("2020-11", t, esc)).toBe(0);
  });
  it("flat scores for the other maybe facets", () => {
    const lib2 = fixtureLibrary([
      item({ takenAt: at("2023-02-10"), people: ["Rohan"], place: { name: "Sunder Bagh lawns", city: "Jaipur" }, event: { id: "w", base: "Rohan's wedding", label: "Rohan's wedding · Feb 2023" }, subEvent: "Haldi", things: ["dance", "yellow"], text: ["RETRO"], kind: "photo" }),
      item({ takenAt: at("2023-02-11"), event: { id: "w", base: "Rohan's wedding", label: "Rohan's wedding · Feb 2023" }, subEvent: "Sangeet", things: ["dance"] }),
    ]);
    const pl2 = prepareLibrary(lib2);
    const [haldi, sangeet] = pl2.items;
    const s = (p: (typeof pl2.items)[number], t: Term) => score(p, [t], pl2);
    expect(s(haldi, T("who", "Rohan", "maybe"))).toBe(3);
    expect(s(haldi, T("event", "Rohan's wedding", "maybe"))).toBe(3);
    expect([s(haldi, T("subEvent", "Haldi", "maybe")), s(sangeet, T("subEvent", "Haldi", "maybe"))]).toEqual([3, 1.5]);
    expect(s(haldi, T("where", "Jaipur", "maybe"))).toBe(2);
    expect(s(haldi, T("words", "RETRO", "maybe"))).toBe(2);
    expect(s(haldi, T("what", ["dance", "yellow"], "maybe"))).toBe(2); // +1 per matched value
    expect(s(haldi, T("kind", "photo", "maybe"))).toBe(1);
  });
  it("if every term is maybe, the candidate set is the whole library (narrowed only by date windows)", () => {
    expect(ids([T("what", "dance", "maybe")]).length).toBe(months.length);
  });
});

// ---- Ranking and state ------------------------------------------------------------------------

describe("ranking (spec §8.9) and state (§9.2, D14)", () => {
  const lib = fixtureLibrary([
    item({ takenAt: at("2022-01-01", "10:00"), things: ["cake"] }),
    item({ takenAt: at("2022-01-01", "10:00"), things: ["cake", "chocolate"] }),
    item({ takenAt: at("2023-05-05"), things: ["cake"] }),
  ]);
  const pl = prepareLibrary(lib);
  it("no maybe terms: newest first, then id ascending", () => {
    const r = rank(candidates([T("what", "cake")], pl), [T("what", "cake")], pl).map((p) => p.item.id);
    expect(r).toEqual([pl.items[2].item.id, pl.items[0].item.id, pl.items[1].item.id]);
  });
  it("with maybe terms: score first, then newest, then id", () => {
    const terms = [T("what", "cake"), T("what", "chocolate", "maybe")];
    const r = rank(candidates(terms, pl), terms, pl).map((p) => p.item.id);
    expect(r[0]).toBe(pl.items[1].item.id);
  });
  it("states at the boundaries 0 / 1 / 24 / 25, plus EMPTY and UNRECOGNISED", () => {
    const t = [T("what", "cake")];
    expect([searchState([], false, 0), searchState([], true, 0)]).toEqual(["EMPTY", "UNRECOGNISED"]);
    expect([0, 1, 24, 25].map((n) => searchState(t, true, n))).toEqual(["ZERO", "FITS", "FITS", "TOO_BROAD"]);
  });
});

// ---- Hints (spec §9.4), on a set small enough to compute by hand ---------------------------------

describe("stand-out hints (spec §9.4)", () => {
  // Six photos, all tagged "x". A in 1–3, B in 4–5; P1 = 1–3 (same set as A), P2 = 4–6; event E1 = 4–5 (same set as B).
  const base = { things: ["x"] as string[] };
  const lib = fixtureLibrary([
    item({ ...base, takenAt: at("2022-01-01"), people: ["A"], place: { name: "P1", city: "C1" } }),
    item({ ...base, takenAt: at("2022-01-02"), people: ["A"], place: { name: "P1", city: "C1" } }),
    item({ ...base, takenAt: at("2022-01-03"), people: ["A"], place: { name: "P1", city: "C1" } }),
    item({ ...base, takenAt: at("2022-01-04"), people: ["B"], place: { name: "P2", city: "C1" }, event: { id: "e1", base: "E1", label: "E1 · Jan 2022" } }),
    item({ ...base, takenAt: at("2022-01-05"), people: ["B"], place: { name: "P2", city: "C1" }, event: { id: "e1", base: "E1", label: "E1 · Jan 2022" } }),
    item({ ...base, takenAt: at("2022-01-06"), place: { name: "P2", city: "C1" } }),
  ]);
  const pl = prepareLibrary(lib);
  const terms = [T("what", "x")];
  const C = rank(candidates(terms, pl), terms, pl);
  const h = hints(C, terms, pl);

  it("scores p, info, weight and fit exactly as the formula says", () => {
    const b = h.table.find((r) => r.label === "B")!;
    expect(b.c).toBe(2);
    expect(b.p).toBeCloseTo(1 / 3, 9);
    expect(b.info).toBeCloseTo(-(1 / 3) * Math.log2(1 / 3), 9);
    expect(b.score).toBeCloseTo(1.0 * (-(1 / 3) * Math.log2(1 / 3)) * 1.5, 9);
    const a = h.table.find((r) => r.label === "A")!;
    expect(a.score).toBeCloseTo(1.0 * 0.5 * 1.5, 9);
  });
  it("identical sets keep one value by facet priority (who > event > where)", () => {
    const labels = h.table.map((r) => r.label);
    expect(labels).toContain("A");
    expect(labels).not.toContain("P1"); // same set as A
    expect(labels).toContain("B");
    expect(labels).not.toContain("E1"); // same set as B
  });
  it("excludes values held by every item (c = N) and values already sure", () => {
    expect(h.table.map((r) => r.label)).not.toContain("x");
    expect(h.table.map((r) => r.label)).not.toContain("C1");
    const h2 = hints(C, [...terms, T("who", "A")], pl);
    expect(h2.table.map((r) => r.label)).not.toContain("A");
  });
  it("shows ≤ 2 per facet, from ≥ 2 facets, ordered by score, then count, then label", () => {
    expect(h.shown.map((r) => r.label)).toEqual(["B", "A", "P2"]);
    expect(h.shown.filter((r) => r.facet === "who").length).toBeLessThanOrEqual(2);
  });
  it("More details: rows per tab, counts over the candidates, filterable", () => {
    const tabs = moreRows(C, terms, pl);
    expect(tabs.who.map((r) => `${r.label} · ${r.c}`)).toEqual(["A · 3", "B · 2"]);
    expect(moreRows(C, terms, pl, "p2").where.map((r) => r.label)).toEqual(["P2"]);
    expect(moreRows(C, terms, pl, "zzz").who).toEqual([]);
  });
});

// ---- Check and rescue on hand-built sets ---------------------------------------------------------

describe("check your guess (spec §9.6, D18)", () => {
  const lib = fixtureLibrary([
    item({ takenAt: at("2024-11-10"), things: ["bill"] }),
    item({ takenAt: at("2025-01-10"), things: ["bill"] }),
    item({ takenAt: at("2025-02-10"), things: ["bill"] }),
  ]);
  const pl = prepareLibrary(lib);
  it("month siblings cross the year boundary: Dec 2024 → Nov 2024, Jan 2025, Feb 2025", () => {
    const c = checkGuess([T("what", "bill"), T("when", M(2024, 12))], pl)!;
    expect(c.siblings.map((s) => `${s.label} · ${s.count}`)).toEqual(["Nov 2024 · 1", "Jan 2025 · 1", "Feb 2025 · 1"]);
  });
  it("monthOnly siblings wrap Jan ↔ Dec", () => {
    const c = checkGuess([T("what", "bill"), T("when", MO(12))], pl)!;
    expect(c.siblings.map((s) => s.label)).toEqual(["Nov", "Jan", "Feb"]);
  });
  it("is hidden when no sibling has a photo", () => expect(checkGuess([T("what", "bill"), T("when", Y(2019))], pl)).toBeNull());
  it("only second-guesses what the user recalled — not hint, More, check or rescue chips", () => {
    for (const origin of ["hint", "more", "check", "rescue"] as const) {
      expect(checkGuess([T("what", "bill"), T("when", M(2024, 12), "sure", origin)], pl)).toBeNull();
    }
  });
  it("never checks an alternative or a maybe (the user already hedged)", () => {
    expect(checkGuess([T("what", "bill"), T("when", [Y(2024), Y(2025)])], pl)).toBeNull();
    expect(checkGuess([T("what", "bill"), T("when", M(2024, 12), "maybe")], pl)).toBeNull();
  });
});

describe("rescue (spec §9.7, D19)", () => {
  const mk = (ym: string, n: number) => Array.from({ length: n }, (_, i) => item({ takenAt: at(`${ym}-${String(i + 1).padStart(2, "0")}`), things: ["snow"], place: { name: "Solang Valley", city: "Manali" } }));
  it("time phrase: 100% → 'all from', ≥ 60% → 'mostly from', below → none", () => {
    for (const [a, b, phrase] of [[5, 0, " — all from Nov 2022"], [3, 2, " — mostly from Nov 2022"], [2, 2, ""]] as const) {
      const lib = fixtureLibrary([...mk("2022-11", a), ...mk("2023-01", b)]);
      const pl = prepareLibrary(lib);
      const r = rescue([T("where", "Manali"), T("what", "snow"), T("when", M(2022, 12))], pl)!;
      expect(r.kind).toBe("culprit");
      if (r.kind === "culprit") expect(r.timePhrase).toBe(phrase);
    }
  });
  it("culprit priority: a date is blamed before a place, with its K", () => {
    const lib = fixtureLibrary(mk("2022-11", 4));
    const pl = prepareLibrary(lib);
    const r = rescue([T("where", "Manali"), T("when", Y(2023))], pl)!;
    expect(r.kind === "culprit" && [r.term.facet, r.K, r.actions]).toEqual(["when", 4, ["maybe", "remove"]]);
    expect(rescueLine(r)).toBe("Without “2023”, there are 4 photos — all from Nov 2022.");
  });
  it("singular agreement at K = 1", () => {
    const pl = prepareLibrary(fixtureLibrary(mk("2022-11", 1)));
    expect(rescueLine(rescue([T("where", "Manali"), T("when", Y(2023))], pl)!)).toBe("Without “2023”, there is 1 photo — all from Nov 2022.");
  });
  it("a maybe date whose window finds nothing is blamed, and offered 'closest' (D19)", () => {
    const pl = prepareLibrary(fixtureLibrary(mk("2022-11", 3)));
    const r = rescue([T("when", Y(2018), "maybe"), T("where", "Manali")], pl)!;
    expect(r.kind === "culprit" && [r.term.facet, r.actions]).toEqual(["when", ["closest", "remove"]]);
  });
  it("maybe escalates automatically when the widened window still finds nothing (§9.7.6)", () => {
    const pl = prepareLibrary(fixtureLibrary(mk("2022-11", 3)));
    const terms = [T("where", "Manali"), T("when", Y(2019))];
    const after = applyRescue(terms, new Set(), terms[1], "maybe", pl);
    expect(after.escalated.has(terms[1].id)).toBe(true);
    expect(candidates(after.terms, pl, { escalated: after.escalated }).length).toBe(3);
  });
  it("no term with K ≥ 1 → 'try fewer details'", () => {
    const pl = prepareLibrary(fixtureLibrary(mk("2022-11", 2)));
    expect(rescue([T("where", "Goa"), T("what", "cake")], pl)!.kind).toBe("fewer");
  });
});

// ---- Compile (spec §9.10.6) --------------------------------------------------------------------

describe("compile: the same chips in each Google Photos search", () => {
  const cities = ["Goa", "Manali", "Jaipur"];
  const chip = (facet: Term["facet"], v: Value, label: string, c: Term["certainty"] = "sure") => makeTerm(facet, [v], label, c);
  it("goa sunset, maybe 2022", () => {
    const terms = [chip("where", "Goa", "Goa"), chip("what", "sunset", "sunset"), chip("when", Y(2022), "2022", "maybe")];
    expect(toRegularQuery(terms)).toEqual({ query: "goa sunset", soft: ["2022"] });
    expect(toAskSentence(terms, cities)).toBe("Sunset photos in Goa, maybe around 2022.");
  });
  it("a wedding dance, sub-event read with its event", () => {
    const terms = [chip("event", "Rohan's wedding", "Rohan's wedding"), chip("subEvent", "Sangeet", "Sangeet"), chip("what", "dance", "dance")];
    expect(toRegularQuery(terms).query).toBe("rohan's wedding sangeet dance");
    expect(toAskSentence(terms, cities)).toBe("Dance photos during the Sangeet at Rohan's wedding.");
  });
  it("a bill in a sure month", () => {
    const terms = [chip("what", "ac repair", "ac repair"), chip("what", "bill", "bill"), chip("when", MO(3), "March")];
    expect(toRegularQuery(terms).query).toBe("ac repair bill date: March");
    expect(toAskSentence(terms, cities)).toBe("AC repair and bill photos in March.");
  });
});

// ---- The spec's worked examples (§9.11) on the real library ------------------------------------------

describe("worked examples on Riya's library (spec §9.11)", () => {
  const pl = prepareLibrary(library as unknown as Library);
  const search = (q: string) => runSearch(resolveQuery(q, pl).terms, pl, { pinpoint: true, hasText: true });

  it("cake → 43, too broad; Aarav's birthday · 15 is the top hint; tapping it fits", () => {
    const r = search("cake");
    expect(statusLine(r.state, r.N)).toBe("43 photos match · too many for one screen");
    expect(r.hints!.shown[0].label).toBe("Aarav's birthday");
    expect(r.hints!.shown[0].c).toBe(15);
    expect(r.hints!.shown.length).toBeGreaterThanOrEqual(2);
    const state = addTerm(setText(EMPTY_COMPOSE, "cake"), pl, makeTerm("event", ["Aarav's birthday"], "Aarav's birthday", "sure", "hint"));
    const d = derive(state, pl);
    const after = runSearch(d.terms, pl, { pinpoint: true, hasText: true });
    expect(after.N).toBe(15);
    expect(after.check).toBeNull(); // D18: no check row after a hint tap
    const rank15 = targetRank(after.results, "aarav-bday-2020/cake/01")!;
    expect(rank15).toBeGreaterThanOrEqual(13);
    expect(rank15).toBeLessThanOrEqual(15);
  });
  it("goa sunset 2022 → zero; rescue blames 2022, all from Dec 2021; maybe puts the target on screen", () => {
    const r = search("goa sunset 2022");
    expect(statusLine(r.state, r.N)).toBe("No photos match all of these");
    expect(rescueLine(r.rescue!)).toBe("Without “2022”, there are 6 photos — all from Dec 2021.");
    let state = setText(EMPTY_COMPOSE, "goa sunset 2022");
    state = rescueAction(state, pl, r.rescue!.kind === "culprit" ? r.rescue!.term : (undefined as never), "maybe");
    const d = derive(state, pl);
    const after = runSearch(d.terms, pl, { hasText: true, escalated: d.escalated });
    expect(after.N).toBe(6);
    expect(targetRank(after.results, "goa-2021/sunset/03")).toBeLessThanOrEqual(24);
    expect(d.terms.find((t) => t.facet === "when")!.certainty).toBe("maybe");
  });
  it("rohan wedding sangeet dance → fits; 'Not sure about “Sangeet”? Also: Haldi · 4'", () => {
    const r = search("rohan wedding sangeet dance");
    expect(r.N).toBe(6);
    expect(checkLine(r.check!)).toBe("Not sure about “Sangeet”? Also: Haldi · 4");
  });
  it("ac repair bill march → the Mar 2023 look-alike; 'Also: Feb · 1'", () => {
    const r = search("ac repair bill march");
    expect(r.N).toBe(1);
    expect(checkLine(r.check!)).toBe("Not sure about “March”? Also: Feb · 1");
  });
  it("whiteboard → 27; hints show titles (RETRO) and sessions; More → Words has “ROADMAP 2024” · 1", () => {
    const r = search("whiteboard");
    expect(r.N).toBe(27);
    expect(r.hints!.shown.map((h) => h.label)).toContain("“RETRO”");
    const C = r.results.map((it) => pl.items.find((p) => p.item.id === it.id)!);
    const words = moreRows(C, resolveQuery("whiteboard", pl).terms, pl).words;
    expect(words.find((w) => w.label === "“ROADMAP 2024”")?.c).toBe(1);
  });
  it("manali snow december 2022 → rescue: 10 photos, all from Nov 2022", () => {
    const r = search("manali snow december 2022");
    expect(rescueLine(r.rescue!)).toBe("Without “Dec 2022”, there are 10 photos — all from Nov 2022.");
  });
  it("maybe on a chip keeps its identity; toggling back restores the same results", () => {
    const q = setText(EMPTY_COMPOSE, "goa sunset 2022");
    const when = derive(q, pl).terms.find((t) => t.facet === "when")!;
    const maybe = setCertainty(q, pl, when, "maybe");
    expect(derive(maybe, pl).terms.find((t) => t.id === when.id)!.certainty).toBe("maybe");
    expect(derive(setCertainty(maybe, pl, when, "sure"), pl).terms.map((t) => t.certainty)).toEqual(["sure", "sure", "sure"]);
  });
});

// ---- Equal interpretation, determinism, speed (evals.md §4.8, §4.10) ------------------------------

describe("fairness and determinism", () => {
  const pl = prepareLibrary(library as unknown as Library);
  const queries = [
    "goa beach 2022", "cake", "the photo rohan sent me of us at the airport", "bill", "manali december 2022", "cafe goa", "farewell",
    "show me photos from the sangeet at rohans wedding where we did the group dance", "prescription", "pune rains 2023",
    "offer letter celebration", "notes", "ac repair bill march", "view from our old flat balcony when it was raining", "beach",
    "birthday cake maybe 2020", "sunset 2022?", "goa or gokarna beach", "maybe 2018 goa", "last year", "shaadi dance", "2450",
  ];
  it("both versions return byte-identical results for every query (acceptance criterion 10)", () => {
    for (const q of queries) {
      const terms = resolveQuery(q, pl).terms;
      const today = runSearch(terms, pl, { hasText: true }).results.map((i) => i.id);
      const pin = runSearch(terms, pl, { hasText: true, pinpoint: true }).results.map((i) => i.id);
      expect(pin, q).toEqual(today);
    }
  });
  it("gives identical output across repeated runs", () => {
    const snapshot = () =>
      JSON.stringify(queries.map((q) => { const r = runSearch(resolveQuery(q, pl).terms, pl, { hasText: true, pinpoint: true }); return [r.N, r.state, r.hints?.shown.map((h) => h.label), r.check?.siblings.map((s) => s.label), r.rescue && rescueLine(r.rescue)]; }));
    const first = snapshot();
    for (let i = 0; i < 20; i++) expect(snapshot()).toBe(first);
  });
  it("searches with hints, check and rescue in p95 ≤ 10 ms (spec budget: < 30 ms on a phone)", () => {
    const times: number[] = [];
    for (let i = 0; i < 10; i++) {
      for (const q of queries) {
        const t0 = performance.now();
        runSearch(resolveQuery(q, pl).terms, pl, { hasText: true, pinpoint: true });
        times.push(performance.now() - t0);
      }
    }
    times.sort((a, b) => a - b);
    expect(times[Math.floor(times.length * 0.95)]).toBeLessThanOrEqual(10);
  });
});
