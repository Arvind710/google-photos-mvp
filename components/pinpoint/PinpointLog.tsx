"use client";

import { useEffect, useRef } from "react";
import { LOG_TERMS_DEBOUNCE_MS } from "@/lib/engine/constants";
import { useShownLog, useTaskLog } from "@/lib/task/TaskLog";
import type { PP } from "./usePinpoint";

/**
 * Task mode only: logs what Pinpoint put in front of the tester (spec §13.2):
 * the chips (terms_changed, debounced 500 ms), and each different set of hints,
 * check row or Rescue card that stays on screen for 500 ms (or is acted on).
 * Renders nothing. `results`: on the results page the check row shows only
 * when the search fits.
 */
export function PinpointLog({ pp, results }: { pp: PP; results: boolean }) {
  const log = useTaskLog();
  const shown = useShownLog(LOG_TERMS_DEBOUNCE_MS);
  const { result, derived } = pp;
  const s = result.state;

  const termsKey = derived.terms.map((t) => `${t.id}~${t.certainty}`).join(",");
  const latest = useRef(pp);
  useEffect(() => {
    latest.current = pp;
  });
  useEffect(() => {
    if (!log) return;
    const timer = setTimeout(() => {
      const { derived: d, result: r } = latest.current;
      log("terms_changed", { terms: d.terms, N: r.N, state: r.state });
    }, LOG_TERMS_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [termsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const hints = s === "TOO_BROAD" ? (result.hints?.shown ?? []) : [];
  const hintsKey = hints.map((h) => `${h.label}:${h.c}`).join("|");
  useEffect(() => {
    if (!log || !shown) return;
    if (!hints.length) return shown.hide("hints");
    const data = { chips: hints.map((h) => ({ facet: h.facet, label: h.label, count: h.c })), N: result.N };
    shown.show("hints", "hints_shown", data);
  }, [hintsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const check = s === "FITS" || (s === "TOO_BROAD" && !results) ? result.check : null;
  const checkKey = check ? `${check.term.id}|${check.siblings.map((x) => `${x.label}:${x.count}`).join(",")}` : "";
  useEffect(() => {
    if (!log || !shown) return;
    if (!check) return shown.hide("check");
    const data = { term: check.term.label, siblings: check.siblings.map((x) => ({ label: x.label, count: x.count })) };
    shown.show("check", "check_shown", data);
  }, [checkKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const rescue = s === "ZERO" ? result.rescue : null;
  const rescueKey = rescue ? (rescue.kind === "fewer" ? "fewer" : `${rescue.kind}:${rescue.term.id}`) : "";
  useEffect(() => {
    if (!log || !shown) return;
    if (!rescue) return shown.hide("rescue");
    const data =
      rescue.kind === "culprit"
        ? { culprit: { facet: rescue.term.facet, label: rescue.term.label }, K: rescue.K }
        : { culprit: null, kind: rescue.kind, ...(rescue.kind === "single" ? { term: rescue.term.label, suggestions: rescue.suggestions.length } : {}) };
    shown.show("rescue", "rescue_shown", data);
  }, [rescueKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
