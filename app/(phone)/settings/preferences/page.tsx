import { SettingsPage, SettingsRow } from "@/components/settings/SettingsPage";

/** Preferences (capture §8, 12d/e): separate cards. "Gemini features in Photos" leads to the Pinpoint switch. */
export default function Preferences() {
  return (
    <SettingsPage title="Preferences" back="/settings">
      <div className="flex flex-col gap-[24px]">
        <SettingsRow title="Photos view" description="Manage how photos are shown in your Photos view" />
        <SettingsRow title="Group similar faces" description="Manage preferences for face groups" />
        <SettingsRow title="Memories" description="Manage memories above the Photos view" />
        <SettingsRow title="Creations" description="Select the types of creations to be shown in your memories and create tab" />
        <SettingsRow title="Photo grid playback" description="Manage automatic playback in your photo grid" />
        <SettingsRow title="Gemini features in Photos" description="Manage AI-powered features in search, memories and more" href="/settings/gemini" testId="row-gemini" />
        <SettingsRow title="Edited for you" description="Manage preferences for edits made for you" />
        <SettingsRow title="Activity-based personalisation" description="Manage how Google Photos uses your data to personalise your experience" />
        <SettingsRow title="Organise your outfits" description="Manage how outfits are grouped in your collections" />
      </div>
    </SettingsPage>
  );
}
