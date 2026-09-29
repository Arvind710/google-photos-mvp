/**
 * Rescue (spec §9.7, with D19): when nothing matches, say which detail is most
 * likely wrong, and fix it in one tap.
 *
 * T is every sure term plus every non-escalated maybe DATE (D19: a maybe date
 * can still zero a search through its window, and must be blameable).
 *   |T| = 1 → "No photos match “x”." plus up to 3 suggestions
 *   |T| ≥ 2 → K_t = results without t; the culprit is the term with K ≥ 1 of
 *             highest facet priority (when 4 … who 0.5), then smaller K, then
 *             typed later. A time phrase says where the K photos sit in time.
 */
import { RESCUE_ALL_SHARE, RESCUE_MOSTLY_SHARE, RESCUE_PRIORITY, SUGGEST_MIN_SIMILARITY } from "./constants";
import { candidates, type MatchOptions } from "./match";
import { countWith, isGuessProne, siblingValues } from "./check";
import { fold, similarity } from "./normalise";
import { makeTerm, ymLabel, type PreparedLibrary } from "./index";
import type { Facet, Term } from "./types";

export type RescueAction = "maybe" | "closest" | "remove";

export type Rescue =
  | { kind: "single"; term: Term; suggestions: { label: string; term: Term; count: number }[] }
  | { kind: "culprit"; term: Term; K: number; timePhrase: string; actions: RescueAction[]; table: { termId: string; label: string; K: number }[] }
  | { kind: "fewer"; table: { termId: string; label: string; K: number }[] };

const MAYBE_OK: Facet[] = ["when", "subEvent", "event", "where", "who"];

export function rescue(terms: Term[], pl: PreparedLibrary, opts: MatchOptions = {}): Rescue | null {
  if (candidates(terms, pl, opts).length > 0) return null;
  const T = terms.filter((t) => t.certainty === "sure" || (t.facet === "when" && !opts.escalated?.has(t.id)));
  if (!T.length) return null;

  if (T.length === 1) return single(T[0], terms, pl, opts);

  const table = T.map((t) => {
    const without = terms.filter((x) => x.id !== t.id);
    return { termId: t.id, label: t.label, K: candidates(without, pl, opts).length };
  });
  const viable = table.filter((r) => r.K >= 1);
  if (!viable.length) return { kind: "fewer", table };

  const indexOf = (id: string) => terms.findIndex((t) => t.id === id);
  const facetOf = (id: string) => terms[indexOf(id)].facet;
  viable.sort(
    (a, b) =>
      RESCUE_PRIORITY[facetOf(b.termId)] - RESCUE_PRIORITY[facetOf(a.termId)] ||
      a.K - b.K ||
      indexOf(b.termId) - indexOf(a.termId),
  );
  const culpritRow = viable[0];
  const term = terms[indexOf(culpritRow.termId)];

  let timePhrase = "";
  if (term.facet === "when" || term.facet === "event") {
    const K = candidates(terms.filter((x) => x.id !== term.id), pl, opts);
    const counts = new Map<number, number>();
    for (const p of K) counts.set(p.ym, (counts.get(p.ym) ?? 0) + 1);
    const [topYm, top] = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    const share = top / K.length;
    if (share >= RESCUE_ALL_SHARE) timePhrase = ` — all from ${ymLabel(topYm)}`;
    else if (share >= RESCUE_MOSTLY_SHARE) timePhrase = ` — mostly from ${ymLabel(topYm)}`;
  }

  const actions: RescueAction[] =
    term.certainty === "maybe" ? ["closest", "remove"] : MAYBE_OK.includes(term.facet) ? ["maybe", "remove"] : ["remove"];
  return { kind: "culprit", term, K: culpritRow.K, timePhrase, actions, table };
}

function single(term: Term, terms: Term[], pl: PreparedLibrary, opts: MatchOptions): Rescue {
  let options: { label: string; term: Term }[];
  if (isGuessProne(term) || (term.facet === "when" && term.values.length === 1)) {
    options = siblingValues(term, pl).map(({ value, label }) => ({ label, term: makeTerm(term.facet, [value], label, "sure", "rescue") }));
  } else {
    // Closest vocabulary values in the same facet (normalised Levenshtein ≥ 0.6).
    const pool = vocabularyOf(term.facet, pl);
    options = pool
      .filter((v) => v !== term.values[0])
      .map((v) => ({ v, sim: similarity(fold(term.label), fold(v)) }))
      .filter((x) => x.sim >= SUGGEST_MIN_SIMILARITY)
      .sort((a, b) => b.sim - a.sim || (a.v < b.v ? -1 : 1))
      .map(({ v }) => ({ label: v, term: makeTerm(term.facet, [v], v, "sure", "rescue") }));
  }
  const suggestions = options
    .map((o) => ({ ...o, count: countWith(terms, term, o.term, pl, opts) }))
    .filter((s) => s.count >= 1)
    .slice(0, 3);
  return { kind: "single", term, suggestions };
}

function vocabularyOf(facet: Facet, pl: PreparedLibrary): string[] {
  const v = pl.lib.vocab;
  switch (facet) {
    case "who": return v.people;
    case "where": return [...v.places.map((p) => p.name), ...v.cities];
    case "event": return v.events.map((e) => e.base);
    case "subEvent": return v.subEvents;
    case "what": return v.things;
    case "words": return v.titles;
    case "kind": return v.kinds;
    default: return [];
  }
}

/**
 * Apply a rescue action. "maybe" also escalates automatically when the widened
 * window still finds nothing (§9.7.6); "closest" escalates directly (D19).
 */
export function applyRescue(
  terms: Term[],
  escalated: ReadonlySet<string>,
  culprit: Term,
  action: RescueAction,
  pl: PreparedLibrary,
): { terms: Term[]; escalated: Set<string> } {
  const esc = new Set(escalated);
  if (action === "remove") return { terms: terms.filter((t) => t.id !== culprit.id), escalated: esc };
  if (action === "closest") {
    esc.add(culprit.id);
    return { terms, escalated: esc };
  }
  const next = terms.map((t) => (t.id === culprit.id ? { ...t, certainty: "maybe" as const, origin: "rescue" as const } : t));
  if (culprit.facet === "when" && candidates(next, pl, { escalated: esc }).length === 0) esc.add(culprit.id);
  return { terms: next, escalated: esc };
}
