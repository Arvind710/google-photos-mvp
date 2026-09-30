"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * How the search components report Pinpoint-only events (spec §13.2: hints
 * shown and tapped, More, check, rescue, chip changes) to the test harness.
 * Outside task mode there is no provider and `useTaskLog()` is null, so the
 * app itself never logs anything (architecture §12.4).
 */
export type TaskLogFn = (type: string, data: Record<string, unknown>) => void;

const Ctx = createContext<TaskLogFn | null>(null);

export function TaskLogProvider({ log, children }: { log: TaskLogFn; children: ReactNode }) {
  return <Ctx.Provider value={log}>{children}</Ctx.Provider>;
}

export function useTaskLog(): TaskLogFn | null {
  return useContext(Ctx);
}
