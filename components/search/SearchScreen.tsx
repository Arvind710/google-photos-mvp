"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  SendIcon,
  TextScanIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "@/components/icons";
import { FeatureBoundary } from "@/components/feature/FeatureBoundary";
import { ExploreBar } from "@/components/pinpoint/ExploreBar";
import { MoreSheet } from "@/components/pinpoint/MoreSheet";
import { CheckRow, HintRow, PinpointPanel, RescueCard, StatusLine, WhyLine } from "@/components/pinpoint/PinpointPanel";
import { TokenInput } from "@/components/pinpoint/TokenInput";
import { UnderTheHood } from "@/components/pinpoint/UnderTheHood";
import { UndoSnackbar } from "@/components/pinpoint/UndoSnackbar";
import { usePinpoint, type PP } from "@/components/pinpoint/usePinpoint";
import { AskGlyph } from "@/components/shell/AskGlyph";
import { RoundButton } from "@/components/shell/RoundButton";
import { Viewer } from "@/components/viewer/Viewer";
import { library, pl } from "@/lib/library";
import { resolveQuery, runSearch } from "@/lib/engine/search";
import { summarise } from "@/lib/engine/summary";
import { EMPTY_COMPOSE, derive } from "@/lib/parse/compose";
import { AI_DEBOUNCE, askAI, needsAI, settleAI } from "@/lib/parse/client";
import { useApp } from "@/lib/store/AppStore";
import { BottomPill, GeminiToggle, Shimmer, useShimmer } from "./AskParts";
import { NoResults } from "./NoResults";
import { Results } from "./Results";
import { completions } from "./suggest";

/**
 * The Search tab (capture §4–§5, spec §10–§11). One screen, two versions
 * (architecture P4): Today's search (the app as it is) and Pinpoint, which
 * adds chips, the live count and the panel on top of the SAME parse and
 * engine. The sheet is /search; results live at /search?q=… so the back
 * swipe and a refresh behave. What was typed lives in the store, so the same
 * words carry across a version switch (the demo's reveal, edgecase §8).
 *
 * Pinpoint sits in a FeatureBoundary whose fallback is Today's search: a
 * defect degrades to the plain app, never to a broken card (edgecase E6).
 */
const FACES = ["Kabir", "Ananya", "Mom", "Meera", "Rohan"];
const ASK_SUGGESTIONS = ["Which café do I go to most?", "What did I do last December?"];
const ASK_PROMPTS = ["Do I take more photos of nature or cities?", "Show me September over the years", "What usually makes me smile in my photos?", "What did I do in December?"];

const resultsUrl = (text: string) => `/search?q=${encodeURIComponent(text.trim())}`;

/** Navigate within the app, keeping the version and demo flags in the URL. */
function useGo() {
  const router = useRouter();
  const { href } = useApp();
  return (path: string) => router.push(href(path));
}

export function SearchScreen() {
  const params = useSearchParams();
  const q = params.get("q");
  const { version, compose, setCompose, hood, setHood, ask } = useApp();
  const pinpoint = usePinpoint();
  useAIParse();

  // Arriving at results by URL (a submit, a refresh, a shared link): the words
  // are the URL's. Edits made on the results page don't change the URL, so
  // this runs only when the query itself changes.
  useEffect(() => {
    if (q !== null && compose.rawText.trim() !== q.trim()) setCompose({ ...EMPTY_COMPOSE, rawText: q });
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = q === null ? <TodaySheet /> : <TodayResults query={q} />;
  if (version !== "pinpoint" || !pinpoint.result) return today;
  const pp = pinpoint as PP;
  return (
    <FeatureBoundary fallback={today}>
      {q === null ? <PinpointSheet pp={pp} /> : <PinpointResults pp={pp} />}
      <UndoSnackbar raised={ask} />
      {hood && <UnderTheHood pp={pp} onClose={() => setHood(false)} />}
    </FeatureBoundary>
  );
}


// ---- The AI parser, for both versions (spec §8.5, D17) ------------------------------------------

/**
 * 700 ms after typing stops, ask the AI about text the local parser couldn't
 * fully read. The answer merges only if it's still fresh (the store checks).
 */
function useAIParse() {
  const { compose, mergeAI } = useApp();
  const latest = useRef(compose);
  useEffect(() => {
    latest.current = compose;
  });
  useEffect(() => {
    const text = compose.rawText;
    if (compose.ai?.text.trim() === text.trim() || !needsAI(text)) return;
    const timer = setTimeout(() => {
      const edits = latest.current.edits ?? 0;
      askAI(text, (a) => mergeAI({ ...a, text, edits }));
    }, AI_DEBOUNCE);
    return () => clearTimeout(timer);
  }, [compose.rawText]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Wait for the AI (≤ 1.5 s, both versions), then open results. */
function useShowResults() {
  const go = useGo();
  const { compose, mergeAI, addRecent } = useApp();
  /** `fresh`: the text was just set as a whole new search (no chip edits yet). */
  return async (text: string, fresh = false) => {
    const v = text.trim();
    if (!v) return;
    const edits = fresh ? 0 : compose.edits ?? 0;
    await settleAI(text, (a) => mergeAI({ ...a, text, edits }));
    addRecent(v);
    go(resultsUrl(text));
  };
}

// ---- Shared pieces ------------------------------------------------------------------------------

/** The sheet's landing (capture §4.1): faces, recents, Ask suggestions, the owner, categories. */
function Landing({ onPick, ask = false }: { onPick: (q: string) => void; ask?: boolean }) {
  const { recent } = useApp();
  return (
    <>
      <div className="flex items-center gap-[10px] px-[27px] pb-[10px] pt-[14px]">
        {FACES.map((name) => {
          const p = library.people.find((x) => x.name === name)!;
          return (
            <button key={name} type="button" aria-label={name} onClick={() => onPick(name)} className="h-[48px] w-[48px] overflow-hidden rounded-full">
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
          <Row key={r} icon={<HistoryIcon size={24} />} label={r} onClick={() => onPick(r)} />
        ))}
        {ask ? (
          ASK_PROMPTS.map((s, i) => <Row key={s} icon={<AskGlyph size={24} />} label={s} inert last={i === ASK_PROMPTS.length - 1} />)
        ) : (
          <>
            {ASK_SUGGESTIONS.map((s) => (
              <Row key={s} icon={<AskGlyph size={24} />} label={s} inert />
            ))}
            <Row
              icon={
                // eslint-disable-next-line @next/next/no-img-element -- static avatar
                <img src="/people/riya.webp" alt="" className="h-[30px] w-[30px] rounded-full object-cover" />
              }
              label="Riya Sharma"
              onClick={() => onPick("Riya")}
            />
            <Row icon={<ScreenshotIcon size={24} />} label="Screenshots" onClick={() => onPick("screenshots")} />
            <Row icon={<AnimationIcon size={24} />} label="Animations" inert />
            <Row icon={<DocumentIcon size={24} />} label="Document" onClick={() => onPick("documents")} />
            <Row icon={<SelfieIcon size={24} />} label="Selfies" onClick={() => onPick("selfies")} last />
          </>
        )}
      </ul>
    </>
  );
}

/** Submitting a search in Today's search: the words become the whole search. */
function useSubmit() {
  const { setCompose } = useApp();
  const show = useShowResults();
  return (text: string) => {
    setCompose({ ...EMPTY_COMPOSE, rawText: text.trim() });
    void show(text.trim(), true);
  };
}

// ---- Today's search: the sheet ------------------------------------------------------------------

function TodaySheet() {
  const { ask } = useApp();
  return ask ? <AskSheet /> : <ClassicSheet />;
}

/** Ask mode (capture §5): back button, faces, suggestions, and the input at the BOTTOM. */
function AskSheet() {
  const go = useGo();
  const submit = useSubmit();
  const { compose, setCompose } = useApp();
  const text = compose.rawText;
  const setText = (rawText: string) => setCompose({ ...EMPTY_COMPOSE, rawText });
  const typed = text.trim().length > 0;
  const suggestions = useMemo(() => completions(text), [text]);
  return (
    <main className="min-h-full bg-surface" data-testid="search-sheet" data-mode="ask">
      <div className="px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => go("/")}>
          <BackIcon size={22} />
        </RoundButton>
      </div>
      <ExploreBar onTry={setText} />
      {!typed ? (
        <Landing onPick={submit} ask />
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
function ClassicSheet() {
  const go = useGo();
  const submit = useSubmit();
  const { compose, setCompose } = useApp();
  const text = compose.rawText;
  const setText = (rawText: string) => setCompose({ ...EMPTY_COMPOSE, rawText });
  const inputRef = useRef<HTMLInputElement>(null);
  const typed = text.trim().length > 0;
  const suggestions = useMemo(() => completions(text), [text]);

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
            <button
              type="button"
              aria-label="Clear"
              onClick={() => {
                setText("");
                inputRef.current?.focus();
              }}
              className="text-text-primary"
            >
              <ClearIcon size={22} />
            </button>
          )}
        </form>
        <RoundButton label="Close search" onClick={() => go("/")}>
          <CloseIcon size={26} />
        </RoundButton>
      </div>
      <ExploreBar onTry={setText} />

      {!typed ? (
        <Landing onPick={submit} />
      ) : (
        <div className="px-[16px]">
          <p className="pb-[4px] pt-[12px] text-[15px] text-text-secondary">Suggestions</p>
          <ul>
            {suggestions.map((s) => (
              <Row key={s} label={<Bolded full={s} typed={text} />} onClick={() => submit(s)} plain />
            ))}
            <Row icon={<SearchIcon size={24} />} label={text.trim()} onClick={() => submit(text)} />
            <Row
              icon={<TextScanIcon size={24} />}
              label={
                <span>
                  “{text.trim()}”<span className="block text-[15px] text-text-placeholder">Text matches</span>
                </span>
              }
              onClick={() => submit(text)}
              last
            />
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

// ---- Today's search: results ----------------------------------------------------------------------

function ResultsHeaderRow() {
  return (
    <div className="flex items-center justify-between px-[16px] pb-[4px]">
      <GeminiToggle />
      <span className="flex gap-[18px] text-text-secondary">
        <span data-inert>
          <ThumbUpIcon size={24} />
        </span>
        <span data-inert>
          <ThumbDownIcon size={24} />
        </span>
      </span>
    </div>
  );
}

function TodayResults({ query }: { query: string }) {
  const go = useGo();
  const { ask, compose } = useApp();
  // The same reading Pinpoint would use: the local parse, plus the AI's if it read exactly this text (P4).
  const ai = compose.ai?.text.trim() === query.trim() ? compose.ai : undefined;
  const { result, summary } = useMemo(() => {
    const parsed = ai ? derive({ ...EMPTY_COMPOSE, rawText: query, ai }, pl) : resolveQuery(query, pl);
    const r = runSearch(parsed.terms, pl, { hasText: query.trim().length > 0 });
    return { result: r, summary: summarise(parsed.terms, r.results, library.vocab.cities) };
  }, [query, ai]);
  const loading = useShimmer(`${ask}:${query}`);
  const [expanded, setExpanded] = useState(false);
  const title = query.charAt(0).toUpperCase() + query.slice(1);

  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: ask ? "calc(var(--safe-bottom) + 90px)" : 40 }} data-testid="results-page">
      <header className="sticky top-0 z-20 flex items-center gap-[12px] bg-gradient-to-b from-surface via-surface/95 to-surface/0 px-[16px] pb-[14px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => go("/search")}>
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
              onClick={() => go("/search")}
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
      <ResultsHeaderRow />
      <ExploreBar />
      {ask ? (
        loading ? (
          <Shimmer />
        ) : (
          <>
            <AskSummary text={summary.text} expanded={expanded} onToggle={() => setExpanded((e) => !e)} />
            {result.N > 0 && <Results ranked={result.results} variant="ask" related={summary.related} onRelated={(q) => go(resultsUrl(q))} />}
          </>
        )
      ) : result.N === 0 ? (
        <NoResults />
      ) : (
        <Results ranked={result.results} />
      )}
      {ask && <BottomPill placeholder="Search or follow up" onClick={() => go("/search")} />}
      <Viewer />
    </main>
  );
}

function AskSummary({ text, expanded, onToggle }: { text: string; expanded: boolean; onToggle: () => void }) {
  return (
    <>
      <p className={`px-[16px] pt-[14px] text-[17px] leading-[25px] text-text-primary ${expanded ? "" : "line-clamp-3"}`} data-testid="ask-summary">
        {text}
      </p>
      {text.length > 150 && (
        <button type="button" onClick={onToggle} className="px-[16px] pt-[8px] text-[17px] text-primary">
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}

// ---- Pinpoint: the sheet ------------------------------------------------------------------------------

/**
 * Pinpoint while composing (spec §9.1–§9.8, §11.3): the token input, then the
 * panel (status, hints / check / rescue, Show). Nothing typed: the status cue
 * sits above the usual landing. In Ask mode the input is the bottom pill and
 * the panel floats above it as a glass card (D24).
 */
function PinpointSheet({ pp }: { pp: PP }) {
  const go = useGo();
  const showResults = useShowResults();
  const { ask, setCompose } = useApp();
  const [more, setMore] = useState(false);
  const raw = pp.compose.rawText;
  const typed = pp.derived.hasText || pp.derived.terms.length > 0;

  const show = () => {
    if (pp.result.N === 0 || !raw.trim()) return;
    void showResults(raw);
  };
  const start = (text: string) => setCompose({ ...EMPTY_COMPOSE, rawText: text });
  const pickAndShow = (text: string) => {
    start(text);
    void showResults(text, true);
  };
  const input = <TokenInput pp={pp} onSubmit={show} autoFocus wrap fewer={pp.result.rescue?.kind === "fewer"} className={ask ? "min-h-[56px] flex-1" : "flex-1"} />;
  const panel = <PinpointPanel pp={pp} onShow={show} onMore={() => setMore(true)} />;

  return (
    <main className="min-h-full bg-surface" data-testid="search-sheet" data-mode={ask ? "ask" : undefined} data-version="pinpoint">
      {ask ? (
        <div className="px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
          <RoundButton label="Back" onClick={() => go("/")}>
            <BackIcon size={22} />
          </RoundButton>
        </div>
      ) : (
        <div className="sticky top-0 z-20 flex items-start gap-[10px] bg-surface px-[16px] pb-[6px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
          {input}
          <RoundButton label="Close search" onClick={() => go("/")}>
            <CloseIcon size={26} />
          </RoundButton>
        </div>
      )}
      <ExploreBar onTry={start} />
      {ask ? (
        <>
          {!typed && <Landing onPick={pickAndShow} ask />}
          <div className="fixed inset-x-[12px] z-40 flex flex-col gap-[10px]" style={{ bottom: "calc(var(--safe-bottom) + 12px)" }}>
            {typed && <div className="glass max-h-[52vh] overflow-y-auto rounded-[24px]">{panel}</div>}
            {input}
          </div>
        </>
      ) : (
        <>
          {panel}
          {!typed && <Landing onPick={pickAndShow} />}
        </>
      )}
      {more && <MoreSheet pp={pp} onClose={() => setMore(false)} />}
    </main>
  );
}

// ---- Pinpoint: results ---------------------------------------------------------------------------------

/**
 * Pinpoint's results (spec §9.9, D25, D31): the token input stays live and
 * every edit recomputes at once; the status line, the "Matching …" line, and
 * one refinement row (hints when too broad, the check row when it fits), then
 * the grid. Rescue replaces the grid when nothing matches.
 */
function PinpointResults({ pp }: { pp: PP }) {
  const go = useGo();
  const { ask } = useApp();
  const [more, setMore] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { result, derived } = pp;
  const raw = pp.compose.rawText;
  const loading = useShimmer(`${ask}:${raw}`);
  const summary = useMemo(() => summarise(derived.terms, result.results, library.vocab.cities), [derived.terms, result.results]);
  const title = raw.trim().charAt(0).toUpperCase() + raw.trim().slice(1);
  const fewer = result.rescue?.kind === "fewer";

  const refine = (
    <div className="px-[16px] pt-[4px]" data-testid="pinpoint-refine" data-state={result.state}>
      <StatusLine pp={pp} />
      <WhyLine pp={pp} />
      {result.state === "TOO_BROAD" && <HintRow pp={pp} compact onMore={() => setMore(true)} />}
      {result.state === "FITS" && <CheckRow pp={pp} compact />}
      {result.state === "ZERO" && <RescueCard pp={pp} />}
    </div>
  );
  const grid = result.N > 0 && <Results ranked={result.results} fits={result.state === "FITS"} variant={ask ? "ask" : "classic"} related={ask ? summary.related : []} onRelated={(q) => go(resultsUrl(q))} />;

  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: ask ? "calc(var(--safe-bottom) + 90px)" : 40 }} data-testid="results-page" data-version="pinpoint">
      <header className="sticky top-0 z-20 flex items-center gap-[10px] bg-surface px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => go("/search")}>
          <BackIcon size={22} />
        </RoundButton>
        {ask ? (
          <h1 className="min-w-0 flex-1 truncate text-center text-[20px] text-text-primary" data-testid="ask-title">
            {title}
          </h1>
        ) : (
          <TokenInput pp={pp} onSubmit={() => undefined} fewer={fewer} className="flex-1" />
        )}
        <RoundButton label="More options" inert>
          <MoreIcon size={24} />
        </RoundButton>
      </header>
      <ResultsHeaderRow />
      <ExploreBar />
      {ask ? (
        loading ? (
          <Shimmer />
        ) : (
          <>
            {result.N > 0 && <AskSummary text={summary.text} expanded={expanded} onToggle={() => setExpanded((e) => !e)} />}
            {refine}
            {grid}
          </>
        )
      ) : (
        <>
          {refine}
          {grid}
        </>
      )}
      {ask && (
        <div className="fixed inset-x-[12px] z-40" style={{ bottom: "calc(var(--safe-bottom) + 12px)" }}>
          <TokenInput pp={pp} onSubmit={() => undefined} fewer={fewer} className="h-[56px]" />
        </div>
      )}
      {more && <MoreSheet pp={pp} onClose={() => setMore(false)} />}
      <Viewer />
    </main>
  );
}
