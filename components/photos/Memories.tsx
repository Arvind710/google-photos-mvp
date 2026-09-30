"use client";

import { useApp } from "@/lib/store/AppStore";
import { MEMORIES } from "./memoryData";

/**
 * The Memories strip (capture §3): cards ~151×179 pt, radius 24 pt, 16 pt
 * inset, 10 pt gaps, horizontally scrolling; white title over a soft scrim.
 * Tapping a card plays its photos in the viewer.
 */
export function Memories() {
  const { openViewer } = useApp();
  return (
    <div className="no-scrollbar flex gap-[10px] overflow-x-auto px-[16px] pb-[24px] pt-[2px]">
      {MEMORIES.map((m, i) => (
        <button
          key={m.id}
          type="button"
          onClick={() => openViewer(m.items.map((it) => it.id), 0)}
          className="relative h-[179px] w-[151px] shrink-0 overflow-hidden rounded-[var(--card-radius)] text-left"
          aria-label={`${m.title}, ${m.subtitle}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized static images, no optimiser (architecture §3) */}
          {/* Only ~2½ cards are on screen: the first loads first, the ones off to the right load lazily,
              so they don't compete for a slow connection (P7: Lighthouse LCP on the Photos tab). */}
          <img src={m.items[0].src} alt="" className="absolute inset-0 h-full w-full object-cover" loading={i < 3 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"} />
          <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
          <span className="absolute inset-x-[14px] bottom-[14px] text-on-primary">
            <span className="block text-[20px] leading-[24px]">{m.title}</span>
            <span className="block text-[17px] leading-[22px] opacity-75">{m.subtitle}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
