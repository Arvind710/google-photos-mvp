/**
 * validate-tasks — spec §16.2 plus evals.md §5.2–5.4. Runs in `npm run build`:
 * a library that stops producing a task's designed failure can't deploy.
 *
 * For every task in data/tasks.json, headlessly, through the same engine and
 * compose model the app uses:
 *   1. each failingQuery, in Today's search → the target is NOT on the first screen
 *   2. each successQuery (P0, C1)         → the target IS on the first screen
 *   3. the pinpointPath, tap by tap       → every hint / sibling / More row /
 *      rescue action it names EXISTS at that step, and the target ends up on
 *      the first screen
 * "On the first screen" is D26's definition, modelled by lib/results.ts: the
 * tiles at least half visible at 402×874 in that version's layout (D31).
 *   4. guardrail (A5): P0's and C1's success queries in Pinpoint show the
 *      count only — FITS, no check row, no hints ("no extra effort")
 *   5. reachability: from EVERY failing query, some sequence of ≤ 2 actions
 *      that Pinpoint actually offers puts the target on the first screen
 * Prints a table; exits non-zero on any failure. On failure, apply spec §6.5:
 * add look-alikes dated after the target. Never edit a target or a task.
 */
import { readFileSync } from "node:fs";
import { prepareLibrary } from "../lib/engine/index";
import { runSearch, targetRank, resolveQuery } from "../lib/engine/search";
import { hintTerm, moreRows, MORE_TABS } from "../lib/engine/hints";
import { EMPTY_COMPOSE, addTerm, derive, replaceTerm, rescueAction, setCertainty, setText, type ComposeState } from "../lib/parse/compose";
import { LAYOUT, firstScreenIds, sectionsFor } from "../lib/results";
import type { Item, Library, SearchState, Task } from "../lib/engine/types";

const lib = JSON.parse(readFileSync("data/library.json", "utf8")) as Library;
const tasks = JSON.parse(readFileSync("data/tasks.json", "utf8")) as Task[];
const pl = prepareLibrary(lib);

type Row = { task: string; what: string; N: number; rank: number | null; ok: boolean; note?: string };
const rows: Row[] = [];
const show = (r: number | null) => (r === null ? "—" : String(r));

/** Is the target on the first screen (D26)? Today's layout, or Pinpoint's (one grid when it fits, D31). */
function seen(results: Item[], shotId: string, pinpoint: { state: SearchState } | null): boolean {
  const target = results.find((it) => it.shotId === shotId);
  if (!target) return false;
  const sections = sectionsFor(results, pinpoint?.state === "FITS");
  return firstScreenIds(sections, pinpoint ? LAYOUT.pinpoint : LAYOUT.today).has(target.id);
}

function evaluate(state: ComposeState) {
  const d = derive(state, pl);
  const result = runSearch(d.terms, pl, { pinpoint: true, hasText: d.hasText, escalated: d.escalated });
  return { d, result };
}

function todayRank(query: string, shotId: string) {
  const q = resolveQuery(query, pl);
  const r = runSearch(q.terms, pl, { hasText: true });
  return { N: r.N, rank: targetRank(r.results, shotId), seen: seen(r.results, shotId, null) };
}

// ---- 3. A path, tap by tap ------------------------------------------------------------------

function replay(task: Task): Row {
  let state = EMPTY_COMPOSE;
  for (const step of task.pinpointPath) {
    const { d, result } = evaluate(state);
    const fail = (note: string): Row => ({ task: task.id, what: "Pinpoint path", N: result.N, rank: null, ok: false, note });
    switch (step.type) {
      case "type":
        state = setText(state, step.text);
        break;
      case "tapHint": {
        const hint = result.hints?.shown.find((h) => h.label === step.label);
        if (!hint) return fail(`no hint "${step.label}" (shown: ${result.hints?.shown.map((h) => h.label).join(", ") ?? "none"})`);
        state = addTerm(state, pl, hintTerm(hint));
        break;
      }
      case "moreAdd": {
        const tab = step.facet === "event" || step.facet === "subEvent" ? "when" : step.facet;
        const rowsForTab = moreRows(result.results.map((it) => pl.items.find((p) => p.item.id === it.id)!), d.terms, pl)[tab as keyof ReturnType<typeof moreRows>];
        const row = rowsForTab?.find((r) => r.label === step.label);
        if (!row) return fail(`no More row "${step.label}" in ${tab}`);
        state = addTerm(state, pl, hintTerm(row, "more"));
        break;
      }
      case "check": {
        const sib = result.check?.siblings.find((s) => s.label === step.label);
        if (!sib || !result.check) return fail(`no check sibling "${step.label}"`);
        state = replaceTerm(state, pl, result.check.term, sib.term);
        break;
      }
      case "checkMaybe":
        if (!result.check) return fail("no check row");
        state = setCertainty(state, pl, result.check.term, "maybe");
        break;
      case "rescue": {
        const r = result.rescue;
        if (!r || r.kind !== "culprit" || !r.actions.includes(step.action)) return fail(`no rescue action "${step.action}"`);
        state = rescueAction(state, pl, r.term, step.action);
        break;
      }
      case "submit":
        break;
    }
  }
  const { result } = evaluate(state);
  const rank = targetRank(result.results, task.targetShotId);
  const path = task.pinpointPath.map((s) => (s.type === "type" ? `"${s.text}"` : s.type === "submit" ? "" : `${s.type}${"label" in s ? ` ${s.label}` : "action" in s ? ` ${s.action}` : ""}`)).filter(Boolean).join(" → ");
  return { task: task.id, what: `Pinpoint: ${path}`, N: result.N, rank, ok: seen(result.results, task.targetShotId, result) };
}

// ---- 5. Reachability: every offered action, up to 2 deep ------------------------------------------

function offeredMoves(state: ComposeState): ComposeState[] {
  const { d, result } = evaluate(state);
  const moves: ComposeState[] = [];
  for (const h of result.hints?.shown ?? []) moves.push(addTerm(state, pl, hintTerm(h)));
  if (result.check) {
    for (const s of result.check.siblings) moves.push(replaceTerm(state, pl, result.check.term, s.term));
    moves.push(setCertainty(state, pl, result.check.term, "maybe"));
  }
  const r = result.rescue;
  if (r?.kind === "culprit") for (const a of r.actions) moves.push(rescueAction(state, pl, r.term, a));
  if (r?.kind === "single") for (const s of r.suggestions) moves.push(replaceTerm(state, pl, r.term, s.term));
  if (result.N > 0) {
    const C = result.results.map((it) => pl.items.find((p) => p.item.id === it.id)!);
    const tabs = moreRows(C, d.terms, pl);
    for (const tab of MORE_TABS) for (const row of tabs[tab]) moves.push(addTerm(state, pl, hintTerm(row, "more")));
  }
  return moves;
}

function reachable(query: string, shotId: string, depth = 2): number | null {
  let frontier: ComposeState[] = [setText(EMPTY_COMPOSE, query)];
  for (let level = 1; level <= depth; level++) {
    const next: ComposeState[] = [];
    for (const state of frontier) {
      for (const move of offeredMoves(state)) {
        const { result } = evaluate(move);
        if (seen(result.results, shotId, result)) return level;
        next.push(move);
      }
    }
    frontier = next;
  }
  return null;
}

// ---- Run ------------------------------------------------------------------------------------

const started = performance.now();
for (const task of tasks) {
  for (const q of task.failingQueries) {
    const { N, rank, seen: onScreen } = todayRank(q, task.targetShotId);
    rows.push({ task: task.id, what: `Today: "${q}" must fail`, N, rank, ok: !onScreen });
  }
  for (const q of task.successQueries ?? []) {
    const { N, rank, seen: onScreen } = todayRank(q, task.targetShotId);
    rows.push({ task: task.id, what: `Today: "${q}" must succeed`, N, rank, ok: onScreen });
    // Guardrail: in Pinpoint the same easy search adds nothing but the count.
    const { result } = evaluate(setText(EMPTY_COMPOSE, q));
    const quiet = result.state === "FITS" && !result.check && !result.hints;
    rows.push({ task: task.id, what: `Pinpoint: "${q}" stays quiet`, N: result.N, rank: targetRank(result.results, task.targetShotId), ok: quiet, note: quiet ? undefined : `state ${result.state}, check ${!!result.check}` });
  }
  rows.push(replay(task));
  for (const q of task.failingQueries) {
    const steps = reachable(q, task.targetShotId);
    rows.push({ task: task.id, what: `Reachable from "${q}" in ≤ 2 taps`, N: 0, rank: steps, ok: steps !== null, note: steps ? `${steps} tap${steps > 1 ? "s" : ""}` : "not reachable" });
  }
}

const w = Math.max(...rows.map((r) => r.what.length));
console.log(`${"task".padEnd(5)}${"check (target on the first screen at 402×874, D26)".padEnd(w + 2)}${"N".padStart(4)}  ${"rank".padStart(5)}  result`);
for (const r of rows) {
  const n = r.what.startsWith("Reachable") ? "" : String(r.N);
  const rank = r.what.startsWith("Reachable") ? "" : show(r.rank);
  console.log(`${r.task.padEnd(5)}${r.what.padEnd(w + 2)}${n.padStart(4)}  ${rank.padStart(5)}  ${r.ok ? "✓" : "✗"}${r.note ? `  ${r.note}` : ""}`);
}
const failed = rows.filter((r) => !r.ok);
console.log(`\n${failed.length ? "✗" : "✓"} validate-tasks: ${rows.length - failed.length}/${rows.length} checks passed in ${((performance.now() - started) / 1000).toFixed(1)} s`);
if (failed.length) process.exit(1);
