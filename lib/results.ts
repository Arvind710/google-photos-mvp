/**
 * How a result list is laid out, and what's on the first screen (D25, D26, D31).
 *
 * One module decides the sections, so the grid the person sees and the model
 * validate-tasks proves are the same thing:
 *   - Today's search, and Pinpoint when too broad: "Best match" (the ranked
 *     top 7 plus a "+N" tile when there are more than 8), then "Recent" (every
 *     match, newest first), as the app does (capture §4.3).
 *   - Pinpoint when the search fits on one screen (N ≤ 24): one "Best match"
 *     grid of every result, no "+N" and no repeat under "Recent". "Fits on one
 *     screen" is Pinpoint's promise, so the results must keep it (D31).
 *
 * First screen (D26): a tile counts as seen when at least half of it is inside
 * a 402×874 viewport (iPhone 17, D29) before any scrolling. The "+N" tile shows
 * its photo, so it counts too. The pixel offsets below are measured from the
 * built pages and pinned by the "E4 · first screen" tests in tests/e2e/e4-pinpoint.spec.ts.
 */
import { ONE_SCREEN } from "./engine/constants";
import type { Item } from "./engine/types";

export const BEST_MATCH_TILES = 8;

export type Sections = {
  best: Item[];                                  // the tiles under "Best match", in order
  plus: { item: Item; more: number } | null;     // the "+N" tile (the 8th ranked photo, dimmed)
  recent: Item[] | null;                         // every match, newest first; null when not shown
};

export const newestFirst = (a: Item, b: Item) => (a.takenAt > b.takenAt ? -1 : a.takenAt < b.takenAt ? 1 : a.id < b.id ? -1 : 1);

export function sectionsFor(ranked: Item[], fitsOneScreen = false): Sections {
  if (fitsOneScreen && ranked.length <= ONE_SCREEN) return { best: ranked, plus: null, recent: null };
  const overflow = ranked.length > BEST_MATCH_TILES;
  return {
    best: overflow ? ranked.slice(0, BEST_MATCH_TILES - 1) : ranked,
    plus: overflow ? { item: ranked[BEST_MATCH_TILES - 1], more: ranked.length - (BEST_MATCH_TILES - 1) } : null,
    recent: [...ranked].sort(newestFirst),
  };
}

// ---- The first-screen model (D26) -------------------------------------------------------

export const VIEWPORT = { width: 402, height: 874 };
const GAP = 2;
const TILE = (VIEWPORT.width - 3 * GAP) / 4;

/**
 * Measured layout: `bestTop` is the y of the first Best-match tile; `recentGap`
 * the distance from the bottom of the Best-match grid to the first Recent tile
 * (the "Recent" heading). Pinpoint's header varies with what it shows (status,
 * the "Matching…" line, a refinement row), so its model uses the tallest one:
 * if the target is seen there, it's seen whatever the header shows.
 */
export const LAYOUT = {
  today: { bestTop: 223, recentGap: 68 },
  // Measured 309 with the status line, "Matching…" and one refinement row;
  // +40 for the two lines that can also appear (ignored words, "closest in time").
  pinpoint: { bestTop: 349, recentGap: 68 },
};

/** Ids of the tiles at least half visible on the first screen. */
export function firstScreenIds(sections: Sections, layout: { bestTop: number; recentGap: number }, height = VIEWPORT.height): Set<string> {
  const seen = new Set<string>();
  const place = (items: Item[], top: number) => {
    items.forEach((it, i) => {
      const y = top + Math.floor(i / 4) * (TILE + GAP);
      if (y + TILE / 2 <= height) seen.add(it.id);
    });
    return top + Math.ceil(items.length / 4) * (TILE + GAP) - GAP;
  };
  const bestTiles = sections.plus ? [...sections.best, sections.plus.item] : sections.best;
  const bottom = place(bestTiles, layout.bestTop);
  if (sections.recent) place(sections.recent, bottom + layout.recentGap);
  return seen;
}
