"use client";

/**
 * Pinpoint's view of the search: the chips derived from what was typed and
 * done (the D13 compose model), and the shared engine's answer for them.
 * Nothing here decides anything the engine doesn't (architecture P3, P4): the
 * UI only renders `result` and turns taps into compose actions.
 */
import { useMemo } from "react";
import { pl } from "@/lib/library";
import { runSearch } from "@/lib/engine/search";
import type { Candidate } from "@/lib/engine/hints";
import { hintTerm } from "@/lib/engine/hints";
import type { RescueAction } from "@/lib/engine/rescue";
import type { Term } from "@/lib/engine/types";
import { EMPTY_COMPOSE, addTerm, derive, removeTerm, replaceTerm, rescueAction, setCertainty, setText, type ComposeState } from "@/lib/parse/compose";
import { useTaskLog } from "@/lib/task/TaskLog";
import { useApp } from "@/lib/store/AppStore";

declare global {
  interface Window {
    /** Error injection for evals.md §7.4, honoured outside production only. */
    __PINPOINT_FAULT__?: "engine" | "hints" | "rescue";
  }
}

/** A fault injected by a test: never on the production deployment. */
function fault(kind: NonNullable<Window["__PINPOINT_FAULT__"]>) {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === "production") return;
  if (typeof window !== "undefined" && window.__PINPOINT_FAULT__ === kind) throw new Error(`[pinpoint] injected fault: ${kind}`);
}

let warned = false;
function warnOnce(error: unknown) {
  if (!warned) console.warn("[pinpoint] off for this search; showing today's search", error);
  warned = true;
}

/**
 * Anything that goes wrong computing Pinpoint's answer (the engine, or the
 * hints / rescue a state would show) turns Pinpoint off for this screen:
 * `result` is null and the Search tab renders Today's search instead, with one
 * console warning and nothing visible (edgecase E6, evals §7.4). Render
 * defects are caught by the FeatureBoundary around the Pinpoint UI.
 */
export function usePinpoint() {
  const { compose, setCompose, undo, clearUndo } = useApp();
  const derived = useMemo(() => derive(compose, pl), [compose]);
  const result = useMemo(() => {
    try {
      fault("engine");
      const r = runSearch(derived.terms, pl, { pinpoint: true, hasText: derived.hasText, escalated: derived.escalated });
      if (r.state === "TOO_BROAD") fault("hints");
      if (r.state === "ZERO") fault("rescue");
      return r;
    } catch (error) {
      warnOnce(error);
      return null;
    }
  }, [derived]);

  // In task mode each tap is logged with what it did to the count (spec §13.2);
  // outside it `log` is null and nothing extra is computed.
  const log = useTaskLog();
  const actions = useMemo(() => {
    const N = result?.N ?? 0;
    const countOf = (next: ComposeState) => {
      const d = derive(next, pl);
      return runSearch(d.terms, pl, { hasText: d.hasText, escalated: d.escalated }).N;
    };
    const apply = (next: ComposeState, undoFrom?: ComposeState) => {
      setCompose(next, undoFrom);
      return next;
    };
    return {
      // Typing dismisses a pending Undo: undoing now would throw away what was just typed (edgecase §10B).
      setText: (raw: string) => {
        apply(setText(compose, raw));
        if (undo) clearUndo();
      },
      /** The chip popover: Sure / Maybe (around). */
      setCertainty: (term: Term, certainty: Term["certainty"]) => {
        apply(setCertainty(compose, pl, term, certainty));
        log?.("chip_changed", { label: term.label, from: term.certainty, to: certainty });
      },
      /** Removing a detail offers Undo for 5 s (spec §9.1). */
      remove: (term: Term) => {
        apply(removeTerm(compose, pl, term), compose);
        log?.("chip_changed", { label: term.label, from: term.certainty, to: "removed" });
      },
      /** A hint chip (origin "hint") or a More details row (origin "more"). */
      add: (c: Pick<Candidate, "facet" | "value" | "label">, origin: Term["origin"] = "hint", certainty: Term["certainty"] = "sure") => {
        const next = apply(addTerm(compose, pl, hintTerm(c, origin, certainty)));
        if (!log) return;
        if (origin === "more") log("more_added", { facet: c.facet, label: c.label, certainty, countAfter: countOf(next) });
        else log("hint_tapped", { facet: c.facet, label: c.label, countBefore: N, countAfter: countOf(next) });
      },
      /** Check your guess: a sibling replaces the chip's value. */
      checkReplace: (from: Term, to: Term) => {
        const next = apply(replaceTerm(compose, pl, from, to));
        log?.("check_used", { action: "replace", label: to.label, countAfter: countOf(next) });
      },
      /** Check your guess: "Make it a maybe". */
      checkMaybe: (term: Term) => {
        const next = apply(setCertainty(compose, pl, term, "maybe"));
        log?.("check_used", { action: "maybe", label: term.label, countAfter: countOf(next) });
      },
      rescue: (culprit: Term, action: RescueAction) => {
        apply(rescueAction(compose, pl, culprit, action), action === "remove" ? compose : undefined);
        log?.("rescue_action", { action, label: culprit.label });
      },
      /** Rescue with one detail: a suggested value replaces it. */
      suggest: (from: Term, to: Term) => {
        apply(replaceTerm(compose, pl, from, to));
        log?.("rescue_action", { action: "suggestion", label: to.label });
      },
      clear: () => apply(EMPTY_COMPOSE),
    };
  }, [compose, setCompose, result, log, undo, clearUndo]);

  return { compose, derived, result, actions };
}

/** Pinpoint's state once it's known to be healthy (result present). */
export type PP = ReturnType<typeof usePinpoint> & { result: NonNullable<ReturnType<typeof usePinpoint>["result"]> };
