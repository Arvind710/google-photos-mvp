"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * How the search components report Pinpoint-only events (spec §13.2: hints
 * shown and tapped, More, check, rescue, chip changes) to the test harness.
 * Outside task mode there is no provider and `useTaskLog()` is null, so the
 * app itself never logs anything (architecture §12.4).
 *
 * "Shown" events (hints, the check row, the Rescue card) count only once
 * they've been on screen for 500 ms, like terms_changed: while someone types
 * "rohan wedding", hints flash up for an instant at "rohan", and a flash isn't
 * something they were shown. But any action logs what's on screen first, so a
 * quick tap on a hint still has its hints_shown before it (DECISIONS P6).
 */
export type TaskLogFn = (type: string, data: Record<string, unknown>) => void;

type Waiting = { fire: () => void; timer: ReturnType<typeof setTimeout> };
type Ctx = { log: TaskLogFn; waiting: Map<string, Waiting> };
const TaskLogCtx = createContext<Ctx | null>(null);

export function TaskLogProvider({ log, children }: { log: TaskLogFn; children: ReactNode }) {
  // One stable logger for the attempt, whatever function the parent passes on each render.
  const latest = useRef(log);
  useEffect(() => {
    latest.current = log;
  });
  const [value] = useState<Ctx>(() => ({ log: (type, data) => latest.current(type, data), waiting: new Map() }));
  useEffect(() => () => value.waiting.forEach((w) => clearTimeout(w.timer)), [value]);
  return <TaskLogCtx.Provider value={value}>{children}</TaskLogCtx.Provider>;
}

/** Log everything still waiting to count as shown (because the person acted on it). */
function flush(ctx: Ctx) {
  const all = [...ctx.waiting.values()];
  ctx.waiting.clear();
  for (const w of all) {
    clearTimeout(w.timer);
    w.fire();
  }
}

/** Log an event; anything still waiting to count as "shown" is logged first. */
export function useTaskLog(): TaskLogFn | null {
  const ctx = useContext(TaskLogCtx);
  return useMemo(() => {
    if (!ctx) return null;
    return (type, data) => {
      flush(ctx);
      ctx.log(type, data);
    };
  }, [ctx]);
}

/**
 * For PinpointLog: `show(slot, type, data)` logs once it has stayed on screen
 * for `ms` (or earlier, if the person acts first); `hide(slot)` drops it if it
 * went away sooner. A new `show` for the same slot replaces the old one.
 */
export function useShownLog(ms: number) {
  const ctx = useContext(TaskLogCtx);
  return useMemo(() => {
    if (!ctx) return null;
    const hide = (slot: string) => {
      const w = ctx.waiting.get(slot);
      if (w) clearTimeout(w.timer);
      ctx.waiting.delete(slot);
    };
    const show = (slot: string, type: string, data: Record<string, unknown>) => {
      hide(slot);
      const fire = () => ctx.log(type, data);
      const timer = setTimeout(() => {
        ctx.waiting.delete(slot);
        fire();
      }, ms);
      ctx.waiting.set(slot, { fire, timer });
    };
    return { show, hide };
  }, [ctx, ms]);
}
