/**
 * The one façade both versions of search call (architecture §7).
 *
 * Today's search and Pinpoint run the SAME parse and the SAME ranking, so
 * the same words give identical results in both (P4, acceptance criterion 10);
 * Pinpoint only adds hints, check and rescue on top. If anything in those
 * extras throws, the plain results still come back (edgecase.md E6).
 */
import { ONE_SCREEN } from "./constants";
import { candidates, type MatchOptions } from "./match";
import { rank, searchState } from "./rank";
import { hints, type HintSet } from "./hints";
import { checkGuess, type CheckResult } from "./check";
import { rescue, type Rescue } from "./rescue";
import { parseLocal, type ParseResult } from "./parseLocal";
import { fold, hasWord } from "./normalise";
import { makeTerm, type PreparedLibrary } from "./index";
import type { Item, SearchState, Term } from "./types";

export type Query = ParseResult & { ignored: string[] };

/**
 * Parse text into terms, then apply §8.8: a leftover word becomes a free-text
 * term only if some item actually contains it; otherwise it's ignored (and
 * Pinpoint names it). So a word describing nothing visible can't zero a search.
 */
export function resolveQuery(text: string, pl: PreparedLibrary): Query {
  const parsed = parseLocal(text, pl);
  const terms = [...parsed.terms];
  const spans = [...parsed.spans];
  const ignored: string[] = [];
  for (const { word, start, end } of parsed.unmatchedSpans) {
    const w = fold(word);
    const found = pl.items.some((p) => hasWord(p.caption, w) || hasWord(p.things, w) || hasWord(p.text, w));
    if (!found) {
      ignored.push(word);
      continue;
    }
    const term = makeTerm("text", [word], word, "sure", "typed");
    if (terms.some((t) => t.id === term.id)) continue;
    // Keep terms in the order they were typed.
    const at = spans.findIndex((s) => s.start > start);
    const index = at === -1 ? terms.length : at;
    terms.splice(index, 0, term);
    spans.splice(index, 0, { termId: term.id, start, end });
  }
  return { ...parsed, terms, spans, ignored };
}

export type SearchResult = {
  results: Item[];
  N: number;
  state: SearchState;
  hints?: HintSet;
  check?: CheckResult | null;
  rescue?: Rescue | null;
};

let warned = false;

export function runSearch(
  terms: Term[],
  pl: PreparedLibrary,
  { hasText = terms.length > 0, pinpoint = false, escalated }: { hasText?: boolean; pinpoint?: boolean; escalated?: ReadonlySet<string> } = {},
): SearchResult {
  const opts: MatchOptions = { escalated };
  const cands = terms.length ? candidates(terms, pl, opts) : [];
  const ranked = rank(cands, terms, pl, opts);
  const state = searchState(terms, hasText, ranked.length);
  const out: SearchResult = { results: ranked.map((p) => p.item), N: ranked.length, state };
  if (!pinpoint) return out;

  try {
    if (state === "TOO_BROAD") out.hints = hints(ranked, terms, pl);
    if (state === "FITS" || state === "TOO_BROAD") out.check = checkGuess(terms, pl, opts);
    if (state === "ZERO") out.rescue = rescue(terms, pl, opts);
  } catch (error) {
    if (!warned) console.warn("[pinpoint] extras failed; showing plain results", error);
    warned = true;
    delete out.hints;
    delete out.check;
    delete out.rescue;
  }
  return out;
}

/** 1-based rank of a shot in a result list, or null (spec §8.10). */
export function targetRank(results: Item[], shotId: string): number | null {
  const i = results.findIndex((it) => it.shotId === shotId);
  return i === -1 ? null : i + 1;
}

export const onFirstScreen = (rankOrNull: number | null) => rankOrNull !== null && rankOrNull <= ONE_SCREEN;
