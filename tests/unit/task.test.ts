import { describe, expect, it } from "vitest";
import { additions, schedule, SET_X, SET_Y, type TaskId } from "@/lib/task/schedule";
import { attempts, type LogEvent } from "@/lib/task/metrics";
import { stepsFor } from "@/components/task/TaskRunner";

/** evals.md §8.1: the schedule, for every participant number. */
describe("schedule (spec §12.2)", () => {
  it("g = p mod 4 picks the version and set of each block", () => {
    const row = (p: number) => schedule(p).blocks.map((b) => `${b.condition}${b.set}`).join(" ");
    expect(row(1)).toBe("AX BY");
    expect(row(2)).toBe("BX AY");
    expect(row(3)).toBe("AY BX");
    expect(row(4)).toBe("BY AX");
  });

  it("for every p in 1–99: P0 first, C1 last, 3 core tasks per version, complementary sets, rotation by p mod 3", () => {
    for (let p = 1; p <= 99; p++) {
      const [b1, b2] = schedule(p).blocks;
      expect(b1.tasks[0]).toBe("P0");
      expect(b2.tasks[b2.tasks.length - 1]).toBe("C1");
      const core1 = b1.tasks.slice(1);
      const core2 = b2.tasks.slice(0, -1);
      expect(core1).toHaveLength(3);
      expect(core2).toHaveLength(3);
      expect(b1.condition).not.toBe(b2.condition);
      expect(new Set([...core1, ...core2])).toEqual(new Set([...SET_X, ...SET_Y]));
      const set = b1.set === "X" ? SET_X : SET_Y;
      const k = p % 3;
      expect(core1).toEqual([...set.slice(k), ...set.slice(0, k)]);
    }
  });

  it("is balanced across p = 1–8: every core task appears equally often in each version", () => {
    const counts = new Map<string, number>();
    for (let p = 1; p <= 8; p++) {
      for (const b of schedule(p).blocks) for (const t of b.tasks) if (t !== "P0" && t !== "C1") counts.set(`${t}:${b.condition}`, (counts.get(`${t}:${b.condition}`) ?? 0) + 1);
    }
    for (const t of [...SET_X, ...SET_Y]) expect([counts.get(`${t}:A`), counts.get(`${t}:B`)]).toEqual([4, 4]);
  });

  it("rejects numbers outside 1–99", () => {
    for (const p of [0, 100, -1, 2.5, NaN]) expect(() => schedule(p)).toThrow();
  });

  it("distraction sums are seeded, two-digit and differ between tasks", () => {
    const a = additions(7, "T1");
    expect(additions(7, "T1")).toEqual(a);
    expect(a.flat().every((n) => n >= 10 && n <= 99)).toBe(true);
    expect(additions(7, "T2")).not.toEqual(a);
  });

  it("the tutorial comes once, before the first Pinpoint block", () => {
    const kinds = (p: number) => stepsFor(schedule(p)).map((s) => (s.kind === "block" ? `block${s.block}${s.condition}` : s.kind === "task" ? s.taskId : s.kind));
    expect(kinds(1).join(" ")).toBe("consent intro tour block1A P0 T2 T5 T1 seq block2B tutorial T4 T6 T3 C1 seq final thanks");
    expect(kinds(2).join(" ")).toBe("consent intro tour block1B tutorial P0 T5 T1 T2 seq block2A T6 T3 T4 C1 seq final thanks");
  });
});

/** evals.md §8.3–8.4: metrics recomputed from raw events, and the self-check. */
describe("attempt metrics", () => {
  const ev = (t: number, type: string, data: Record<string, unknown> = {}): LogEvent => ({ t, type, data });
  const end = (t: number, data: Record<string, unknown>) =>
    ev(t, "task_end", { taskId: "T1", condition: "B", outcome: "found", timeMs: 0, resultScreens: 0, firstTargetRank: null, firstScreenSuccess: false, wrongPicks: 0, msToFirstResults: null, ...data });

  it("uses the FIRST results screen, counts screens and wrong picks, and agrees with what was emitted", () => {
    const log = [
      ev(0, "task_start", { taskId: "T1", condition: "B", block: 2, index: 1 }),
      ev(9000, "search_started", { taskId: "T1" }),
      ev(15000, "results_shown", { isFirst: true, query: "cake", N: 43, targetRank: 37, targetVisibleOnFirstScreen: false }),
      ev(18000, "hints_shown", { chips: [], N: 43 }),
      ev(20000, "hint_tapped", { facet: "event", label: "Aarav's birthday", countBefore: 43, countAfter: 15 }),
      ev(20500, "results_shown", { isFirst: false, query: "cake", N: 15, targetRank: 15, targetVisibleOnFirstScreen: true }),
      ev(24000, "pick", { itemId: "p0001", correct: false }),
      ev(30000, "pick", { itemId: "p0100", correct: true }),
      end(30000, { timeMs: 21000, resultScreens: 2, firstTargetRank: 37, firstScreenSuccess: false, wrongPicks: 1, msToFirstResults: 6000 }),
    ];
    const [a] = attempts(log);
    expect(a).toMatchObject({ taskId: "T1", block: 2, outcome: "found", timeMs: 21000, resultScreens: 2, firstTargetRank: 37, firstScreenSuccess: false, firstRankSuccess: false, wrongPicks: 1, msToFirstResults: 6000, firstQuery: "cake", tooBroadSeen: true, hintUsed: true });
    expect(a.mismatches).toEqual([]);
  });

  it("first-screen success and rank ≤ 24 are separate measures (DECISIONS P6)", () => {
    const log = [
      ev(0, "task_start", { taskId: "T1", condition: "A", block: 1, index: 1 }),
      ev(0, "search_started"),
      ev(5000, "results_shown", { isFirst: true, query: "birthday cake 2020", N: 20, targetRank: 20, targetVisibleOnFirstScreen: false }),
      end(8000, { condition: "A", outcome: "gave_up", timeMs: 8000, resultScreens: 1, firstTargetRank: 20, firstScreenSuccess: false, msToFirstResults: 5000 }),
    ];
    const [a] = attempts(log);
    expect([a.firstScreenSuccess, a.firstRankSuccess]).toEqual([false, true]);
  });

  it("giving up before any results: rank null, not a success, no time to first results (edgecase §12)", () => {
    const log = [ev(0, "task_start", { taskId: "T2", condition: "A", block: 1, index: 2 }), ev(100, "search_started"), end(40100, { taskId: "T2", condition: "A", outcome: "gave_up", timeMs: 40000 })];
    const [a] = attempts(log);
    expect([a.firstTargetRank, a.firstScreenSuccess, a.msToFirstResults, a.resultScreens]).toEqual([null, false, null, 0]);
    expect(a.mismatches).toEqual([]);
  });

  it("a resumed attempt counts once, from the restart (D20)", () => {
    const log = [
      ev(0, "task_start", { taskId: "T3", condition: "B", block: 1, index: 2 }),
      ev(1000, "search_started"),
      ev(3000, "results_shown", { isFirst: true, query: "ac", N: 2, targetRank: 1, targetVisibleOnFirstScreen: true }),
      ev(50000, "task_restarted", { taskId: "T3" }),
      ev(60000, "search_started"),
      ev(70000, "results_shown", { isFirst: true, query: "ac repair bill march", N: 1, targetRank: null, targetVisibleOnFirstScreen: false }),
      end(90000, { taskId: "T3", outcome: "found", timeMs: 30000, resultScreens: 1, firstTargetRank: null, msToFirstResults: 10000 }),
    ];
    const all = attempts(log);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ restarts: 1, firstQuery: "ac repair bill march", resultScreens: 1, msToFirstResults: 10000 });
    expect(all[0].mismatches).toEqual([]);
  });

  it("flags an emitted value that the events don't support", () => {
    const log = [ev(0, "task_start", { taskId: "T1", condition: "B", block: 1, index: 1 }), ev(0, "search_started"), end(1000, { timeMs: 1000, wrongPicks: 2 })];
    expect(attempts(log)[0].mismatches).toEqual(["wrongPicks"]);
  });

  it("maybe use counts a chip, check or rescue change to maybe", () => {
    const base = [ev(0, "task_start", { taskId: "T2" as TaskId, condition: "B", block: 1, index: 1 }), ev(0, "search_started")];
    const withEv = (e: LogEvent) => attempts([...base, e, end(10, { taskId: "T2", timeMs: 10 })])[0].maybeUsed;
    expect(withEv(ev(5, "rescue_action", { action: "maybe" }))).toBe(true);
    expect(withEv(ev(5, "check_used", { action: "maybe" }))).toBe(true);
    expect(withEv(ev(5, "chip_changed", { to: "maybe" }))).toBe(true);
    expect(withEv(ev(5, "chip_changed", { to: "removed" }))).toBe(false);
  });
});
