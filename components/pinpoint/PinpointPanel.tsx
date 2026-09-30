"use client";

import { CheckCircleIcon, ManageSearchIcon, SearchOffIcon, TuneIcon } from "@/components/icons";
import { COPY, fill } from "@/lib/copy";
import { ignoredLine, rescueLine, showLabel, statusLine } from "@/lib/engine/describe";
import type { Candidate } from "@/lib/engine/hints";
import type { SearchState } from "@/lib/engine/types";
import { useRef } from "react";
import { useEdgeFade } from "@/lib/fade";
import { AiLabel, AiSparkle } from "./Ai";
import { FacetIcon } from "./Chip";
import type { PP } from "./usePinpoint";


/**
 * The Pinpoint panel (spec §11.3): the status line, then the state's one
 * response (hints, the check row, or Rescue), then Show. It sits in the page's
 * flow and pushes what's below it down; it never covers anything.
 */
export function PinpointPanel({ pp, onShow, onMore, card = false }: { pp: PP; onShow: () => void; onMore: () => void; card?: boolean }) {
  const { result } = pp;
  const s = result.state;
  const body = (
    <>
      {/* It reads as the AI helping (P7, PM): a gradient label heads the panel. */}
      <AiLabel className="mb-[6px]">{COPY["ai.help"]}</AiLabel>
      <StatusLine pp={pp} />
      {s === "TOO_BROAD" && <HintRow pp={pp} onMore={onMore} />}
      {(s === "FITS" || s === "TOO_BROAD") && <CheckRow pp={pp} />}
      {s === "ZERO" && <RescueCard pp={pp} />}
      {s !== "EMPTY" && <ShowButton n={result.N} onShow={onShow} />}
    </>
  );
  return (
    // A press here doesn't take focus from the search bar. If it did, the wrapping
    // bar would drop its caret line on blur and everything below would jump up
    // between press and release, so the tap would land off its button (DECISIONS P6).
    <section aria-label="Search details" className={card ? "px-[12px] pb-[12px] pt-[4px]" : "px-[16px] pb-[14px] pt-[10px]"} data-testid="pinpoint-panel" data-state={s} onMouseDown={(e) => e.preventDefault()}>
      {/* Classic: its own card with the AI's gradient edge. Ask: the floating card around it has the edge. */}
      {card ? <div className="ai-edge rounded-[20px] px-[14px] pb-[14px] pt-[10px]">{body}</div> : body}
    </section>
  );
}

// ---- Status line (spec §9.3) -------------------------------------------------------------

const STATE_ICON: Record<SearchState, typeof CheckCircleIcon> = {
  EMPTY: ManageSearchIcon,
  UNRECOGNISED: ManageSearchIcon,
  TOO_BROAD: TuneIcon,
  FITS: CheckCircleIcon,
  ZERO: SearchOffIcon,
};

export function StatusLine({ pp }: { pp: PP }) {
  const { result, derived } = pp;
  const ignored = ignoredLine(derived.ignored);
  // Text that found nothing at all: name the words (edgecase §2, D14).
  const main = result.state === "UNRECOGNISED" && ignored ? ignored : statusLine(result.state, result.N);
  const second = main === ignored ? null : ignored;
  const Icon = STATE_ICON[result.state];
  return (
    <div aria-live="polite" data-testid="status-line">
      <p className={`flex items-start gap-[6px] text-[14px] leading-[20px] ${result.state === "FITS" ? "text-success" : "text-text-secondary"}`}>
        <Icon size={18} className="mt-[1px] shrink-0" />
        <span data-testid="status-main">{main}</span>
      </p>
      {second && <p className="pl-[24px] text-[14px] leading-[20px] text-text-secondary">{second}</p>}
      {derived.escalated.size > 0 && <p className="pl-[24px] text-[14px] leading-[20px] text-text-secondary">{COPY["rescue.closest"]}</p>}
    </div>
  );
}

// ---- Stand-out hints (spec §9.4) -------------------------------------------------------------

/** "Aarav's birthday · 15": an outline chip in the refinement-row style (capture §4.3, §6). */
function HintChip({ c, onTap }: { c: Candidate; onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`Add detail: ${c.label}, ${c.c} ${c.c === 1 ? "photo" : "photos"}`}
      data-hint={c.label}
      className="flex h-[36px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[10px] border border-[var(--hint-border)] bg-surface px-[11px] text-[15px] text-text-primary"
    >
      <FacetIcon facet={c.facet} />
      {c.label} · {c.c}
    </button>
  );
}

export function HintRow({ pp, onMore, compact = false }: { pp: PP; onMore: () => void; compact?: boolean }) {
  const shown = pp.result.hints?.shown ?? [];
  const more = (
    <button type="button" onClick={onMore} className="h-[36px] shrink-0 whitespace-nowrap px-[4px] text-[15px] text-primary" data-testid="more-details">
      {COPY["hints.more"]}
    </button>
  );
  if (compact) return <CompactHints pp={pp} more={more} />;
  return (
    <div className="pt-[12px]" data-testid="hint-row">
      {shown.length > 0 && (
        <p className="flex items-center gap-[6px] pb-[8px] text-[15px] text-text-primary">
          {COPY["hints.heading"]}
          <AiLabel>{COPY["ai.picks"]}</AiLabel>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-[8px]">
        {shown.map((c) => (
          <HintChip key={c.label} c={c} onTap={() => pp.actions.add(c)} />
        ))}
        {more}
      </div>
    </div>
  );
}

/**
 * On results (one line, spec §9.9): "✦ AI suggests:" and the hints scroll
 * sideways, with a fade on the edge that has more; "More details" stays
 * pinned at the end so it's always in view (P7, PM).
 */
function CompactHints({ pp, more }: { pp: PP; more: React.ReactNode }) {
  const shown = pp.result.hints?.shown ?? [];
  const row = useRef<HTMLDivElement>(null);
  useEdgeFade(row, shown.map((c) => c.label).join("|"));
  return (
    <div className="-mx-[16px] flex items-center pt-[8px]" data-testid="hint-row">
      <div ref={row} className="no-scrollbar flex min-w-0 flex-1 items-center gap-[8px] overflow-x-auto pl-[16px] pr-[6px]">
        <span className="flex shrink-0 items-center gap-[4px] text-[14px] font-medium">
          <AiSparkle size={15} />
          <span className="ai-text">{COPY["results.narrow"]}</span>
        </span>
        {shown.map((c) => (
          <HintChip key={c.label} c={c} onTap={() => pp.actions.add(c)} />
        ))}
      </div>
      <div className="shrink-0 pr-[12px]">{more}</div>
    </div>
  );
}

// ---- Check your guess (spec §9.6) -------------------------------------------------------------

export function CheckRow({ pp, compact = false }: { pp: PP; compact?: boolean }) {
  const check = pp.result.check;
  if (!check) return null;
  return (
    <div className={compact ? "no-scrollbar -mx-[16px] flex items-center gap-[8px] overflow-x-auto px-[16px] pt-[8px]" : "ai-edge-tonal mt-[12px] rounded-[16px] px-[14px] py-[12px]"} data-testid="check-row">
      <p className={`flex items-center gap-[5px] text-[15px] text-text-primary ${compact ? "shrink-0 whitespace-nowrap" : "pb-[8px]"}`}>
        <AiSparkle size={15} />
        {fill("check.lead", { term: check.term.label })}
      </p>
      <div className={`flex items-center gap-[8px] ${compact ? "" : "flex-wrap"}`}>
        {check.siblings.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => pp.actions.checkReplace(check.term, s.term)}
            aria-label={`Change ${check.term.label} to ${s.label}, ${s.count} ${s.count === 1 ? "photo" : "photos"}`}
            data-sibling={s.label}
            className="flex h-[36px] shrink-0 items-center whitespace-nowrap rounded-[10px] border border-[var(--chip-sure-border)] bg-tonal px-[12px] text-[15px] text-on-tonal"
          >
            {s.label} · {s.count}
          </button>
        ))}
        <button type="button" onClick={() => pp.actions.checkMaybe(check.term)} className="h-[36px] shrink-0 whitespace-nowrap px-[4px] text-[15px] text-primary" data-testid="check-maybe">
          {COPY["check.maybe"]}
        </button>
      </div>
    </div>
  );
}

// ---- Rescue (spec §9.7, D19) ----------------------------------------------------------------

export function RescueCard({ pp }: { pp: PP }) {
  const r = pp.result.rescue;
  if (!r) return null;
  const { actions } = pp;
  const button = "flex min-h-[40px] items-center rounded-full px-[16px] text-[15px]";
  return (
    <div className="ai-edge-tonal mt-[12px] rounded-[16px] px-[14px] py-[12px]" data-testid="rescue-card">
      <AiLabel className="mb-[4px]">{COPY["ai.rescue"]}</AiLabel>
      <p className="text-[16px] leading-[22px] text-text-primary" data-testid="rescue-lead">
        {rescueLine(r)}
      </p>
      {r.kind === "single" &&
        (r.suggestions.length ? (
          <div className="mt-[10px] flex flex-wrap gap-[8px]">
            {r.suggestions.map((s) => (
              <button key={s.label} type="button" onClick={() => actions.suggest(r.term, s.term)} className="flex h-[36px] items-center rounded-[10px] border border-[var(--chip-sure-border)] bg-tonal px-[12px] text-[15px] text-on-tonal">
                {s.label} · {s.count}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-[6px] text-[15px] text-text-secondary">{COPY["rescue.fewer"]}</p>
        ))}
      {r.kind === "culprit" && (
        <div className="mt-[10px] flex flex-wrap gap-[8px]">
          {r.actions.map((a, i) => (
            <button
              key={a}
              type="button"
              onClick={() => actions.rescue(r.term, a)}
              data-rescue={a}
              className={`${button} ${i === 0 ? "bg-primary text-on-primary" : "border border-[var(--hint-border)] text-primary"}`}
            >
              {a === "maybe" ? fill("rescue.maybe", { term: r.term.label }) : a === "closest" ? COPY["rescue.closestAction"] : fill("rescue.remove", { term: r.term.label })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---- Show (spec §9.8) ------------------------------------------------------------------------

export function ShowButton({ n, onShow }: { n: number; onShow: () => void }) {
  return (
    <button
      type="button"
      onClick={onShow}
      disabled={n === 0}
      className={`mt-[14px] h-[48px] w-full rounded-full text-[17px] ${n === 0 ? "bg-tile-neutral text-text-secondary" : "bg-primary text-on-primary"}`}
      data-testid="show-button"
    >
      {showLabel(n)}
    </button>
  );
}

/** "Matching Goa · sunset · ~2022 (~ = maybe)" (spec §9.9, results.why). */
export function WhyLine({ pp }: { pp: PP }) {
  const terms = pp.derived.terms;
  if (!terms.length) return null;
  const chips = terms.map((t) => `${t.certainty === "maybe" ? "~" : ""}${t.label}`).join(" · ");
  const note = terms.some((t) => t.certainty === "maybe") ? " (~ = maybe)" : "";
  return (
    <p className="truncate pl-[24px] text-[14px] leading-[20px] text-text-secondary" data-testid="why-line">
      {fill("results.why", { chips })}
      {note}
    </p>
  );
}
