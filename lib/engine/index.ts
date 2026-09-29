/**
 * Library preparation and the shared term helpers.
 *
 * `prepareLibrary` runs once per library (spec §8.11): it folds every caption,
 * text line and tag, reads year/month from each timestamp's own digits (never
 * via Date, so any time zone gives the same answer), and builds the parser's
 * phrase table from the vocabulary.
 */
import { EVENT_TYPES, MONTHS } from "./lexicon";
import { fold, padded } from "./normalise";
import type { Facet, Item, Library, Term, Value, WhenValue } from "./types";
import { partsOf } from "../seeded";

export type Prepared = {
  item: Item;
  year: number;
  month: number;             // 1–12
  ym: number;                // year * 12 + (month - 1): month arithmetic across years
  caption: string;           // padded, folded
  things: string;            // padded, folded, joined by " | " boundaries
  text: string;              // padded, folded, all lines
  thingSet: Set<string>;
  peopleSet: Set<string>;
};

/** Parser facet priority (spec §8.4 step 3; lower wins on an equal-length match). */
export const FACET_PRIORITY = {
  place: 1,
  event: 2,
  title: 3,
  multiThing: 4,
  person: 5,
  city: 6,
  subEvent: 7,
  eventType: 8,
  thing: 9,
  kind: 10,
  word: 11,
} as const;

export type LexEntry = { facet: Facet; values: string[]; label: string; priority: number };

export type PreparedLibrary = {
  lib: Library;
  items: Prepared[];
  /** folded phrase ("rohan wedding", "hawa mahal") → entries, best priority first */
  phrases: Map<string, LexEntry[]>;
  maxPhraseTokens: number;
  personTokens: Set<string>;
  titleSet: Set<string>;
  wordSet: Set<string>;      // upper-case vocabulary words
  thingSingles: Set<string>; // single-token things, for the plural rule
};

const cache = new WeakMap<Library, PreparedLibrary>();

export function prepareLibrary(lib: Library): PreparedLibrary {
  const hit = cache.get(lib);
  if (hit) return hit;

  const items: Prepared[] = lib.items.map((item) => {
    const { year, month } = partsOf(item.takenAt);
    return {
      item,
      year,
      month,
      ym: year * 12 + (month - 1),
      caption: padded(item.caption),
      things: ` ${item.things.map(fold).join(" | ")} `,
      text: padded(item.text.join(" \n ")),
      thingSet: new Set(item.things),
      peopleSet: new Set(item.people),
    };
  });

  const v = lib.vocab;
  const P = FACET_PRIORITY;
  const personTokens = new Set(v.people.map((p) => fold(p)));
  const phrases = new Map<string, LexEntry[]>();
  const add = (phrase: string, entry: LexEntry) => {
    const key = foldPhrase(phrase, personTokens);
    if (!key) return;
    const list = phrases.get(key) ?? [];
    if (!list.some((e) => e.facet === entry.facet && e.values.join("|") === entry.values.join("|"))) list.push(entry);
    list.sort((a, b) => a.priority - b.priority);
    phrases.set(key, list);
  };

  // 1. Places, and D16 distinctive-token aliases (synonyms whose canonical is a place).
  for (const p of v.places) add(p.name, { facet: "where", values: [p.name], label: p.name, priority: P.place });
  // 2. Events: base names and "{person} {wedding|birthday|bday|farewell}" aliases.
  for (const e of v.events) {
    add(e.base, { facet: "event", values: [e.base], label: e.base, priority: P.event });
    const [who, kind, ...rest] = foldPhrase(e.base, personTokens).split(" ");
    if (!rest.length && personTokens.has(who)) {
      const extra = kind === "birthday" ? ["bday"] : kind === "wedding" ? ["shaadi", "marriage"] : [];
      for (const k of [kind, ...extra]) add(`${who} ${k}`, { facet: "event", values: [e.base], label: e.base, priority: P.event });
    }
  }
  // 3. Titles (whole titles only; single words are the `words` facet).
  for (const t of v.titles) {
    if (foldPhrase(t, personTokens).includes(" ")) add(t, { facet: "words", values: [t], label: `“${t}”`, priority: P.title });
  }
  // 4–9. Things (multi-word first), people, cities, sub-events, event types, single things.
  const thingEntry = (canonical: string): LexEntry => ({
    facet: "what",
    values: [canonical],
    label: canonical,
    priority: canonical.includes(" ") ? P.multiThing : P.thing,
  });
  for (const t of v.things) add(t, thingEntry(t));
  for (const p of v.people) add(p, { facet: "who", values: [p], label: p, priority: P.person });
  for (const c of v.cities) add(c, { facet: "where", values: [c], label: c, priority: P.city });
  for (const s of v.subEvents) add(s, { facet: "subEvent", values: [s], label: s, priority: P.subEvent });
  const typeEntry = (keyword: string): LexEntry => ({
    facet: "event",
    values: v.eventTypes[keyword] ?? [],
    label: keyword[0].toUpperCase() + keyword.slice(1),
    priority: P.eventType,
  });
  for (const keyword of Object.keys(v.eventTypes)) if (v.eventTypes[keyword].length) add(keyword, typeEntry(keyword));

  // Synonyms (Appendix F.1 + D16 place aliases): resolve each canonical to its facet.
  const placeNames = new Set(v.places.map((p) => p.name));
  for (const [alias, canonical] of Object.entries(v.synonyms)) {
    if (placeNames.has(canonical)) add(alias, { facet: "where", values: [canonical], label: canonical, priority: P.place });
    else if (v.cities.includes(canonical)) add(alias, { facet: "where", values: [canonical], label: canonical, priority: P.city });
    else if (v.people.includes(canonical)) add(alias, { facet: "who", values: [canonical], label: canonical, priority: P.person });
    else if (v.subEvents.includes(canonical)) add(alias, { facet: "subEvent", values: [canonical], label: canonical, priority: P.subEvent });
    else if (canonical in EVENT_TYPES && v.eventTypes[canonical]?.length) add(alias, typeEntry(canonical));
    else if (v.things.includes(canonical)) add(alias, thingEntry(canonical));
  }
  // 10. Kinds.
  for (const [word, kind] of [["screenshots", "screenshot"], ["documents", "document"]] as const) {
    add(word, { facet: "kind", values: [kind], label: kind === "screenshot" ? "Screenshots" : "Documents", priority: P.kind });
  }

  const prepared: PreparedLibrary = {
    lib,
    items,
    phrases,
    maxPhraseTokens: Math.max(...[...phrases.keys()].map((k) => k.split(" ").length)),
    personTokens,
    titleSet: new Set(v.titles),
    wordSet: new Set(v.words),
    thingSingles: new Set(v.things.filter((t) => !t.includes(" "))),
  };
  cache.set(lib, prepared);
  return prepared;
}

/**
 * Fold a vocabulary phrase exactly as a query is folded, including the
 * possessive rule: a trailing "s" is dropped only when the rest is a person
 * (spec §8.2: "rohans" → "rohan", "aarav's bday" → "aarav bday").
 */
export function foldPhrase(phrase: string, personTokens: Set<string>): string {
  return fold(phrase)
    .split(" ")
    .map((w) => (w.length > 3 && w.endsWith("s") && personTokens.has(w.slice(0, -1)) ? w.slice(0, -1) : w))
    .join(" ");
}

// ---- Term helpers ---------------------------------------------------------------------------

export function valueKey(value: Value): string {
  if (typeof value === "string") return value;
  switch (value.kind) {
    case "year":
      return `y${value.year}`;
    case "month":
      return `m${value.year}-${value.month}`;
    case "monthOnly":
      return `mo${value.month}`;
    case "range":
      return `r${value.from}~${value.to}`;
  }
}

export function termId(facet: Facet, values: Value[]): string {
  return `${facet}:${values.map(valueKey).join("|")}`;
}

const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function whenLabel(value: WhenValue, style: "typed" | "short" = "typed"): string {
  switch (value.kind) {
    case "year":
      return String(value.year);
    case "month":
      return `${MONTHS[value.month - 1]} ${value.year}`;
    case "monthOnly":
      return style === "typed" ? FULL_MONTHS[value.month - 1] : MONTHS[value.month - 1];
    case "range": {
      const [fy, fm] = value.from.split("-").map(Number);
      const [ty, tm] = value.to.split("-").map(Number);
      return `${MONTHS[fm - 1]} ${fy} – ${MONTHS[tm - 1]} ${ty}`;
    }
  }
}

export function makeTerm(
  facet: Facet,
  values: Value[],
  label: string,
  certainty: Term["certainty"] = "sure",
  origin: Term["origin"] = "typed",
): Term {
  return { id: termId(facet, values), facet, values, certainty, label, origin };
}

export const isWhen = (v: Value): v is WhenValue => typeof v !== "string";

/** "Mon YYYY" for a year*12+month index. */
export function ymLabel(ym: number): string {
  return `${MONTHS[ym % 12]} ${Math.floor(ym / 12)}`;
}
