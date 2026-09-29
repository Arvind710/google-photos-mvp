/**
 * What the Collections tab shows (capture §9), derived from the library at
 * import time: albums, people, places and document groups. Every group is
 * newest first, as the app lists them.
 */
import type { Item } from "./engine/types";
import { itemById, library, newestFirst } from "./library";

export type Group = { id: string; title: string; cover: string; ids: string[] };

const ids = (items: Item[]) => items.map((it) => it.id);

/** Albums: our trips and weddings. Documents and screenshots live under Documents / Other collections. */
export const albums: Group[] = library.albums
  .filter((a) => a.id !== "documents" && a.id !== "screenshots")
  .map((a) => ({
    id: a.id,
    title: a.title,
    cover: a.cover,
    ids: a.itemIds.map((id) => itemById(id)!).sort((x, y) => (x.takenAt < y.takenAt ? 1 : -1)).map((it) => it.id),
  }));

export const albumById = (id: string) => albums.find((a) => a.id === id);

export const people: Group[] = library.people
  .filter((p) => p.name !== "Riya")
  .map((p) => ({ id: p.name, title: p.name, cover: p.avatar, ids: ids(newestFirst.filter((it) => it.people.includes(p.name))) }))
  .filter((g) => g.ids.length > 0);

const cityItems = new Map<string, Item[]>();
for (const it of newestFirst) if (it.place && it.kind === "photo") cityItems.set(it.place.city, [...(cityItems.get(it.place.city) ?? []), it]);
export const places: Group[] = [...cityItems.entries()]
  .sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))
  .map(([city, items]) => ({ id: city, title: city, cover: items[0].thumb, ids: ids(items) }));

/** Document groups, as the app sorts them (Identity · Notes · Receipts · …). */
const DOC_GROUPS: [string, (it: Item) => boolean][] = [
  ["Notes", (it) => it.things.some((t) => t === "notes" || t === "whiteboard" || t === "sticky notes")],
  ["Receipts", (it) => it.things.some((t) => t === "bill" || t === "receipt" || t === "invoice")],
  ["Health", (it) => it.things.some((t) => t === "prescription" || t === "report")],
];
const docs = newestFirst.filter((it) => it.kind === "document");
export const documents: Group[] = DOC_GROUPS.map(([title, test]) => {
  const items = docs.filter(test);
  return { id: title, title, cover: items[0]?.thumb ?? "", ids: ids(items) };
}).filter((g) => g.ids.length > 0);

export const screenshots = ids(newestFirst.filter((it) => it.kind === "screenshot"));
