import type { Metadata } from "next";
import libraryJson from "@/data/library.json";
import type { Item, Library } from "@/lib/engine/types";
import { MONTHS } from "@/lib/engine/lexicon";
import { partsOf } from "@/lib/seeded";

/**
 * TEMPORARY (P1 → removed at P3). A developer's view of the whole library, so
 * the E1 claude-in-chrome check can eyeball dates, labels and tags in a
 * browser. Not linked from anywhere; `noindex` like every page.
 */
export const metadata: Metadata = { title: "Library (dev)" };

const library = libraryJson as unknown as Library;

function monthKey(item: Item) {
  const { year, month } = partsOf(item.takenAt);
  return `${MONTHS[month - 1]} ${year}`;
}

export default function DevLibrary() {
  const newestFirst = [...library.items].reverse();
  const sections: { month: string; items: Item[] }[] = [];
  for (const item of newestFirst) {
    const month = monthKey(item);
    const last = sections[sections.length - 1];
    if (last?.month === month) last.items.push(item);
    else sections.push({ month, items: [item] });
  }

  return (
    <main className="flex-1 bg-surface text-text-primary">
      <header className="sticky top-0 z-10 border-b border-outline-variant bg-surface px-4 py-3">
        <p className="text-base font-bold">Riya&apos;s library · dev view</p>
        <p className="text-xs text-text-secondary" data-testid="dev-summary">
          {library.items.length} items · {library.version} · {sections.length} months ·{" "}
          {library.items[0].takenAt.slice(0, 10)} → {library.items[library.items.length - 1].takenAt.slice(0, 10)}
        </p>
      </header>
      {sections.map((section) => (
        <section key={section.month}>
          <h2 className="px-4 pb-1 pt-4 text-sm font-medium">
            {section.month} <span className="text-text-muted">· {section.items.length}</span>
          </h2>
          <div className="grid grid-cols-4 gap-0.5">
            {section.items.map((item) => (
              <figure key={item.id} className="relative m-0 aspect-square" title={`${item.shotId} · ${item.takenAt} · ${item.things.join(", ")}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- static pre-sized thumbnails, no optimiser (architecture §3) */}
                <img src={item.thumb} alt={item.caption} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                <figcaption className="absolute bottom-0 left-0 bg-surface/80 px-1 text-[10px] leading-4 text-text-primary">{item.id}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
