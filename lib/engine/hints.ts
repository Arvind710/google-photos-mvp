/**
 * Stand-out hints (spec §9.4) and the More details sheet (§9.5): the engine's
 * "know the library" job.
 *
 * For the current candidate set C (size N), every value a person might
 * remember is scored by how well it splits C:
 *     p = c / N,  info = −p·log2(p),  fit = 1.5 if c ≤ 24 else 1,
 *     score = weight[facet] × info × fit
 * Values giving an identical set are de-duplicated by facet priority; at most
 * 4 chips are shown, at most 2 per facet, from at least 2 facets when possible.
 * Ties: score, then c, then label A–Z (D18), so every device agrees.
 *
 * D22: a `when` month bucket is OFFERED only for months holding at least one
 * item with no event (spec §9.4), but its count is the true number of items
 * the chip would match, so the number on the chip is always what a tap
 * delivers (edgecase.md E2).
 */
import { HINT_DEDUPE_PRIORITY, HINT_FIT_BONUS, HINT_MAX, HINT_MAX_PER_FACET, HINT_WEIGHT, MORE_MAX_ROWS, ONE_SCREEN, WORDS_MIN_TEXT_SHARE } from "./constants";
import { fold } from "./normalise";
import { makeTerm, valueKey, ymLabel, type Prepared, type PreparedLibrary } from "./index";
import { MONTHS } from "./lexicon";
import type { Facet, Term, Value } from "./types";

export type HintFacet = Exclude<Facet, "text">;

export type Candidate = {
  facet: HintFacet;
  value: Value;
  label: string;        // chip text without the count
  c: number;
  ids: string[];        // the items in C that have it (newest first)
  // scoring (hints only; Under the hood shows these)
  p: number;
  info: number;
  weight: number;
  fit: number;
  score: number;
  shown: boolean;
};

const KIND_PLURAL: Record<string, string> = { photo: "Photos", screenshot: "Screenshots", document: "Documents" };

/** Every value in C, by facet, with the items that carry it. */
function collect(C: Prepared[], pl: PreparedLibrary, minThings: number): Map<string, Omit<Candidate, "p" | "info" | "weight" | "fit" | "score" | "shown">> {
  const out = new Map<string, Omit<Candidate, "p" | "info" | "weight" | "fit" | "score" | "shown">>();
  const put = (facet: HintFacet, value: Value, label: string, p: Prepared) => {
    const key = `${facet}:${valueKey(value)}`;
    const row = out.get(key) ?? { facet, value, label, c: 0, ids: [] };
    if (row.ids[row.ids.length - 1] !== p.item.id) {
      row.ids.push(p.item.id);
      row.c++;
    }
    out.set(key, row);
  };

  const cities = new Set(C.flatMap((p) => (p.item.place ? [p.item.place.city] : [])));
  const kinds = new Set(C.map((p) => p.item.kind));
  const withText = C.filter((p) => p.item.text.length > 0).length;
  const wordsOn = C.length > 0 && withText / C.length >= WORDS_MIN_TEXT_SHARE;
  const monthsOffered = new Set(C.filter((p) => !p.item.event).map((p) => p.ym));

  for (const p of C) {
    const it = p.item;
    for (const person of it.people) put("who", person, person, p);
    if (it.event) {
      put("event", it.event.base, it.event.base, p);
      put("event", it.event.label, it.event.label, p);
    }
    if (it.subEvent) put("subEvent", it.subEvent, it.subEvent, p);
    if (it.place) {
      put("where", it.place.name, it.place.name, p);
      if (cities.size > 1) put("where", it.place.city, it.place.city, p);
    }
    for (const t of it.things) put("what", t, t, p);
    if (kinds.size >= 2) put("kind", it.kind, KIND_PLURAL[it.kind], p);
    if (monthsOffered.has(p.ym)) {
      put("when", { kind: "month", year: p.year, month: p.month }, ymLabel(p.ym), p);
    }
    if (wordsOn) {
      if (it.title) put("words", it.title, `“${it.title}”`, p);
      // "Uppercase token" (§9.4) = a word WRITTEN in capitals on the image (a board's
      // title, a sign), not any word upper-cased: the small print isn't what people remember.
      const tokens = new Set(
        it.text.flatMap((line) => line.match(/\b[A-Z][A-Z0-9]{2,}\b/g) ?? []).filter((w) => /[A-Z]/.test(w) && pl.wordSet.has(w)),
      );
      for (const w of tokens) put("words", w, `“${w}”`, p);
    }
  }

  // Thresholds (§9.4): things and upper-case words need ≥ 2 items (hints) — titles don't.
  for (const [key, row] of out) {
    if (row.facet === "what" && row.c < minThings) out.delete(key);
    if (row.facet === "words" && typeof row.value === "string" && !pl.titleSet.has(row.value) && row.c < 2) out.delete(key);
  }
  return out;
}

// A value is "already sure" only when a sure chip says exactly that value. A chip
// with alternatives ("Birthday" = any birthday) doesn't make each one sure.
const alreadySure = (terms: Term[], facet: Facet, value: Value) =>
  terms.some((t) => t.certainty === "sure" && t.facet === facet && t.values.length === 1 && valueKey(t.values[0]) === valueKey(value));

const byScore = (a: Candidate, b: Candidate) => b.score - a.score || b.c - a.c || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);

export type HintSet = { shown: Candidate[]; table: Candidate[] };

export function hints(C: Prepared[], terms: Term[], pl: PreparedLibrary): HintSet {
  const N = C.length;
  const rows: Candidate[] = [];
  for (const row of collect(C, pl, 2).values()) {
    if (row.c === N || row.c === 0 || alreadySure(terms, row.facet, row.value)) continue;
    const p = row.c / N;
    const info = -p * Math.log2(p);
    const weight = HINT_WEIGHT[row.facet];
    const fit = row.c <= ONE_SCREEN ? HINT_FIT_BONUS : 1;
    rows.push({ ...row, p, info, weight, fit, score: weight * info * fit, shown: false });
  }

  // Identical resulting sets: keep one, by facet priority, then score.
  const bySet = new Map<string, Candidate>();
  const prio = (f: Facet) => HINT_DEDUPE_PRIORITY.indexOf(f);
  for (const row of [...rows].sort(byScore)) {
    const key = [...row.ids].sort().join(",");
    const kept = bySet.get(key);
    if (!kept || prio(row.facet) < prio(kept.facet)) bySet.set(key, row);
  }
  const table = [...bySet.values()].sort(byScore);

  // Pick ≤ 4, ≤ 2 per facet …
  const picked: Candidate[] = [];
  const perFacet = new Map<Facet, number>();
  for (const row of table) {
    if (picked.length >= HINT_MAX) break;
    if ((perFacet.get(row.facet) ?? 0) >= HINT_MAX_PER_FACET) continue;
    picked.push(row);
    perFacet.set(row.facet, (perFacet.get(row.facet) ?? 0) + 1);
  }
  // … from ≥ 2 facets when possible: swap the weakest pick for the best other facet.
  if (new Set(picked.map((r) => r.facet)).size < 2) {
    const other = table.find((r) => !picked.includes(r) && r.facet !== picked[0]?.facet);
    if (other && picked.length) {
      if (picked.length >= HINT_MAX) picked.pop();
      picked.push(other);
    }
  }
  picked.sort(byScore);
  for (const r of picked) r.shown = true;
  return { shown: picked, table };
}

/** The term a hint chip adds when tapped (sure, origin "hint"). */
export function hintTerm(c: Pick<Candidate, "facet" | "value" | "label">, origin: Term["origin"] = "hint", certainty: Term["certainty"] = "sure"): Term {
  return makeTerm(c.facet, [c.value], c.label, certainty, origin);
}

// ---- More details (§9.5) ---------------------------------------------------------------------

export type MoreTab = "who" | "when" | "where" | "what" | "words" | "kind";
export const MORE_TABS: MoreTab[] = ["who", "when", "where", "what", "words", "kind"];

export type MoreRow = { facet: HintFacet; value: Value; label: string; c: number; thumbs: string[] };

/** Rows for every tab (empty tabs omitted by the caller). */
export function moreRows(C: Prepared[], terms: Term[], pl: PreparedLibrary, filter = ""): Record<MoreTab, MoreRow[]> {
  const N = C.length;
  const f = fold(filter);
  const byId = new Map(C.map((p) => [p.item.id, p]));
  const tabs: Record<MoreTab, MoreRow[]> = { who: [], when: [], where: [], what: [], words: [], kind: [] };

  for (const row of collect(C, pl, 1).values()) {
    if (row.c === N || row.c === 0 || alreadySure(terms, row.facet, row.value)) continue;
    if (f && !fold(row.label).includes(f)) continue;
    // Newest three candidates with this value (C arrives ranked; ids keep that order).
    const thumbs = row.ids.slice(0, 3).map((id) => byId.get(id)!.item.thumb);
    const out: MoreRow = { facet: row.facet, value: row.value, label: row.label, c: row.c, thumbs };
    const tab: MoreTab = row.facet === "event" || row.facet === "subEvent" ? "when" : (row.facet as MoreTab);
    // Events live in When as occurrences only; a base name repeats them.
    if (row.facet === "event" && typeof row.value === "string" && !row.value.includes(" · ")) continue;
    tabs[tab].push(out);
  }

  const alpha = (a: MoreRow, b: MoreRow) => b.c - a.c || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
  for (const tab of MORE_TABS) {
    if (tab === "when") {
      // Event occurrences first (newest first), then sub-events, then month buckets (newest first) — §9.5.
      const group = (r: MoreRow) => (r.facet === "event" ? 0 : r.facet === "subEvent" ? 1 : 2);
      const newest = (r: MoreRow) => {
        if (r.facet === "event") return C.find((p) => p.item.event?.label === r.value)?.ym ?? 0;
        if (r.facet === "subEvent") return r.c;
        const v = r.value as { year: number; month: number };
        return v.year * 12 + (v.month - 1);
      };
      tabs.when.sort((a, b) => group(a) - group(b) || newest(b) - newest(a) || (a.label < b.label ? -1 : 1));
    } else tabs[tab].sort(alpha);
    tabs[tab] = tabs[tab].slice(0, MORE_MAX_ROWS);
  }
  return tabs;
}

/** "Oct 2020"-style label for a month-year value; exported for the When tab. */
export const monthYearLabel = (year: number, month: number) => `${MONTHS[month - 1]} ${year}`;
