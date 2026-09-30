"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useEdgeFade } from "@/lib/fade";
import { AddIcon, CloseIcon } from "@/components/icons";
import { COPY } from "@/lib/copy";
import { MORE_TABS, moreRows, type MoreRow, type MoreTab } from "@/lib/engine/hints";
import { pl, prepared } from "@/lib/library";
import { useBackToClose } from "@/lib/useBackToClose";
import { useTaskLog } from "@/lib/task/TaskLog";
import { FacetIcon } from "./Chip";
import type { PP } from "./usePinpoint";


// Everyday names for the facets (P7, PM): what a person would call each kind of detail.
const TAB_LABEL: Record<MoreTab, string> = { who: "Person", when: "Time", where: "Location", what: "Thing", words: "Text in photo", kind: "Type" };

/**
 * More details (spec §9.5): every value in each category, counted over the
 * current candidates, for when the detail that singles the photo out is too
 * rare to make the top hints (a whiteboard's title). A bottom sheet at 85%
 * height in the app's sheet style; + adds a sure chip, ~ a maybe chip.
 */
export function MoreSheet({ pp, onClose }: { pp: PP; onClose: () => void }) {
  const close = useBackToClose(true, onClose, "more");
  const [filter, setFilter] = useState("");
  const C = useMemo(() => prepared(pp.result.results), [pp.result.results]);
  const all = useMemo(() => moreRows(C, pp.derived.terms, pl), [C, pp.derived.terms]);
  const tabs = MORE_TABS.filter((t) => all[t].length > 0);
  const [tab, setTab] = useState<MoreTab>(tabs[0] ?? "who");
  // If the candidates change underneath and the tab empties, fall back to the first (edgecase §5).
  const active = tabs.includes(tab) ? tab : tabs[0];
  const rows = active ? moreRows(C, pp.derived.terms, pl, filter)[active] : [];
  const log = useTaskLog();
  const tabRow = useRef<HTMLDivElement>(null);
  useEdgeFade(tabRow, tabs.join("|"));
  useEffect(() => {
    log?.("more_opened", { tab: active ?? null });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (row: MoreRow, certainty: "sure" | "maybe") => {
    pp.actions.add(row, "more", certainty);
    close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-[var(--scrim)]" role="dialog" aria-label={COPY["hints.more"]} data-testid="more-sheet" onClick={close}>
      <div className="flex h-[85%] w-full flex-col rounded-t-[var(--sheet-radius)] bg-surface" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-[16px] pb-[6px] pt-[14px]">
          <h2 className="text-[20px] text-text-primary">{COPY["hints.more"]}</h2>
          <button type="button" aria-label="Close" onClick={close} className="glass grid h-[40px] w-[40px] place-items-center rounded-full text-text-primary">
            <CloseIcon size={22} />
          </button>
        </div>
        {/* Scrolls sideways; the fade on the edge with more says so. */}
        <div ref={tabRow} role="tablist" className="no-scrollbar flex gap-[6px] overflow-x-auto px-[16px] py-[8px]">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === active}
              onClick={() => setTab(t)}
              className={`h-[36px] shrink-0 whitespace-nowrap rounded-full border px-[16px] text-[15px] ${t === active ? "border-transparent bg-tonal-strong text-on-tonal" : "border-[var(--hint-border)] text-text-primary"}`}
            >
              {TAB_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="px-[16px] pb-[6px]">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter"
            aria-label="Filter details"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className="glass h-[40px] w-full rounded-full px-[16px] text-[16px] text-text-primary outline-none placeholder:text-text-placeholder"
          />
        </div>
        <ul className="flex-1 overflow-y-auto px-[16px] pb-[calc(var(--safe-bottom)+16px)]" data-testid="more-rows">
          {rows.length === 0 && <li className="py-[18px] text-center text-[15px] text-text-secondary">{COPY["more.noMatch"]}</li>}
          {rows.map((row) => (
            <li key={`${row.facet}:${row.label}`} className="flex min-h-[60px] items-center gap-[12px] border-b border-divider/60 py-[8px]" data-row={row.label}>
              <span className="text-text-primary">
                <FacetIcon facet={row.facet} size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] text-text-primary">{row.label}</span>
                <span className="text-[14px] text-text-secondary">
                  {row.c} {row.c === 1 ? "photo" : "photos"}
                </span>
              </span>
              <span className="flex gap-[2px]" aria-hidden="true">
                {row.thumbs.map((src) => (
                  // eslint-disable-next-line @next/next/no-img-element -- static thumbnail
                  <img key={src} src={src} alt="" loading="lazy" className="h-[34px] w-[34px] rounded-[6px] object-cover" />
                ))}
              </span>
              <button type="button" onClick={() => add(row, "sure")} aria-label={`Add ${row.label}`} className="grid h-[40px] w-[40px] place-items-center rounded-full bg-tonal text-on-tonal">
                <AddIcon size={22} />
              </button>
              <button
                type="button"
                onClick={() => add(row, "maybe")}
                aria-label={`Add ${row.label} as a maybe`}
                className="grid h-[40px] w-[40px] place-items-center rounded-full border-[1.5px] border-dashed border-[var(--chip-maybe-border)] text-[20px] italic text-on-tonal"
              >
                ~
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
