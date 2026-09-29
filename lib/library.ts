/**
 * The library, loaded once and prepared for the engine (architecture §6–7).
 * Imported by client components; library.json is ~27 KB gzipped.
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
