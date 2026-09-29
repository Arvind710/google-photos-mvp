/**
 * Check your guess (spec §9.6, with D18).
 *
 * A guess-prone chip is a SURE date, sub-event or event occurrence that the
 * user RECALLED — typed or AI-parsed. Chips chosen by recognition (hint, More)
 * or already corrected (check, rescue) are never second-guessed, so the row
 * can't nag after a hint tap or ping-pong between neighbouring months.
 *
 * Its siblings (neighbouring years/months, the other sub-events, the other
 * occurrences) are each counted with every OTHER term held as it is. Up to 3
 * with a count ≥ 1 are offered; if none has any, the row is hidden.
 */
import { CHECK_MAX_SIBLINGS } from "./constants";
import { candidates, type MatchOptions } from "./match";
import { isWhen, makeTerm, whenLabel, type PreparedLibrary } from "./index";
import type { Term, Value, WhenValue } from "./types";

export type Sibling = { label: string; value: Value; count: number; term: Term };
export type CheckResult = { term: Term; siblings: Sibling[] };

const PRIORITY: Record<string, number> = { when: 0, subEvent: 1, event: 2 };

export function isGuessProne(t: Term): boolean {
  if (t.certainty !== "sure" || (t.origin !== "typed" && t.origin !== "ai") || t.values.length !== 1) return false;
  const v = t.values[0];
  if (t.facet === "when") return isWhen(v) && v.kind !== "range";
  if (t.facet === "subEvent") return true;
  if (t.facet === "event") return typeof v === "string" && v.includes(" · "); // occurrence labels only
  return false;
}

/** The neighbouring values of a guess-prone term, in the order they're offered on a tie. */
export function siblingValues(term: Term, pl: PreparedLibrary): { value: Value; label: string }[] {
  const v = term.values[0];
  if (isWhen(v)) return whenSiblings(v);
  if (term.facet === "subEvent") {
    const events = new Set(pl.items.filter((p) => p.item.subEvent === v).map((p) => p.item.event?.id));
    const others = new Set(pl.items.filter((p) => events.has(p.item.event?.id) && p.item.subEvent && p.item.subEvent !== v).map((p) => p.item.subEvent!));
    return [...others].sort().map((s) => ({ value: s, label: s }));
  }
  // Event occurrence: the other occurrences of the same base event.
  const base = pl.lib.vocab.events.find((e) => e.labels.includes(v as string));
  return (base?.labels ?? []).filter((l) => l !== v).map((l) => ({ value: l, label: l }));
}

function whenSiblings(v: WhenValue): { value: Value; label: string }[] {
  const out: WhenValue[] = [];
  if (v.kind === "year") out.push({ kind: "year", year: v.year - 1 }, { kind: "year", year: v.year + 1 });
  if (v.kind === "month") {
    for (const d of [-1, 1, -2, 2]) {
      const ym = v.year * 12 + (v.month - 1) + d;
      out.push({ kind: "month", year: Math.floor(ym / 12), month: (ym % 12) + 1 });
    }
  }
  if (v.kind === "monthOnly") {
    for (const d of [-1, 1, -2, 2]) out.push({ kind: "monthOnly", month: ((v.month - 1 + d + 12) % 12) + 1 });
  }
  return out.map((w) => ({ value: w, label: whenLabel(w, "short") }));
}

/** Count with the term's value swapped for a sibling, everything else held. */
export function countWith(terms: Term[], term: Term, replacement: Term, pl: PreparedLibrary, opts: MatchOptions = {}): number {
  return candidates(terms.map((t) => (t.id === term.id ? replacement : t)), pl, opts).length;
}

export function checkGuess(terms: Term[], pl: PreparedLibrary, opts: MatchOptions = {}): CheckResult | null {
  const prone = terms
    .map((t, index) => ({ t, index }))
    .filter(({ t }) => isGuessProne(t))
    .sort((a, b) => PRIORITY[a.t.facet] - PRIORITY[b.t.facet] || a.index - b.index);
  if (!prone.length) return null;
  const term = prone[0].t;
  const siblings: Sibling[] = siblingValues(term, pl)
    .map(({ value, label }) => {
      const replacement = makeTerm(term.facet, [value], label, "sure", "check");
      return { label, value, term: replacement, count: countWith(terms, term, replacement, pl, opts) };
    })
    .filter((s) => s.count >= 1);
  // Count descending; ties keep the natural order (nearest first).
  siblings.sort((a, b) => b.count - a.count);
  if (!siblings.length) return null;
  return { term, siblings: siblings.slice(0, CHECK_MAX_SIBLINGS) };
}
