"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  CantFindIcon, CheckIcon, ChevronRightIcon, FeedbackIcon, GridViewIcon, HelpIcon, LabsIcon, MoreIcon, NewSearchIcon, PersonEditIcon, RefreshIcon, RememberListIcon, SelectCircleIcon, WhichYouIcon,
} from "@/components/icons";
import { RoundButton } from "@/components/shell/RoundButton";
import { Switch } from "@/components/settings/Switch";

/**
 * The results page's ⋯ menu (capture §4.5): a glass card under the button
 * with the app's rows (Classic: Docs/c.png, "Include ✓ Shared with me" then
 * five rows; Ask: screenshot 4-11 n, five rows then Retry … Remember List),
 * plus one row the clone adds at the
 * top, "Pinpoint · Labs" with its switch (the same switch as the Gemini
 * features page, D28), so Pinpoint can be turned off or on where the results
 * are. "New search" works; the app's other rows are drawn but not built
 * (architecture §5). No history entry, as the chip popover (DECISIONS P4).
 */
export function ResultsMenu({ pinpoint, ask, onPinpoint, onNewSearch }: { pinpoint: boolean; ask: boolean; onPinpoint: (on: boolean) => void; onNewSearch: () => void }) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(pinpoint);
  const timer = useRef(0);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flip = (next: boolean) => {
    setOn(next);
    // Let the knob finish moving, then close and switch the page underneath.
    timer.current = window.setTimeout(() => {
      setOpen(false);
      onPinpoint(next);
    }, 180);
  };

  return (
    <>
      <RoundButton
        label="More options"
        onClick={() => {
          setOn(pinpoint);
          setOpen(true);
        }}
      >
        <MoreIcon size={24} />
      </RoundButton>
      {open &&
        // Out of the sticky header's layer, so nothing on the page (Ask's bottom pill) draws over it;
        // into the phone's viewport, so inside the desktop frame it stays in the phone.
        createPortal(
        <>
          <div className="fixed inset-0 z-[55]" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="menu"
            aria-label="More options"
            data-testid="results-menu"
            className="glass no-scrollbar fixed right-[10px] z-[56] w-[258px] overflow-y-auto rounded-[26px] py-[6px]"
            style={{ top: "calc(var(--safe-top) + 6px)", maxHeight: "calc(var(--vvh, 100dvh) - var(--safe-top) - 24px)" }}
          >
            <div className="flex min-h-[52px] items-center gap-[14px] px-[18px]" data-testid="menu-pinpoint">
              <LabsIcon size={24} className="shrink-0 text-text-primary" />
              <span className="min-w-0 flex-1 text-[17px] text-text-primary">
                Pinpoint <span className="ml-[2px] rounded-full bg-tonal px-[7px] py-[1px] align-[2px] text-[12px] text-on-tonal">Labs</span>
              </span>
              <Switch on={on} label="Pinpoint" onChange={flip} testId="menu-switch-pinpoint" />
            </div>
            <Divider />
            {!ask && (
              <>
                <p className="px-[18px] pb-[2px] pt-[6px] text-[15px] text-text-secondary">Include</p>
                <Row icon={<CheckIcon size={22} />} label="Shared with me" />
                <Divider />
              </>
            )}
            <Row icon={<SelectCircleIcon size={24} />} label="Select" />
            <Row icon={<GridViewIcon size={24} />} label="Layout" trailing={<ChevronRightIcon size={22} />} />
            <Row icon={<CantFindIcon size={24} />} label="Can't find photo or video" />
            <Row icon={<FeedbackIcon size={24} />} label="Send feedback" />
            <Row icon={<HelpIcon size={24} />} label="Help" />
            {ask && (
              <>
                <Divider />
            <Row icon={<RefreshIcon size={24} />} label="Retry" />
            <Row
              icon={<NewSearchIcon size={24} />}
              label="New search"
              onClick={() => {
                setOpen(false);
                onNewSearch();
              }}
            />
            <Row icon={<WhichYouIcon size={24} />} label="Which one is you?" />
            <Row icon={<PersonEditIcon size={24} />} label="Names and relationships" />
                <Row icon={<RememberListIcon size={24} />} label="Remember List" />
              </>
            )}
          </div>
        </>,
        document.querySelector(".device-viewport") ?? document.body,
      )}
    </>
  );
}

function Divider() {
  return <div className="mx-[22px] my-[6px] h-px bg-divider/70" />;
}

function Row({ icon, label, trailing, onClick }: { icon: ReactNode; label: string; trailing?: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      data-inert={onClick ? undefined : true}
      tabIndex={onClick ? undefined : -1}
      className="flex min-h-[46px] w-full items-center gap-[14px] px-[18px] py-[6px] text-left text-[17px] leading-[22px] text-text-primary"
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
      {trailing}
    </button>
  );
}
