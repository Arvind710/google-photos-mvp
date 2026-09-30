/**
 * The local parser (spec §8.4, with edgecase.md D15/D16). Deterministic and
 * fast (< 5 ms): it runs on every keystroke, in both versions of search.
 *
 * Four passes over the tokens:
 *   1. scan: at each position take the LONGEST match, date pattern or any
 *      vocabulary phrase; on equal length the facet priority decides (§8.4.3).
 *      So "roadmap 2024" is a title before "2024" can be a year, and
 *      "rohan wedding" is one event before "rohan" can be a person.
 *   2. hedges: pre-hedges ("maybe", "i think", "shayad"…) mark the next term;
 *      "?" marks the previous; "~" marks its own. A trailing pre-hedge with
 *      nothing after it marks the previous term (D15: "goa 2022 maybe").
 *   3. alternatives: "2021 or 2022", "2021-2022", "2021 to 2022",
 *      "between 2021 and 2022", "goa or gokarna" → one term, values OR'd. Sure,
 *      because the user stated the uncertainty — unless a hedge applies (D15).
 *   4. leftovers: stopwords dropped; a guarded typo step (D16) corrects a
 *      token ≥ 4 letters to a unique vocabulary word within 1 edit (2 if ≥ 8);
 *      whatever remains (≥ 3 letters) is returned as `unmatched`.
 */
import { DEMO_TODAY } from "./constants";
import { COMMON_WORDS, STOPWORDS } from "./lexicon";
import { makeTerm, whenLabel, type LexEntry, type PreparedLibrary } from "./index";
import { editDistance, tokenize, type Token } from "./normalise";
import type { Facet, Term, Value, WhenValue } from "./types";

export type TermSpan = { termId: string; start: number; end: number };
export type ParseResult = {
  terms: Term[];
  unmatched: string[];
  /** where each term and each leftover word sits in the raw text (for chips) */
  spans: TermSpan[];
  unmatchedSpans: { word: string; start: number; end: number }[];
};

export const PRE_HEDGES = new Set(["maybe", "probably", "perhaps", "around", "approx", "approximately", "like", "shayad", "lagbhag"]);
const MONTH_WORDS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12,
};
const YEAR = /^20(1[5-9]|2[0-6])$/;
const YEAR_PAIR = /^(20(?:1[5-9]|2[0-6]))-(20(?:1[5-9]|2[0-6]))$/;

type Seg =
  | { kind: "term"; facet: Facet; values: Value[]; label: string; maybe: boolean; start: number; end: number }
  | { kind: "pre" | "post" | "tilde" | "or" | "to" | "between" | "and" }
  | { kind: "word"; text: string; start: number; end: number };

// ---- Dates ----------------------------------------------------------------------------

function todayParts() {
  const [y, m] = DEMO_TODAY.split("-").map(Number);
  return { y, m };
}

/** A date starting at token i: returns the value(s), a label, and how many tokens it used. */
function matchDate(tokens: Token[], i: number): { values: WhenValue[]; label: string; len: number } | null {
  const t = tokens[i]?.text;
  const next = tokens[i + 1]?.text;
  if (!t) return null;
  const { y, m } = todayParts();

  if ((t === "last" || t === "this") && next === "year") {
    const v: WhenValue = { kind: "year", year: t === "last" ? y - 1 : y };
    return { values: [v], label: whenLabel(v), len: 2 };
  }
  if (t === "last" && next === "month") {
    const prev = m === 1 ? { year: y - 1, month: 12 } : { year: y, month: m - 1 };
    const v: WhenValue = { kind: "month", ...prev };
    return { values: [v], label: whenLabel(v), len: 2 };
  }
  const pair = YEAR_PAIR.exec(t);
  if (pair) {
    const values: WhenValue[] = [{ kind: "year", year: +pair[1] }, { kind: "year", year: +pair[2] }];
    return { values, label: `${pair[1]} or ${pair[2]}`, len: 1 };
  }
  if (t in MONTH_WORDS) {
    const month = MONTH_WORDS[t];
    if (next && YEAR.test(next)) {
      const v: WhenValue = { kind: "month", year: +next, month };
      return { values: [v], label: whenLabel(v), len: 2 };
    }
    const v: WhenValue = { kind: "monthOnly", month };
    return { values: [v], label: whenLabel(v), len: 1 };
  }
  if (YEAR.test(t)) {
    if (next && next in MONTH_WORDS) {
      const v: WhenValue = { kind: "month", year: +t, month: MONTH_WORDS[next] };
      return { values: [v], label: whenLabel(v), len: 2 };
    }
    const v: WhenValue = { kind: "year", year: +t };
    return { values: [v], label: whenLabel(v), len: 1 };
  }
  return null;
}

// ---- Vocabulary phrases ----------------------------------------------------------------

function norm(pl: PreparedLibrary, word: string): string {
  // Possessive rule (spec §8.2): strip a trailing "s" only when the rest is a person.
  return word.length > 3 && word.endsWith("s") && pl.personTokens.has(word.slice(0, -1)) ? word.slice(0, -1) : word;
}

function matchPhrase(pl: PreparedLibrary, tokens: Token[], i: number): { entry: LexEntry; len: number } | null {
  for (let len = Math.min(pl.maxPhraseTokens, tokens.length - i); len >= 1; len--) {
    const key = tokens.slice(i, i + len).map((t) => norm(pl, t.text)).join(" ");
    const entries = pl.phrases.get(key);
    if (entries?.length) return { entry: entries[0], len };
  }
  return null;
}

/** Single-token fallbacks: plural things ("sunsets" → sunset), then vocabulary words ("coolair"). */
function matchSingle(pl: PreparedLibrary, word: string): LexEntry | null {
  // Plurals and -ing forms of a known thing: "sunsets" → sunset, "raining" → rain.
  for (const stem of [word.endsWith("s") ? word.slice(0, -1) : "", word.endsWith("ing") ? word.slice(0, -3) : ""]) {
    if (stem && pl.thingSingles.has(stem)) return { facet: "what", values: [stem], label: stem, priority: 9 };
  }
  const upper = word.toUpperCase();
  if (word.length >= 3 && pl.wordSet.has(upper)) return { facet: "words", values: [upper], label: `“${upper}”`, priority: 11 };
  return null;
}

// ---- Typo step (D16) -------------------------------------------------------------------

function correctTypo(pl: PreparedLibrary, word: string): LexEntry | null {
  if (word.length < 4 || /\d/.test(word)) return null;
  const limit = word.length >= 8 ? 2 : 1;
  let best = Infinity;
  let winners = new Map<string, LexEntry>();
  for (const [phrase, entries] of pl.phrases) {
    if (phrase.includes(" ")) continue;
    if (Math.abs(phrase.length - word.length) > limit) continue;
    const d = editDistance(word, phrase);
    if (d > limit || d > best) continue;
    if (d < best) {
      best = d;
      winners = new Map();
    }
    const e = entries[0];
    winners.set(`${e.facet}:${e.values.join("|")}`, e);
  }
  return winners.size === 1 ? [...winners.values()][0] : null;
}

// ---- The parser -------------------------------------------------------------------------

export function parseLocal(text: string, pl: PreparedLibrary): ParseResult {
  const tokens = tokenize(text);
  const segs: Seg[] = [];

  // Pass 1: scan.
  for (let i = 0; i < tokens.length; ) {
    const t = tokens[i].text;
    if (t === "?") { segs.push({ kind: "post" }); i++; continue; }
    if (t === "~") { segs.push({ kind: "tilde" }); i++; continue; }
    if (t === "i" && tokens[i + 1]?.text === "think") { segs.push({ kind: "pre" }); i += 2; continue; }
    if (PRE_HEDGES.has(t)) { segs.push({ kind: "pre" }); i++; continue; }
    if (t === "or") { segs.push({ kind: "or" }); i++; continue; }
    if (t === "to") { segs.push({ kind: "to" }); i++; continue; }
    if (t === "between") { segs.push({ kind: "between" }); i++; continue; }
    if (t === "and") { segs.push({ kind: "and" }); i++; continue; }

    const date = matchDate(tokens, i);
    const phrase = matchPhrase(pl, tokens, i);
    const useDate = date && (!phrase || date.len >= phrase.len);
    if (useDate && date) {
      segs.push({ kind: "term", facet: "when", values: date.values, label: date.label, maybe: false, start: tokens[i].start, end: tokens[i + date.len - 1].end });
      i += date.len;
      continue;
    }
    if (phrase) {
      const { entry, len } = phrase;
      segs.push({ kind: "term", facet: entry.facet, values: entry.values, label: entry.label, maybe: false, start: tokens[i].start, end: tokens[i + len - 1].end });
      i += len;
      continue;
    }
    const single = matchSingle(pl, norm(pl, t));
    if (single) {
      segs.push({ kind: "term", facet: single.facet, values: single.values, label: single.label, maybe: false, start: tokens[i].start, end: tokens[i].end });
    } else {
      segs.push({ kind: "word", text: t, start: tokens[i].start, end: tokens[i].end });
    }
    i++;
  }

  // Pass 4a (before hedges, so a corrected typo can take a hedge): the typo step.
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k];
    if (s.kind !== "word" || STOPWORDS.has(s.text) || COMMON_WORDS.has(s.text)) continue;
    const fixed = correctTypo(pl, s.text);
    if (fixed) segs[k] = { kind: "term", facet: fixed.facet, values: fixed.values, label: fixed.label, maybe: false, start: s.start, end: s.end };
  }

  // Pass 2: hedges.
  const termIdx = segs.map((s, k) => (s.kind === "term" ? k : -1)).filter((k) => k >= 0);
  const nextTerm = (k: number) => termIdx.find((j) => j > k);
  const prevTerm = (k: number) => [...termIdx].reverse().find((j) => j < k);
  const meaningfulWordAfter = (k: number) =>
    segs.slice(k + 1).some((s) => s.kind === "word" && !STOPWORDS.has(s.text));
  const mark = (j: number | undefined) => {
    if (j !== undefined) (segs[j] as Extract<Seg, { kind: "term" }>).maybe = true;
  };
  segs.forEach((s, k) => {
    if (s.kind === "tilde" || s.kind === "pre") {
      const n = nextTerm(k);
      if (n !== undefined) mark(n);
      else if (s.kind === "pre" && !meaningfulWordAfter(k)) mark(prevTerm(k)); // D15: trailing hedge
    } else if (s.kind === "post") {
      mark(prevTerm(k));
    }
  });

  // Pass 3: alternatives (same facet, joined by or / to / between…and / a year pair).
  type TermSeg = Extract<Seg, { kind: "term" }>;
  const merged: TermSeg[] = [];
  const order: (TermSeg | { kind: "word"; text: string; start: number; end: number })[] = [];
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k];
    if (s.kind === "word") { order.push(s); continue; }
    if (s.kind !== "term") continue;
    const prev = merged[merged.length - 1];
    // Look back over the connector between the previous term and this one.
    const between = prev ? segs.slice(segs.indexOf(prev) + 1, k) : [];
    const connector = between.length === 1 ? between[0].kind : between.map((b) => b.kind).join(",");
    const joined =
      prev &&
      prev.facet === s.facet &&
      (connector === "or" || (s.facet === "when" && (connector === "to" || connector === "and")));
    const isBetween = prev && s.facet === "when" && connector === "and" && segs.slice(0, segs.indexOf(prev)).some((b) => b.kind === "between");
    if (joined && (connector !== "and" || isBetween)) {
      prev.values = [...prev.values, ...s.values];
      prev.label = `${prev.label} or ${s.label}`;
      prev.maybe = prev.maybe || s.maybe;
      prev.end = s.end;
      continue;
    }
    merged.push(s);
    order.push(s);
  }

  // Pass 4b: leftovers, and the output.
  const terms: Term[] = [];
  const spans: TermSpan[] = [];
  const unmatched: string[] = [];
  const unmatchedSpans: ParseResult["unmatchedSpans"] = [];
  for (const s of order) {
    if (s.kind === "word") {
      if (!STOPWORDS.has(s.text) && s.text.length >= 3) {
        unmatched.push(s.text);
        unmatchedSpans.push({ word: s.text, start: s.start, end: s.end });
      }
      continue;
    }
    const term = makeTerm(s.facet, s.values, s.label, s.maybe ? "maybe" : "sure", "typed");
    if (terms.some((t) => t.id === term.id)) continue; // "cake cake" → one chip
    terms.push(term);
    spans.push({ termId: term.id, start: s.start, end: s.end });
  }
  return { terms, unmatched, spans, unmatchedSpans };
}
