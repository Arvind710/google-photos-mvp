import type { Metadata } from "next";
import Link from "next/link";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = { title: "About this prototype" };

/**
 * /about (spec §5, D2): the persona, what the prototype shows, and the
 * disclaimer. Reached from Settings → About. New copy, logged in DECISIONS.md.
 */
export default function About() {
  return (
    <SettingsPage title="About this prototype" back="/settings">
      <div className="space-y-[22px] pb-[20px] text-[16px] leading-[24px] text-text-primary" data-testid="about">
        <section>
          <h2 className="pb-[6px] text-[20px]">Pinpoint</h2>
          <p>
            A concept for Google Photos search. It helps people who only partly remember a photo turn what they do remember into a first search that finds it: each detail
            becomes a chip you can mark sure or maybe, a live count shows how close the search is to one screen, and the search suggests the detail that would single the
            photo out, checks likely wrong guesses, and says which detail is probably wrong when nothing matches.
          </p>
        </section>
        <section>
          <h2 className="pb-[6px] text-[20px]">Riya&apos;s library</h2>
          <p>
            Riya Sharma is fictional: 26, a product analyst in Bengaluru, who grew up in Jaipur and went to college in Pune. Her library holds 462 photos, documents and
            screenshots from February 2019 to June 2025. Everything in it — the people, places, bills and chats — was made up for this study.
          </p>
        </section>
        <section>
          <h2 className="pb-[6px] text-[20px]">Seeing it</h2>
          <p>Pinpoint is off at first, so the app looks as it does today. Turn it on in Settings → Preferences → Gemini features in Photos → Pinpoint (Labs).</p>
        </section>
        <p className="rounded-[16px] bg-surface px-[16px] py-[14px] text-[15px] leading-[22px] text-text-secondary" data-testid="disclaimer">
          {COPY["footer.disclaimer"]}
        </p>
        <Link href="/credits" className="block text-[16px] text-primary" data-testid="credits-link">
          Photo credits
        </Link>
      </div>
    </SettingsPage>
  );
}
