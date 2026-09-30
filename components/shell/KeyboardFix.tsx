"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * The phone's keyboard and the two viewports (edgecase §10A.1–10A.2).
 *
 * iOS doesn't shrink the layout viewport when the keyboard opens: it pans the
 * visual one. So a bar fixed to the bottom sits behind the keyboard, and when
 * the keyboard closes iOS sometimes leaves the visual viewport shifted, which
 * hides the top of the page and leaves a gap under every bottom bar (Docs/a.png,
 * b.png). This reads `window.visualViewport` and:
 *   - sets `--kb` (the keyboard's height over the page) while a text field is
 *     focused, so bottom bars can ride on top of the keyboard, and `--vvh`
 *     (the visible height), so floating panels fit above them;
 *   - when the keyboard closes, and on every route change, scrolls the page
 *     back into its real range, which makes iOS re-align the visual viewport.
 * Inside the desktop frame (≥ 640 px) the window never scrolls and there's no
 * soft keyboard, so it does nothing there.
 */
export function KeyboardFix() {
  const path = usePathname();

  useEffect(() => {
    realign();
  }, [path]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || framed()) return;
    const root = document.documentElement;
    let open = false;
    const update = () => {
      const kb = typing() && vv.scale < 1.01 ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      root.style.setProperty("--kb", `${kb}px`);
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      const nowOpen = kb > 80;
      if (open && !nowOpen) realign();
      open = nowOpen;
    };
    // Focus leaving a field is the other sign the keyboard is going away; the
    // viewport settles after the keyboard's animation, so look again then.
    let timer = 0;
    const onFocusOut = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        update();
        if (!typing()) realign();
      }, 320);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("focusin", update);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      window.clearTimeout(timer);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("focusin", update);
      window.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return null;
}

const framed = () => window.matchMedia("(min-width: 640px)").matches;

function typing(): boolean {
  const a = document.activeElement;
  return a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit"].includes(a.type));
}

/**
 * Put the page back where it belongs: the scroll clamped to the page's real
 * range. If iOS left the visual viewport shifted (offsetTop > 0) with nothing
 * focused, a scroll there and back makes it re-align.
 */
export function realign() {
  if (typeof window === "undefined" || framed() || typing()) return;
  const vv = window.visualViewport;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const y = Math.min(window.scrollY, max);
  const stale = !!vv && vv.offsetTop > 0.5;
  if (!stale && window.scrollY <= max) return;
  window.scrollTo(window.scrollX, y + (stale && y < max ? 1 : 0));
  requestAnimationFrame(() => window.scrollTo(window.scrollX, y));
}
