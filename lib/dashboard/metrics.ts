/**
 * The dashboard's numbers (spec §14, evals §8.3–8.6), from session files only.
 * Pure: the page and the tests call the same functions.
 *
 * - Files are validated (zod); a bad file is listed with its reason and skipped.
 * - Sessions are de-duplicated by (participant, startedAt); the copy with more
 *   events wins (a later block-end or final save of the same session).
 * - Flags: the same participant number in two sessions, a session that never
 *   reached the end, and any attempt whose emitted task_end disagrees with the
 *   events (the self-check; the recomputed value is the one reported).
 * - Core metrics use T1–T6 only. P0 (practice) counts nowhere; C1 (control) is
 *   reported only as the guardrail (edgecase §13).
 * - A cell with n = 0 has no value ("—"), never 0%.
 */
import { z } from "zod";
import { attempts as attemptsOf, type Attempt, type LogEvent } from "../task/metrics";
import type { Condition, TaskId } from "../task/schedule";

const SessionFileSchema = z.object({
  meta: z.object({
    participant: z.number().int().min(1).max(99),
    group: z.number().int(),
    startedAt: z.string(),
    appVersion: z.string().optional(),
    libraryVersion: z.string().optional(),
    schedule: z.object({ blocks: z.array(z.object({ block: z.number(), condition: z.enum(["A", "B"]) })) }),
  }),
  events: z.array(z.object({ t: z.number(), type: z.string(), data: z.record(z.string(), z.unknown()) })),
});

export type SessionAttempt = Attempt & { participant: number; session: string };

export type Session = {
  key: string;
  participant: number;
  group: number;
  startedAt: string;
  files: string[];
  events: LogEvent[];
  /** Which version each block used, so "Version 1" can be read as a version. */
  blockCondition: Record<1 | 2, Condition>;
  attempts: SessionAttempt[];
  seq: { block: number; condition: Condition; score: number }[];
  preference: Condition | "none" | null;
  comment: string | null;
  complete: boolean;
  flags: string[];
};

export type Loaded = { sessions: Session[]; errors: { file: string; reason: string }[] };

export function loadSessions(files: { name: string; text: string }[]): Loaded {
  const errors: Loaded["errors"] = [];
  const byKey = new Map<string, Session>();
  for (const f of files) {
    let json: unknown;
    try {
      json = JSON.parse(f.text);
    } catch {
      errors.push({ file: f.name, reason: "not JSON" });
      continue;
    }
    const parsed = SessionFileSchema.safeParse(json);
    if (!parsed.success) {
      errors.push({ file: f.name, reason: `not a session file (${parsed.error.issues[0]?.path.join(".") || "shape"})` });
      continue;
    }
    const { meta, events } = parsed.data;
    const key = `${meta.participant}|${meta.startedAt}`;
    const known = byKey.get(key);
    if (known && known.events.length >= events.length) {
      known.files.push(f.name);
      continue;
    }
    byKey.set(key, toSession(key, meta, events as LogEvent[], [...(known?.files ?? []), f.name]));
  }
  const sessions = [...byKey.values()].sort((a, b) => a.participant - b.participant || (a.startedAt < b.startedAt ? -1 : 1));
  const counts = new Map<number, number>();
  for (const s of sessions) counts.set(s.participant, (counts.get(s.participant) ?? 0) + 1);
  for (const s of sessions) if ((counts.get(s.participant) ?? 0) > 1) s.flags.push("participant number used twice");
  return { sessions, errors };
}

function toSession(key: string, meta: z.infer<typeof SessionFileSchema>["meta"], events: LogEvent[], files: string[]): Session {
  const blockCondition = { 1: meta.schedule.blocks[0].condition, 2: meta.schedule.blocks[1].condition } as Record<1 | 2, Condition>;
  const attempts = attemptsOf(events).map((a) => ({ ...a, participant: meta.participant, session: key }));
  const choice = events.find((e) => e.type === "preference")?.data.choice;
  const preference = choice === "Version 1" ? blockCondition[1] : choice === "Version 2" ? blockCondition[2] : choice ? "none" : null;
  const complete = events.some((e) => e.type === "session_end");
  const flags: string[] = [];
  if (!complete) flags.push("incomplete");
  const mismatched = attempts.filter((a) => a.mismatches.length);
  if (mismatched.length) flags.push(`self-check: ${mismatched.map((a) => `${a.taskId} ${a.mismatches.join(", ")}`).join("; ")}`);
  return {
    key,
    participant: meta.participant,
    group: meta.group,
    startedAt: meta.startedAt,
    files,
    events,
    blockCondition,
    attempts,
    seq: events.filter((e) => e.type === "seq").map((e) => ({ block: e.data.block as number, condition: e.data.condition as Condition, score: e.data.score as number })),
    preference,
    comment: (events.find((e) => e.type === "comment")?.data.text as string | undefined) ?? null,
    complete,
    flags,
  };
}

// ---- Summaries ---------------------------------------------------------------------------------

export const CORE: TaskId[] = ["T1", "T2", "T3", "T4", "T5", "T6"];
export const VERSION: Record<Condition, string> = { A: "Today's search", B: "Pinpoint" };

/** k of n, as counts first (evals §9: "5/6"), with the share when n > 0. */
export type Ratio = { k: number; n: number; share: number | null };
export type Stat = { value: number | null; n: number };

const ratio = (k: number, n: number): Ratio => ({ k, n, share: n ? k / n : null });
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

export type VersionSummary = {
  attempts: number;
  firstScreen: Ratio;
  rank24: Ratio;
  found: Ratio;
  medianTimeMs: Stat;
  medianFirstResultsMs: Stat;
  meanResultScreens: Stat;
  wrongPicks: number;
  seq: Stat;
  /** Pinpoint only (zero in Today's search). */
  hintUse: Ratio;
  maybeUse: Ratio;
  rescue: Ratio;
  check: Ratio;
};

function summarise(list: SessionAttempt[], seqScores: number[]): VersionSummary {
  const found = list.filter((a) => a.outcome === "found");
  const firstResults = list.map((a) => a.msToFirstResults).filter((x): x is number => x !== null);
  const tooBroad = list.filter((a) => a.tooBroadSeen);
  return {
    attempts: list.length,
    firstScreen: ratio(list.filter((a) => a.firstScreenSuccess).length, list.length),
    rank24: ratio(list.filter((a) => a.firstRankSuccess).length, list.length),
    found: ratio(found.length, list.length),
    medianTimeMs: { value: median(found.map((a) => a.timeMs)), n: found.length },
    medianFirstResultsMs: { value: median(firstResults), n: firstResults.length },
    meanResultScreens: { value: mean(list.map((a) => a.resultScreens)), n: list.length },
    wrongPicks: list.reduce((s, a) => s + a.wrongPicks, 0),
    seq: { value: mean(seqScores), n: seqScores.length },
    hintUse: ratio(tooBroad.filter((a) => a.hintUsed).length, tooBroad.length),
    maybeUse: ratio(list.filter((a) => a.maybeUsed).length, list.length),
    rescue: ratio(list.reduce((s, a) => s + a.rescueActions, 0), list.reduce((s, a) => s + a.rescueShown, 0)),
    check: ratio(list.reduce((s, a) => s + a.checkUsed, 0), list.reduce((s, a) => s + a.checkShown, 0)),
  };
}

export type Targets = {
  firstSearchSuccessPinpoint: number;
  firstSearchSuccessLiftPoints: number;
  foundPinpoint: number;
  medianTimeRatio: number;
  controlSlowerMs: number;
  firstResultsSlowerMs: number;
  seqPinpoint: number;
  seqLift: number;
  preferPinpoint: number;
};

export type TargetRow = { criterion: string; target: string; result: string; met: boolean | null };

export type Summary = {
  sessions: number;
  core: Record<Condition, VersionSummary>;
  control: Record<Condition, VersionSummary>;
  tasks: { taskId: TaskId; condition: Condition; s: VersionSummary }[];
  participants: {
    participant: number;
    session: string;
    group: number;
    firstScreen: Record<Condition, Ratio>;
    found: Record<Condition, Ratio>;
    seq: Record<Condition, number | null>;
    preference: Session["preference"];
    flags: string[];
  }[];
  firstQueries: { taskId: TaskId; condition: Condition; participant: number; query: string | null; chips: string | null; firstScreenSuccess: boolean }[];
  preference: { B: number; A: number; none: number; n: number };
  targets: TargetRow[];
  flags: { session: string; flag: string }[];
};

export function summary(sessions: Session[], targets: Targets): Summary {
  const all = sessions.flatMap((s) => s.attempts);
  const seqOf = (c: Condition) => sessions.flatMap((s) => s.seq.filter((q) => q.condition === c).map((q) => q.score));
  const by = (c: Condition, ids: TaskId[]) => all.filter((a) => a.condition === c && ids.includes(a.taskId));
  const core = { A: summarise(by("A", CORE), seqOf("A")), B: summarise(by("B", CORE), seqOf("B")) };
  const control = { A: summarise(by("A", ["C1"]), []), B: summarise(by("B", ["C1"]), []) };
  const tasks = [...CORE, "C1" as TaskId].flatMap((taskId) => (["A", "B"] as Condition[]).map((condition) => ({ taskId, condition, s: summarise(by(condition, [taskId]), []) })));
  const participants = sessions.map((s) => {
    const mine = (c: Condition) => s.attempts.filter((a) => a.condition === c && CORE.includes(a.taskId));
    const seq = (c: Condition) => s.seq.find((q) => q.condition === c)?.score ?? null;
    return {
      participant: s.participant,
      session: s.key,
      group: s.group,
      firstScreen: { A: ratio(mine("A").filter((a) => a.firstScreenSuccess).length, mine("A").length), B: ratio(mine("B").filter((a) => a.firstScreenSuccess).length, mine("B").length) },
      found: { A: ratio(mine("A").filter((a) => a.outcome === "found").length, mine("A").length), B: ratio(mine("B").filter((a) => a.outcome === "found").length, mine("B").length) },
      seq: { A: seq("A"), B: seq("B") },
      preference: s.preference,
      flags: s.flags,
    };
  });
  const prefs = sessions.map((s) => s.preference).filter((p) => p !== null);
  const preference = { B: prefs.filter((p) => p === "B").length, A: prefs.filter((p) => p === "A").length, none: prefs.filter((p) => p === "none").length, n: prefs.length };
  const firstQueries = all
    .filter((a) => a.taskId !== "P0")
    .map((a) => ({ taskId: a.taskId, condition: a.condition, participant: a.participant, query: a.firstQuery, chips: a.firstChips, firstScreenSuccess: a.firstScreenSuccess }))
    .sort((a, b) => (a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : a.condition < b.condition ? -1 : a.condition > b.condition ? 1 : a.participant - b.participant));
  return {
    sessions: sessions.length,
    core,
    control,
    tasks,
    participants,
    firstQueries,
    preference,
    targets: evaluate(core, control, preference, targets),
    flags: sessions.flatMap((s) => s.flags.map((flag) => ({ session: s.key, flag }))),
  };
}

// ---- §14.2: each target, met or not, with its counts ---------------------------------------------

export const pct = (r: Ratio) => (r.share === null ? "—" : `${Math.round(r.share * 100)}%`);
export const counts = (r: Ratio) => (r.n ? `${r.k}/${r.n}` : "n = 0");
export const secs = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(1)} s`);

function evaluate(core: Summary["core"], control: Summary["control"], pref: Summary["preference"], t: Targets): TargetRow[] {
  const { A, B } = core;
  const both = (x: Ratio, y: Ratio) => x.n > 0 && y.n > 0;
  const rows: TargetRow[] = [];
  rows.push({
    criterion: "First-search success, T1–T6 (first screen)",
    target: `Pinpoint ≥ ${t.firstSearchSuccessPinpoint * 100}%, and ≥ +${t.firstSearchSuccessLiftPoints * 100} points over Today's`,
    result: `Pinpoint ${counts(B.firstScreen)} (${pct(B.firstScreen)}) · Today's ${counts(A.firstScreen)} (${pct(A.firstScreen)})`,
    met: both(A.firstScreen, B.firstScreen) ? B.firstScreen.share! >= t.firstSearchSuccessPinpoint && B.firstScreen.share! - A.firstScreen.share! >= t.firstSearchSuccessLiftPoints : null,
  });
  rows.push({
    criterion: "Found within 3 minutes, T1–T6",
    target: `Pinpoint ≥ ${t.foundPinpoint * 100}%`,
    result: `Pinpoint ${counts(B.found)} (${pct(B.found)})`,
    met: B.found.n ? B.found.share! >= t.foundPinpoint : null,
  });
  rows.push({
    criterion: "Median time to find, T1–T6",
    target: `Pinpoint ≤ ${t.medianTimeRatio * 100}% of Today's`,
    result: `Pinpoint ${secs(B.medianTimeMs.value)} (n = ${B.medianTimeMs.n}) · Today's ${secs(A.medianTimeMs.value)} (n = ${A.medianTimeMs.n})`,
    met: B.medianTimeMs.value !== null && A.medianTimeMs.value !== null ? B.medianTimeMs.value <= t.medianTimeRatio * A.medianTimeMs.value : null,
  });
  const cA = control.A;
  const cB = control.B;
  rows.push({
    criterion: "Control task C1 (guardrail)",
    target: `Same first-search success; median time ≤ ${t.controlSlowerMs / 1000} s slower`,
    result: `Pinpoint ${counts(cB.firstScreen)}, ${secs(cB.medianTimeMs.value)} · Today's ${counts(cA.firstScreen)}, ${secs(cA.medianTimeMs.value)}`,
    met:
      both(cA.firstScreen, cB.firstScreen) && cA.medianTimeMs.value !== null && cB.medianTimeMs.value !== null
        ? cB.firstScreen.share === cA.firstScreen.share && cB.medianTimeMs.value - cA.medianTimeMs.value <= t.controlSlowerMs
        : null,
  });
  rows.push({
    criterion: "Time to first results, T1–T6 (guardrail)",
    target: `Pinpoint's median ≤ ${t.firstResultsSlowerMs / 1000} s slower`,
    result: `Pinpoint ${secs(B.medianFirstResultsMs.value)} (n = ${B.medianFirstResultsMs.n}) · Today's ${secs(A.medianFirstResultsMs.value)} (n = ${A.medianFirstResultsMs.n})`,
    met: B.medianFirstResultsMs.value !== null && A.medianFirstResultsMs.value !== null ? B.medianFirstResultsMs.value - A.medianFirstResultsMs.value <= t.firstResultsSlowerMs : null,
  });
  rows.push({
    criterion: "Ease (SEQ, 1–7)",
    target: `Pinpoint ≥ ${t.seqPinpoint}, and ≥ ${t.seqLift} above Today's`,
    result: `Pinpoint ${B.seq.value?.toFixed(1) ?? "—"} (n = ${B.seq.n}) · Today's ${A.seq.value?.toFixed(1) ?? "—"} (n = ${A.seq.n})`,
    met: B.seq.value !== null && A.seq.value !== null ? B.seq.value >= t.seqPinpoint && B.seq.value - A.seq.value >= t.seqLift : null,
  });
  rows.push({
    criterion: "Preference",
    target: "≥ two thirds prefer Pinpoint",
    result: pref.n ? `${pref.B}/${pref.n} Pinpoint · ${pref.A}/${pref.n} Today's · ${pref.none}/${pref.n} no preference` : "n = 0",
    met: pref.n ? pref.B / pref.n >= t.preferPinpoint : null,
  });
  return rows;
}

// ---- CSV exports -----------------------------------------------------------------------------------

/** `sep` is "," for the CSV files and a tab for pasting into Google Sheets (which splits tab-separated text into cells). */
export type Sep = "," | "\t";
const cell = (v: unknown, sep: Sep) => {
  const s = v === null || v === undefined ? "" : String(v);
  return s.includes(sep) || /["\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: unknown[][], sep: Sep) => rows.map((r) => r.map((v) => cell(v, sep)).join(sep)).join("\n") + "\n";

export function attemptsCsv(sessions: Session[], sep: Sep = ","): string {
  const head = ["participant", "startedAt", "group", "block", "taskId", "condition", "version", "outcome", "timeMs", "resultScreens", "firstTargetRank", "firstScreenSuccess", "rankWithin24", "wrongPicks", "msToFirstResults", "firstQuery", "firstChips", "hintUsed", "maybeUsed", "rescueShown", "rescueActions", "checkShown", "checkUsed", "restarts", "selfCheck"];
  const rows = sessions.flatMap((s) =>
    s.attempts.map((a) => [s.participant, s.startedAt, s.group, a.block, a.taskId, a.condition, VERSION[a.condition], a.outcome, a.timeMs, a.resultScreens, a.firstTargetRank, a.firstScreenSuccess, a.firstRankSuccess, a.wrongPicks, a.msToFirstResults, a.firstQuery, a.firstChips, a.hintUsed, a.maybeUsed, a.rescueShown, a.rescueActions, a.checkShown, a.checkUsed, a.restarts, a.mismatches.join(" ")]),
  );
  return csv([head, ...rows], sep);
}

export function summaryCsv(s: Summary, sep: Sep = ","): string {
  const r = (x: Ratio) => (x.share === null ? "" : x.share.toFixed(3));
  const v = (x: Stat, scale = 1) => (x.value === null ? "" : (x.value / scale).toFixed(2));
  const row = (metric: string, a: string | number, b: string | number, nA: number, nB: number) => [metric, a, b, nA, nB];
  const { A, B } = s.core;
  return csv([
    ["metric (T1–T6 unless stated)", "Today's search (A)", "Pinpoint (B)", "n A", "n B"],
    row("first-search success (first screen, D26)", r(A.firstScreen), r(B.firstScreen), A.firstScreen.n, B.firstScreen.n),
    row("first-search success (rank <= 24, spec 14.1)", r(A.rank24), r(B.rank24), A.rank24.n, B.rank24.n),
    row("found within 3 minutes", r(A.found), r(B.found), A.found.n, B.found.n),
    row("median time to find (s)", v(A.medianTimeMs, 1000), v(B.medianTimeMs, 1000), A.medianTimeMs.n, B.medianTimeMs.n),
    row("median time to first results (s)", v(A.medianFirstResultsMs, 1000), v(B.medianFirstResultsMs, 1000), A.medianFirstResultsMs.n, B.medianFirstResultsMs.n),
    row("mean result screens", v(A.meanResultScreens), v(B.meanResultScreens), A.meanResultScreens.n, B.meanResultScreens.n),
    row("wrong picks (total)", A.wrongPicks, B.wrongPicks, A.attempts, B.attempts),
    row("ease (SEQ mean)", v(A.seq), v(B.seq), A.seq.n, B.seq.n),
    row("hint use (too-broad attempts)", "", r(B.hintUse), 0, B.hintUse.n),
    row("maybe use", "", r(B.maybeUse), 0, B.maybeUse.n),
    row("rescue acceptance (actions / shown)", "", r(B.rescue), 0, B.rescue.n),
    row("check use (used / shown)", "", r(B.check), 0, B.check.n),
    row("C1 first-search success", r(s.control.A.firstScreen), r(s.control.B.firstScreen), s.control.A.firstScreen.n, s.control.B.firstScreen.n),
    row("C1 median time to find (s)", v(s.control.A.medianTimeMs, 1000), v(s.control.B.medianTimeMs, 1000), s.control.A.medianTimeMs.n, s.control.B.medianTimeMs.n),
    row("prefer (share of sessions)", s.preference.n ? (s.preference.A / s.preference.n).toFixed(3) : "", s.preference.n ? (s.preference.B / s.preference.n).toFixed(3) : "", s.preference.n, s.preference.n),
  ], sep);
}
