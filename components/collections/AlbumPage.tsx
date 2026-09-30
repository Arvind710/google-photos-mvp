"use client";

import { Oswald } from "next/font/google";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AddToAlbumIcon, BackIcon, MoreIcon, PencilIcon, ShareIcon } from "@/components/icons";
import { RoundButton } from "@/components/shell/RoundButton";
import { Viewer } from "@/components/viewer/Viewer";
import { albumById } from "@/lib/collections";
import { shortDate } from "@/lib/format";
import { itemById } from "@/lib/library";
import { useApp } from "@/lib/store/AppStore";

/** The album's title face: tall condensed caps, as the app sets album covers (capture §9, 22). */
const condensed = Oswald({ subsets: ["latin"], weight: ["300"], display: "swap" });

/**
 * An album (capture §9, screen 22): a full-bleed cover with the title in
 * condensed caps and the date range, then a 2-column grid, and a floating
 * dark pill (share · add · edit, inert). ⋯ is drawn, inert.
 */
export function AlbumPage({ id }: { id: string }) {
  const router = useRouter();
  const { openViewer } = useApp();
  const album = albumById(id)!;
  const items = album.ids.map((i) => itemById(i)!);
  const oldest = items[items.length - 1];
  const newest = items[0];
  const cover = items.find((it) => it.thumb === album.cover) ?? newest;
  // The status bar is white while it sits over the cover photo, dark once the grid is under it.
  const coverRef = useRef<HTMLDivElement>(null);
  const [overCover, setOverCover] = useState(true);
  useEffect(() => {
    const update = () => {
      const el = coverRef.current;
      const top = el?.closest(".device-viewport")?.getBoundingClientRect().top ?? 0;
      if (el) setOverCover(el.getBoundingClientRect().bottom - top > 54);
    };
    document.addEventListener("scroll", update, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", update, { capture: true });
  }, []);
  return (
    <main className="min-h-full bg-surface" data-testid="album" data-status-ink={overCover ? "light" : undefined}>
      <div ref={coverRef} className="relative h-[574px] overflow-hidden bg-viewer">
        {/* eslint-disable-next-line @next/next/no-img-element -- full-size static image */}
        <img src={cover.src} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--photo-dim)]" />
        <div className="absolute inset-x-[16px] flex justify-between" style={{ top: "calc(var(--safe-top) + 8px)" }}>
          <RoundButton label="Back" onClick={() => router.push("/collections")}>
            <BackIcon size={22} />
          </RoundButton>
          <RoundButton label="More options" inert>
            <MoreIcon size={24} />
          </RoundButton>
        </div>
        <div className="absolute inset-x-[20px] bottom-[26px] text-center text-on-primary">
          <h1 className={`${condensed.className} text-[58px] uppercase leading-[64px] tracking-[-0.5px]`}>{album.title}</h1>
          <p className="mt-[14px] text-[15px]">
            {shortDate(oldest.takenAt)} – {shortDate(newest.takenAt)}
          </p>
        </div>
      </div>
      <div className="mt-[3px] grid grid-cols-2 gap-[3px]" style={{ paddingBottom: "calc(var(--safe-bottom) + 90px)" }}>
        {items.map((it, i) => (
          <button key={it.id} type="button" onClick={() => openViewer(album.ids, i)} className="aspect-[3/4] overflow-hidden" data-item={it.id} aria-label={it.caption}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
            <img src={it.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      <div className="fixed inset-x-0 z-30 flex justify-center" style={{ bottom: "calc(var(--safe-bottom) + 14px)" }}>
        <div data-inert className="flex h-[60px] items-center gap-[34px] rounded-full bg-[var(--album-pill)] px-[30px] text-on-primary">
          <ShareIcon size={24} />
          <AddToAlbumIcon size={24} />
          <PencilIcon size={24} />
        </div>
      </div>
      <Viewer />
    </main>
  );
}
