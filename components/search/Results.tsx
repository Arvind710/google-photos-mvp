"use client";

import { useApp } from "@/lib/store/AppStore";
import type { Item } from "@/lib/engine/types";
import { sectionsFor } from "@/lib/results";

/**
 * Search results, as the real app lays them out (capture §4.3, D25):
 * "Best match": the ranked results, 7 tiles plus a "+N" tile when there are
 * more than 8; then "Recent": every match, newest first. 4 columns, 2 pt gaps.
 * Tapping "+N" opens the full ranked list in the viewer, as the app does.
 * With `fits` (Pinpoint, N ≤ 24) it's one "Best match" grid of every result
 * (D31); the sections come from lib/results.ts, the same model validate-tasks proves.
 */
export function Results({ ranked, fits = false, variant = "classic", related = [], onRelated }: { ranked: Item[]; fits?: boolean; variant?: "classic" | "ask"; related?: { label: string; query: string }[]; onRelated?: (q: string) => void }) {
  const { openViewer } = useApp();
  const { best, plus, recent } = sectionsFor(ranked, fits);
  const rankedIds = ranked.map((it) => it.id);
  const recentIds = recent?.map((it) => it.id) ?? [];

  return (
    <div data-testid="results">
      {/* The first photos' full-size images load ahead, so opening one is instant (architecture §15). */}
      {best.slice(0, 8).map((it) => (
        <link key={it.id} rel="prefetch" href={it.src} as="image" />
      ))}
      {variant === "classic" ? (
        <h2 className="px-[16px] pb-[14px] pt-[18px] text-[22px] leading-[28px] text-text-title">Best match</h2>
      ) : (
        <div className="h-[16px]" />
      )}
      <div className="grid grid-cols-4 gap-[var(--grid-gap)]" data-section="best">
        {best.map((it, i) => (
          <Tile key={it.id} item={it} onClick={() => openViewer(rankedIds, i)} />
        ))}
        {plus && (
          <button
            type="button"
            onClick={() => openViewer(rankedIds, best.length)}
            className="relative aspect-square overflow-hidden"
            aria-label={`${plus.more} more best matches`}
            data-item={plus.item.id}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
            <img src={plus.item.thumb} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 grid place-items-center bg-[var(--photo-dim)] text-[24px] text-on-primary">+{plus.more}</span>
          </button>
        )}
      </div>
      {variant === "ask" && related.length > 0 && (
        <div className="flex items-center gap-[10px] px-[16px] pt-[18px]">
          <span className="text-[15px] text-text-primary">Related</span>
          {related.map((r) => (
            <button key={r.label} type="button" onClick={() => onRelated?.(r.query)} className="rounded-full bg-tile-neutral px-[14px] py-[8px] text-[15px] text-text-primary">
              {r.label}
            </button>
          ))}
        </div>
      )}
      {recent && (
        <>
          <h2 className="px-[16px] pb-[14px] pt-[26px] text-[22px] leading-[28px] text-text-title">Recent</h2>
          <div className="grid grid-cols-4 gap-[var(--grid-gap)]" data-section="recent">
            {recent.map((it, i) => (
              <Tile key={it.id} item={it} onClick={() => openViewer(recentIds, i)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ item, onClick }: { item: Item; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="relative aspect-square overflow-hidden" data-item={item.id} aria-label={item.caption}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail (architecture §3) */}
      <img src={item.thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
    </button>
  );
}
