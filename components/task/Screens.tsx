"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PhotoGrid } from "@/components/photos/PhotoGrid";
import { SearchView, type SearchNav } from "@/components/search/SearchScreen";
import { Viewer } from "@/components/viewer/Viewer";
import { COPY, fill } from "@/lib/copy";
import { TOUR_MIN_MS } from "@/lib/engine/constants";
import { fold } from "@/lib/engine/normalise";
import { newestFirst } from "@/lib/library";
import { AppStoreProvider, useApp } from "@/lib/store/AppStore";
import { scrollToTop } from "@/lib/task/visible";
import { Body, PrimaryButton, Screen, SecondaryButton, Title } from "./ui";

/** Participant number, when the link didn't carry a valid one (spec §12.1, edgecase §12). */
export function ParticipantScreen({ onDone }: { onDone: (p: number) => void }) {
  const [value, setValue] = useState("");
  const p = Number(value);
  const valid = /^\d{1,2}$/.test(value) && p >= 1 && p <= 99;
  return (
    <Screen testId="task-participant" footer={<PrimaryButton disabled={!valid} onClick={() => onDone(p)}>{COPY["task.continue"]}</PrimaryButton>}>
      <Title>{COPY["task.participant"]}</Title>
      <Body muted>{COPY["task.participantHint"]}</Body>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 2))}
        inputMode="numeric"
        aria-label={COPY["task.participant"]}
        className="mt-[24px] h-[56px] w-full rounded-[16px] border border-[var(--hint-border)] px-[16px] text-[22px] text-text-primary outline-none focus:border-primary"
        data-testid="participant-input"
      />
    </Screen>
  );
}

/** A reload mid-session: Resume (restarts the current photo, D20) or Start over. No confirm() dialogs. */
export function ResumeScreen({ onResume, onRestart }: { onResume: () => void; onRestart: () => void }) {
  return (
    <Screen
      testId="task-resume"
      footer={
        <div className="flex flex-col gap-[10px]">
          <PrimaryButton onClick={onResume} testId="resume">{COPY["resume.resume"]}</PrimaryButton>
          <SecondaryButton onClick={onRestart} testId="restart">{COPY["resume.restart"]}</SecondaryButton>
        </div>
      }
    >
      <Title>{COPY["resume.title"]}</Title>
      <Body muted>{COPY["resume.body"]}</Body>
    </Screen>
  );
}

/** Consent, with the privacy line and the disclaimer (spec §12.1, D2). */
export function ConsentScreen({ onDone }: { onDone: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <Screen testId="task-consent" footer={<PrimaryButton disabled={!ok} onClick={onDone}>{COPY["task.continue"]}</PrimaryButton>}>
      <Title>{COPY["consent.title"]}</Title>
      <Body>{COPY["consent.body"]}</Body>
      <Body muted>{COPY["consent.privacy"]}</Body>
      <label className="mt-[24px] flex min-h-[48px] items-center gap-[12px] text-[17px] text-text-primary">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="h-[24px] w-[24px] accent-[var(--primary)]" data-testid="consent-check" />
        {COPY["consent.check"]}
      </label>
      <p className="mt-[28px] text-[13px] leading-[18px] text-text-secondary" data-testid="disclaimer">
        {COPY["footer.disclaimer"]}
      </p>
    </Screen>
  );
}

export function IntroScreen({ onDone }: { onDone: () => void }) {
  return (
    <Screen testId="task-intro" footer={<PrimaryButton onClick={onDone}>{COPY["task.continue"]}</PrimaryButton>}>
      <Title>{COPY["intro.title"]}</Title>
      <Body>{COPY["intro.body"]}</Body>
    </Screen>
  );
}

/** The library tour: Riya's whole timeline; Continue after 30 s (spec §12.1). */
export function TourScreen({ onDone }: { onDone: (seconds: number) => void }) {
  const [started] = useState(() => Date.now());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), TOUR_MIN_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <AppStoreProvider isolated>
      <main className="min-h-full bg-surface" data-testid="task-tour">
        <div className="sticky top-0 z-20 bg-surface px-[16px] pb-[12px]" style={{ paddingTop: "calc(var(--safe-top) + 12px)" }}>
          <p className="pb-[10px] text-[16px] leading-[22px] text-text-primary">{COPY["tour.lead"]}</p>
          <PrimaryButton disabled={!ready} onClick={() => onDone(Math.round((Date.now() - started) / 1000))} testId="tour-continue">
            {COPY["task.continue"]}
          </PrimaryButton>
        </div>
        <PhotoGrid items={newestFirst} />
        <Viewer />
      </main>
    </AppStoreProvider>
  );
}

export function BlockScreen({ block, onDone }: { block: 1 | 2; onDone: () => void }) {
  return (
    <Screen testId="task-block" footer={<PrimaryButton onClick={onDone}>{COPY["task.continue"]}</PrimaryButton>}>
      <div className="grid min-h-[50vh] place-items-center">
        <Title>{fill("block.header", { n: block })}</Title>
      </div>
    </Screen>
  );
}

/** Three cards, then a guided try: "Type beach" and the hints light up (spec §12.4). */
export function TutorialScreen({ onDone }: { onDone: (ms: number) => void }) {
  const [started] = useState(() => Date.now());
  const [card, setCard] = useState(0);
  const cards = [COPY["tutorial.1"], COPY["tutorial.2"], COPY["tutorial.3"]];
  if (card < cards.length) {
    return (
      <Screen testId="task-tutorial" footer={<PrimaryButton onClick={() => setCard(card + 1)}>{COPY["task.continue"]}</PrimaryButton>}>
        <p className="text-[15px] text-text-secondary">{card + 1} / {cards.length}</p>
        <Body>{cards[card]}</Body>
      </Screen>
    );
  }
  return (
    <AppStoreProvider isolated start={{ version: "pinpoint" }}>
      <TutorialTry onDone={() => onDone(Date.now() - started)} />
    </AppStoreProvider>
  );
}

function TutorialTry({ onDone }: { onDone: () => void }) {
  const [query, setQuery] = useState<string | null>(null);
  const nav: SearchNav = {
    query,
    showResults: (text) => {
      scrollToTop();
      setQuery(text.trim());
    },
    toSheet: () => setQuery(null),
    close: null,
    toolbar: <TutorialBanner onDone={onDone} />,
  };
  return (
    <div className="tutorial-try flex min-h-full flex-col" data-testid="task-tutorial-try">
      <SearchView nav={nav} />
    </div>
  );
}

function TutorialBanner({ onDone }: { onDone: () => void }) {
  const { compose } = useApp();
  const typed = ` ${fold(compose.rawText)} `.includes(" beach ");
  return (
    <div className="mx-[16px] mb-[8px] flex items-center gap-[12px] rounded-[16px] bg-[var(--card-tonal)] px-[14px] py-[10px]" data-testid="tutorial-banner" onMouseDown={(e) => e.preventDefault()}>
      <p className="flex-1 text-[15px] leading-[21px] text-text-primary">{typed ? COPY["tutorial.try"] : COPY["tutorial.tryPrompt"]}</p>
      {typed && (
        <button type="button" onClick={onDone} className="h-[40px] shrink-0 rounded-full bg-primary px-[16px] text-[15px] text-on-primary" data-testid="tutorial-continue">
          {COPY["task.continue"]}
        </button>
      )}
    </div>
  );
}

/** The ease question after each block (spec §12.1, SEQ 1–7). */
export function SeqScreen({ onDone }: { onDone: (score: number) => void }) {
  const [score, setScore] = useState<number | null>(null);
  return (
    <Screen testId="task-seq" footer={<PrimaryButton disabled={score === null} onClick={() => onDone(score!)}>{COPY["task.continue"]}</PrimaryButton>}>
      <Body>{COPY["seq.question"]}</Body>
      <div role="radiogroup" aria-label={COPY["seq.question"]} className="mt-[24px] grid grid-cols-7 gap-[6px]">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={score === n}
            onClick={() => setScore(n)}
            className={`h-[48px] rounded-[12px] text-[18px] ${score === n ? "bg-primary text-on-primary" : "bg-tile-neutral text-text-primary"}`}
          >
            {n}
          </button>
        ))}
      </div>
    </Screen>
  );
}

/** Preference and an optional comment (spec §12.1). */
export function FinalScreen({ onDone }: { onDone: (choice: string, comment: string) => void }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const options = [COPY["pref.v1"], COPY["pref.v2"], COPY["pref.none"]];
  return (
    <Screen testId="task-final" footer={<PrimaryButton disabled={!choice} onClick={() => onDone(choice!, comment.trim())}>{COPY["task.continue"]}</PrimaryButton>}>
      <Body>{COPY["pref.question"]}</Body>
      <div role="radiogroup" className="mt-[16px] flex flex-col gap-[8px]">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={choice === o}
            onClick={() => setChoice(o)}
            className={`h-[52px] rounded-[14px] px-[16px] text-left text-[17px] ${choice === o ? "bg-tonal text-on-tonal" : "bg-tile-neutral text-text-primary"}`}
          >
            {o}
          </button>
        ))}
      </div>
      <label className="mt-[28px] block text-[17px] text-text-primary">
        {COPY["final.comment"]}
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value.slice(0, 1000))}
          rows={4}
          className="mt-[10px] block w-full rounded-[14px] border border-[var(--hint-border)] p-[12px] text-[17px] text-text-primary outline-none focus:border-primary"
          data-testid="final-comment"
        />
      </label>
    </Screen>
  );
}

/** The end of a visitor demo (?demo=1): nothing was saved, so no file; point to the real results instead. */
export function DemoThanksScreen() {
  const router = useRouter();
  return (
    <Screen testId="task-thanks-demo" footer={<PrimaryButton onClick={() => router.push("/dashboard")} testId="see-results">See the real results</PrimaryButton>}>
      <Title>Thanks for trying Pinpoint</Title>
      <Body muted>This was a demo, so nothing you did was saved or sent. The dashboard shows how the real testers did.</Body>
    </Screen>
  );
}

/** Thank you, and the file (the webhook is the main channel on phones, edgecase §12). */
export function ThanksScreen({ onDownload }: { onDownload: () => void }) {
  return (
    <Screen testId="task-thanks" footer={<PrimaryButton onClick={onDownload} testId="download">{COPY["final.download"]}</PrimaryButton>}>
      <Title>{COPY["final.thanks"]}</Title>
      <Body muted>{COPY["final.iosHint"]}</Body>
    </Screen>
  );
}
