"use client";

import { useEffect, useRef, useState } from "react";
import { SearchView, type ResultsInfo, type SearchNav } from "@/components/search/SearchScreen";
import tasksJson from "@/data/tasks.json";
import { COPY, fill } from "@/lib/copy";
import { DISTRACTION_CAP_MS, GIVE_UP_AFTER_MS, MEMORY_MOMENT_MS, TASK_LIMIT_MS } from "@/lib/engine/constants";
import { targetRank } from "@/lib/engine/search";
import type { Item, Task } from "@/lib/engine/types";
import { library } from "@/lib/library";
import { reopenAI } from "@/lib/parse/client";
import { AppStoreProvider, useApp } from "@/lib/store/AppStore";
import type { Outcome, TaskEndData } from "@/lib/task/metrics";
import { additions, type Condition, type TaskId } from "@/lib/task/schedule";
import { TaskLogProvider } from "@/lib/task/TaskLog";
import { scrollToTop, visibleOnScreen } from "@/lib/task/visible";
import { Body, PrimaryButton, Screen, Toast } from "./ui";

const tasks = tasksJson as Task[];

export type Emit = (type: string, data?: Record<string, unknown>, at?: number) => number;

export type AttemptProps = {
  p: number;
  taskId: TaskId;
  condition: Condition;
  block: 1 | 2;
  index: number;
  /** Resumed after a reload: the attempt starts again from the memory moment (D20). */
  resumed: boolean;
  emit: Emit;
  now: () => number;
  /** task_end has been logged: the session may move past this attempt. */
  onEnded: () => void;
  /** The outcome message has been shown: go on to the next screen. */
  onContinue: () => void;
};

/**
 * One task attempt (spec §12.3): memory moment → distraction → memory card →
 * search in the assigned version (Classic mode, D24) → an outcome.
 */
export function Attempt(props: AttemptProps) {
  const { taskId, condition, block, index, resumed, emit } = props;
  const task = tasks.find((t) => t.id === taskId)!;
  const target = library.items.find((it) => it.shotId === task.targetShotId)!;
  const [phase, setPhase] = useState<"memory" | "distract" | "card" | "search" | "done">("memory");
  const [toast, setToast] = useState<string | null>(null);
  const [searchAt, setSearchAt] = useState(0);

  const logged = useRef(false);
  useEffect(() => {
    if (logged.current) return;
    logged.current = true;
    if (resumed) emit("task_restarted", { taskId });
    else emit("task_start", { taskId, condition, block, index });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const end = (outcome: Outcome) => {
    setPhase("done");
    setToast(outcome === "found" ? COPY["toast.found"] : outcome === "timeout" ? COPY["toast.timeout"] : null);
    props.onEnded();
    if (outcome === "gave_up") props.onContinue(); // no message to read
    else setTimeout(props.onContinue, 1800);
  };

  if (phase === "memory") return <MemoryMoment item={target} onDone={() => setPhase("distract")} />;
  if (phase === "distract") return <Distraction p={props.p} taskId={taskId} onDone={() => setPhase("card")} />;
  if (phase === "card") {
    return (
      <MemoryCard
        task={task}
        onStart={() => {
          setSearchAt(emit("search_started", { taskId }));
          setPhase("search");
        }}
        onShown={() => emit("card_shown", { taskId })}
      />
    );
  }
  if (phase === "search") {
    return <TaskSearch {...props} task={task} target={target} searchAt={searchAt} onEnd={end} />;
  }
  return <main className="min-h-full bg-surface">{toast && <Toast text={toast} />}</main>;
}

// ---- Memory moment: 5 s, can't be skipped, restarts in full if the tab is hidden (D20) ----

function MemoryMoment({ item, onDone }: { item: Item; onDone: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [left, setLeft] = useState(MEMORY_MOMENT_MS);
  useEffect(() => {
    if (!loaded) return;
    let start = Date.now();
    let finished = false;
    const tick = () => {
      if (finished) return;
      if (document.hidden) {
        start = Date.now();
        setLeft(MEMORY_MOMENT_MS);
        return;
      }
      const l = MEMORY_MOMENT_MS - (Date.now() - start);
      if (l <= 0) {
        finished = true;
        onDone();
      } else setLeft(l);
    };
    const onVisibility = () => {
      start = Date.now();
      setLeft(MEMORY_MOMENT_MS);
    };
    const timer = setInterval(tick, 100);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      finished = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const R = 20;
  const C = 2 * Math.PI * R;
  return (
    <main className="fixed inset-0 z-50 flex flex-col bg-viewer" data-status-ink="light" data-testid="memory-moment" data-ready={loaded || undefined}>
      <p className="px-[20px] pb-[12px] text-center text-[16px] leading-[22px] text-on-primary" style={{ paddingTop: "calc(var(--safe-top) + 12px)" }}>
        {COPY["memory.lead"]}
      </p>
      <div className="relative flex-1">
        {/* eslint-disable-next-line @next/next/no-img-element -- full-size static image */}
        <img
          src={item.src}
          alt=""
          className="absolute inset-0 h-full w-full bg-transparent object-contain"
          onLoad={() => setLoaded(true)}
          onError={(e) => {
            // Offline or a failed load: the thumbnail, upscaled (D20); the clock starts once something shows.
            const img = e.currentTarget;
            if (img.src.endsWith(item.thumb)) return setLoaded(true);
            img.src = item.thumb;
          }}
          draggable={false}
        />
      </div>
      <div className="grid place-items-center pt-[12px]" style={{ paddingBottom: "calc(var(--safe-bottom) + 16px)" }}>
        <svg width="52" height="52" viewBox="0 0 52 52" aria-label={`${Math.ceil(left / 1000)} seconds`} data-testid="memory-countdown" data-left={Math.ceil(left / 1000)}>
          <circle cx="26" cy="26" r={R} fill="none" stroke="var(--on-primary)" strokeOpacity="0.25" strokeWidth="4" />
          <circle
            cx="26"
            cy="26"
            r={R}
            fill="none"
            stroke="var(--on-primary)"
            strokeWidth="4"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - left / MEMORY_MOMENT_MS)}
            transform="rotate(-90 26 26)"
          />
          <text x="26" y="31" textAnchor="middle" fontSize="15" fill="var(--on-primary)">
            {Math.ceil(left / 1000)}
          </text>
        </svg>
      </div>
    </main>
  );
}

// ---- Distraction: three additions, 20 s at most; answers don't matter (spec §12.3) ----

function Distraction({ p, taskId, onDone }: { p: number; taskId: TaskId; onDone: () => void }) {
  const [sums] = useState(() => additions(p, taskId));
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  useEffect(() => {
    const t = setTimeout(finish, DISTRACTION_CAP_MS);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen testId="task-distract" footer={<PrimaryButton onClick={finish}>{COPY["task.continue"]}</PrimaryButton>}>
      <Body>{COPY["distract.lead"]}</Body>
      <div className="mt-[20px] flex flex-col gap-[12px]">
        {sums.map(([a, b], i) => (
          <label key={i} className="flex items-center gap-[12px] text-[22px] text-text-primary">
            <span className="w-[120px]">{fill("distract.question", { a, b })}</span>
            <input inputMode="numeric" aria-label={`${a} + ${b}`} className="h-[52px] w-[110px] rounded-[14px] border border-[var(--hint-border)] px-[14px] text-[22px] outline-none focus:border-primary" />
          </label>
        ))}
      </div>
    </Screen>
  );
}

// ---- Memory card ------------------------------------------------------------------------------

function CardLines({ task }: { task: Task }) {
  return (
    <>
      <Body>{COPY["card.lead"]}</Body>
      <ul className="mt-[14px] list-disc space-y-[8px] pl-[22px] text-[18px] leading-[26px] text-text-primary" data-testid="memory-card-lines">
        {task.card.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
}

function MemoryCard({ task, onStart, onShown }: { task: Task; onStart: () => void; onShown: () => void }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    onShown();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen testId="task-card" footer={<PrimaryButton onClick={onStart} testId="start-search">{COPY["task.start"]}</PrimaryButton>}>
      <CardLines task={task} />
    </Screen>
  );
}

// ---- The search: same screen as the app, in its own store, with the harness around it ----

type SearchProps = AttemptProps & { task: Task; target: Item; searchAt: number; onEnd: (o: Outcome) => void };

function TaskSearch(props: SearchProps) {
  const { condition } = props;
  // A fresh search for each attempt: nothing typed, no recents from other tasks, Classic mode (D24).
  const [key] = useState(() => `${props.taskId}:${props.searchAt}`);
  useEffect(() => reopenAI(), []);
  return (
    <AppStoreProvider key={key} isolated start={{ version: condition === "B" ? "pinpoint" : "today", ask: false, explore: false }}>
      <TaskSearchInner {...props} />
    </AppStoreProvider>
  );
}

function TaskSearchInner({ task, target, searchAt, emit, now, onEnd, taskId, condition }: SearchProps) {
  const [query, setQuery] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [card, setCard] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const ended = useRef(false);
  const stats = useRef({ claimed: false, lastQuery: null as string | null, screens: 0, first: null as null | { rank: number | null; visible: boolean; t: number }, wrong: 0, ranked: [] as Item[] });
  /** A results screen waiting to be logged: settling (a refinement) or being laid out. */
  const pending = useRef<{ r: ResultsInfo; isFirst: boolean; cancel: () => void } | null>(null);

  /** Log a results screen now: its rank, and whether the target is on screen before any scroll (D26). */
  const logResults = (r: ResultsInfo, isFirst: boolean) => {
    const s = stats.current;
    const rank = targetRank(r.results, task.targetShotId);
    const visible = r.N > 0 && visibleOnScreen(target.id);
    const t = emit("results_shown", { isFirst, query: r.query, terms: r.terms, N: r.N, targetRank: rank, parser: r.parser, targetVisibleOnFirstScreen: visible });
    s.screens++;
    if (isFirst) s.first = { rank, visible, t };
  };
  const flush = () => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    p.cancel();
    logResults(p.r, p.isFirst);
  };

  const finish = (outcome: Outcome) => {
    if (ended.current) return;
    flush(); // a screen the person saw counts, even if they ended the attempt a moment later
    ended.current = true;
    const t = now();
    const s = stats.current;
    const data: TaskEndData = {
      taskId,
      condition,
      outcome,
      timeMs: t - searchAt,
      resultScreens: s.screens,
      firstTargetRank: s.first ? s.first.rank : null,
      firstScreenSuccess: s.first ? s.first.visible : false,
      wrongPicks: s.wrong,
      msToFirstResults: s.first ? s.first.t - searchAt : null,
    };
    emit("task_end", data, t);
    onEnd(outcome);
  };

  // The clock: wall time, so a backgrounded tab keeps counting (edgecase §12).
  useEffect(() => {
    const timer = setInterval(() => {
      const e = now() - searchAt;
      setElapsed(e);
      if (e >= TASK_LIMIT_MS) finish("timeout");
    }, 250);
    return () => clearInterval(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onResults = (r: ResultsInfo) => {
    if (ended.current) return;
    const s = stats.current;
    s.ranked = r.results;
    // A refinement replaces one still settling; a new search is a new screen, so the old one is logged first.
    const prev = pending.current;
    if (prev && prev.r.query !== r.query) flush();
    else if (prev) {
      prev.cancel();
      pending.current = null;
    }
    // The first results of the attempt (spec §9.8), and each newly submitted search, log once laid
    // out (two frames); edits on the results page log once they settle (spec §9.9: 200 ms).
    const isFirst = !s.claimed;
    s.claimed = true;
    const immediate = isFirst || r.query !== s.lastQuery;
    s.lastQuery = r.query;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame: number | undefined;
    const measure = () => {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (pending.current?.r !== r) return;
          pending.current = null;
          logResults(r, isFirst);
        });
      });
    };
    pending.current = { r, isFirst, cancel: () => (clearTimeout(timer), frame !== undefined && cancelAnimationFrame(frame)) };
    if (immediate) measure();
    else timer = setTimeout(measure, 200);
  };

  const pick = (itemId: string) => {
    const correct = itemId === target.id;
    emit("pick", { itemId, correct });
    if (correct) return finish("found");
    stats.current.wrong++;
    setToast(COPY["toast.wrong"]);
    setTimeout(() => setToast(null), 2500);
  };

  const left = Math.max(0, TASK_LIMIT_MS - elapsed);
  const mmss = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
  const nav: SearchNav = {
    query,
    showResults: (text) => {
      scrollToTop();
      setQuery(text.trim());
    },
    toSheet: () => {
      scrollToTop();
      setQuery(null);
    },
    close: null,
    corner: (
      <span className="glass grid h-[44px] min-w-[64px] shrink-0 place-items-center rounded-full px-[12px] text-[17px] tabular-nums text-text-primary" aria-label={`${COPY["task.timeLeft"]} ${mmss}`} data-testid="task-timer">
        {mmss}
      </span>
    ),
    // Where the Gemini row sits, at its height (43 pt), so the first screen is laid out as D26's model says.
    toolbar: (
      <div className="flex items-center justify-between px-[16px] pb-[4px]" data-testid="task-toolbar" onMouseDown={(e) => e.preventDefault()}>
        <button type="button" onClick={() => setCard(true)} className="h-[39px] text-[16px] text-primary" data-testid="what-do-i-remember">
          {COPY["task.whatDoIRemember"]}
        </button>
        <button
          type="button"
          onClick={() => finish("gave_up")}
          disabled={elapsed < GIVE_UP_AFTER_MS}
          className={`h-[39px] rounded-full px-[16px] text-[16px] ${elapsed < GIVE_UP_AFTER_MS ? "text-text-placeholder" : "border border-[var(--hint-border)] text-text-primary"}`}
          data-testid="give-up"
        >
          {COPY["task.giveUp"]}
        </button>
      </div>
    ),
    viewerActions: (itemId) => <PickBar itemId={itemId} onPick={pick} />,
    onResults,
  };

  return (
    <TaskLogProvider log={(type, data) => void emit(type, data)}>
      <div className="flex min-h-full flex-col" data-testid="task-search">
        <SearchView nav={nav} />
      </div>
      <ViewerWatch
        onOpen={(itemId) => {
          const i = stats.current.ranked.findIndex((it) => it.id === itemId);
          emit("photo_opened", { itemId, isTarget: itemId === target.id, rank: i === -1 ? null : i + 1 });
        }}
      />
      {card && (
        <div className="fixed inset-0 z-[60] flex items-end bg-[var(--scrim)]" onClick={() => setCard(false)} data-testid="card-overlay">
          <div className="w-full rounded-t-[var(--sheet-radius)] bg-surface px-[24px] pt-[20px]" style={{ paddingBottom: "calc(var(--safe-bottom) + 16px)" }} onClick={(e) => e.stopPropagation()}>
            <CardLines task={task} />
            <div className="mt-[20px]">
              <PrimaryButton onClick={() => setCard(false)}>{COPY["task.close"]}</PrimaryButton>
            </div>
          </div>
        </div>
      )}
      {toast && <Toast text={toast} />}
    </TaskLogProvider>
  );
}

/** "This is it" and Back in the viewer (spec §11.5). */
function PickBar({ itemId, onPick }: { itemId: string; onPick: (id: string) => void }) {
  const { closeViewer } = useApp();
  return (
    <div className="flex w-full gap-[10px] px-[16px]">
      <button type="button" onClick={closeViewer} className="h-[48px] flex-1 rounded-full border border-[var(--hint-border)] text-[17px] text-text-primary" data-testid="viewer-back">
        {COPY["task.back"]}
      </button>
      <button type="button" onClick={() => onPick(itemId)} className="h-[48px] flex-[2] rounded-full bg-primary text-[17px] text-on-primary" data-testid="this-is-it">
        {COPY["task.thisIsIt"]}
      </button>
    </div>
  );
}

/** photo_opened, each time the viewer shows a different photo (spec §13.2). */
function ViewerWatch({ onOpen }: { onOpen: (itemId: string) => void }) {
  const { viewer } = useApp();
  const id = viewer ? viewer.ids[viewer.index] : null;
  useEffect(() => {
    if (id) onOpen(id);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
