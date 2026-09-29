/**
 * Data model — spec §7, verbatim, plus two shell-only additions to `Library`
 * (`architectureplan.md` §6). The engine ignores `people` and `albums`.
 */

export type Facet = 'who' | 'where' | 'event' | 'subEvent' | 'when' | 'what' | 'words' | 'kind' | 'text';

export type WhenValue =
  | { kind: 'year'; year: number }
  | { kind: 'month'; year: number; month: number }      // month 1–12
  | { kind: 'monthOnly'; month: number }
  | { kind: 'range'; from: string; to: string };        // 'YYYY-MM', inclusive

export type Value = string | WhenValue;

export type Term = {
  id: string;                         // stable uuid
  facet: Facet;
  values: Value[];                    // OR within a term; usually one value
  certainty: 'sure' | 'maybe';
  label: string;                      // display text, e.g. "Goa", "Dec 2022", "2021 or 2022", "“ROADMAP 2024”"
  origin: 'typed' | 'ai' | 'hint' | 'more' | 'check' | 'rescue';
};

export type Item = {
  id: string;                         // "p0001"
  src: string;                        // "/library/full/p0001.webp"
  thumb: string;                      // "/library/thumb/p0001.webp"
  kind: 'photo' | 'screenshot' | 'document';
  takenAt: string;                    // ISO 8601 with +05:30
  place: { name: string; city: string } | null;
  people: string[];
  event: { id: string; base: string; label: string } | null;
  subEvent: 'Haldi' | 'Sangeet' | 'Pheras' | null;
  things: string[];                   // canonical tags (Appendix G), lowercase
  text: string[];                     // text lines visible in the image; [] if none
  title: string | null;               // text[0] for documents, whiteboards, notes; else null
  caption: string;                    // one sentence
  shotId: string;                     // e.g. "goa-2021/beach/04" (not a target: evals.md A3)
  // D21: Pixabay replaces Pexels; AI-generated gap images are credited as such.
  credit?: { source: 'pixabay' | 'ai'; id: number | string; photographer: string; url: string };
};

export type Vocabulary = {
  people: string[];
  places: { name: string; city: string }[];
  cities: string[];
  events: { base: string; labels: string[] }[];
  eventTypes: Record<string, string[]>;   // keyword -> base names
  subEvents: string[];
  things: string[];
  words: string[];                        // uppercase tokens (length >= 3) from all text lines
  titles: string[];                       // all distinct titles
  kinds: string[];                        // ['photo','screenshot','document']
  synonyms: Record<string, string>;       // alias -> canonical (Appendix F)
};

export type Library = {
  version: string;
  demoToday: '2025-07-01';
  persona: { name: string; blurb: string };
  items: Item[];
  vocab: Vocabulary;
  // Shell-only additions (architectureplan.md §6).
  people: { name: string; avatar: string }[];
  albums: { id: string; title: string; cover: string; itemIds: string[] }[];
};

export type Task = {
  id: 'P0' | 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'C1';
  set: 'practice' | 'X' | 'Y' | 'control';
  title: string;
  targetShotId: string;
  card: string[];                      // memory card lines, shown as bullets
  failingQueries: string[];            // must fail in Today's search (validation)
  successQueries?: string[];           // must succeed in Today's search (control/practice)
  pinpointPath: PathStep[];            // must succeed in Pinpoint (validation)
};

export type PathStep =
  | { type: 'type'; text: string }
  | { type: 'tapHint'; label: string }
  | { type: 'moreAdd'; facet: Facet; label: string }
  | { type: 'check'; label: string }
  | { type: 'checkMaybe' }
  | { type: 'rescue'; action: 'maybe' | 'remove' }
  | { type: 'submit' };

/** Search states — spec §9.2 plus UNRECOGNISED (`edgecase.md` §2, D14). */
export type SearchState = 'EMPTY' | 'UNRECOGNISED' | 'ZERO' | 'FITS' | 'TOO_BROAD';
