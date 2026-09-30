import Link from "next/link";
import { BellIcon, CloudUploadIcon, DevicesIcon, GroupIcon, InterestsIcon, PrivacyIcon } from "@/components/icons";
import { SettingsGroup, SettingsPage, SettingsRow } from "@/components/settings/SettingsPage";

/** Settings (capture §8, 12c). Only Preferences leads anywhere; the rest are drawn. */
export default function Settings() {
  return (
    <SettingsPage title="Settings" back="/">
      <SettingsGroup>
        <SettingsRow title="Backup" description="Backing up to riya.sharma@example.com" icon={<CloudUploadIcon size={24} />} />
        <SettingsRow title="Notifications" icon={<BellIcon size={24} />} />
        <SettingsRow title="Preferences" href="/settings/preferences" icon={<InterestsIcon size={24} />} testId="row-preferences" />
        <SettingsRow title="Sharing" icon={<GroupIcon size={24} />} />
        <SettingsRow title="Apps and devices" icon={<DevicesIcon size={24} />} />
        <SettingsRow title="Privacy" icon={<PrivacyIcon size={24} />} />
      </SettingsGroup>
      <p className="px-[16px] pt-[40px] text-[15px] leading-[22px] text-text-primary">
        Version 7.94
        <br />
        <Link href="/about" className="underline" data-testid="about-link">
          About
        </Link>
      </p>
    </SettingsPage>
  );
}
