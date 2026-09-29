/**
 * Memories for the strip above the grid (capture §3), built from Riya's own
 * library, relative to DEMO_TODAY (1 Jul 2025): never authored per demo.
 */
import { library, newestFirst } from "@/lib/library";
import type { Item } from "@/lib/engine/types";

export type Memory = { id: string; title: string; subtitle: string; items: Item[] };

const photos = newestFirst.filter((it) => it.kind === "photo" && !it.things.includes("whiteboard"));
const withPerson = (name: string) => photos.filter((it) => it.people.includes(name));
const ofEvent = (id: string) => photos.filter((it) => it.event?.id === id);

export const MEMORIES: Memory[] = [
  { id: "bday-2024", title: "1 year ago", subtitle: "Riya's birthday", items: ofEvent("riya-bday-2024") },
  { id: "kabir", title: "With Kabir", subtitle: "Over the years", items: withPerson("Kabir") },
  { id: "pondy", title: "Pondicherry", subtitle: "Dec 2024", items: ofEvent("pondy-2024") },
  { id: "mom", title: "Spotlight on Mom", subtitle: "Over the years", items: withPerson("Mom") },
  { id: "selfies", title: "Selfies", subtitle: "2023", items: photos.filter((it) => it.things.includes("selfie") && it.takenAt.startsWith("2023")) },
  { id: "goa", title: "Goa", subtitle: "Dec 2021", items: ofEvent("goa-2021") },
].filter((m) => m.items.length > 0);

void library;
