/**
 * The library, loaded once and prepared for the engine (architecture §6–7).
 * Imported by client components; library.json is ~38 KB gzipped (validate-library caps it at 400 KB).
 */
import libraryJson from "@/data/library.json";
import { prepareLibrary } from "./engine/index";
import type { Item, Library } from "./engine/types";

export const library = libraryJson as unknown as Library;
export const pl = prepareLibrary(library);

const byId = new Map(library.items.map((it) => [it.id, it]));
export const itemById = (id: string): Item | undefined => byId.get(id);

/** Newest first, as the Photos tab shows it. */
export const newestFirst: Item[] = [...library.items].reverse();

/** The engine's prepared view of each item, by id (hints and More details count over these). */
const preparedById = new Map(pl.items.map((p) => [p.item.id, p]));
export const prepared = (items: Item[]) => items.map((it) => preparedById.get(it.id)!);
