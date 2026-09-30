"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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
 *   - sets `--vvtop`, how far the visible area starts below the layout's top,
 *     so the search headers (sticky at that offset) stay on screen even when
 *     the view is panned or left shifted: iOS Chrome's address bar hid the
 *     Classic search bar that way (PM, after the P7 fixes);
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
      root.style.setProperty("--vvtop", `${vv.scale < 1.01 ? Math.max(0, Math.round(vv.offsetTop)) : 0}px`);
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
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("focusout", onFocusOut);
    return () => {
      window.clearTimeout(timer);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("focusin", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return <ViewportDebug />;
}

/**
 * `?debug=viewport` (kept for the tab's session): a small live readout of what
 * the browser reports, for diagnosing a phone browser the tests can't run
 * (iOS Chrome's toolbars). Never shown without the flag.
 */
function ViewportDebug() {
  // Read on the client only (the server renders nothing), so hydration matches.
  const on = useSyncExternalStore(noSubscribe, debugFlag, () => false);
  const [text, setText] = useState("");
  useEffect(() => {
    if (!on) return;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;top:0;width:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);height:100dvh;min-height:100svh;max-height:100lvh";
    document.body.appendChild(probe);
    let raf = 0;
    const read = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const vv = window.visualViewport;
        const cs = getComputedStyle(probe);
        const root = getComputedStyle(document.documentElement);
        const r = (n: number | undefined) => (n === undefined ? "–" : Math.round(n * 10) / 10);
        setText(
          [
            `inner ${window.innerWidth}×${window.innerHeight}  screen ${screen.width}×${screen.height}`,
            `vv ${r(vv?.width)}×${r(vv?.height)} top ${r(vv?.offsetTop)} pageTop ${r(vv?.pageTop)} scale ${r(vv?.scale)}`,
            `scrollY ${r(window.scrollY)}  docH ${document.documentElement.scrollHeight}`,
            `safe ${cs.paddingTop} / ${cs.paddingBottom}  dvh ${cs.height} svh ${cs.minHeight} lvh ${cs.maxHeight}`,
            `--kb ${root.getPropertyValue("--kb") || "–"}  --vvtop ${root.getPropertyValue("--vvtop") || "–"}  --vvh ${root.getPropertyValue("--vvh") || "–"}`,
            navigator.userAgent.replace(/^Mozilla\/5\.0 /, "").slice(0, 110),
          ].join("\n"),
        );
      });
    };
    read();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", read);
    vv?.addEventListener("scroll", read);
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("focusin", read);
    window.addEventListener("focusout", read);
    const timer = window.setInterval(read, 1000);
    return () => {
      cancelAnimationFrame(raf);
      probe.remove();
      vv?.removeEventListener("resize", read);
      vv?.removeEventListener("scroll", read);
      window.removeEventListener("scroll", read);
      window.removeEventListener("focusin", read);
      window.removeEventListener("focusout", read);
      window.clearInterval(timer);
    };
  }, [on]);
  if (!on) return null;
  return (
    <pre
      data-testid="viewport-debug"
      className="pointer-events-none fixed left-[6px] right-[6px] top-[45%] z-[80] whitespace-pre-wrap rounded-[8px] bg-[var(--snackbar)] p-[6px] text-[10px] leading-[13px] text-on-primary opacity-90"
    >
      {text}
    </pre>
  );
}

const noSubscribe = () => () => {};
function debugFlag(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("debug") === "viewport") sessionStorage.setItem("debug", "viewport");
    return sessionStorage.getItem("debug") === "viewport";
  } catch {
    return false;
  }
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
