"use client";

/**
 * Session state (architecture §10): only what the user did. Everything else
 * (results, counts, hints) is derived by the engine. Resets on reload, except
 * the flags carried in the URL (?v= version, ?explore=1, ?ask=0), so a refresh
 * is always a safe recovery move (edgecase §11).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { EMPTY_COMPOSE, type AIParse, type ComposeState } from "@/lib/parse/compose";

export type Version = "today" | "pinpoint";

export type ViewerState = { ids: string[]; index: number } | null;

export type State = {
  version: Version;
  explore: boolean;
  /** Ask Photos (Gemini) mode, switched by the results toggle (D24). */
  ask: boolean;
  /** The consent sheet was accepted once this session (capture §5). */
  askConsented: boolean;
  viewer: ViewerState;
  recent: string[];
  /**
   * What the person typed and did to the chips (edgecase D13). Both versions
   * read `rawText`; only Pinpoint uses overrides, added chips and escalations.
   */
  compose: ComposeState;
  /** The state before the last chip removal, for "Detail removed · Undo" (spec §9.1). */
  undo: { prev: ComposeState; key: number } | null;
  /** Under the hood drawer (explore mode, ?hood=1). */
  hood: boolean;
};

type Action =
  | { type: "hydrate"; version: Version; explore: boolean; ask: boolean; hood: boolean }
  | { type: "setVersion"; version: Version }
  | { type: "setAsk"; ask: boolean }
  | { type: "consentAsk" }
  | { type: "openViewer"; ids: string[]; index: number }
  | { type: "moveViewer"; index: number }
  | { type: "closeViewer" }
  | { type: "addRecent"; query: string }
  | { type: "setCompose"; compose: ComposeState; undoFrom?: ComposeState }
  | { type: "undo" }
  | { type: "clearUndo" }
  | { type: "setHood"; hood: boolean }
  | { type: "mergeAI"; ai: AIParse };

const initial: State = {
  version: "today",
  explore: false,
  ask: false,
  askConsented: false,
  viewer: null,
  recent: ["Diwali", "screenshots"],
  compose: EMPTY_COMPOSE,
  undo: null,
  hood: false,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate":
      return { ...state, version: action.version, explore: action.explore, ask: action.ask, askConsented: action.ask, hood: action.hood && action.explore };
    case "setVersion":
      // The typed words carry across; Pinpoint-only edits don't, since Today's
      // search has no chips (edgecase §8). Switching back re-parses the words.
      return { ...state, version: action.version, compose: { ...EMPTY_COMPOSE, rawText: state.compose.rawText }, undo: null };
    case "setAsk":
      return { ...state, ask: action.ask };
    case "consentAsk":
      return { ...state, askConsented: true, ask: true };
    case "openViewer":
      return { ...state, viewer: { ids: action.ids, index: action.index } };
    case "moveViewer":
      return state.viewer ? { ...state, viewer: { ...state.viewer, index: action.index } } : state;
    case "closeViewer":
      return { ...state, viewer: null };
    case "addRecent": {
      const q = action.query.trim();
      if (!q) return state;
      return { ...state, recent: [q, ...state.recent.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 2) };
    }
    case "setCompose":
      return {
        ...state,
        compose: action.compose,
        undo: action.undoFrom ? { prev: action.undoFrom, key: (state.undo?.key ?? 0) + 1 } : state.undo,
      };
    case "undo":
      return state.undo ? { ...state, compose: state.undo.prev, undo: null } : state;
    case "clearUndo":
      return { ...state, undo: null };
    case "setHood":
      return { ...state, hood: action.hood };
    case "mergeAI": {
      // Fresh only if it read exactly the current text and no chip was edited since (D17).
      const c = state.compose;
      if (c.rawText.trim() !== action.ai.text.trim() || (c.edits ?? 0) !== action.ai.edits) return state;
      return { ...state, compose: { ...c, ai: action.ai } };
    }
  }
}

/**
 * An internal link that keeps the demo flags (?v=today, ?explore=1, ?ask=0),
 * so a full reload anywhere (a refresh, or Next reloading after a deploy)
 * lands in the same version (edgecase §11).
 */
export function flagged(path: string, s: Pick<State, "version" | "explore" | "ask">): string {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  // Pinpoint is on by default in the app (PM, P7), so the URL records only Today's search.
  if (s.version === "today") params.set("v", "today");
  if (s.explore) params.set("explore", "1");
  // Ask is on by default in the app (PM, P7), so the URL records only Classic.
  if (!s.ask) params.set("ask", "0");
  const q = params.toString().replace(/\+/g, "%20");
  return q ? `${base}?${q}` : base;
}

type Store = State & {
  /** `flagged(path)` for the current flags. */
  href: (path: string) => string;
  setVersion: (v: Version) => void;
  setAsk: (ask: boolean) => void;
  consentAsk: () => void;
  openViewer: (ids: string[], index: number) => void;
  moveViewer: (index: number) => void;
  closeViewer: () => void;
  addRecent: (q: string) => void;
  /** Replace the compose state; pass `undoFrom` when the change removed a chip. */
  setCompose: (compose: ComposeState, undoFrom?: ComposeState) => void;
  undoRemove: () => void;
  clearUndo: () => void;
  setHood: (hood: boolean) => void;
  mergeAI: (ai: AIParse) => void;
};

const Ctx = createContext<Store | null>(null);

/** Keep ?v= / ?ask= in the URL so a refresh keeps them (edgecase §11). */
function writeParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  window.history.replaceState(window.history.state, "", url);
}

/**
 * `isolated` (task mode): a store of its own, started from `start`, that never
 * reads or writes the URL. A tester's address bar never shows a version flag
 * (criterion 12), and each task attempt starts from a clean search.
 */
export function AppStoreProvider({ children, isolated = false, start }: { children: ReactNode; isolated?: boolean; start?: Partial<State> }) {
  // The app starts in Pinpoint and Ask (its defaults, so a cold load doesn't flash the other);
  // task mode's isolated stores start in Today's search and Classic (D24) unless `start` says
  // otherwise (each attempt sets its version).
  const [state, dispatch] = useReducer(reducer, { ...initial, version: isolated ? "today" : "pinpoint", ask: !isolated, askConsented: !isolated, ...start });

  useEffect(() => {
    if (isolated) return;
    const p = new URLSearchParams(window.location.search);
    dispatch({
      type: "hydrate",
      // Pinpoint unless the URL asks for Today's search (PM, P7). Task mode never reads this.
      version: p.get("v") === "today" ? "today" : "pinpoint",
      explore: p.get("explore") === "1",
      // Ask Photos is on unless the URL says Classic (PM, P7). Riya has Gemini on, so no consent
      // sheet; a page opened in Classic (?ask=0) shows it on the first switch-on, as the app does.
      ask: p.get("ask") !== "0",
      hood: p.get("hood") === "1",
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // An open viewer owns one history entry, so the back swipe closes it (edgecase §9).
  useEffect(() => {
    if (!state.viewer) return;
    window.history.pushState({ overlay: "viewer" }, "");
    const onPop = () => dispatch({ type: "closeViewer" });
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [state.viewer === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const closeViewer = useCallback(() => {
    if (window.history.state?.overlay === "viewer") window.history.back();
    else dispatch({ type: "closeViewer" });
  }, []);

  const store = useMemo<Store>(() => {
    const param = (name: string, value: string | null) => !isolated && writeParam(name, value);
    return {
      ...state,
      href: (path) => (isolated ? path : flagged(path, state)),
      setVersion: (version) => {
        param("v", version === "today" ? "today" : null);
        dispatch({ type: "setVersion", version });
      },
      setAsk: (ask) => {
        param("ask", ask ? null : "0");
        dispatch({ type: "setAsk", ask });
      },
      consentAsk: () => {
        param("ask", null);
        dispatch({ type: "consentAsk" });
      },
      openViewer: (ids, index) => dispatch({ type: "openViewer", ids, index }),
      moveViewer: (index) => dispatch({ type: "moveViewer", index }),
      closeViewer,
      addRecent: (query) => dispatch({ type: "addRecent", query }),
      setCompose: (compose, undoFrom) => dispatch({ type: "setCompose", compose, undoFrom }),
      undoRemove: () => dispatch({ type: "undo" }),
      clearUndo: () => dispatch({ type: "clearUndo" }),
      setHood: (hood) => dispatch({ type: "setHood", hood }),
      mergeAI: (ai) => dispatch({ type: "mergeAI", ai }),
    };
  }, [state, closeViewer, isolated]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useApp(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useApp outside AppStoreProvider");
  return s;
}
