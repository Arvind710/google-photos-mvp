/**
 * The session log (spec §13): every event as { t, type, data }, t in ms since
 * the session started (wall clock, so a backgrounded tab keeps counting,
 * edgecase §10). Kept in memory and mirrored to localStorage under
 * `pinpoint:{participant}:{startedAt}`; if storage is unavailable (private
 * browsing) logging carries on in memory and only Resume is lost (edgecase §10).
 */
import type { LogEvent } from "./metrics";
import type { Schedule } from "./schedule";

export type SessionMeta = {
  participant: number;
  group: number;
  startedAt: string; // ISO, the device's clock
  appVersion: string;
  libraryVersion: string;
  schedule: Schedule;
};

export type SessionFile = { meta: SessionMeta; events: LogEvent[] };

/** What's mirrored: the file, plus where to resume. */
export type Saved = SessionFile & { step: number; done: boolean };

const PREFIX = "pinpoint:";
export const storageKey = (meta: Pick<SessionMeta, "participant" | "startedAt">) => `${PREFIX}${meta.participant}:${meta.startedAt}`;

export class SessionLog {
  readonly meta: SessionMeta;
  readonly events: LogEvent[];
  private readonly t0: number;

  constructor(meta: SessionMeta, events: LogEvent[] = []) {
    this.meta = meta;
    this.events = events;
    this.t0 = Date.parse(meta.startedAt);
  }

  /** Milliseconds since the session started. */
  now(): number {
    return Math.max(0, Date.now() - this.t0);
  }

  /** Append an event; returns its t, so callers can time spans from the log itself. */
  log(type: string, data: Record<string, unknown> = {}, at = this.now()): number {
    this.events.push({ t: at, type, data });
    return at;
  }

  file(): SessionFile {
    return { meta: this.meta, events: [...this.events] };
  }

  save(step: number, done: boolean) {
    const saved: Saved = { ...this.file(), step, done };
    try {
      localStorage.setItem(storageKey(this.meta), JSON.stringify(saved));
    } catch {
      /* private mode or full: keep going in memory */
    }
  }
}

/** The newest unfinished session saved on this device for participant p, if any. */
export function findUnfinished(p: number): Saved | null {
  try {
    let best: Saved | null = null;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(`${PREFIX}${p}:`)) continue;
      const s = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
      if (s && !s.done && (!best || s.meta.startedAt > best.meta.startedAt)) best = s;
    }
    return best;
  } catch {
    return null;
  }
}

/** Mark a saved session as abandoned (Start over), so it isn't offered again. */
export function abandon(saved: Saved) {
  try {
    localStorage.setItem(storageKey(saved.meta), JSON.stringify({ ...saved, done: true }));
  } catch {
    /* ignore */
  }
}

/** pinpoint_p{p}_{YYYYMMDD-HHmm}.json, in the tester's local time (spec §13.3). */
export function fileName(meta: SessionMeta): string {
  const d = new Date(meta.startedAt);
  const two = (n: number) => String(n).padStart(2, "0");
  return `pinpoint_p${meta.participant}_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`;
}

export function download(file: SessionFile) {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName(file.meta);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Send the session to /api/log (D12: at each block end and at the end). Never waited on, never surfaced. */
export function post(file: SessionFile, reason: string) {
  try {
    const body = JSON.stringify({ reason, ...file });
    void fetch("/api/log", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: body.length < 60_000, // keepalive bodies are capped at 64 KB
    }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}
