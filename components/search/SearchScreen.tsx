"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AnimationIcon,
  BackIcon,
  ClearIcon,
  CloseIcon,
  DocumentIcon,
  HistoryIcon,
  MoreIcon,
  ScreenshotIcon,
  SearchIcon,
  SelfieIcon,
  TextScanIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "@/components/icons";
import { AskGlyph } from "@/components/shell/AskGlyph";
import { RoundButton } from "@/components/shell/RoundButton";
import { Viewer } from "@/components/viewer/Viewer";
import { library, pl } from "@/lib/library";
import { resolveQuery, runSearch } from "@/lib/engine/search";
import { useApp } from "@/lib/store/AppStore";
import { NoResults } from "./NoResults";
import { Results } from "./Results";
import { completions } from "./suggest";

/**
 * Classic search, "Today's search" (capture §4, spec §10): the search sheet,
 * typing suggestions, results with the query chip, and the real no-results
 * screen. Results live at /search?q=… so the back swipe and a refresh behave.
 * The engine is the same one Pinpoint uses (architecture P4).
 */
const FACES = ["Kabir", "Ananya", "Mom", "Meera", "Rohan"];
const ASK_SUGGESTIONS = ["Which café do I go to most?", "What did I do last December?"];

export function SearchScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q");
  return q === null ? <SearchSheet onSubmit={(text) => router.push(`/search?q=${encodeURIComponent(text)}`)} /> : <ResultsPage query={q} />;
}

// ---- The sheet: opened, focused, typing ------------------------------------------------------

function SearchSheet({ onSubmit }: { onSubmit: (text: string) => void }) {
  const router = useRouter();
  const { recent, addRecent } = useApp();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const typed = text.trim().length > 0;
  const suggestions = useMemo(() => completions(text), [text]);

  const submit = (value: string) => {
    const v = value.trim();
    if (!v) return;
    addRecent(v);
    onSubmit(v);
  };

  return (
    <main className="min-h-full bg-surface" data-testid="search-sheet">
      <div className="sticky top-0 z-20 flex items-center gap-[10px] bg-surface px-[16px] pb-[10px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <form
          className="glass flex h-[var(--pill-height)] flex-1 items-center gap-[10px] rounded-full px-[14px]"
          onSubmit={(e) => {
            e.preventDefault();
            submit(text);
          }}
          role="search"
        >
          <SearchIcon size={24} className="shrink-0 text-text-primary" />
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search your photos"
            aria-label="Search your photos"
            maxLength={200}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-text-primary outline-none placeholder:text-text-placeholder"
            data-testid="search-input"
          />
          {typed && (
            <button type="button" aria-label="Clear" onClick={() => { setText(""); inputRef.current?.focus(); }} className="text-text-primary">
              <ClearIcon size={22} />
            </button>
          )}
        </form>
        <RoundButton label="Close search" onClick={() => router.push("/")}>
          <CloseIcon size={26} />
        </RoundButton>
      </div>

      {!typed ? (
        <>
          <div className="flex items-center gap-[10px] px-[27px] pb-[10px] pt-[14px]">
            {FACES.map((name) => {
              const p = library.people.find((x) => x.name === name)!;
              return (
                <button key={name} type="button" aria-label={name} onClick={() => submit(name)} className="h-[48px] w-[48px] overflow-hidden rounded-full">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static avatar */}
                  <img src={p.avatar} alt="" className="h-full w-full object-cover" />
                </button>
              );
            })}
            <span data-inert className="grid h-[48px] w-[48px] place-items-center rounded-[14px] bg-tile-neutral text-text-primary">
              <MoreIcon size={22} />
            </span>
          </div>
          <ul className="px-[16px]">
            {recent.map((r) => (
              <Row key={r} icon={<HistoryIcon size={24} />} label={r} onClick={() => submit(r)} />
            ))}
            {ASK_SUGGESTIONS.map((s) => (
              <Row key={s} icon={<AskGlyph size={24} />} label={s} inert />
            ))}
            <Row
              icon={
                // eslint-disable-next-line @next/next/no-img-element -- static avatar
                <img src="/people/riya.webp" alt="" className="h-[30px] w-[30px] rounded-full object-cover" />
              }
              label="Riya Sharma"
              onClick={() => submit("Riya")}
            />
            <Row icon={<ScreenshotIcon size={24} />} label="Screenshots" onClick={() => submit("screenshots")} />
            <Row icon={<AnimationIcon size={24} />} label="Animations" inert />
            <Row icon={<DocumentIcon size={24} />} label="Document" onClick={() => submit("documents")} />
            <Row icon={<SelfieIcon size={24} />} label="Selfies" onClick={() => submit("selfies")} last />
          </ul>
        </>
      ) : (
        <div className="px-[16px]">
          <p className="pb-[4px] pt-[12px] text-[15px] text-text-secondary">Suggestions</p>
          <ul>
            {suggestions.map((s) => (
              <Row key={s} label={<Bolded full={s} typed={text} />} onClick={() => submit(s)} plain />
            ))}
            <Row icon={<SearchIcon size={24} />} label={text.trim()} onClick={() => submit(text)} />
            <Row icon={<TextScanIcon size={24} />} label={<span>“{text.trim()}”<span className="block text-[15px] text-text-placeholder">Text matches</span></span>} onClick={() => submit(text)} last />
          </ul>
        </div>
      )}
    </main>
  );
}

function Row({ icon, label, onClick, inert, last, plain }: { icon?: React.ReactNode; label: React.ReactNode; onClick?: () => void; inert?: boolean; last?: boolean; plain?: boolean }) {
  return (
    <li className={last ? "" : "border-b border-divider/60"}>
      <button
        type="button"
        onClick={onClick}
        data-inert={inert || undefined}
        tabIndex={inert ? -1 : undefined}
        className="flex min-h-[48px] w-full items-center gap-[16px] py-[10px] text-left text-[17px] text-text-primary"
      >
        {!plain && <span className="grid w-[32px] shrink-0 place-items-center">{icon}</span>}
        <span className="min-w-0 flex-1">{label}</span>
      </button>
    </li>
  );
}

/** "bea" typed → "bea" dark, the rest lighter (capture §4.2). */
function Bolded({ full, typed }: { full: string; typed: string }) {
  const t = typed.trim().toLowerCase();
  const at = full.toLowerCase().indexOf(t);
  if (at < 0 || !t) return <>{full}</>;
  return (
    <>
      <span className="text-text-placeholder">{full.slice(0, at)}</span>
      <span className="font-medium">{full.slice(at, at + t.length)}</span>
      <span className="text-text-placeholder">{full.slice(at + t.length)}</span>
    </>
  );
}

// ---- Results ---------------------------------------------------------------------------------

function ResultsPage({ query }: { query: string }) {
  const router = useRouter();
  const result = useMemo(() => {
    const parsed = resolveQuery(query, pl);
    return runSearch(parsed.terms, pl, { hasText: query.trim().length > 0 });
  }, [query]);

  return (
    <main className="min-h-full bg-surface pb-[40px]" data-testid="results-page">
      <header className="sticky top-0 z-20 flex items-center gap-[12px] bg-gradient-to-b from-surface via-surface/95 to-surface/0 px-[16px] pb-[14px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => router.push("/search")}>
          <BackIcon size={22} />
        </RoundButton>
        <button
          type="button"
          onClick={() => router.push("/search")}
          className="flex h-[var(--chip-height)] min-w-0 max-w-[260px] items-center gap-[8px] rounded-[10px] bg-tonal pl-[14px] pr-[10px] text-[17px] text-on-tonal"
          aria-label={`Remove search ${query}`}
          data-testid="query-chip"
        >
          <span className="truncate">{query}</span>
          <CloseIcon size={18} className="shrink-0" />
        </button>
        <span className="flex-1" />
        <RoundButton label="More options" inert>
          <MoreIcon size={24} />
        </RoundButton>
      </header>
      <div className="flex items-center justify-between px-[16px] pb-[4px]">
        <span data-inert className="flex h-[39px] w-[64px] items-center rounded-full bg-[var(--switch-off-track)] px-[4px]" aria-label="Gemini search: off">
          <span className="grid h-[31px] w-[31px] place-items-center rounded-full bg-[var(--switch-off-knob)] text-on-primary">
            <AskGlyph size={18} />
          </span>
        </span>
        <span className="flex gap-[18px] text-text-secondary">
          <span data-inert><ThumbUpIcon size={24} /></span>
          <span data-inert><ThumbDownIcon size={24} /></span>
        </span>
      </div>
      {result.N === 0 ? <NoResults /> : <Results ranked={result.results} />}
      <Viewer />
    </main>
  );
}
