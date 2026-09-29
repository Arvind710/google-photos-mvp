/**
 * Ranking (spec §8.9) and the search state (§9.2 + D14).
 *
 * No maybe terms: newest first, then id. With maybe terms: score, then newest,
 * then id. Fully deterministic (edgecase.md E7): ties never depend on the
 * engine's sort stability or the device.
 */
import { ONE_SCREEN } from "./constants";
import { score, type MatchOptions } from "./match";
import type { Prepared, PreparedLibrary } from "./index";
import type { SearchState, Term } from "./types";

export function rank(cands: Prepared[], terms: Term[], pl: PreparedLibrary, opts: MatchOptions = {}): Prepared[] {
  const byTime = (a: Prepared, b: Prepared) =>
    a.item.takenAt > b.item.takenAt ? -1 : a.item.takenAt < b.item.takenAt ? 1 : a.item.id < b.item.id ? -1 : 1;
  if (!terms.some((t) => t.certainty === "maybe")) return [...cands].sort(byTime);
  const scores = new Map(cands.map((p) => [p, score(p, terms, pl, opts)]));
  return [...cands].sort((a, b) => scores.get(b)! - scores.get(a)! || byTime(a, b));
}

/**
 * EMPTY: nothing typed. UNRECOGNISED (D14): something typed, but no term came
 * of it ("dog", "photo of the"). Otherwise by N against one screen.
 */
export function searchState(terms: Term[], hasText: boolean, n: number): SearchState {
  if (!terms.length) return hasText ? "UNRECOGNISED" : "EMPTY";
  if (n === 0) return "ZERO";
  return n <= ONE_SCREEN ? "FITS" : "TOO_BROAD";
}
