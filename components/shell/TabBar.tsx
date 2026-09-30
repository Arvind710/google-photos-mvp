"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CollectionsFillIcon, PhotoFillIcon } from "@/components/icons";
import { EMPTY_COMPOSE } from "@/lib/parse/compose";
import { useApp } from "@/lib/store/AppStore";
import { AskGlyph } from "./AskGlyph";

/**
 * The floating glass tab bar and the separate round search button
 * (capture §3): a 281×54 pt pill at x = 28 pt, its bottom 7 pt above the
 * home-indicator area; the selected tab is a tonal 39 pt pill with an icon.
 * "Create" isn't built: rendered, not tappable.
 */
/** Routes switch on as their phase ships; until then the control is visible but inert (architecture §5). */
const BUILT = new Set(["/", "/search", "/collections"]);

export function TabBar() {
  const path = usePathname();
  const { href: flagged, setCompose } = useApp();
  const tab = (href: string, label: string, Icon: typeof PhotoFillIcon) => {
    const selected = href === "/" ? path === "/" : path.startsWith(href);
    if (!BUILT.has(href)) {
      return (
        <span data-inert className="flex h-[39px] items-center rounded-full px-[12px] text-[16px] tracking-[-0.1px] text-text-primary">
          {label}
        </span>
      );
    }
    return (
      <Link
        href={flagged(href)}
        className={`flex h-[39px] items-center gap-[6px] rounded-full px-[12px] text-[16px] tracking-[-0.1px] ${selected ? "bg-tonal-strong text-on-tonal" : "text-text-primary"}`}
        aria-current={selected ? "page" : undefined}
      >
        {selected && <Icon size={20} />}
        {label}
      </Link>
    );
  };
  return (
    <nav
      className="fixed inset-x-0 z-40 flex items-center justify-center gap-[8px]"
      style={{ bottom: "calc(var(--safe-bottom) + 7px)" }}
      aria-label="Main"
    >
      <div className="glass-photo flex h-[54px] w-[281px] items-center justify-between rounded-full px-[7px]">
        {tab("/", "Photos", PhotoFillIcon)}
        {tab("/collections", "Collections", CollectionsFillIcon)}
        <span data-inert className="px-[10px] text-[16px] tracking-[-0.1px] text-text-primary">
          Create
        </span>
      </div>
      {BUILT.has("/search") ? (
        // The search button opens a fresh search, as the app does; past searches are in the recent rows (edgecase §10B).
        <Link href={flagged("/search")} onClick={() => setCompose(EMPTY_COMPOSE)} aria-label="Search" className="glass-photo grid h-[56px] w-[56px] place-items-center rounded-full text-text-primary">
          <AskGlyph size={26} />
        </Link>
      ) : (
        <span data-inert aria-label="Search" className="glass-photo grid h-[56px] w-[56px] place-items-center rounded-full text-text-primary">
          <AskGlyph size={26} />
        </span>
      )}
    </nav>
  );
}
