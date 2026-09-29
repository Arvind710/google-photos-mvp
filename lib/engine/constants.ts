/**
 * Every number the engine uses, in one place. Each is the spec's
 * (`Docs/10_pinpoint_prototype_spec.md`) unless marked with a DECISIONS.md id.
 * Change one only with a logged reason (spec §0).
 */
import type { Facet } from "./types";

/** The persona's "today" (spec §6.1). Never the device clock (edgecase.md E7). */
export const DEMO_TODAY = "2025-07-01";
export const DEMO_TZ = "Asia/Kolkata";

/** Seed for anything random at build time or in task mode (spec §20). */
export const SEED = 20260929;

/** One screen: 4 columns × 6 rows at 390×844 (spec glossary). */
export const ONE_SCREEN = 24;

/** Hint facet weights (spec §9.4). */
export const HINT_WEIGHT: Record<Exclude<Facet, "text">, number> = {
  who: 1.0,
  event: 1.0,
  subEvent: 0.9,
  where: 0.9,
  words: 0.9,
  what: 0.7,
  kind: 0.6,
  when: 0.5,
};
export const HINT_FIT_BONUS = 1.5;          // c <= ONE_SCREEN
export const HINT_MAX = 4;
export const HINT_MAX_PER_FACET = 2;
export const WORDS_MIN_TEXT_SHARE = 0.3;    // Words facet only if >= 30% of C has text
export const MORE_MAX_ROWS = 60;

/** De-duplication priority for hints that give an identical set (spec §9.4). */
export const HINT_DEDUPE_PRIORITY: Facet[] = ["who", "event", "subEvent", "where", "words", "what", "kind", "when"];

/** Rescue culprit priority (spec §9.7). */
export const RESCUE_PRIORITY: Record<Facet, number> = {
  when: 4,
  subEvent: 3,
  event: 3,
  where: 2,
  what: 1.5,
  words: 1,
  kind: 1,
  text: 1,
  who: 0.5,
};
export const RESCUE_ALL_SHARE = 1.0;        // "— all from {Mon YYYY}"
export const RESCUE_MOSTLY_SHARE = 0.6;     // "— mostly from {Mon YYYY}"
export const SUGGEST_MIN_SIMILARITY = 0.6;  // single-term suggestions (normalised Levenshtein)

/** Check-your-guess (spec §9.6). */
export const CHECK_MAX_SIBLINGS = 3;

/** Debounces, ms (spec §8.5, §9.1, §9.2, §9.9, §13.2). */
export const DEBOUNCE_STATE_MS = 150;
export const DEBOUNCE_RESULTS_MS = 200;
export const CHIP_PAUSE_MS = 700;
export const AI_DEBOUNCE_MS = 700;
export const AI_SUBMIT_WAIT_MS = 1500;
export const AI_TIMEOUT_MS = 2500;
export const AI_MAX_CHARS = 200;
export const AI_RATE_PER_MIN = 60;          // D17 (spec: 30)
export const LOG_TERMS_DEBOUNCE_MS = 500;
export const UNDO_MS = 5000;

/** Task mode (spec §12.3). */
export const MEMORY_MOMENT_MS = 5000;
export const DISTRACTION_CAP_MS = 20000;
export const TASK_LIMIT_MS = 180000;
export const GIVE_UP_AFTER_MS = 30000;
export const TOUR_MIN_MS = 30000;
