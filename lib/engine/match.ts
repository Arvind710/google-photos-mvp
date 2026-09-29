/**
 * Matching (spec §8.6) and maybe semantics (§8.7).
 *
 * Sure terms filter. A maybe DATE filters to a widened window and scores by
 * closeness; every other maybe term only adds to the score. An escalated date
 * (Rescue, §9.7.6) has no window at all and scores by closeness in time.
 * All date arithmetic is on month indices (year*12 + month-1), so windows cross
 * year boundaries correctly (edgecase.md §3.2).
 */
import { fold, hasWord } from "./normalise";
import { isWhen, type Prepared, type PreparedLibrary } from "./index";
import type { Term, Value, WhenValue } from "./types";

const ymOf = (year: number, month: number) => year * 12 + (month - 1);
const ymFromString = (s: string) => {
  const [y, m] = s.split("-").map(Number);
  return ymOf(y, m);
};

// ---- Sure matching (§8.6) -------------------------------------------------------------

export function matchesValue(p: Prepared, term: Term, value: Value, pl: PreparedLibrary): boolean {
  const it = p.item;
  if (isWhen(value)) return matchesWhenSure(p, value);
  switch (term.facet) {
    case "who":
      return p.peopleSet.has(value);
    case "where":
      return !!it.place && (it.place.name === value || it.place.city === value);
    case "event":
      return !!it.event && (it.event.base === value || it.event.label === value);
    case "subEvent":
      return it.subEvent === value;
    case "what":
      return p.thingSet.has(value) || hasWord(p.caption, fold(value));
    case "words":
      return pl.titleSet.has(value) ? it.title === value : hasWord(p.text, fold(value));
    case "kind":
      return it.kind === value;
    case "text": {
      const w = fold(value);
      return hasWord(p.caption, w) || hasWord(p.things, w) || hasWord(p.text, w);
    }
    default:
      return false;
  }
}

function matchesWhenSure(p: Prepared, v: WhenValue): boolean {
  switch (v.kind) {
    case "year":
      return p.year === v.year;
    case "month":
      return p.year === v.year && p.month === v.month;
    case "monthOnly":
      return p.month === v.month;
    case "range":
      return ymFromString(v.from) <= p.ym && p.ym <= ymFromString(v.to);
  }
}

/** An item matches a term if it matches ANY of the term's values (§8.6). */
export function matchesTerm(p: Prepared, term: Term, pl: PreparedLibrary): boolean {
  return term.values.some((v) => matchesValue(p, term, v, pl));
}

// ---- Maybe dates: windows and closeness (§8.7) ----------------------------------------------

/** Months from the item to the nearest month the value covers (0 if inside). */
function monthsAway(p: Prepared, v: WhenValue): number {
  switch (v.kind) {
    case "year": {
      const from = ymOf(v.year, 1);
      const to = ymOf(v.year, 12);
      return p.ym < from ? from - p.ym : p.ym > to ? p.ym - to : 0;
    }
    case "month":
      return Math.abs(p.ym - ymOf(v.year, v.month));
    case "monthOnly": {
      const d = Math.abs(p.month - v.month);
      return Math.min(d, 12 - d);
    }
    case "range": {
      const from = ymFromString(v.from);
      const to = ymFromString(v.to);
      return p.ym < from ? from - p.ym : p.ym > to ? p.ym - to : 0;
    }
  }
}

/** Does a maybe date's widened window admit the item? (monthOnly has no window.) */
function inMaybeWindow(p: Prepared, v: WhenValue): boolean {
  switch (v.kind) {
    case "year":
      return Math.abs(p.year - v.year) <= 1;
    case "month":
      return Math.abs(p.ym - ymOf(v.year, v.month)) <= 2;
    case "monthOnly":
      return true;
    case "range":
      return monthsAway(p, v) <= 12;
  }
}

function maybeWhenScore(p: Prepared, v: WhenValue, escalated: boolean): number {
  if (escalated) return 2 * Math.max(0, 1 - monthsAway(p, v) / 24);
  switch (v.kind) {
    case "year": {
      const d = Math.abs(p.year - v.year);
      return d === 0 ? 2 : d === 1 ? 1 : 0;
    }
    case "month": {
      const d = Math.abs(p.ym - ymOf(v.year, v.month));
      return d === 0 ? 2 : d === 1 ? 1.5 : d === 2 ? 1 : 0;
    }
    case "monthOnly": {
      const d = monthsAway(p, v);
      return d === 0 ? 1.5 : d === 1 ? 0.75 : 0;
    }
    case "range": {
      const d = monthsAway(p, v);
      return d === 0 ? 2 : d <= 12 ? 1 : 0;
    }
  }
}

// ---- Candidates and scores -----------------------------------------------------------------

export type MatchOptions = { escalated?: ReadonlySet<string> };

/** Does the item pass every filter: all sure terms, and the window of every non-escalated maybe date? */
export function passes(p: Prepared, terms: Term[], pl: PreparedLibrary, opts: MatchOptions = {}): boolean {
  for (const term of terms) {
    if (term.certainty === "sure") {
      if (!matchesTerm(p, term, pl)) return false;
    } else if (term.facet === "when" && !opts.escalated?.has(term.id)) {
      if (!term.values.some((v) => isWhen(v) && inMaybeWindow(p, v))) return false;
    }
  }
  return true;
}

export function candidates(terms: Term[], pl: PreparedLibrary, opts: MatchOptions = {}): Prepared[] {
  return pl.items.filter((p) => passes(p, terms, pl, opts));
}

/** The score an item earns from the maybe terms (§8.7). Alternatives take their best value. */
export function score(p: Prepared, terms: Term[], pl: PreparedLibrary, opts: MatchOptions = {}): number {
  let total = 0;
  for (const term of terms) {
    if (term.certainty !== "maybe") continue;
    const it = p.item;
    switch (term.facet) {
      case "when":
        total += Math.max(0, ...term.values.filter(isWhen).map((v) => maybeWhenScore(p, v, !!opts.escalated?.has(term.id))));
        break;
      case "who":
      case "event":
        total += matchesTerm(p, term, pl) ? 3 : 0;
        break;
      case "subEvent":
        total += matchesTerm(p, term, pl) ? 3 : it.subEvent ? 1.5 : 0;
        break;
      case "where":
      case "words":
        total += matchesTerm(p, term, pl) ? 2 : 0;
        break;
      case "what":
        total += term.values.filter((v) => matchesValue(p, term, v, pl)).length;
        break;
      case "kind":
        total += matchesTerm(p, term, pl) ? 1 : 0;
        break;
      default:
        break;
    }
  }
  return total;
}
