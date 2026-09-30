/**
 * The compose model (edgecase.md D13): chips are a RENDERING of a re-parse of
 * everything typed, never a one-way conversion. Typing "rohan " shows a person
 * chip; typing "wedding" after it turns that chip into "Rohan's wedding".
 *
 * State is only what the user did:
 *   rawText    everything typed
 *   overrides  edits to typed chips, keyed by the chip's identity (facet+values).
 *              If a re-parse changes a chip's identity, its override no longer
 *              applies: the user edited a different detail (edgecase §3.1).
 *   added      chips from hints, More details, check or rescue suggestions
 *   escalated  date chips Rescue told to "show the closest in time"
 * The terms are always derived. Shared by the Pinpoint UI and validate-tasks,
 * so the validator replays exactly what a tap does.
 */
import { resolveQuery, type Query } from "../engine/search";
import { applyRescue, type RescueAction } from "../engine/rescue";
import type { PreparedLibrary } from "../engine/index";
import type { Term } from "../engine/types";

export type Override = { term?: Term; removed?: true };
export type ComposeState = {
  rawText: string;
  overrides: Record<string, Override>;
  added: Term[];
  escalated: string[];
};

export const EMPTY_COMPOSE: ComposeState = { rawText: "", overrides: {}, added: [], escalated: [] };

export type Derived = Query & {
  /** the final chips, in typed order, then added ones */
  terms: Term[];
  /** each typed chip as shown (overrides applied) and where its words sit in rawText */
  typed: { term: Term; start: number; end: number }[];
  escalated: Set<string>;
  hasText: boolean;
};

export function derive(state: ComposeState, pl: PreparedLibrary): Derived {
  const q = resolveQuery(state.rawText, pl);
  const typed: Derived["typed"] = [];
  q.terms.forEach((t, i) => {
    const o = state.overrides[t.id];
    if (o?.removed) return;
    typed.push({ term: o?.term ?? t, start: q.spans[i].start, end: q.spans[i].end });
  });
  const terms = typed.map((t) => t.term);
  for (const t of state.added) if (!terms.some((x) => x.id === t.id)) terms.push(t);
  const live = new Set(terms.map((t) => t.id));
  return {
    ...q,
    terms,
    typed,
    escalated: new Set(state.escalated.filter((id) => live.has(id))),
    hasText: state.rawText.trim().length > 0,
  };
}

// ---- Actions ------------------------------------------------------------------------------

const isTyped = (state: ComposeState, pl: PreparedLibrary, id: string) =>
  resolveQuery(state.rawText, pl).terms.some((t) => t.id === id);

/** Change one chip (whether typed or added) by id. */
export function updateTerm(state: ComposeState, pl: PreparedLibrary, id: string, next: Term | null): ComposeState {
  if (isTyped(state, pl, id)) {
    const overrides = { ...state.overrides, [id]: next ? { term: next } : { removed: true as const } };
    return { ...state, overrides };
  }
  const added = next ? state.added.map((t) => (t.id === id ? next : t)) : state.added.filter((t) => t.id !== id);
  return { ...state, added };
}

export function setText(state: ComposeState, rawText: string): ComposeState {
  return { ...state, rawText };
}

export function setCertainty(state: ComposeState, pl: PreparedLibrary, term: Term, certainty: Term["certainty"]): ComposeState {
  return updateTerm(state, pl, term.id, { ...term, certainty });
}

export function removeTerm(state: ComposeState, pl: PreparedLibrary, term: Term): ComposeState {
  return updateTerm(state, pl, term.id, null);
}

/** A hint or More row: a chip already present as MAYBE is promoted to sure, never duplicated (edgecase §5). */
export function addTerm(state: ComposeState, pl: PreparedLibrary, term: Term): ComposeState {
  const current = derive(state, pl).terms.find((t) => t.id === term.id);
  if (current) return current.certainty === term.certainty ? state : updateTerm(state, pl, term.id, { ...current, certainty: term.certainty });
  return { ...state, added: [...state.added, term] };
}

/** A check sibling or a rescue suggestion replaces a chip's value. */
export function replaceTerm(state: ComposeState, pl: PreparedLibrary, from: Term, to: Term): ComposeState {
  return updateTerm(state, pl, from.id, to);
}

/** A rescue action, including the automatic escalation of spec §9.7.6. */
export function rescueAction(state: ComposeState, pl: PreparedLibrary, culprit: Term, action: RescueAction): ComposeState {
  const d = derive(state, pl);
  const after = applyRescue(d.terms, d.escalated, culprit, action, pl);
  let next = state;
  if (action === "remove") next = removeTerm(next, pl, culprit);
  if (action === "maybe") next = updateTerm(next, pl, culprit.id, after.terms.find((t) => t.id === culprit.id)!);
  const escalated = [...new Set([...next.escalated, ...[...after.escalated].filter((id) => id === culprit.id)])];
  return { ...next, escalated };
}
