import { describe, expect, it } from "vitest";
import { LAYOUT, firstScreenIds, sectionsFor } from "@/lib/results";
import type { Item } from "@/lib/engine/types";

/** D25/D26/D31: the sections the grid draws, and the first-screen model validate-tasks proves. */
const items = (n: number): Item[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${String(i + 1).padStart(4, "0")}`, takenAt: `2024-01-${String(28 - i).padStart(2, "0")}T10:00:00+05:30` }) as Item);

describe("sections (D25, D31)", () => {
  it("more than 8 results: 7 best + a '+N' tile, then every match under Recent", () => {
    const s = sectionsFor(items(43));
    expect(s.best).toHaveLength(7);
    expect(s.plus).toEqual({ item: expect.objectContaining({ id: "p0008" }), more: 36 });
    expect(s.recent).toHaveLength(43);
  });
  it("8 or fewer: all under Best match, and again under Recent (the app's layout)", () => {
    const s = sectionsFor(items(6));
    expect([s.best.length, s.plus, s.recent?.length]).toEqual([6, null, 6]);
  });
  it("Pinpoint when it fits: one grid of every result, no '+N', no Recent", () => {
    const s = sectionsFor(items(15), true);
    expect([s.best.length, s.plus, s.recent]).toEqual([15, null, null]);
  });
  it("'fits' never applies past one screen", () => expect(sectionsFor(items(25), true).recent).toHaveLength(25));
});

describe("first screen at 402×874 (D26)", () => {
  it("Pinpoint's one grid shows all 15 of a fitting search", () => {
    expect(firstScreenIds(sectionsFor(items(15), true), LAYOUT.pinpoint).size).toBe(15);
  });
  it("…where the split layout would hide the oldest (why D31 exists)", () => {
    const seen = firstScreenIds(sectionsFor(items(15)), LAYOUT.pinpoint);
    expect(seen.has("p0015")).toBe(false);
  });
  it("Today's 'cake' shows 7 best, the '+N' photo, and three rows of Recent", () => {
    const s = sectionsFor(items(43));
    const seen = firstScreenIds(s, LAYOUT.today);
    expect(seen.has("p0008")).toBe(true);        // the "+N" tile's photo is on screen
    expect(seen.has("p0012")).toBe(true);        // Recent row 3
    expect(seen.has("p0020")).toBe(false);
  });
  it("a tile counts only when at least half of it is visible", () => {
    const s = sectionsFor(items(4), true);
    expect(firstScreenIds(s, { bestTop: 874 - 50, recentGap: 0 }).size).toBe(4);
    expect(firstScreenIds(s, { bestTop: 874 - 49, recentGap: 0 }).size).toBe(0);
  });
});
