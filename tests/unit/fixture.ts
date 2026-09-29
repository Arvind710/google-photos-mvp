/**
 * A tiny hand-built library for engine tests, small enough that every expected
 * number (counts, p, info, scores, windows) is worked out by hand from the spec.
 */
import { SYNONYMS } from "@/lib/engine/lexicon";
import type { Item, Library } from "@/lib/engine/types";

let n = 0;
export function item(partial: Partial<Item> & { takenAt: string }): Item {
  n++;
  const id = `p${String(n).padStart(4, "0")}`;
  return {
    id,
    src: `/library/full/${id}.webp`,
    thumb: `/library/thumb/${id}.webp`,
    kind: "photo",
    place: null,
    people: [],
    event: null,
    subEvent: null,
    things: ["sky"],
    text: [],
    title: null,
    caption: "A photo.",
    shotId: `fixture/${id}`,
    ...partial,
  };
}

export function fixtureLibrary(items: Item[]): Library {
  // Chronological ids, as the real build guarantees.
  const sorted = [...items].sort((a, b) => (a.takenAt < b.takenAt ? -1 : 1));
  const places = [...new Map(sorted.flatMap((i) => (i.place ? [[i.place.name, i.place]] : [])) as [string, { name: string; city: string }][]).values()];
  const bases = [...new Set(sorted.flatMap((i) => (i.event ? [i.event.base] : [])))];
  return {
    version: "fixture",
    demoToday: "2025-07-01",
    persona: { name: "Test", blurb: "" },
    items: sorted,
    vocab: {
      people: [...new Set(sorted.flatMap((i) => i.people))],
      places,
      cities: [...new Set(places.map((p) => p.city))],
      events: bases.map((base) => ({ base, labels: [...new Set(sorted.filter((i) => i.event?.base === base).map((i) => i.event!.label))] })),
      eventTypes: { birthday: bases.filter((b) => b.includes("birthday")), wedding: bases.filter((b) => b.includes("wedding")), trip: [], farewell: [], moving: [] },
      subEvents: ["Haldi", "Sangeet", "Pheras"],
      things: [...new Set(sorted.flatMap((i) => i.things))],
      words: [...new Set(sorted.flatMap((i) => i.text.join(" ").toUpperCase().split(/[^A-Z0-9]+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w))))],
      titles: [...new Set(sorted.flatMap((i) => (i.title ? [i.title] : [])))],
      kinds: ["photo", "screenshot", "document"],
      synonyms: { ...SYNONYMS },
    },
    people: [],
    albums: [],
  };
}

export const at = (ymd: string, hm = "12:00") => `${ymd}T${hm}:00+05:30`;
