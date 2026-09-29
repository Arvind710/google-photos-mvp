"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  AddIcon, ArchiveIcon, ArrowForwardIcon, BinIcon, ChevronRightIcon, ExpandLessIcon, LockIcon, MomentsIcon, PlayIcon,
  ScheduleIcon, ScreenshotIcon, SparklesIcon, StarIcon, StickerIcon, SwapVertIcon,
} from "@/components/icons";
import { AccountSheet } from "@/components/settings/AccountSheet";
import { PhotosHeader } from "@/components/shell/PhotosHeader";
import { TabBar } from "@/components/shell/TabBar";
import { TopFade } from "@/components/shell/TopFade";
import { Viewer } from "@/components/viewer/Viewer";
import { albums, documents, people, places, screenshots, type Group } from "@/lib/collections";
import { useApp } from "@/lib/store/AppStore";

/**
 * The Collections tab (capture §9, screens 20–21). Albums open the album
 * page; people, places, documents and Screenshots open their photos in the
 * viewer. Pinned, Wardrobe and the rest of Other collections are drawn, inert.
 */
export function CollectionsTab() {
  const [account, setAccount] = useState(false);
  const { openViewer } = useApp();
  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: "calc(var(--safe-bottom) + 90px)" }} data-testid="collections">
      <PhotosHeader onAvatar={() => setAccount(true)} />

      <div className="flex items-center justify-between px-[36px] pb-[14px] pt-[8px]">
        <h2 className="text-[17px] text-text-primary">Pinned</h2>
        <span data-inert className="text-[16px] text-primary">Edit</span>
      </div>
      <Row>
        {[["Favourites", StarIcon], ["Archive", ArchiveIcon], ["Bin", BinIcon]].map(([label, Icon]) => {
          const I = Icon as typeof StarIcon;
          return (
            <span key={label as string} data-inert className="flex h-[155px] w-[107px] shrink-0 flex-col items-center rounded-[24px] bg-[var(--settings-bg)] pt-[10px]">
              <span className="grid h-[86px] w-[86px] place-items-center rounded-full bg-surface text-text-primary"><I size={22} /></span>
              <span className="mt-[20px] text-[16px] text-text-primary">{label as string}</span>
            </span>
          );
        })}
        <span data-inert className="h-[155px] w-[107px] shrink-0 rounded-[24px] border border-dashed border-divider" />
      </Row>

      <Section title="Albums" more={
        <span data-inert className="grid h-[48px] w-[48px] shrink-0 self-center place-items-center rounded-full bg-tonal text-on-tonal"><ArrowForwardIcon size={24} /></span>
      }>
        {albums.map((a) => (
          <Link key={a.id} href={`/collections/album/${a.id}`} className="relative h-[155px] w-[107px] shrink-0 overflow-hidden rounded-[20px]" data-testid={`album-${a.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
            <img src={a.cover} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--photo-dim)] to-transparent px-[8px] pb-[14px] pt-[30px] text-center text-[16px] leading-[20px] text-on-primary">
              <span className="line-clamp-2">{a.title}</span>
            </span>
          </Link>
        ))}
        <span data-inert className="grid h-[155px] w-[107px] shrink-0 place-items-center rounded-[20px] border border-dashed border-divider text-text-primary"><AddIcon size={22} /></span>
      </Section>

      <Section title="People and pets">
        {people.map((p) => (
          <button key={p.id} type="button" onClick={() => openViewer(p.ids, 0)} className="relative h-[155px] w-[107px] shrink-0 overflow-hidden rounded-t-full rounded-b-[44px]" aria-label={`${p.title}, ${p.ids.length} photos`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static avatar */}
            <img src={p.cover} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--photo-dim)] to-transparent pb-[18px] pt-[30px] text-center text-[16px] text-on-primary">{p.title}</span>
          </button>
        ))}
      </Section>

      <Section title="Wardrobe">
        <div data-inert className="mx-[8px] flex w-full items-center gap-[20px] rounded-[26px] bg-[var(--settings-bg)] p-[22px]">
          <span className="grid h-[94px] w-[94px] shrink-0 place-items-center rounded-[20px] bg-surface text-[40px]" aria-hidden="true">👕</span>
          <div>
            <p className="text-[16px] text-text-primary">Your new digital wardrobe</p>
            <p className="mt-[6px] text-[13px] leading-[19px] text-text-secondary">Made from your own photos. Design, save and try on outfits.</p>
            <span className="mt-[10px] inline-block rounded-full bg-tonal px-[12px] py-[6px] text-[14px] text-on-tonal">Build your wardrobe</span>
          </div>
        </div>
      </Section>

      <Section title="Places">
        <span data-inert className="relative h-[155px] w-[219px] shrink-0 overflow-hidden rounded-[24px] bg-[var(--settings-bg)]">
          <svg width="100%" height="100%" viewBox="0 0 219 155" aria-hidden="true">
            <path d="M0 40 L219 70 M60 0 L90 155 M0 120 L219 90 M150 0 L130 155 M20 0 L200 155" stroke="var(--divider)" strokeWidth="1.2" fill="none" />
          </svg>
          <span className="absolute inset-x-0 bottom-[22px] text-center text-[16px] text-text-primary">Your map</span>
        </span>
        {places.map((p) => (
          <DocTile key={p.id} group={p} onOpen={() => openViewer(p.ids, 0)} />
        ))}
      </Section>

      <Section title="Documents">
        {documents.map((d) => (
          <DocTile key={d.id} group={d} onOpen={() => openViewer(d.ids, 0)} />
        ))}
      </Section>

      <h2 className="pb-[14px] pt-[24px] text-center text-[18px] text-text-primary">Other collections</h2>
      <div className="mx-[16px] grid grid-cols-2 gap-[3px] overflow-hidden rounded-[24px]">
        {OTHER.map(([label, Icon]) => {
          const I = Icon as typeof StarIcon;
          const cls = "flex h-[52px] items-center gap-[14px] bg-[var(--settings-bg)] px-[16px] text-[16px] text-text-primary";
          return label === "Screenshots" ? (
            <button key={label} type="button" className={cls} onClick={() => openViewer(screenshots, 0)}><I size={22} />{label}</button>
          ) : (
            <span key={label as string} data-inert className={cls}><I size={22} />{label as string}</span>
          );
        })}
      </div>
      <div className="mt-[20px] flex justify-center">
        <span data-inert className="flex items-center gap-[8px] rounded-full border border-text-secondary px-[18px] py-[10px] text-[16px] text-text-primary"><SwapVertIcon size={20} />Customise</span>
      </div>
      <p className="mt-[18px] text-center"><span data-inert className="text-[15px] text-text-secondary underline">Send feedback</span></p>

      <TopFade />
      <TabBar />
      <Viewer />
      {account && <AccountSheet onClose={() => setAccount(false)} />}
    </main>
  );
}

const OTHER = [
  ["Favourites", StarIcon], ["Screenshots", ScreenshotIcon], ["Moments", MomentsIcon], ["Videos", PlayIcon],
  ["Recently added", ScheduleIcon], ["Stickers", StickerIcon], ["Creations", SparklesIcon], ["Archive", ArchiveIcon],
  ["Locked", LockIcon], ["Bin", BinIcon],
] as const;

function Row({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar flex gap-[6px] overflow-x-auto px-[20px]">{children}</div>;
}

/** A collapsible section: "Title ›" and a ⌃ button (capture §9). */
function Section({ title, children, more }: { title: string; children: ReactNode; more?: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="pt-[26px]">
      <div className="flex items-center justify-between pb-[14px] pl-[36px] pr-[36px]">
        <h2 data-inert className="flex items-center gap-[4px] text-[17px] text-text-primary">{title} <ChevronRightIcon size={22} /></h2>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-label={open ? `Collapse ${title}` : `Expand ${title}`} aria-expanded={open} className="grid h-[32px] w-[32px] place-items-center rounded-full bg-[var(--settings-bg)] text-text-primary">
          <ExpandLessIcon size={20} className={open ? "" : "rotate-180"} />
        </button>
      </div>
      {open && <Row>{children}{more}</Row>}
    </section>
  );
}

/** A place or document tile: an inset photo and a label beneath (capture §9, 21a). */
function DocTile({ group, onOpen }: { group: Group; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex h-[155px] w-[107px] shrink-0 flex-col items-center rounded-[24px] bg-[var(--settings-bg)] p-[10px]" aria-label={`${group.title}, ${group.ids.length} items`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
      <img src={group.cover} alt="" className="h-[87px] w-[87px] rounded-[18px] object-cover" />
      <span className="mt-[18px] text-[16px] text-text-primary">{group.title}</span>
    </button>
  );
}
