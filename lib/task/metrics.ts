/**
 * One task attempt's numbers, recomputed from the raw event log (spec §13–§14).
 * Pure: the dashboard runs it on session files, and the tests run it on the
 * synthetic participants. The runner computes the same numbers independently
 * at emit time (task_end); the dashboard compares the two and flags any
 * difference, which is the pipeline's self-check (architecture §12.4).
 *
 * First-search success (PM decision, 1 Oct, DECISIONS P6): the headline is
 * D26's rule, the target was visible on the first results screen, measured in
 * the tester's browser. The spec's original rule, the target ranked within the
 * first 24 results (§14.1), is kept beside it as a secondary measure.
 */
import { ONE_SCREEN } from "../engine/constants";
import type { Condition, TaskId } from "./schedule";

export type LogEvent = { t: number; type: string; data: Record<string, unknown> };

export type Outcome = "found" | "gave_up" | "timeout";

/** What task_end carries (spec §13.2), plus the secondary rank measure. */
export type TaskEndData = {
  taskId: TaskId;
  condition: Condition;
  outcome: Outcome;
  timeMs: number;
  resultScreens: number;
  firstTargetRank: number | null;
  firstScreenSuccess: boolean;
  wrongPicks: number;
  msToFirstResults: number | null;
};

export type Attempt = TaskEndData & {
  block: 1 | 2;
  /** Spec §14.1's original rule: rank ≤ 24 in the first search. */
  firstRankSuccess: boolean;
  firstQuery: string | null;
  /** The chips of the first search ("~" marks a maybe), as the person left them before showing results. */
  firstChips: string | null;
  /** Pinpoint diagnostics (spec §14.1); zero in Today's search. */
  tooBroadSeen: boolean;
  hintUsed: boolean;
  maybeUsed: boolean;
  rescueShown: number;
  rescueActions: number;
  checkShown: number;
  checkUsed: number;
  restarts: number;
  /** task_end as the runner emitted it, for the self-check. */
  emitted: TaskEndData | null;
  /** Fields where the emitted and recomputed values differ. */
  mismatches: string[];
};

export const rankSuccess = (rank: number | null) => rank !== null && rank <= ONE_SCREEN;

const CHECKED: (keyof TaskEndData)[] = ["outcome", "timeMs", "resultScreens", "firstTargetRank", "firstScreenSuccess", "wrongPicks", "msToFirstResults"];

type Open = {
  taskId: TaskId;
  condition: Condition;
  block: 1 | 2;
  searchAt: number | null;
  results: LogEvent[];
  picks: LogEvent[];
  events: LogEvent[];
  restarts: number;
};

/** Every completed attempt in a session's events, in order. A restarted attempt counts once (D20). */
export function attempts(events: LogEvent[]): Attempt[] {
  const out: Attempt[] = [];
  let open: Open | null = null;
  for (const e of events) {
    const d = e.data;
    if (e.type === "task_start") {
      open = { taskId: d.taskId as TaskId, condition: d.condition as Condition, block: d.block as 1 | 2, searchAt: null, results: [], picks: [], events: [], restarts: 0 };
      continue;
    }
    if (!open) continue;
    if (e.type === "task_restarted") {
      // Resume restarts the attempt at the memory moment: what came before doesn't count.
      open = { ...open, searchAt: null, results: [], picks: [], events: [], restarts: open.restarts + 1 };
      continue;
    }
    if (e.type === "search_started") open.searchAt = e.t;
    if (e.type === "results_shown") open.results.push(e);
    if (e.type === "pick") open.picks.push(e);
    open.events.push(e);
    if (e.type === "task_end") {
      out.push(finish(open, e));
      open = null;
    }
  }
  return out;
}

function finish(a: Open, end: LogEvent): Attempt {
  const first = a.results[0] ?? null;
  const start = a.searchAt ?? end.t;
  const firstTargetRank = first ? ((first.data.targetRank as number | null) ?? null) : null;
  const count = (type: string, when: (d: Record<string, unknown>) => boolean = () => true) => a.events.filter((e) => e.type === type && when(e.data)).length;
  const recomputed: TaskEndData = {
    taskId: a.taskId,
    condition: a.condition,
    outcome: end.data.outcome as Outcome,
    timeMs: end.t - start,
    resultScreens: a.results.length,
    firstTargetRank,
    firstScreenSuccess: first ? first.data.targetVisibleOnFirstScreen === true : false,
    wrongPicks: a.picks.filter((p) => p.data.correct === false).length,
    msToFirstResults: first ? first.t - start : null,
  };
  const emitted = end.data as unknown as TaskEndData;
  const mismatches = CHECKED.filter((k) => emitted[k] !== recomputed[k]);
  const maybeUsed =
    count("chip_changed", (d) => d.to === "maybe") +
      count("check_used", (d) => d.action === "maybe") +
      count("rescue_action", (d) => d.action === "maybe" || d.action === "closest") +
      count("more_added", (d) => d.certainty === "maybe") >
    0;
  return {
    ...recomputed,
    block: a.block,
    firstRankSuccess: rankSuccess(firstTargetRank),
    firstQuery: first ? String(first.data.query ?? "") : null,
    firstChips: first && Array.isArray(first.data.terms) ? (first.data.terms as { label: string; certainty: string }[]).map((t) => `${t.certainty === "maybe" ? "~" : ""}${t.label}`).join(" · ") : null,
    tooBroadSeen: count("hints_shown") > 0,
    hintUsed: count("hint_tapped") + count("more_added") > 0,
    maybeUsed,
    rescueShown: count("rescue_shown"),
    rescueActions: count("rescue_action"),
    checkShown: count("check_shown"),
    checkUsed: count("check_used"),
    restarts: a.restarts,
    emitted,
    mismatches,
  };
}
