"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarIcon, CelebrationIcon, CheckIcon, CloseSmallIcon, DocumentIcon, FestivalIcon, PersonIcon, PlaceIcon, SearchIcon, SparklesIcon, TagIcon, TextFieldsIcon,
} from "@/components/icons";
import { COPY } from "@/lib/copy";
import type { Facet, Term } from "@/lib/engine/types";

/** One glyph per facet (spec §11.1's roles, drawn in Material Symbols, D6). */
export function FacetIcon({ facet, size = 18 }: { facet: Facet; size?: number }) {
  const I = { who: PersonIcon, where: PlaceIcon, event: CelebrationIcon, subEvent: FestivalIcon, when: CalendarIcon, what: TagIcon, words: TextFieldsIcon, kind: DocumentIcon, text: SearchIcon }[facet];
  return <I size={size} className="shrink-0" />;
}

/**
 * A detail chip (spec §9.1), in the results header's chip language (capture
 * §4.3, §6): a tonal pill with the facet glyph. Sure: a solid 1 px edge.
 * Maybe: a dashed 1.5 px edge, a "~" prefix and italics, and the aria-label
 * ends ", maybe", so it never depends on colour (spec §11.1).
 */
export function Chip({ term, selected, onTap, onRemove }: { term: Term; selected?: boolean; onTap: (el: HTMLElement) => void; onRemove?: () => void }) {
  const maybe = term.certainty === "maybe";
  return (
    <span className="flex shrink-0 items-center">
      <button
        type="button"
        onClick={(e) => onTap(e.currentTarget)}
        aria-label={`${term.label}${maybe ? ", maybe" : ""}`}
        aria-pressed={selected || undefined}
        data-chip={term.id}
        data-certainty={term.certainty}
        className={`flex h-[32px] items-center gap-[3px] whitespace-nowrap rounded-[10px] px-[8px] text-[15px] text-on-tonal ${
          maybe ? "border-[1.5px] border-dashed border-[var(--chip-maybe-border)] bg-surface italic" : "border border-[var(--chip-sure-border)] bg-tonal"
        } ${selected ? "outline-2 outline-offset-1 outline-primary" : ""}`}
      >
        <FacetIcon facet={term.facet} size={16} />
        <span>
          {maybe && "~"}
          {term.label}
        </span>
        {/* A detail the AI read (spec §8.5): the sparkle Google uses for AI-derived UI (architecture §8.1). */}
        {term.origin === "ai" && <SparklesIcon size={13} aria-label="read by AI" className="shrink-0" />}
      </button>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${term.label}`} className="-ml-[2px] grid h-[32px] w-[26px] place-items-center text-on-tonal">
          <CloseSmallIcon size={20} />
        </button>
      )}
    </span>
  );
}

/** Three 46 pt rows and the card's padding. */
const POPOVER_HEIGHT = 3 * 46 + 12;

/**
 * Sure · Maybe (around) · Remove, with the current one checked; changes apply
 * at once (spec §9.1). Anchored under the chip. Inside the desktop frame,
 * `position: fixed` is relative to the frame (it's transformed), so the
 * anchor's position is taken relative to that containing block.
 */
export function ChipPopover({ term, anchor, onPick, onClose }: { term: Term; anchor: HTMLElement; onPick: (choice: "sure" | "maybe" | "remove") => void; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  // Measured once, when the popover opens (the anchor is already on screen).
  const [pos] = useState(() => {
    const frame = anchor.closest(".device-frame");
    const inFrame = frame && getComputedStyle(frame).transform !== "none";
    const vv = window.visualViewport;
    const cb = inFrame ? frame.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    // The bottom of what's visible (above the keyboard on a phone).
    const visibleBottom = inFrame ? cb.height : vv ? vv.offsetTop + vv.height : window.innerHeight;
    const r = anchor.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left - cb.left, cb.width - 220 - 8));
    // A chip in Ask mode's bottom pill has no room below it: open upwards (edgecase §10A.4).
    if (r.bottom - cb.top + 6 + POPOVER_HEIGHT > visibleBottom - 8) return { bottom: cb.height - (r.top - cb.top) + 6, left };
    return { top: r.bottom - cb.top + 6, left };
  });

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const options: ["sure" | "maybe" | "remove", string][] = [
    ["sure", COPY["chip.sure"]],
    ["maybe", COPY["chip.maybe"]],
    ["remove", COPY["chip.remove"]],
  ];
  return (
    <>
      <div className="fixed inset-0 z-[55]" onClick={onClose} aria-hidden="true" />
      <div
        ref={menu}
        role="menu"
        aria-label={`Detail: ${term.label}`}
        data-testid="chip-popover"
        className="glass fixed z-[56] w-[220px] overflow-hidden rounded-[20px] py-[6px]"
        style={pos}
      >
        {options.map(([value, label]) => {
          const checked = value !== "remove" && term.certainty === value;
          return (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={checked}
              onClick={() => onPick(value)}
              className="flex h-[46px] w-full items-center gap-[10px] px-[16px] text-left text-[17px] text-text-primary"
            >
              <span className="w-[20px]">{checked && <CheckIcon size={20} />}</span>
              {label}
            </button>
          );
        })}
      </div>
    </>
  );
}
