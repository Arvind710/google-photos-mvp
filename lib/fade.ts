"use client";

import { useEffect, type RefObject } from "react";

/**
 * A horizontally scrolling row shows it scrolls: a soft fade on whichever
 * edge has more beyond it (the token bar, the results suggestion row, the
 * More details tabs).
 */
export function fadeEdges(el: HTMLElement) {
  const left = el.scrollLeft > 0;
  const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
  el.style.maskImage = left || right ? `linear-gradient(to right, ${left ? "transparent, black 18px" : "black"}, ${right ? "black calc(100% - 28px), transparent" : "black"})` : "";
}

/** Keep a row's edge fades right as it scrolls, resizes or its content changes (`key`). */
export function useEdgeFade(ref: RefObject<HTMLElement | null>, key: unknown) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => fadeEdges(el);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [ref, key]);
}
