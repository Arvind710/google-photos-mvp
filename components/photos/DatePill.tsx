"use client";

import { useEffect, useRef, useState } from "react";
import { MoreIcon } from "@/components/icons";
import { RoundButton } from "@/components/shell/RoundButton";
import { itemById, library } from "@/lib/library";
import { weekKey, weekLabel } from "@/lib/format";

/**
 * The floating date pill (capture §3, R1): appears once the header has
 * scrolled away and names the week under it: "Last week", "30 Aug – 5 Sep",
 * then the places ("Alwar and Jaipur"). It reads the tile directly beneath
 * itself, so it always describes what's on screen.
 */
const placesByWeek = new Map<string, string>();
{
  const counts = new Map<string, Map<string, number>>();
  for (const it of library.items) {
    if (!it.place) continue;
    const key = weekKey(it.takenAt.slice(0, 10));
    const m = counts.get(key) ?? new Map<string, number>();
    m.set(it.place.city, (m.get(it.place.city) ?? 0) + 1);
    counts.set(key, m);
  }
  for (const [key, m] of counts) {
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([c]) => c);
    placesByWeek.set(key, top.join(" and "));
  }
}

export function DatePill() {
  const ref = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<{ week: string; place: string } | null>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const pill = ref.current;
      if (!pill) return;
      const r = pill.getBoundingClientRect();
      const under = document.elementFromPoint(r.left + r.width / 2, r.bottom + 24)?.closest<HTMLElement>("[data-item]");
      const item = under ? itemById(under.dataset.item!) : undefined;
      if (!item) return setLabel(null);
      const day = item.takenAt.slice(0, 10);
      setLabel({ week: weekLabel(day), place: placesByWeek.get(weekKey(day)) ?? "" });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 z-30 flex justify-center" style={{ top: "calc(var(--safe-top) + 20px)" }}>
      <div
        ref={ref}
        className={`glass-photo rounded-full px-[20px] py-[7px] text-center transition-opacity duration-150 ${label ? "opacity-100" : "opacity-0"}`}
        data-testid="date-pill"
      >
        <div className="text-[17px] leading-[22px] text-text-primary">{label?.week ?? " "}</div>
        {label?.place && <div className="text-[13px] leading-[18px] text-text-secondary">{label.place}</div>}
      </div>
      <div className={`absolute right-[10px] top-[4px] transition-opacity duration-150 ${label ? "opacity-100" : "opacity-0"}`}>
        <RoundButton label="Grid options" size={44} inert>
          <MoreIcon size={24} />
        </RoundButton>
      </div>
    </div>
  );
}
