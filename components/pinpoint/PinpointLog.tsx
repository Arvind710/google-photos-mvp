"use client";

import { useEffect, useRef } from "react";
import { LOG_TERMS_DEBOUNCE_MS } from "@/lib/engine/constants";
import { useTaskLog } from "@/lib/task/TaskLog";
import type { PP } from "./usePinpoint";

/**
 * Task mode only: logs what Pinpoint put in front of the tester (spec §13.2):
 * the chips (terms_changed, debounced 500 ms), and each time a different set of
 * hints, check row or Rescue card appears. Renders nothing. `results`: on the
 * results page the check row shows only when the search fits.
 */
export function PinpointLog({ pp, results }: { pp: PP; results: boolean }) {
  const log = useTaskLog();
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
    if (log && hints.length) log("hints_shown", { chips: hints.map((h) => ({ facet: h.facet, label: h.label, count: h.c })), N: result.N });
  }, [hintsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const check = s === "FITS" || (s === "TOO_BROAD" && !results) ? result.check : null;
  const checkKey = check ? `${check.term.id}|${check.siblings.map((x) => `${x.label}:${x.count}`).join(",")}` : "";
  useEffect(() => {
    if (log && check) log("check_shown", { term: check.term.label, siblings: check.siblings.map((x) => ({ label: x.label, count: x.count })) });
  }, [checkKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const rescue = s === "ZERO" ? result.rescue : null;
  const rescueKey = rescue ? (rescue.kind === "fewer" ? "fewer" : `${rescue.kind}:${rescue.term.id}`) : "";
  useEffect(() => {
    if (!log || !rescue) return;
    if (rescue.kind === "culprit") log("rescue_shown", { culprit: { facet: rescue.term.facet, label: rescue.term.label }, K: rescue.K });
    else log("rescue_shown", { culprit: null, kind: rescue.kind, ...(rescue.kind === "single" ? { term: rescue.term.label, suggestions: rescue.suggestions.length } : {}) });
  }, [rescueKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
