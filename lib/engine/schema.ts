/**
 * Runtime schemas for the data model (spec §7), used by validate-library at
 * build time. They mirror lib/engine/types.ts; the `satisfies` checks at the
 * bottom fail typecheck if the two ever drift apart.
 */
import { z } from "zod";
import type { Item, Library, Task } from "./types";

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/, "ISO timestamp in +05:30");

export const WhenValueSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("year"), year: z.number().int() }),
  z.object({ kind: z.literal("month"), year: z.number().int(), month: z.number().int().min(1).max(12) }),
  z.object({ kind: z.literal("monthOnly"), month: z.number().int().min(1).max(12) }),
  z.object({ kind: z.literal("range"), from: z.string().regex(/^\d{4}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}$/) }),
]);

export const FacetSchema = z.enum(["who", "where", "event", "subEvent", "when", "what", "words", "kind", "text"]);

export const ItemSchema = z.object({
  id: z.string().regex(/^p\d{4}$/),
  src: z.string().startsWith("/library/full/"),
  thumb: z.string().startsWith("/library/thumb/"),
  kind: z.enum(["photo", "screenshot", "document"]),
  takenAt: iso,
  place: z.object({ name: z.string(), city: z.string() }).nullable(),
  people: z.array(z.string()),
  event: z.object({ id: z.string(), base: z.string(), label: z.string() }).nullable(),
  subEvent: z.enum(["Haldi", "Sangeet", "Pheras"]).nullable(),
  things: z.array(z.string()).min(1),
  text: z.array(z.string()),
  title: z.string().nullable(),
  caption: z.string().min(1),
  shotId: z.string(),
  credit: z
    .object({ source: z.enum(["pixabay", "ai"]), id: z.union([z.number(), z.string()]), photographer: z.string(), url: z.string() })
    .optional(),
}).strict();

export const LibrarySchema = z.object({
  version: z.string(),
  demoToday: z.literal("2025-07-01"),
  persona: z.object({ name: z.string(), blurb: z.string() }),
  items: z.array(ItemSchema),
  vocab: z.object({
    people: z.array(z.string()),
    places: z.array(z.object({ name: z.string(), city: z.string() })),
    cities: z.array(z.string()),
    events: z.array(z.object({ base: z.string(), labels: z.array(z.string()) })),
    eventTypes: z.record(z.string(), z.array(z.string())),
    subEvents: z.array(z.string()),
    things: z.array(z.string()),
    words: z.array(z.string()),
    titles: z.array(z.string()),
    kinds: z.array(z.string()),
    synonyms: z.record(z.string(), z.string()),
  }),
  people: z.array(z.object({ name: z.string(), avatar: z.string() })),
  albums: z.array(z.object({ id: z.string(), title: z.string(), cover: z.string(), itemIds: z.array(z.string()) })),
}).strict();

const PathStepSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("type"), text: z.string() }),
  z.object({ type: z.literal("tapHint"), label: z.string() }),
  z.object({ type: z.literal("moreAdd"), facet: FacetSchema, label: z.string() }),
  z.object({ type: z.literal("check"), label: z.string() }),
  z.object({ type: z.literal("checkMaybe") }),
  z.object({ type: z.literal("rescue"), action: z.enum(["maybe", "remove"]) }),
  z.object({ type: z.literal("submit") }),
]);

export const TaskSchema = z.object({
  id: z.enum(["P0", "T1", "T2", "T3", "T4", "T5", "T6", "C1"]),
  set: z.enum(["practice", "X", "Y", "control"]),
  title: z.string(),
  targetShotId: z.string(),
  card: z.array(z.string()).min(1),
  failingQueries: z.array(z.string()),
  successQueries: z.array(z.string()).optional(),
  pinpointPath: z.array(PathStepSchema).min(2),
}).strict();

// Compile-time guard: the schemas must describe exactly the spec's types.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _item: Same<z.infer<typeof ItemSchema>, Item> = true;
const _library: Same<z.infer<typeof LibrarySchema>, Library> = true;
const _task: Same<z.infer<typeof TaskSchema>, Task> = true;
void _item;
void _library;
void _task;
