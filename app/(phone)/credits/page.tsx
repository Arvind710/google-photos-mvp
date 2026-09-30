import type { Metadata } from "next";
import credits from "@/data/credits.json";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { COPY } from "@/lib/copy";
import { itemById } from "@/lib/library";

export const metadata: Metadata = { title: "Photo credits" };

type Credit = { itemId: string; shotId: string; source: "pixabay" | "ai"; id: number | string; photographer: string; url: string };

/**
 * /credits (spec §5, §6.7, D21): every stock photo with its photographer and
 * Pixabay page, and every AI-generated image flagged as such.
 */
export default function Credits() {
  const list = credits as Credit[];
  const ai = list.filter((c) => c.source === "ai").length;
  return (
    <SettingsPage title="Photo credits" back="/about">
      <p className="pb-[16px] text-[15px] leading-[22px] text-text-secondary">
        {list.length - ai} photos are from Pixabay, used under the Pixabay Content License. {ai} images marked AI-generated were made with OpenAI image models where Pixabay
        had no suitable photo. Documents and screenshots are fictional samples.
      </p>
      <ul className="overflow-hidden rounded-[24px] bg-surface" data-testid="credits">
        {list.map((c) => {
          const thumb = c.itemId.startsWith("avatar:") ? `/people/${c.itemId.slice(7).toLowerCase()}.webp` : itemById(c.itemId)?.thumb;
          return (
            <li key={c.itemId} className="flex items-center gap-[12px] border-b border-divider/50 px-[14px] py-[8px] last:border-b-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
              <img src={thumb} alt="" loading="lazy" className="h-[44px] w-[44px] shrink-0 rounded-[8px] object-cover" />
              <span className="min-w-0 flex-1 text-[14px] leading-[19px]">
                {c.source === "ai" ? (
                  <span className="text-text-primary">{c.photographer}</span>
                ) : (
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-primary">
                    Photo by {c.photographer} on Pixabay
                  </a>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="pt-[18px] text-[13px] leading-[19px] text-text-secondary">{COPY["footer.disclaimer"]}</p>
    </SettingsPage>
  );
}
