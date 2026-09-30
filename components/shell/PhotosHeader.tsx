"use client";

import Image from "next/image";
import Link from "next/link";
import { AddIcon, BellIcon } from "@/components/icons";
import { RoundButton } from "./RoundButton";

/**
 * The Photos / Collections header (capture §3): the pinwheel alone (no
 * wordmark), then three 40 pt glass buttons: + (with a red dot), the bell,
 * and the avatar with its gradient-blue ring. Scrolls away with the content.
 * + and the bell aren't built. The avatar is a real link to `?account=1`
 * (AccountFromUrl opens the sheet), so a tap before hydration still works.
 */
export function PhotosHeader({ accountHref }: { accountHref?: string }) {
  return (
    <header className="flex items-center justify-between pl-[17px] pr-[8px]" style={{ paddingTop: "var(--safe-top)", height: "calc(var(--safe-top) + 72px)" }}>
      <Image src="/brand/pinwheel.png" alt="Google Photos" width={31} height={31} priority className="bg-transparent" />
      <div className="flex items-center gap-[14px]">
        <RoundButton label="Create new" size={40} inert>
          <AddIcon size={26} />
          <span className="absolute right-[8px] top-[7px] h-[7px] w-[7px] rounded-full bg-badge" />
        </RoundButton>
        <RoundButton label="Notifications" size={40} inert>
          <BellIcon size={23} />
        </RoundButton>
        <Link
          href={accountHref ?? ""}
          scroll={false}
          aria-label="Account"
          data-inert={accountHref ? undefined : true}
          className="grid h-[42px] w-[42px] place-items-center rounded-full p-[3px]"
          style={{ background: "conic-gradient(from 200deg, var(--primary), var(--tonal), var(--primary))" }}
        >
          <span className="grid h-full w-full place-items-center rounded-full border-2 border-surface bg-[var(--avatar-bg)] text-[17px] text-on-primary">R</span>
        </Link>
      </div>
    </header>
  );
}
