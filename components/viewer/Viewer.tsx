"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AddIcon, BackIcon, BackedUpIcon, BinIcon, ChevronRightIcon, EditIcon, MoreIcon, PencilIcon, ShareIcon, StarIcon } from "@/components/icons";
import { itemById, library } from "@/lib/library";
import { longDateTime, shortDate, time } from "@/lib/format";
import { useApp } from "@/lib/store/AppStore";

/**
 * The photo viewer (capture §7, R2, R4).
 * - Chrome shown: white top bar (‹ · "20 Sep 2026 ›" over the time · ☆ · ⋯),
 *   an album chip for the photo's event, and Share · Edit · Add to · Bin.
 *   A tap hides the chrome and the photo sits on black.
 * - Swipe left/right: previous/next. Swipe down: close. Swipe up: the info
 *   sheet, which follows the finger up and down and settles open or closed by
 *   distance and speed (edgecase §10A.6). Swiping down on the open sheet closes
 *   it once its content is at the top.
 * Edit, share, star, bin and ⋯ aren't built (architecture §18): visible, inert.
 * `actions` lets task mode add "This is it" (spec §11.5).
 */
export function Viewer({ actions }: { actions?: (itemId: string) => React.ReactNode }) {
  const { viewer, moveViewer, closeViewer } = useApp();
  const [chrome, setChrome] = useState(true);
  // The info sheet belongs to one photo: swiping to another closes it.
  const [infoFor, setInfoFor] = useState<string | null>(null);
  const start = useRef<Drag | null>(null);
  // The sheet's live offset while a finger moves it (px down from open); null when settled.
  const [drag, setDrag] = useState<number | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [sheetH, setSheetH] = useState(600);

  useEffect(() => {
    if (!viewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && viewer.index < viewer.ids.length - 1) moveViewer(viewer.index + 1);
      if (e.key === "ArrowLeft" && viewer.index > 0) moveViewer(viewer.index - 1);
      if (e.key === "Escape") closeViewer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, moveViewer, closeViewer]);

  if (!viewer) return null;
  const item = itemById(viewer.ids[viewer.index]);
  if (!item) return null;
  const info = infoFor === item.id;
  const setInfo = (open: boolean) => setInfoFor(open ? item.id : null);
  const next = viewer.ids[viewer.index + 1];
  const prev = viewer.ids[viewer.index - 1];

  // Where the sheet sits for a vertical movement dy that started with it open or closed.
  const offsetFor = (dy: number, fromOpen: boolean) => Math.min(sheetH, Math.max(0, (fromOpen ? 0 : sheetH) + dy));
  /** A vertical drag ended: open or close by distance (a third of the sheet) or a flick. */
  const settle = (d: Drag, dy: number, t: number) => {
    const v = dy / Math.max(1, t - d.t0); // px per ms, + is down
    const far = Math.abs(dy) > sheetH / 3;
    const flick = Math.abs(v) > 0.5 && Math.abs(dy) > 30;
    setDrag(null);
    if (!d.fromOpen && dy < 0 && (far || flick)) setInfo(true);
    if (d.fromOpen && dy > 0 && (far || flick)) setInfo(false);
  };

  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, t0: e.timeStamp, axis: null, fromOpen: info };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = start.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 10) d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    // Up opens the sheet with the finger; down moves an open sheet (a closed one closes the viewer on release).
    if (d.axis === "y" && (d.fromOpen || dy < 0)) setDrag(offsetFor(dy, d.fromOpen));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = start.current;
    start.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis && Math.abs(dx) < 10 && Math.abs(dy) < 10) return setChrome((c) => !c);
    if ((d.axis ?? (Math.abs(dx) > Math.abs(dy) ? "x" : "y")) === "x") {
      if (dx < -40 && next) moveViewer(viewer.index + 1);
      if (dx > 40 && prev) moveViewer(viewer.index - 1);
      return;
    }
    if (!d.fromOpen && dy > 60) {
      setDrag(null);
      return closeViewer();
    }
    settle(d, dy, e.timeStamp);
  };
  const onCancel = () => {
    start.current = null;
    setDrag(null);
  };

  const light = chrome && !info;
  return (
    <div className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${light ? "bg-surface" : "bg-viewer"}`} role="dialog" aria-label="Photo viewer" data-testid="viewer" data-status-ink={light ? undefined : "light"}>
      {/* Top bar */}
      <div className={`z-10 flex items-center justify-between px-[8px] transition-opacity ${chrome ? "opacity-100" : "pointer-events-none opacity-0"}`} style={{ paddingTop: "var(--safe-top)", height: "calc(var(--safe-top) + 56px)" }}>
        <button type="button" aria-label="Back" onClick={closeViewer} className="grid h-[44px] w-[44px] place-items-center text-text-primary">
          <BackIcon size={22} />
        </button>
        <div className="text-center">
          <div className="flex items-center justify-center text-[17px] leading-[22px] text-text-primary">
            {shortDate(item.takenAt)} <ChevronRightIcon size={18} />
          </div>
          <div className="text-[13px] leading-[16px] text-text-secondary">{time(item.takenAt)}</div>
        </div>
        <div className="flex">
          <span data-inert className="grid h-[44px] w-[40px] place-items-center text-text-primary"><StarIcon size={24} /></span>
          <span data-inert className="grid h-[44px] w-[40px] place-items-center text-text-primary"><MoreIcon size={24} /></span>
        </div>
      </div>

      {/* The photo */}
      <div className="relative flex-1 touch-none select-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
        {item.event && chrome && !info && (
          <span data-inert className="glass absolute left-1/2 top-[10px] z-10 flex -translate-x-1/2 items-center gap-[6px] rounded-full py-[4px] pl-[4px] pr-[12px] text-[13px] text-text-primary">
            {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
            <img src={item.thumb} alt="" className="h-[22px] w-[22px] rounded-full object-cover" />
            {item.event.base}
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- full-size static image, loaded only in the viewer (architecture §15) */}
        <img
          key={item.id}
          src={item.src}
          alt={item.caption}
          className="absolute inset-0 h-full w-full bg-transparent object-contain"
          draggable={false}
          onError={(e) => {
            // Offline (or a failed load): the thumbnail, upscaled, beats a grey tile (D20).
            const img = e.currentTarget;
            if (img.src.endsWith(item.thumb)) return;
            img.style.content = "";
            img.src = item.thumb;
          }}
        />
        {/* Neighbours load ahead so a swipe is instant (edgecase §11). */}
        {[prev, next].filter(Boolean).map((id) => (
          <link key={id} rel="prefetch" href={itemById(id!)!.src} />
        ))}
      </div>

      {/* Bottom bar */}
      <div className={`flex items-start justify-around pt-[8px] transition-opacity ${chrome && !info ? "opacity-100" : "pointer-events-none opacity-0"}`} style={{ paddingBottom: "calc(var(--safe-bottom) + 6px)" }}>
        {actions ? (
          actions(item.id)
        ) : (
          <>
            {[["Share", ShareIcon], ["Edit", EditIcon], ["Add to", AddIcon], ["Bin", BinIcon]].map(([label, Icon]) => {
              const I = Icon as typeof ShareIcon;
              return (
                <span key={label as string} data-inert className="flex w-[72px] flex-col items-center gap-[2px] text-[12px] text-text-primary">
                  <I size={24} />
                  {label as string}
                </span>
              );
            })}
          </>
        )}
      </div>

      <InfoSheet
        ref={sheet}
        itemId={item.id}
        open={info}
        offset={drag ?? (info ? 0 : sheetH)}
        dragging={drag !== null}
        onHeight={setSheetH}
        onClose={() => setInfo(false)}
        onDrag={setDrag}
        onRelease={(dy, ms) => settle({ x: 0, y: 0, t0: 0, axis: "y", fromOpen: true }, dy, ms)}
      />
    </div>
  );
}

type Drag = { x: number; y: number; t0: number; axis: "x" | "y" | null; fromOpen: boolean };

/**
 * The info sheet (capture §7): date · time, description, people, place,
 * details. Always mounted under the photo (translated off screen when closed)
 * so a swipe can bring it up with the finger. A drag down on it moves it only
 * while its content is scrolled to the top; otherwise the content scrolls.
 */
function InfoSheet({
  ref, itemId, open, offset, dragging, onHeight, onClose, onDrag, onRelease,
}: {
  ref: React.RefObject<HTMLDivElement | null>;
  itemId: string;
  open: boolean;
  offset: number;
  dragging: boolean;
  onHeight: (h: number) => void;
  onClose: () => void;
  onDrag: (offset: number | null) => void;
  onRelease: (dy: number, ms: number) => void;
}) {
  const item = itemById(itemId)!;
  const faces = library.people.filter((p) => item.people.includes(p.name));
  const kb = 380 + ((parseInt(item.id.slice(1), 10) * 37) % 900);
  // Content exists only while the sheet is open, moving, or sliding closed.
  const [alive, setAlive] = useState(false);
  if ((open || dragging) && !alive) setAlive(true);
  const latest = useRef({ onDrag, onRelease, open });
  useEffect(() => {
    latest.current = { onDrag, onRelease, open };
  });

  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    if (alive && h > 0) onHeight(h);
  }, [itemId, alive]); // eslint-disable-line react-hooks/exhaustive-deps

  // Touch: native listeners, so a downward drag at the top can stop the content
  // scrolling (React's touch listeners are passive). Mouse: pointer events.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let s: { y: number; t: number; moving: boolean; pointer: number | null } | null = null;
    const begin = (y: number, t: number, pointer: number | null) => {
      s = latest.current.open ? { y, t, moving: false, pointer } : null;
    };
    const move = (y: number, e: Event) => {
      if (!s) return;
      const dy = y - s.y;
      if (!s.moving && dy > 4 && el.scrollTop <= 0) s.moving = true;
      if (!s.moving) return;
      e.preventDefault();
      latest.current.onDrag(Math.max(0, dy));
    };
    const end = (y: number, t: number) => {
      if (s?.moving) latest.current.onRelease(y - s.y, t - s.t);
      s = null;
    };
    const ts = (e: TouchEvent) => begin(e.touches[0].clientY, e.timeStamp, null);
    const tm = (e: TouchEvent) => move(e.touches[0].clientY, e);
    const te = (e: TouchEvent) => end(e.changedTouches[0].clientY, e.timeStamp);
    const pd = (e: PointerEvent) => e.pointerType === "mouse" && begin(e.clientY, e.timeStamp, e.pointerId);
    const pm = (e: PointerEvent) => e.pointerType === "mouse" && move(e.clientY, e);
    const pu = (e: PointerEvent) => e.pointerType === "mouse" && end(e.clientY, e.timeStamp);
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    el.addEventListener("pointerdown", pd);
    window.addEventListener("pointermove", pm);
    window.addEventListener("pointerup", pu);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("pointerdown", pd);
      window.removeEventListener("pointermove", pm);
      window.removeEventListener("pointerup", pu);
    };
  }, [ref]);

  return (
    <div
      ref={ref}
      onTransitionEnd={() => !open && !dragging && setAlive(false)}
      className={`absolute inset-x-0 bottom-0 z-20 max-h-[68%] overflow-y-auto overscroll-contain rounded-t-[var(--sheet-radius)] bg-surface ${alive ? "px-[18px] pb-[40px]" : ""} ${open || dragging ? "shadow-[var(--glass-shadow)]" : ""} ${dragging ? "" : "transition-transform duration-[250ms] ease-out"}`}
      style={{ transform: `translateY(${offset}px)` }}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      data-testid="info-sheet"
      data-open={open ? "true" : "false"}
    >
      {alive && (
        <>
          <button type="button" aria-label="Close details" onClick={onClose} className="mx-auto mb-[14px] mt-[8px] block h-[5px] w-[36px] rounded-full bg-divider" />
          <p className="text-[17px] text-text-primary">{longDateTime(item.takenAt)}</p>
          <p className="mt-[6px] text-[15px] text-text-placeholder">Add description…</p>

          {faces.length > 0 && (
            <section className="mt-[24px]">
              <div className="flex items-center justify-between">
                <h3 className="text-[17px] text-text-primary">People</h3>
                <span data-inert className="text-[15px] text-primary">Edit faces</span>
              </div>
              <div className="no-scrollbar mt-[12px] flex gap-[16px] overflow-x-auto">
                {faces.map((p) => (
                  <div key={p.name} className="w-[92px] shrink-0 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element -- static avatar */}
                    <img src={p.avatar} alt="" className="h-[92px] w-[92px] rounded-full object-cover" />
                    <div className="mt-[6px] truncate text-[15px] text-text-primary">{p.name}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {item.place && (
            <section className="mt-[24px]">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-[6px] text-[17px] text-text-primary">
                  {item.place.name}, {item.place.city} <PencilIcon size={18} />
                </h3>
                <span data-inert className="text-[15px] text-primary">Open in Maps</span>
              </div>
              <div className="mt-[12px] h-[128px] overflow-hidden rounded-[16px] bg-tile-neutral" aria-hidden="true">
                <svg width="100%" height="100%" viewBox="0 0 360 128" preserveAspectRatio="xMidYMid slice">
                  <path d="M0 80 L360 60 M120 0 L140 128 M0 30 L360 110 M260 0 L230 128" stroke="var(--surface)" strokeWidth="6" fill="none" />
                  <circle cx="190" cy="66" r="16" fill="var(--primary)" opacity="0.9" />
                </svg>
              </div>
            </section>
          )}

          <section className="mt-[24px]">
            <h3 className="text-[17px] text-text-primary">Details</h3>
            <div className="mt-[10px] flex items-center gap-[14px] rounded-[16px] bg-tile-neutral px-[16px] py-[12px] text-[15px] text-text-primary">
              <BackedUpIcon size={22} />
              <div>
                Backed up ({kb} KB)
                <div className="text-[13px] text-text-secondary">Original quality</div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
