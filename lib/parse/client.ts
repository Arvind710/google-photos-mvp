"use client";

/**
 * The client half of the AI parser (spec §8.5, architecture §8.1, D17).
 *
 * - Asks only when the local parse left a word over or the text is long
 *   (shouldAskAI), 700 ms after the last keystroke.
 * - The answer is merged only if it read exactly the current text and no chip
 *   was edited since (the store's mergeAI checks).
 * - Submit waits at most 1,500 ms for a call in flight, in BOTH versions, and
 *   anything that arrives after submit is dropped: results never reshuffle
 *   under the person's thumb (edgecase §3.4).
 * - Every failure is silent: the local parse simply stands.
 */
import { AI_DEBOUNCE_MS, AI_SUBMIT_WAIT_MS } from "@/lib/engine/constants";
import { tokenize } from "@/lib/engine/normalise";
import { resolveQuery } from "@/lib/engine/search";
import { STOPWORDS } from "@/lib/engine/lexicon";
import { pl } from "@/lib/library";
import { shouldAskAI, type AIResult } from "./ai";

export type ParserStatus = { status: "local" | "ai" | "failed" | "off"; model?: string; ms?: number };

let generation = 0;
let pending: Promise<void> | null = null;
export let lastStatus: ParserStatus = { status: "local" };
const answers = new Map<string, (AIResult & { model: string; ms: number }) | null>();
/** Texts already shown as results: their reading is settled, and no later answer may change it. */
const closed = new Set<string>();

export function needsAI(text: string): boolean {
  if (!text.trim()) return false;
  const content = tokenize(text).filter((t) => t.text !== "?" && t.text !== "~" && !STOPWORDS.has(t.text)).length;
  return shouldAskAI(resolveQuery(text, pl), content);
}

type Answer = (AIResult & { model: string; ms: number }) | null;
const inflight = new Map<string, Promise<Answer>>();

/** Ask for one text (once, however often it's asked); `onAnswer` runs only if nothing was submitted in the meantime. */
export function askAI(raw: string, onAnswer: (a: AIResult & { model: string; ms: number }) => void) {
  const text = raw.trim(); // "cake " and "cake" are the same question
  if (closed.has(text)) return;
  const gen = generation;
  const deliver = (a: Answer) => {
    if (gen !== generation) return; // arrived after submit: dropped (D17)
    if (a) onAnswer(a);
  };
  if (answers.has(text)) return deliver(answers.get(text)!);
  let p = inflight.get(text);
  if (!p) {
    p = fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) })
      .then((r) => (r.ok ? r.json() : { ok: false, reason: "error" }))
      .then((j): Answer => {
        lastStatus = j.ok ? { status: "ai", model: j.model, ms: j.ms } : { status: j.reason === "off" ? "off" : "failed" };
        answers.set(text, j.ok ? j : null);
        return j.ok ? j : null;
      })
      .catch((): Answer => {
        lastStatus = { status: "failed" };
        return null;
      })
      .finally(() => inflight.delete(text));
    inflight.set(text, p);
    const mine = p.then(() => undefined);
    pending = mine;
    mine.finally(() => {
      if (pending === mine) pending = null;
    });
  }
  p.then(deliver);
}

/**
 * Before showing results: if this text needs the AI and hasn't been asked yet,
 * ask now; wait ≤ 1,500 ms for the call in flight; then close the door on late
 * answers. The same in both versions, so interpretation stays equal (P4).
 */
export async function settleAI(raw: string, onAnswer: (a: AIResult & { model: string; ms: number }) => void): Promise<void> {
  const text = raw.trim();
  if (!pending && !answers.has(text) && needsAI(text)) askAI(text, onAnswer);
  if (pending) await Promise.race([pending, new Promise((r) => setTimeout(r, AI_SUBMIT_WAIT_MS))]);
  closed.add(text);
  generation++;
}

/**
 * A new, separate search (a task attempt): texts closed by an earlier search
 * may be read again, and any answer still in flight for that search is
 * dropped. Answers already cached are reused, so the same words get the same
 * reading in every attempt and in both versions (P4).
 */
export function reopenAI() {
  closed.clear();
  generation++;
}

export const AI_DEBOUNCE = AI_DEBOUNCE_MS;
