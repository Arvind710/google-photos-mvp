"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { library } from "@/lib/library";
import { abandon, download, findUnfinished, post, SessionLog, type Saved, type SessionMeta } from "@/lib/task/logger";
import { isParticipant, schedule, type Condition, type Schedule, type TaskId } from "@/lib/task/schedule";
import { scrollToTop } from "@/lib/task/visible";
import { Attempt } from "./Attempt";
import { BlockScreen, ConsentScreen, FinalScreen, IntroScreen, ParticipantScreen, ResumeScreen, SeqScreen, ThanksScreen, DemoThanksScreen, TourScreen, TutorialScreen } from "./Screens";

/**
 * Task mode, /test?p=<n> (spec §12, architecture §12): one state machine over
 * a fixed list of steps worked out from the participant's schedule.
 *
 *   consent → intro → tour → [Version 1: tutorial if Pinpoint → P0 + 3 tasks → ease]
 *   → [Version 2: tutorial if Pinpoint and not yet shown → 3 tasks + C1 → ease]
 *   → preference + comment → thank you (download; the log was also posted)
 *
 * Every event is mirrored to localStorage as it happens. A reload offers
 * Resume, which restarts the current photo from its memory moment (D20).
 * Back is swallowed; there are no confirm() dialogs anywhere (edgecase §12).
 */
export type Step =
  | { kind: "consent" }
  | { kind: "intro" }
  | { kind: "tour" }
  | { kind: "block"; block: 1 | 2; condition: Condition }
  | { kind: "tutorial" }
  | { kind: "task"; block: 1 | 2; condition: Condition; taskId: TaskId; index: number }
  | { kind: "seq"; block: 1 | 2; condition: Condition }
  | { kind: "final" }
  | { kind: "thanks" };

export function stepsFor(s: Schedule): Step[] {
  const steps: Step[] = [{ kind: "consent" }, { kind: "intro" }, { kind: "tour" }];
  let tutorial = false;
  for (const b of s.blocks) {
    steps.push({ kind: "block", block: b.block, condition: b.condition });
    if (b.condition === "B" && !tutorial) {
      steps.push({ kind: "tutorial" });
      tutorial = true;
    }
    b.tasks.forEach((taskId, i) => steps.push({ kind: "task", block: b.block, condition: b.condition, taskId, index: i + 1 }));
    steps.push({ kind: "seq", block: b.block, condition: b.condition });
  }
  steps.push({ kind: "final" }, { kind: "thanks" });
  return steps;
}

const APP_VERSION = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

export function TaskRunner() {
  const params = useSearchParams();
  /** ?demo=1: the full test for visitors. Nothing is posted to the log and no file is offered. */
  const demo = params.get("demo") === "1";
  const [phase, setPhase] = useState<"init" | "participant" | "resume" | "run">("init");
  const [step, setStep] = useState(0);
  const [resumedAt, setResumedAt] = useState<number | null>(null);
  const log = useRef<SessionLog | null>(null);
  const saved = useRef<Saved | null>(null);
  const resumeStep = useRef(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [participant, setParticipant] = useState(0);

  const persist = (done = false) => log.current?.save(resumeStep.current, done);
  const emit = (type: string, data: Record<string, unknown> = {}, at?: number) => {
    const t = log.current!.log(type, data, at);
    persist();
    return t;
  };

  const begin = (p: number) => {
    const s = schedule(p);
    const meta: SessionMeta = { participant: p, group: s.group, startedAt: new Date().toISOString(), appVersion: APP_VERSION, libraryVersion: library.version, schedule: s };
    log.current = new SessionLog(meta);
    resumeStep.current = 0;
    setParticipant(p);
    setSteps(stepsFor(s));
    setStep(0);
    setResumedAt(null);
    emit("session_start", {
      participant: p,
      group: s.group,
      appVersion: APP_VERSION,
      libraryVersion: library.version,
      userAgent: navigator.userAgent,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      startedAt: meta.startedAt,
    });
    setPhase("run");
  };

  const choose = (p: number) => {
    // Keep the number in the address bar (never a version name), so a reload finds the session.
    window.history.replaceState(window.history.state, "", `/test?p=${p}${demo ? "&demo=1" : ""}`);
    const unfinished = findUnfinished(p);
    if (unfinished) {
      saved.current = unfinished;
      setPhase("resume");
    } else begin(p);
  };

  // Read ?p= once, on the client (localStorage and the clock live there).
  useEffect(() => {
    const p = demo && !params.get("p") ? 1 : Number(params.get("p"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first client render decides where the session starts
    if (isParticipant(p)) choose(p);
    else setPhase("participant");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Back is swallowed inside the test: every pop puts the guard entry back (edgecase §12).
  useEffect(() => {
    if (phase !== "run") return;
    window.history.pushState({ task: true }, "");
    const onPop = () => window.history.pushState({ task: true }, "");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [phase]);

  const next = () => {
    const current = steps[step];
    const n = step + 1;
    resumeStep.current = n;
    persist();
    if (current?.kind === "seq" && !demo) post(log.current!.file(), `block ${current.block}`); // D12
    setStep(n);
    setResumedAt(null);
    scrollToTop();
  };

  if (phase === "init") return <main className="min-h-full bg-surface" />;
  if (phase === "participant") return <ParticipantScreen onDone={choose} />;
  if (phase === "resume") {
    return (
      <ResumeScreen
        onResume={() => {
          const s = saved.current!;
          log.current = new SessionLog(s.meta, s.events);
          resumeStep.current = s.step;
          setParticipant(s.meta.participant);
          setSteps(stepsFor(s.meta.schedule));
          setStep(s.step);
          setResumedAt(s.step);
          setPhase("run");
        }}
        onRestart={() => {
          abandon(saved.current!);
          begin(saved.current!.meta.participant);
        }}
      />
    );
  }

  const current = steps[step];
  switch (current.kind) {
    case "consent":
      return <ConsentScreen onDone={next} />;
    case "intro":
      return <IntroScreen onDone={next} />;
    case "tour":
      return (
        <TourScreen
          onDone={(seconds) => {
            emit("tour_seconds", { seconds });
            next();
          }}
        />
      );
    case "block":
      return (
        <BlockScreen
          key={step}
          block={current.block}
          onDone={() => {
            emit("block_start", { block: current.block, condition: current.condition });
            next();
          }}
        />
      );
    case "tutorial":
      return (
        <TutorialScreen
          onDone={(ms) => {
            emit("tutorial_done", { ms });
            next();
          }}
        />
      );
    case "task":
      return (
        <Attempt
          key={step}
          p={participant}
          taskId={current.taskId}
          condition={current.condition}
          block={current.block}
          index={current.index}
          resumed={resumedAt === step}
          emit={emit}
          now={() => log.current!.now()}
          onEnded={() => {
            resumeStep.current = step + 1;
            persist();
          }}
          onContinue={next}
        />
      );
    case "seq":
      return (
        <SeqScreen
          key={step}
          onDone={(score) => {
            emit("seq", { block: current.block, condition: current.condition, score });
            next();
          }}
        />
      );
    case "final":
      return (
        <FinalScreen
          onDone={(choice, comment) => {
            emit("preference", { choice });
            if (comment) emit("comment", { text: comment });
            emit("session_end", { totalMs: log.current!.now() });
            if (!demo) post(log.current!.file(), "end");
            next();
            persist(true);
          }}
        />
      );
    case "thanks":
      return demo ? <DemoThanksScreen /> : <ThanksScreen onDownload={() => download(log.current!.file())} />;
  }
}
