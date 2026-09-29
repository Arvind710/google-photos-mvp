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
import { BottomPill, GeminiToggle, Shimmer, useShimmer } from "./AskParts";
import { NoResults } from "./NoResults";
import { summarise } from "@/lib/engine/summary";
import { SendIcon } from "@/components/icons";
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
  const { ask } = useApp();
  return ask ? <AskSheet onSubmit={onSubmit} /> : <ClassicSheet onSubmit={onSubmit} />;
}

const ASK_PROMPTS = ["Do I take more photos of nature or cities?", "Show me September over the years", "What usually makes me smile in my photos?", "What did I do in December?"];

/** Ask mode (capture §5): back button, faces, suggestions, and the input at the BOTTOM. */
function AskSheet({ onSubmit }: { onSubmit: (text: string) => void }) {
  const router = useRouter();
  const { recent, addRecent } = useApp();
  const [text, setText] = useState("");
  const typed = text.trim().length > 0;
  const suggestions = useMemo(() => completions(text), [text]);
  const submit = (value: string) => {
    const v = value.trim();
    if (!v) return;
    addRecent(v);
    onSubmit(v);
  };
  return (
    <main className="min-h-full bg-surface" data-testid="search-sheet" data-mode="ask">
      <div className="px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => router.push("/")}>
          <BackIcon size={22} />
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
            {ASK_PROMPTS.map((s, i) => (
              <Row key={s} icon={<AskGlyph size={24} />} label={s} inert last={i === ASK_PROMPTS.length - 1} />
            ))}
          </ul>
        </>
      ) : (
        <div className="px-[16px]">
          <p className="pb-[4px] pt-[40px] text-center text-[15px] text-text-secondary">Jump to</p>
          <ul>
            {suggestions.map((s, i) => (
              <Row key={s} label={<Bolded full={s} typed={text} />} onClick={() => submit(s)} plain last={i === suggestions.length - 1} />
            ))}
          </ul>
        </div>
      )}
      <form
        className="glass fixed inset-x-[16px] z-40 flex h-[56px] items-center gap-[10px] rounded-full pl-[22px] pr-[8px]"
        style={{ bottom: "calc(var(--safe-bottom) + 12px)" }}
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
        role="search"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search or ask"
          aria-label="Search or ask"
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
          <button type="submit" aria-label="Send" className="grid h-[40px] w-[40px] place-items-center rounded-full bg-primary text-on-primary">
            <SendIcon size={20} />
          </button>
        )}
      </form>
    </main>
  );
}

/** Classic (Gemini off) sheet (capture §4.1–4.2). */
function ClassicSheet({ onSubmit }: { onSubmit: (text: string) => void }) {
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
  const { ask } = useApp();
  const { result, summary } = useMemo(() => {
    const parsed = resolveQuery(query, pl);
    const r = runSearch(parsed.terms, pl, { hasText: query.trim().length > 0 });
    return { result: r, summary: summarise(parsed.terms, r.results, library.vocab.cities) };
  }, [query]);
  const loading = useShimmer(`${ask}:${query}`);
  const [expanded, setExpanded] = useState(false);
  const title = query.charAt(0).toUpperCase() + query.slice(1);

  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: ask ? "calc(var(--safe-bottom) + 90px)" : 40 }} data-testid="results-page">
      <header className="sticky top-0 z-20 flex items-center gap-[12px] bg-gradient-to-b from-surface via-surface/95 to-surface/0 px-[16px] pb-[14px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => router.push("/search")}>
          <BackIcon size={22} />
        </RoundButton>
        {ask ? (
          <h1 className="min-w-0 flex-1 truncate text-center text-[20px] text-text-primary" data-testid="ask-title">
            {title}
          </h1>
        ) : (
          <>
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
          </>
        )}
        <RoundButton label="More options" inert>
          <MoreIcon size={24} />
        </RoundButton>
      </header>
      <div className="flex items-center justify-between px-[16px] pb-[4px]">
        <GeminiToggle />
        <span className="flex gap-[18px] text-text-secondary">
          <span data-inert><ThumbUpIcon size={24} /></span>
          <span data-inert><ThumbDownIcon size={24} /></span>
        </span>
      </div>
      {ask ? (
        loading ? (
          <Shimmer />
        ) : (
          <>
            <p className={`px-[16px] pt-[14px] text-[17px] leading-[25px] text-text-primary ${expanded ? "" : "line-clamp-3"}`} data-testid="ask-summary">
              {summary.text}
            </p>
            {summary.text.length > 150 && (
              <button type="button" onClick={() => setExpanded((e) => !e)} className="px-[16px] pt-[8px] text-[17px] text-primary">
                {expanded ? "Show less" : "Show more"}
              </button>
            )}
            {result.N > 0 && <Results ranked={result.results} variant="ask" related={summary.related} onRelated={(q) => router.push(`/search?q=${encodeURIComponent(q)}`)} />}
          </>
        )
      ) : result.N === 0 ? (
        <NoResults />
      ) : (
        <Results ranked={result.results} />
      )}
      {ask && <BottomPill placeholder="Search or follow up" onClick={() => router.push("/search")} />}
      <Viewer />
    </main>
  );
}
