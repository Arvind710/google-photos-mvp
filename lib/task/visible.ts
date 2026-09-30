/**
 * D26, measured where it happens: was the target on the tester's first
 * results screen? The same rule as the build-time model (lib/results.ts): a
 * tile counts when at least half of it is inside the visible screen before
 * any scrolling. The screen is the phone frame on a desktop, or the window on
 * a phone, whatever size it really is (the model assumes 402×874; this doesn't).
 */
export function visibleOnScreen(itemId: string): boolean {
  const tiles = document.querySelectorAll<HTMLElement>(`[data-testid="results"] [data-item="${itemId}"]`);
  if (!tiles.length) return false;
  const frame = document.querySelector(".device-viewport")?.getBoundingClientRect();
  const top = Math.max(frame?.top ?? 0, 0);
  const bottom = Math.min(frame?.bottom ?? window.innerHeight, window.innerHeight);
  return [...tiles].some((el) => {
    const r = el.getBoundingClientRect();
    if (r.height === 0) return false;
    const inside = Math.min(r.bottom, bottom) - Math.max(r.top, top);
    return inside >= r.height / 2;
  });
}

/** Back to the top of the page, in the frame (desktop) and the window (phone). */
export function scrollToTop() {
  window.scrollTo(0, 0);
  const vp = document.querySelector(".device-viewport");
  if (vp) vp.scrollTop = 0;
}
