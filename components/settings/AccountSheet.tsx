"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BackedUpIcon, CloudIcon, DataShieldIcon, ExpandMoreIcon, HelpIcon, MobileCheckIcon, PencilIcon, SettingsIcon, SyncIcon } from "@/components/icons";
import { SettingsGroup, SettingsRow } from "./SettingsPage";

/**
 * Opens the account sheet when the URL says `?account=1`. The avatar is a plain
 * link to it, so a tap that lands before hydration still opens the sheet once
 * the page is live (a P3 finding), and the back gesture closes it.
 * Render inside <Suspense> (useSearchParams).
 */
export function AccountFromUrl() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  if (params.get("account") !== "1") return null;
  return <AccountSheet onClose={() => router.replace(path, { scroll: false })} />;
}

/**
 * The account sheet (capture §8, screen 19), opened from the avatar. The
 * account is Riya's (fictional). Only "Google Photos settings" leads
 * anywhere: it's the first step to the Pinpoint · Labs switch (D28).
 */
export function AccountSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-[var(--scrim)]" role="dialog" aria-label="Account" data-testid="account-sheet">
      <div className="absolute inset-x-0 bottom-0 overflow-y-auto rounded-t-[var(--sheet-radius)] bg-[var(--settings-bg)] px-[16px] pb-[calc(var(--safe-bottom)+24px)]" style={{ top: "calc(var(--safe-top) + 8px)" }}>
        <div className="flex justify-end py-[14px]">
          <button type="button" onClick={onClose} className="px-[4px] text-[17px] text-primary">
            Done
          </button>
        </div>

        <div className="flex items-center gap-[14px] rounded-[24px] bg-surface py-[14px] pl-[12px] pr-[14px]">
          <span className="relative grid h-[66px] w-[66px] shrink-0 place-items-center rounded-full p-[3px]" style={{ background: "var(--primary)" }}>
            <span className="grid h-full w-full place-items-center rounded-full border-2 border-surface bg-[var(--avatar-bg)] text-[26px] text-on-primary">R</span>
            <span className="absolute -bottom-[2px] -right-[2px] grid h-[26px] w-[26px] place-items-center rounded-full bg-surface text-text-primary">
              <PencilIcon size={16} />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[22px] leading-[28px] text-text-primary">Riya Sharma</p>
            <p className="truncate text-[15px] text-text-primary">riya.sharma@example.com</p>
            <span className="mt-[4px] inline-block rounded-full bg-tonal px-[8px] py-[1px] text-[13px] text-on-tonal">Pro</span>
          </div>
          <span data-inert className="grid h-[40px] w-[24px] place-items-center rounded-full bg-[var(--settings-bg)]">
            <ExpandMoreIcon size={20} />
          </span>
        </div>

        <span data-inert className="mt-[16px] flex items-center gap-[14px] rounded-full bg-surface px-[14px] py-[14px] text-[17px] text-text-primary">
          <GoogleG /> Manage your Google Account
        </span>

        <div data-inert className="mt-[14px] rounded-[24px] bg-surface px-[16px] pb-[16px] pt-[18px]">
          <p className="flex items-center gap-[10px] text-[17px] text-text-primary">
            <CloudIcon size={22} /> 1% of 2 TB used
          </p>
          <div className="ml-[32px] mt-[12px] h-[4px] rounded-full bg-tile-neutral">
            <div className="h-full w-[3%] rounded-full bg-primary" />
          </div>
          <p className="ml-[32px] mt-[10px] text-[15px] text-text-secondary">24.1 GB of 2 TB</p>
          <p className="mt-[14px] flex justify-end gap-[28px] text-[16px] text-primary">
            <span>Get storage</span>
            <span>Clean up space</span>
          </p>
        </div>

        <SettingsGroup className="mt-[12px]">
          <SettingsRow title="Backup" description="Backup complete" icon={<BackedUpIcon size={24} />} chevron={false} />
        </SettingsGroup>
        <SettingsGroup className="mt-[12px]">
          <SettingsRow title="Review out-of-sync changes" icon={<SyncIcon size={24} />} chevron={false} />
          <SettingsRow title="12 items to delete from this device" icon={<MobileCheckIcon size={24} />} chevron={false} />
          <SettingsRow title="Finish setup" icon={<SettingsIcon size={24} />} chevron={false} />
        </SettingsGroup>
        <SettingsGroup className="mt-[12px]">
          <SettingsRow title="Your data in Google Photos" icon={<DataShieldIcon size={24} />} chevron={false} />
          <SettingsRow title="Google Photos settings" href="/settings" icon={<SettingsIcon size={24} />} chevron={false} testId="row-settings" />
          <SettingsRow title="Help and feedback" icon={<HelpIcon size={24} />} chevron={false} />
        </SettingsGroup>

        <p className="mt-[20px] flex justify-center gap-[10px] text-[13px] text-text-secondary">
          <span data-inert>Privacy Policy</span>·<span data-inert>Terms of Service</span>
        </p>
      </div>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="var(--g-red)" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="var(--g-blue)" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="var(--g-yellow)" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="var(--g-green)" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
