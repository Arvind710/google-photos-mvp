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
import { EMPTY_COMPOSE, addTerm, derive, removeTerm, replaceTerm, rescueAction, setCertainty, setText } from "@/lib/parse/compose";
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
  const { compose, setCompose } = useApp();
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

  const actions = useMemo(
    () => ({
      setText: (raw: string) => setCompose(setText(compose, raw)),
      setCertainty: (term: Term, certainty: Term["certainty"]) => setCompose(setCertainty(compose, pl, term, certainty)),
      /** Removing a detail offers Undo for 5 s (spec §9.1). */
      remove: (term: Term) => setCompose(removeTerm(compose, pl, term), compose),
      add: (c: Pick<Candidate, "facet" | "value" | "label">, origin: Term["origin"] = "hint", certainty: Term["certainty"] = "sure") =>
        setCompose(addTerm(compose, pl, hintTerm(c, origin, certainty))),
      replace: (from: Term, to: Term) => setCompose(replaceTerm(compose, pl, from, to)),
      rescue: (culprit: Term, action: RescueAction) =>
        setCompose(rescueAction(compose, pl, culprit, action), action === "remove" ? compose : undefined),
      clear: () => setCompose(EMPTY_COMPOSE),
    }),
    [compose, setCompose],
  );

  return { compose, derived, result, actions };
}

/** Pinpoint's state once it's known to be healthy (result present). */
export type PP = ReturnType<typeof usePinpoint> & { result: NonNullable<ReturnType<typeof usePinpoint>["result"]> };
