"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import { PinpointLog } from "@/components/pinpoint/PinpointLog";
import { CheckRow, HintRow, PinpointPanel, RescueCard, StatusLine, WhyLine } from "@/components/pinpoint/PinpointPanel";
import { TokenInput } from "@/components/pinpoint/TokenInput";
import { UnderTheHood } from "@/components/pinpoint/UnderTheHood";
import { UndoSnackbar } from "@/components/pinpoint/UndoSnackbar";
import { usePinpoint, type PP } from "@/components/pinpoint/usePinpoint";
import { AiLabel, AiSparkle } from "@/components/pinpoint/Ai";
import { AskGlyph } from "@/components/shell/AskGlyph";
import { RoundButton } from "@/components/shell/RoundButton";
import { Viewer } from "@/components/viewer/Viewer";
import { library, pl } from "@/lib/library";
import { resolveQuery, runSearch } from "@/lib/engine/search";
import { summarise } from "@/lib/engine/summary";
import { EMPTY_COMPOSE, derive, enteredText } from "@/lib/parse/compose";
import type { Item, Term } from "@/lib/engine/types";
import { AI_DEBOUNCE, askAI, needsAI, settleAI } from "@/lib/parse/client";
import { flagged, useApp, type Version } from "@/lib/store/AppStore";
import { scrollToTop } from "@/lib/task/visible";
import { BottomPill, GeminiToggle, Shimmer, useShimmer } from "./AskParts";
import { NoResults } from "./NoResults";
import { Results } from "./Results";
import { ResultsMenu } from "./ResultsMenu";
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

/**
 * Where a bar fixed to the bottom sits: above the home indicator, or on top of
 * the keyboard while one is open (`--kb`, set by KeyboardFix; edgecase §10A.2).
 */
export const BOTTOM_BAR = "max(calc(var(--safe-bottom) + 12px), calc(var(--kb, 0px) + 8px))";

/** A results page as it rendered: what the test harness logs as results_shown (spec §13.2). */
export type ResultsInfo = { query: string; terms: Term[]; N: number; results: Item[]; parser: "local" | "ai" };

/**
 * Where the search screen goes, and what surrounds it. In the app, views are
 * routes (/search, /search?q=…) and ✕ returns to Photos. Task mode (/test)
 * keeps the view in local state, puts its timer where ✕ / ⋯ sit and its
 * controls where the Gemini row sits (the same height, so the first-screen
 * layout of D26 is unchanged), and adds "This is it" to the viewer. The
 * search itself is the same code in both.
 */
export type SearchNav = {
  query: string | null;
  /** `version`: the results are for this version (the ⋯ menu's switch), not the current one. */
  showResults: (text: string, version?: Version) => void;
  toSheet: () => void;
  close: (() => void) | null;
  corner?: ReactNode;
  toolbar?: ReactNode;
  viewerActions?: (itemId: string) => ReactNode;
  onResults?: (r: ResultsInfo) => void;
  /** Pinpoint's "Try" tips on an empty search (the app; never task mode, where they'd give answers away). */
  tips?: boolean;
};

const NavCtx = createContext<SearchNav | null>(null);
const useNav = () => useContext(NavCtx)!;

/** The Search tab route: views are URLs, and every link keeps the version and demo flags. */
export function SearchScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const { href, explore, ask } = useApp();
  // Sheet ⇄ results is the same page with a different ?q=, so it changes the URL in place
  // (Next keeps useSearchParams in step with history.pushState): no server round trip, so it
  // works on a flaky network and in airplane mode (edgecase §11). Back and refresh still work.
  const within = (url: string, version?: Version) => {
    window.history.pushState(null, "", version ? flagged(url, { version, explore, ask }) : href(url));
    scrollToTop();
  };
  const nav: SearchNav = {
    query: params.get("q"),
    showResults: (text, version) => within(resultsUrl(text), version),
    toSheet: () => within("/search"),
    close: () => router.push(href("/")),
    tips: true,
  };
  return <SearchView nav={nav} />;
}

export function SearchView({ nav }: { nav: SearchNav }) {
  const q = nav.query;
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
  if (version !== "pinpoint" || !pinpoint.result) return <NavCtx.Provider value={nav}>{today}</NavCtx.Provider>;
  const pp = pinpoint as PP;
  return (
    <NavCtx.Provider value={nav}>
      <FeatureBoundary fallback={today}>
        {q === null ? <PinpointSheet pp={pp} /> : <PinpointResults pp={pp} />}
        {nav.onResults && <PinpointLog pp={pp} results={q !== null} />}
        <UndoSnackbar raised={ask} />
        {hood && <UnderTheHood pp={pp} onClose={() => setHood(false)} />}
      </FeatureBoundary>
    </NavCtx.Provider>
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
  const nav = useNav();
  const { compose, mergeAI, addRecent } = useApp();
  /** `fresh`: the text was just set as a whole new search (no chip edits yet). */
  return async (text: string, fresh = false) => {
    const v = text.trim();
    if (!v) return;
    const edits = fresh ? 0 : compose.edits ?? 0;
    await settleAI(text, (a) => mergeAI({ ...a, text, edits }));
    addRecent(v);
    nav.showResults(text);
  };
}

/**
 * Tell the harness what a results page shows, once per distinct result (the
 * first search, and each settled refinement after it; spec §9.8–§9.9). A no-op
 * in the app, where nothing listens.
 */
function useReportResults(query: string, terms: Term[], results: Item[], parser: ResultsInfo["parser"]) {
  const { onResults } = useNav();
  const key = `${query}|${terms.map((t) => `${t.id}~${t.certainty}`).join(",")}|${results.map((it) => it.id).join(",")}`;
  const latest = useRef({ query, terms, results, parser });
  useEffect(() => {
    latest.current = { query, terms, results, parser };
  });
  useEffect(() => {
    if (!onResults) return;
    const r = latest.current;
    onResults({ query: r.query, terms: r.terms, N: r.results.length, results: r.results, parser: r.parser });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const nav = useNav();
  const submit = useSubmit();
  const { compose, setCompose } = useApp();
  const text = compose.rawText;
  const setText = (rawText: string) => setCompose({ ...EMPTY_COMPOSE, rawText });
  const typed = text.trim().length > 0;
  const suggestions = useMemo(() => completions(text), [text]);
  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: "calc(var(--safe-bottom) + 90px)" }} data-testid="search-sheet" data-mode="ask">
      <div className="px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        {nav.close && (
          <RoundButton label="Back" onClick={nav.close}>
            <BackIcon size={22} />
          </RoundButton>
        )}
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
        style={{ bottom: BOTTOM_BAR }}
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
  const nav = useNav();
  const submit = useSubmit();
  const { compose, setCompose } = useApp();
  const text = compose.rawText;
  const setText = (rawText: string) => setCompose({ ...EMPTY_COMPOSE, rawText });
  const inputRef = useRef<HTMLInputElement>(null);
  const typed = text.trim().length > 0;
  const suggestions = useMemo(() => completions(text), [text]);

  return (
    <main className="min-h-full bg-surface" data-testid="search-sheet">
      <div className="sticky top-[var(--vvtop,0px)] z-20 flex items-center gap-[10px] bg-surface px-[16px] pb-[10px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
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
        <Corner nav={nav} />
      </div>
      {nav.toolbar}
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

/** Top right of the sheet: ✕ back to Photos in the app; the timer in task mode. */
function Corner({ nav }: { nav: SearchNav }) {
  if (nav.corner) return <>{nav.corner}</>;
  if (!nav.close) return null;
  return (
    <RoundButton label="Close search" onClick={nav.close}>
      <CloseIcon size={26} />
    </RoundButton>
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
  const nav = useNav();
  const { ask, compose } = useApp();
  // The same reading Pinpoint would use: the local parse, plus the AI's if it read exactly this text (P4).
  const ai = compose.ai?.text.trim() === query.trim() ? compose.ai : undefined;
  const { result, summary } = useMemo(() => {
    const parsed = ai ? derive({ ...EMPTY_COMPOSE, rawText: query, ai }, pl) : resolveQuery(query, pl);
    const r = runSearch(parsed.terms, pl, { hasText: query.trim().length > 0 });
    return { result: r, summary: { ...summarise(parsed.terms, r.results, library.vocab.cities), terms: parsed.terms } };
  }, [query, ai]);
  const loading = useShimmer(`${ask}:${query}`);
  const [expanded, setExpanded] = useState(false);
  const title = query.charAt(0).toUpperCase() + query.slice(1);
  useReportResults(query, summary.terms, result.results, ai ? "ai" : "local");

  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: ask ? "calc(var(--safe-bottom) + 90px)" : 40 }} data-testid="results-page">
      <header className="sticky top-[var(--vvtop,0px)] z-20 flex items-center gap-[12px] bg-gradient-to-b from-surface via-surface/95 to-surface/0 px-[16px] pb-[14px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={nav.toSheet}>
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
              onClick={nav.toSheet}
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
        {nav.corner ?? <ResultsMore />}
      </header>
      {nav.toolbar ?? <ResultsHeaderRow />}
      <ExploreBar />
      {ask ? (
        loading ? (
          <Shimmer />
        ) : (
          <>
            <AskSummary text={summary.text} expanded={expanded} onToggle={() => setExpanded((e) => !e)} />
            {result.N > 0 && <Results ranked={result.results} variant="ask" related={summary.related} onRelated={nav.showResults} />}
          </>
        )
      ) : result.N === 0 ? (
        <NoResults />
      ) : (
        <Results ranked={result.results} />
      )}
      {ask && <BottomPill placeholder="Search or follow up" onClick={nav.toSheet} />}
      <Viewer actions={nav.viewerActions} />
    </main>
  );
}

/**
 * The ⋯ on a results page: the app's menu, with Pinpoint's switch at the top.
 * Switching keeps the words (edgecase §8): if they were refined on Pinpoint's
 * results, Today's search shows the refined words. Not in task mode, where the
 * timer takes this corner (criterion 12).
 */
function ResultsMore() {
  const nav = useNav();
  const { version, setVersion, compose, setCompose, ask } = useApp();
  return (
    <ResultsMenu
      pinpoint={version === "pinpoint"}
      ask={ask}
      onPinpoint={(on) => {
        const version = on ? "pinpoint" : "today";
        setVersion(version);
        // Words refined on the results page get their own results URL, flagged for the new version
        // (Next keeps the last URL it saw, so the flag can't be edited after the push).
        const words = compose.rawText.trim();
        if (words && words !== (nav.query ?? "").trim()) nav.showResults(words, version);
      }}
      onNewSearch={() => {
        setCompose(EMPTY_COMPOSE);
        nav.toSheet();
      }}
    />
  );
}

function AskSummary({ text, expanded, onToggle }: { text: string; expanded: boolean; onToggle: () => void }) {
  // "Show more" whenever three lines can't hold it, measured on the real width (a 150-character
  // rule left a shorter summary cut off with no way to read it on a phone).
  const ref = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, expanded]);
  return (
    <>
      <p ref={ref} className={`px-[16px] pt-[14px] text-[17px] leading-[25px] text-text-primary ${expanded ? "" : "line-clamp-3"}`} data-testid="ask-summary">
        {text}
      </p>
      {(expanded || cut) && (
        <button type="button" onClick={onToggle} className="px-[16px] pt-[8px] text-[17px] text-primary" data-testid="ask-more">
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
  const nav = useNav();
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
  // A tip fills the bar with committed words, so the panel shows the feature at once.
  const tryTip = (text: string) => start(`${text} `);
  const pickAndShow = (text: string) => {
    start(text);
    void showResults(text, true);
  };
  const input = <TokenInput pp={pp} onSubmit={show} autoFocus wrap fewer={pp.result.rescue?.kind === "fewer"} ask={ask ? "sheet" : undefined} className={ask ? "min-h-[56px] flex-1" : "flex-1"} />;
  const panel = <PinpointPanel pp={pp} onShow={show} onMore={() => setMore(true)} card={!ask} />;

  return (
    <main className="min-h-full bg-surface" style={ask ? { paddingBottom: "calc(var(--safe-bottom) + 90px)" } : undefined} data-testid="search-sheet" data-mode={ask ? "ask" : undefined} data-version="pinpoint">
      {ask ? (
        <div className="px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
          {nav.close && (
            <RoundButton label="Back" onClick={nav.close}>
              <BackIcon size={22} />
            </RoundButton>
          )}
        </div>
      ) : (
        <div className="sticky top-[var(--vvtop,0px)] z-20 flex items-start gap-[10px] bg-surface px-[16px] pb-[6px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
          {input}
          <Corner nav={nav} />
        </div>
      )}
      {!ask && nav.toolbar}
      <ExploreBar onTry={start} />
      {ask ? (
        <>
          {!typed && nav.tips && <PinpointTips onTry={tryTip} />}
          {!typed && <Landing onPick={pickAndShow} ask />}
          <div className="fixed inset-x-[12px] z-40 flex flex-col gap-[10px]" style={{ bottom: BOTTOM_BAR }}>
            {/* The panel fits between the top of the screen and the bar, keyboard or not. */}
            {typed && (
              <div className="ai-edge-glass overflow-y-auto overscroll-contain rounded-[24px]" style={{ maxHeight: "min(52vh, calc(var(--vvh, 100dvh) - var(--safe-top) - 150px))" }}>
                {panel}
              </div>
            )}
            {input}
          </div>
        </>
      ) : (
        <>
          {panel}
          {!typed && nav.tips && <PinpointTips onTry={tryTip} />}
          {!typed && <Landing onPick={pickAndShow} />}
        </>
      )}
      {more && <MoreSheet pp={pp} onClose={() => setMore(false)} />}
    </main>
  );
}

/**
 * "Try Pinpoint" (P7, PM): on an empty search, examples a first-time user can
 * tap, each saying which part of Pinpoint it shows. Tapping fills the bar;
 * nothing is scripted (the answers are the engine's).
 */
const TIPS: { q: string; title: string; body: string }[] = [
  { q: "goa sunset 2022", title: "Not sure of a detail?", body: "AI finds the one that's likely wrong and fixes it in a tap" },
  { q: "cake", title: "Too many photos?", body: "AI suggests details from your library that single yours out" },
  { q: "rohan wedding sangeet dance", title: "Guessed a detail?", body: "AI shows what's close, with counts" },
  { q: "goa maybe 2022", title: "Unsure? Say “maybe”.", body: "A soft detail ranks photos instead of ruling them out" },
  { q: "whiteboard", title: "Remember words in the photo?", body: "More details → Text in photo" },
  { q: "that bill when the ac guy came, feb or march i think", title: "Type it the way you'd say it.", body: "AI reads the whole sentence" },
];

function PinpointTips({ onTry }: { onTry: (q: string) => void }) {
  return (
    <section className="px-[16px] pb-[6px] pt-[4px]" aria-label="Try Pinpoint" data-testid="pinpoint-tips">
      <AiLabel className="pb-[4px]">Try Pinpoint · tap an example</AiLabel>
      <ul>
        {TIPS.map((t, i) => (
          <li key={t.q} className={i === TIPS.length - 1 ? "" : "border-b border-divider/60"}>
            <button type="button" onClick={() => onTry(t.q)} className="flex w-full items-start gap-[12px] py-[9px] text-left" data-testid="tip" data-q={t.q} aria-label={`Try “${t.q}”: ${t.title} ${t.body}`}>
              <AiSparkle size={20} className="mt-[2px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] text-text-primary">“{t.q}”</span>
                <span className="block text-[14px] leading-[19px] text-text-secondary">
                  {t.title} {t.body}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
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
  const nav = useNav();
  const { ask } = useApp();
  const [more, setMore] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { result, derived } = pp;
  const raw = pp.compose.rawText;
  // "Gemini is thinking" belongs to a submitted search, never to a keystroke (edgecase §10A.3).
  const loading = useShimmer(`${ask}:${nav.query}`);
  const summary = useMemo(() => summarise(derived.terms, result.results, library.vocab.cities), [derived.terms, result.results]);
  // The chat's name is what's entered now, not every word ever typed (edgecase §10A.4).
  const entered = enteredText(pp.compose, derived);
  const title = entered.charAt(0).toUpperCase() + entered.slice(1);
  const fewer = result.rescue?.kind === "fewer";
  useReportResults(raw.trim(), derived.terms, result.results, pp.compose.ai?.text.trim() === raw.trim() ? "ai" : "local");

  const refine = (
    <div className="px-[16px] pt-[4px]" data-testid="pinpoint-refine" data-state={result.state}>
      <StatusLine pp={pp} />
      <WhyLine pp={pp} />
      {result.state === "TOO_BROAD" && <HintRow pp={pp} compact onMore={() => setMore(true)} />}
      {result.state === "FITS" && <CheckRow pp={pp} compact />}
      {result.state === "ZERO" && <RescueCard pp={pp} />}
    </div>
  );
  const grid = result.N > 0 && <Results ranked={result.results} fits={result.state === "FITS"} variant={ask ? "ask" : "classic"} related={ask ? summary.related : []} onRelated={nav.showResults} />;

  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: ask ? "calc(var(--safe-bottom) + 90px)" : 40 }} data-testid="results-page" data-version="pinpoint">
      <header className="sticky top-[var(--vvtop,0px)] z-20 flex items-center gap-[10px] bg-surface px-[16px] pb-[8px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={nav.toSheet}>
          <BackIcon size={22} />
        </RoundButton>
        {ask ? (
          <h1 className="min-w-0 flex-1 truncate text-center text-[20px] text-text-primary" data-testid="ask-title">
            {title}
          </h1>
        ) : (
          <TokenInput pp={pp} onSubmit={() => undefined} fewer={fewer} className="flex-1" />
        )}
        {nav.corner ?? <ResultsMore />}
      </header>
      {nav.toolbar ?? <ResultsHeaderRow />}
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
        <div className="fixed inset-x-[12px] z-40" style={{ bottom: BOTTOM_BAR }}>
          <TokenInput pp={pp} onSubmit={() => undefined} fewer={fewer} ask="results" className="h-[56px]" />
        </div>
      )}
      {more && <MoreSheet pp={pp} onClose={() => setMore(false)} />}
      <Viewer actions={nav.viewerActions} />
    </main>
  );
}
