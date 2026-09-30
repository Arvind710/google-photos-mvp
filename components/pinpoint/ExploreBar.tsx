"use client";

import { LabsIcon } from "@/components/icons";
import { COPY } from "@/lib/copy";
import { useApp } from "@/lib/store/AppStore";

/** The explore examples (spec §11.2), in the spec's order. */
export const EXAMPLES = ["cake", "goa sunset 2022", "whiteboard", "rohan wedding sangeet dance", "ac repair bill march", "manali snow december 2022"];

/**
 * Explore mode only (`?explore=1`, D7): the Today's search | Pinpoint switch,
 * Under the hood, and the example searches. The app itself stays untouched
 * without the flag.
 */
export function ExploreBar({ onTry }: { onTry?: (q: string) => void }) {
  const { explore, version, setVersion, setHood } = useApp();
  if (!explore) return null;
  return (
    // A press here keeps the search bar focused, so a wrapped bar doesn't shrink mid-tap (as PinpointPanel).
    <div className="px-[16px] pb-[8px]" data-testid="explore-bar" onMouseDown={(e) => e.preventDefault()}>
      <div className="flex items-center gap-[8px]">
        <div role="radiogroup" aria-label="Search version" className="flex rounded-full bg-tile-neutral p-[3px]">
          {(["today", "pinpoint"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={version === v}
              onClick={() => setVersion(v)}
              className={`h-[32px] rounded-full px-[12px] text-[14px] ${version === v ? "bg-surface text-text-primary shadow-[var(--glass-shadow)]" : "text-text-secondary"}`}
            >
              {v === "today" ? "Today's search" : "Pinpoint"}
            </button>
          ))}
        </div>
        {version === "pinpoint" && (
          <button type="button" onClick={() => setHood(true)} className="flex h-[32px] items-center gap-[4px] rounded-full px-[8px] text-[14px] text-primary" data-testid="hood-button">
            <LabsIcon size={18} />
            {COPY["hood.button"]}
          </button>
        )}
      </div>
      {onTry && (
        <div className="no-scrollbar -mx-[16px] mt-[8px] flex items-center gap-[6px] overflow-x-auto px-[16px]">
          <span className="shrink-0 text-[14px] text-text-secondary">{COPY["explore.try"]}</span>
          {EXAMPLES.map((q) => (
            <button key={q} type="button" onClick={() => onTry(q)} className="h-[32px] shrink-0 whitespace-nowrap rounded-full border border-[var(--hint-border)] px-[12px] text-[14px] text-text-primary">
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
