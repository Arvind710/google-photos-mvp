"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { BackIcon, ChevronRightIcon } from "@/components/icons";
import { RoundButton } from "@/components/shell/RoundButton";
import { TopFade } from "@/components/shell/TopFade";

/**
 * Settings pages (capture §8): a round back button, then either a large title
 * on the grey ground (Settings, Preferences) or a centred title on white
 * (Gemini features). Rows the prototype doesn't build are drawn but inert.
 */
export function SettingsPage({ title, back, inline = false, children }: { title: string; back: string; inline?: boolean; children: ReactNode }) {
  const router = useRouter();
  return (
    <main className={`min-h-full pb-[40px] ${inline ? "bg-surface" : "bg-[var(--settings-bg)]"}`}>
      <div className="relative flex items-center px-[16px]" style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}>
        <RoundButton label="Back" onClick={() => router.push(back)}>
          <BackIcon size={22} />
        </RoundButton>
        {inline && <h1 className="absolute inset-x-[64px] bottom-[10px] text-center text-[18px] leading-[24px] text-text-primary">{title}</h1>}
      </div>
      {!inline && <h1 className="px-[16px] pb-[26px] pt-[20px] text-[34px] leading-[40px] text-text-primary">{title}</h1>}
      <div className={`px-[16px] ${inline ? "pt-[18px]" : ""}`}>{children}</div>
      <TopFade ground={inline ? "surface" : "settings"} />
    </main>
  );
}

/** Rows joined into one card, 2 pt apart (Settings, the account sheet). */
export function SettingsGroup({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-[2px] [&>*]:rounded-[4px] [&>*:first-child]:rounded-t-[24px] [&>*:last-child]:rounded-b-[24px] ${className}`}>{children}</div>;
}

/** One row: optional icon, title, secondary description, ›. `href=""` draws it inert. */
export function SettingsRow({ title, description, href, icon, chevron = true, testId, onClick }: { title: string; description?: ReactNode; href?: string; icon?: ReactNode; chevron?: boolean; testId?: string; onClick?: () => void }) {
  const inner = (
    <>
      {icon && <span className="grid w-[24px] shrink-0 place-items-center text-text-primary">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-[22px] text-text-primary">{title}</span>
        {description && <span className="mt-[3px] block text-[15px] leading-[21px] text-text-secondary">{description}</span>}
      </span>
      {chevron && <ChevronRightIcon size={24} className="shrink-0 text-text-primary" />}
    </>
  );
  const cls = "flex min-h-[70px] w-full items-center gap-[16px] rounded-[22px] bg-surface px-[16px] py-[14px] text-left";
  if (onClick) return <button type="button" onClick={onClick} className={cls} data-testid={testId}>{inner}</button>;
  if (href) return <Link href={href} className={cls} data-testid={testId}>{inner}</Link>;
  return <span data-inert className={cls}>{inner}</span>;
}
