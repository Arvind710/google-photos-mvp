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
import { mergeAI, type AIResult } from "./ai";
import { PRE_HEDGES } from "../engine/parseLocal";

/** An AI reading of one exact text, taken when `edits` manual edits had been made (D17). */
export type AIParse = AIResult & { text: string; edits: number; model: string; ms: number };

export type Override = { term?: Term; removed?: true };
export type ComposeState = {
  rawText: string;
  overrides: Record<string, Override>;
  added: Term[];
  escalated: string[];
  /** the AI's reading of the text, if one arrived in time and is still fresh (spec §8.5, D17) */
  ai?: AIParse;
  /** manual chip edits so far: an AI answer requested before the latest edit is dropped */
  edits?: number;
};

export const EMPTY_COMPOSE: ComposeState = { rawText: "", overrides: {}, added: [], escalated: [] };

export type Derived = Query & {
  /** the final chips, in typed order, then added ones */
  terms: Term[];
  /** each typed chip as shown (overrides applied) and where its words sit in rawText */
  typed: { term: Term; start: number; end: number }[];
  escalated: Set<string>;
  hasText: boolean;
  /** typed chips the user removed or replaced since: where their words sit, and what now stands there (null = removed) */
  edited: { start: number; end: number; text: string | null }[];
};

/** How the text reads before any chip edit: the local parse, plus the AI's reading of exactly this text. */
function read(state: ComposeState, pl: PreparedLibrary): Query {
  const local = resolveQuery(state.rawText, pl);
  return state.ai && state.ai.text.trim() === state.rawText.trim() ? mergeAI(local, state.ai, state.rawText) : local;
}

export function derive(state: ComposeState, pl: PreparedLibrary): Derived {
  const q = read(state, pl);
  const typed: Derived["typed"] = [];
  const edited: Derived["edited"] = [];
  q.terms.forEach((t, i) => {
    const o = state.overrides[t.id];
    const { start, end } = q.spans[i];
    if (o?.removed) return void edited.push({ start, end, text: null });
    if (o?.term && o.term.id !== t.id) edited.push({ start, end, text: o.term.label });
    typed.push({ term: o?.term ?? t, start, end });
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
    edited,
  };
}

const HEDGE = `(?:${[...PRE_HEDGES, "i think"].join("|")})`;

/**
 * The stretch of text a typed chip stands for: its own words, plus a hedge
 * that made it a maybe ("maybe 2022", "2022 maybe", "2022?", "~2022"), so
 * cutting it can't hand the hedge to the next word.
 */
function chipStretch(text: string, start: number, end: number, hedged: boolean): [number, number] {
  if (!hedged) return [start, end];
  const before = new RegExp(`(?:^|\\s)(${HEDGE}\\s+|~)$`, "i").exec(text.slice(0, start));
  const after = new RegExp(`^(\\s*\\?|\\s+${HEDGE}\\s*$)`, "i").exec(text.slice(end));
  return [before ? start - before[1].length : start, after ? end + after[1].length : end];
}

/**
 * What the person has entered now, as words (the Ask title, edgecase §10A.4):
 * the typed text with replaced chips' new labels put in, then details added by
 * hints, More or check.
 */
export function enteredText(state: ComposeState, d: Derived): string {
  let text = state.rawText;
  for (const e of [...d.edited].sort((a, b) => b.start - a.start)) text = text.slice(0, e.start) + (e.text ?? "") + text.slice(e.end);
  const added = state.added.filter((t) => d.terms.some((x) => x.id === t.id)).map((t) => t.label);
  return [text.replace(/\s+/g, " ").trim(), ...added].filter(Boolean).join(" ");
}

// ---- Actions ------------------------------------------------------------------------------

const isTyped = (state: ComposeState, pl: PreparedLibrary, id: string) => {
  const { typed } = derive({ ...state, overrides: {} }, pl);
  return typed.some((t) => t.term.id === id);
};

/** Change one chip (whether typed or added) by id. Counts as a manual edit (the AI freshness guard). */
export function updateTerm(state: ComposeState, pl: PreparedLibrary, id: string, next: Term | null): ComposeState {
  const edits = (state.edits ?? 0) + 1;
  if (isTyped(state, pl, id)) {
    const overrides = { ...state.overrides, [id]: next ? { term: next } : { removed: true as const } };
    return { ...state, overrides, edits };
  }
  const added = next ? state.added.map((t) => (t.id === id ? next : t)) : state.added.filter((t) => t.id !== id);
  return { ...state, added, edits };
}

export function setText(state: ComposeState, rawText: string): ComposeState {
  return { ...state, rawText };
}

export function setCertainty(state: ComposeState, pl: PreparedLibrary, term: Term, certainty: Term["certainty"]): ComposeState {
  return updateTerm(state, pl, term.id, { ...term, certainty });
}

/**
 * Removing a chip (edgecase §10B). A typed chip's words, and a hedge that
 * pointed at it, are cut from the text: nothing hidden stays behind, so the
 * same word typed again is simply a new chip, and removing it again works. An
 * AI reading of the text follows the cut (minus that detail), so the other
 * chips stay as they were. An added chip (hint, More, check) is dropped.
 */
export function removeTerm(state: ComposeState, pl: PreparedLibrary, term: Term): ComposeState {
  const q = read(state, pl);
  // A typed chip, or one Check your guess replaced (its override carries the new id).
  const i = q.terms.findIndex((t) => t.id === term.id || state.overrides[t.id]?.term?.id === term.id);
  if (i < 0 || state.overrides[term.id]?.removed) return updateTerm(state, pl, term.id, null);
  const [from, to] = chipStretch(state.rawText, q.spans[i].start, q.spans[i].end, q.terms[i].certainty === "maybe");
  let rawText = (state.rawText.slice(0, from) + " " + state.rawText.slice(to)).replace(/\s+/g, " ").trimStart();
  if (!state.rawText.endsWith(" ")) rawText = rawText.trimEnd();
  if (!rawText.trim()) rawText = "";
  const cutId = q.terms[i].id;
  const { [cutId]: _gone, ...overrides } = state.overrides; // eslint-disable-line @typescript-eslint/no-unused-vars
  const ai = state.ai && state.ai.text.trim() === state.rawText.trim() ? { ...state.ai, text: rawText, terms: state.ai.terms.filter((t) => t.id !== cutId) } : state.ai;
  return {
    ...state,
    rawText,
    overrides,
    ai,
    escalated: state.escalated.filter((id) => id !== term.id && id !== cutId),
    edits: (state.edits ?? 0) + 1,
  };
}

/** A hint or More row: a chip already present as MAYBE is promoted to sure, never duplicated (edgecase §5). */
export function addTerm(state: ComposeState, pl: PreparedLibrary, term: Term): ComposeState {
  const current = derive(state, pl).terms.find((t) => t.id === term.id);
  if (current) return current.certainty === term.certainty ? state : updateTerm(state, pl, term.id, { ...current, certainty: term.certainty });
  return { ...state, added: [...state.added, term], edits: (state.edits ?? 0) + 1 };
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
