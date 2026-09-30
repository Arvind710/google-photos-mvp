"use client";

import { useEffect, useState } from "react";
import { AskGlyph } from "@/components/shell/AskGlyph";
import { useApp } from "@/lib/store/AppStore";

/**
 * Ask Photos (Gemini) mode pieces (capture §5, D24): the results toggle, the
 * first-time consent sheet, the loading shimmer and the bottom "Search or ask"
 * pill. The summary text itself is templated from the engine (lib/engine/summary.ts).
 */

/** The switch on the results page; its first switch-on shows the consent sheet. */
export function GeminiToggle() {
  const { ask, askConsented, setAsk } = useApp();
  const [consent, setConsent] = useState(false);
  const toggle = () => (ask ? setAsk(false) : askConsented ? setAsk(true) : setConsent(true));
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={ask}
        aria-label="Search with Gemini"
        onClick={toggle}
        className={`flex h-[39px] w-[64px] items-center rounded-full px-[4px] transition-colors duration-150 ${ask ? "justify-end bg-primary" : "justify-start bg-[var(--switch-off-track)]"}`}
        data-testid="gemini-toggle"
      >
        <span className={`grid h-[31px] w-[31px] place-items-center rounded-full ${ask ? "bg-surface text-primary" : "bg-[var(--switch-off-knob)] text-on-primary"}`}>
          <AskGlyph size={18} />
        </span>
      </button>
      {consent && <ConsentSheet onClose={() => setConsent(false)} />}
    </>
  );
}

/** "Use Gemini for new ways to search and create" (capture §5, R3). */
export function ConsentSheet({ onClose }: { onClose: () => void }) {
  const { consentAsk } = useApp();
  const rows = ["Gain a deep understanding of your life", "Determine your location", "Use your queries to improve"];
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-[var(--scrim)]" role="dialog" aria-label="Use Gemini" data-testid="gemini-consent">
      <div className="w-full rounded-t-[var(--sheet-radius)] bg-surface px-[22px] pb-[calc(var(--safe-bottom)+22px)] pt-[28px]">
        <div className="grid place-items-center text-primary">
          <AskGlyph size={44} />
        </div>
        <h2 className="mt-[16px] text-center text-[24px] leading-[30px] text-text-primary">Use Gemini for new ways to search and create</h2>
        <p className="mt-[10px] text-center text-[15px] text-text-secondary">By continuing, you&apos;re agreeing to let Google Photos:</p>
        <ul className="mt-[16px] space-y-[8px]">
          {rows.map((r) => (
            <li key={r} className="rounded-[14px] bg-tile-neutral px-[16px] py-[12px] text-[15px] text-text-primary">
              {r}
            </li>
          ))}
        </ul>
        <p className="mt-[14px] text-[12px] leading-[17px] text-text-secondary">
          Google Terms apply. Google will process your data as described in the Google Privacy Policy and Gemini features in Photos Privacy Hub. You can turn this setting on or off at any time in the Photos app.
        </p>
        <div className="mt-[18px] flex justify-between">
          <button type="button" onClick={onClose} className="rounded-full border border-divider px-[22px] py-[12px] text-[16px] text-primary">
            No, thanks
          </button>
          <button
            type="button"
            onClick={() => {
              consentAsk();
              onClose();
            }}
            className="rounded-full bg-primary px-[26px] py-[12px] text-[16px] text-on-primary"
          >
            Turn on
          </button>
        </div>
      </div>
    </div>
  );
}

/** A short shimmer while "Gemini" answers (capture §5, R3): about a second, per query. */
export function useShimmer(key: string, ms = 1100): boolean {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDone(key), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return done !== key;
}

export function Shimmer() {
  return (
    <div className="animate-pulse px-[16px] pt-[14px]" aria-hidden="true" data-testid="ask-shimmer">
      {[100, 92, 70].map((w) => (
        <div key={w} className="mb-[10px] h-[14px] rounded-full bg-tile-neutral" style={{ width: `${w}%` }} />
      ))}
      <div className="mt-[18px] grid grid-cols-4 gap-[2px]">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-square bg-tile-neutral" />
        ))}
      </div>
    </div>
  );
}

/** The floating bottom pill of Ask mode: "Search or ask" / "Search or follow up". */
export function BottomPill({ placeholder, onClick }: { placeholder: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="glass fixed inset-x-[16px] z-40 flex h-[56px] items-center justify-between rounded-full px-[22px] text-[17px] text-text-placeholder"
      style={{ bottom: "max(calc(var(--safe-bottom) + 12px), calc(var(--kb, 0px) + 8px))" }}
      data-testid="ask-pill"
    >
      {placeholder}
      {/* The sparkle magnifier whenever Ask is on (PM, bugs.md 1; the capture shows a plain one here). */}
      <span className="text-text-primary" data-glyph="ask">
        <AskGlyph size={24} />
      </span>
    </button>
  );
}
