"use client";

import { memo } from "react";
import { useApp } from "@/lib/store/AppStore";
import type { Item } from "@/lib/engine/types";

/**
 * The Photos tab grid (capture §3, D30): 3 columns, 2 pt gaps, square tiles,
 * with "feature photos" (the app's default) as occasional 2×2 tiles. Which
 * photos are featured is deterministic (a fixed rhythm over photo items), so
 * the grid looks the same on every device and every visit.
 */
export const PhotoGrid = memo(function PhotoGrid({ items }: { items: Item[] }) {
  const { openViewer } = useApp();
  const ids = items.map((it) => it.id);
  let photoCount = 0;
  return (
    <div className="grid grid-cols-3 gap-[var(--grid-gap)]" style={{ gridAutoFlow: "row dense" }}>
      {items.map((it, i) => {
        const featured = it.kind === "photo" && !it.things.includes("whiteboard") && photoCount++ % 19 === 7;
        return (
          <button
            key={it.id}
            type="button"
            data-item={it.id}
            onClick={() => openViewer(ids, i)}
            className={`relative aspect-square overflow-hidden ${featured ? "col-span-2 row-span-2" : ""}`}
            aria-label={it.caption}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized static images (architecture §3) */}
            <img src={featured ? it.src : it.thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </button>
        );
      })}
    </div>
  );
});
