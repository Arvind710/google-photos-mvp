/**
 * The AI parser's shared, pure half (spec §8.5, architecture §8, D17): the
 * prompt, the strict output schema, validation against the vocabulary, and the
 * union merge with the local parse. The route handler (app/api/parse) calls
 * the model; the client merges; both use these functions, and so do the tests.
 *
 * Nothing the model says reaches the engine unchecked. The schema itself lists
 * the vocabulary as enums per facet (so the model can't invent a value), and
 * validation checks again; one bad value rejects the whole answer (§8.2).
 */
import { DEMO_TODAY } from "../engine/constants";
import { fold } from "../engine/normalise";
import { makeTerm, valueKey, whenLabel, type PreparedLibrary } from "../engine/index";
import type { Query } from "../engine/search";
import type { Facet, Library, Term, Value, WhenValue } from "../engine/types";

/** Spec Appendix D.1, verbatim. */
export const SYSTEM_PROMPT = `You turn a person's photo-search text into structured search terms for THEIR OWN photo library.
Use ONLY values from the provided vocabulary. Never invent people, places, events, titles or things.
Facets: who, where, event, subEvent, when, what, words, kind.
Rules:
1. Certainty is "maybe" when the person hedges about that detail ("maybe", "I think", "probably", "around", "not sure", "?", "or something").
2. Two alternatives for the same facet ("2021 or 2022", "Goa or Gokarna") → ONE term with both values, certainty "sure".
3. Dates: {"kind":"year","year":2022} | {"kind":"month","year":2022,"month":12} | {"kind":"monthOnly","month":3} | {"kind":"range","from":"2021-01","to":"2022-12"}. Resolve "last year", "this year", "last month" using demoToday.
4. Understand Hinglish and Indian English (e.g. "shaadi" = wedding, "dawai" = medicine, "wali" is filler).
5. Words that describe things a photo cannot show (who sent it, why it was taken, feelings) are NOT terms: put them in "unmatched".
6. Output JSON only, matching the schema. No prose.`;

/**
 * Added to D.1 for OpenAI Structured Outputs (DECISIONS, P5b): the wire format
 * that replaces rule 3's objects, and the rules the golden set showed small
 * models need.
 */
export const PROMPT_ADDENDUM = `How to fill the schema:
- One term per detail: "value" is the detail; "or" lists the alternatives the person offered for that SAME detail ("2021 or 2022" → value "2021", or ["2022"]); usually "or" is empty. Two details that must both hold ("Kabir and Ananya", "diyas and rangoli", "stage performance") are separate terms.
- Only include details the person actually said. Never infer an event from a place or a date, never expand a city into its places, and never add a person just because they're in an event's name ("Kabir's birthday" is an event only).
- "words" is only for text written in the photo that the person mentions (a board's title, a business name on a bill). "kind" is only for "screenshots", "documents" or "photos" as a category.
- Dates ("when") are strings: "2022" a year, "2022-12" a month of a year, "--03" a month in any year, "2021-01/2022-12" a range.
- Anything you can't map to a vocabulary value goes in "unmatched".`;

/** Hedges from rule 1, the local parser's list (D15) and common Indian-English ones. */
const HEDGES = / (maybe|probably|perhaps|around|approx|approximately|i think|i guess|i believe|not sure|unsure|or something|something like|kind of|kinda|like|shayad|lagbhag|roughly|about|possibly) /;

const FACETS = ["who", "where", "event", "subEvent", "when", "what", "words", "kind"] as const;
type AIFacet = (typeof FACETS)[number];

/** The vocabulary per facet (what the schema's enums and the validator allow). */
function facetValues(lib: Library): Record<Exclude<AIFacet, "when">, string[]> {
  const v = lib.vocab;
  return {
    who: v.people,
    where: [...v.places.map((p) => p.name), ...v.cities],
    event: [...v.events.map((e) => e.base), ...v.events.flatMap((e) => e.labels), ...Object.keys(v.eventTypes).filter((k) => v.eventTypes[k].length)],
    subEvent: v.subEvents,
    what: v.things,
    words: [...v.titles, ...v.words.filter((w) => !v.titles.includes(w))],
    kind: v.kinds,
  };
}

/**
 * OpenAI Structured Outputs (strict): a term is one of eight shapes, one per
 * facet, whose value is an enum of that facet's vocabulary (dates are strings).
 */
export function outputSchema(lib: Library) {
  const values = facetValues(lib);
  const $defs = Object.fromEntries(Object.entries(values).map(([facet, list]) => [facet, { type: "string", enum: list }]));
  const variant = (facet: AIFacet) => {
    const item = facet === "when" ? { type: "string" } : { $ref: `#/$defs/${facet}` };
    return {
      type: "object",
      additionalProperties: false,
      required: ["facet", "value", "or", "certainty"],
      properties: {
        facet: { type: "string", enum: [facet] },
        value: item,
        or: { type: "array", items: item },
        certainty: { type: "string", enum: ["sure", "maybe"] },
      },
    };
  };
  return {
    type: "object",
    $defs,
    additionalProperties: false,
    required: ["terms", "unmatched"],
    properties: {
      terms: { type: "array", items: { anyOf: FACETS.map(variant) } },
      unmatched: { type: "array", items: { type: "string" } },
    },
  };
}

/** The vocabulary the model is shown (spec §8.5 request shape). Top words capped at 300. */
export function compactVocab(lib: Library) {
  const v = lib.vocab;
  return {
    people: v.people,
    places: v.places.map((p) => p.name),
    cities: v.cities,
    eventBases: v.events.map((e) => e.base),
    eventLabels: v.events.flatMap((e) => e.labels),
    subEvents: v.subEvents,
    eventTypes: v.eventTypes,
    things: v.things,
    kinds: v.kinds,
    titles: v.titles,
    topWords: v.words.slice(0, 300),
  };
}

/**
 * The fixed part first (prompt, today, vocabulary) and the person's text last,
 * so OpenAI's automatic prompt caching can reuse the long prefix on every call.
 */
export function systemMessage(lib: Library): string {
  // The vocabulary is also in the schema's enums; keeping it in the prompt too
  // measured 95–100% exact on the golden set against 88% without (DECISIONS, P5b).
  return `${SYSTEM_PROMPT}\n${PROMPT_ADDENDUM}\n\ndemoToday: ${DEMO_TODAY}\nvocabulary: ${JSON.stringify(compactVocab(lib))}`;
}

export function userMessage(text: string): string {
  return JSON.stringify({ text });
}

// ---- Validation --------------------------------------------------------------------------------

type RawTerm = { facet: string; value: unknown; or?: unknown[]; certainty: string };
export type AIResult = { terms: Term[]; unmatched: string[] };

const okYear = (y: number) => y >= 2000 && y <= 2030;

/** "2022" | "2022-12" | "--03" | "2021-01/2022-12" → a date value, or null. */
export function parseWhen(raw: string): WhenValue | null {
  const s = raw.trim();
  let m = /^(\d{4})$/.exec(s);
  if (m) return okYear(+m[1]) ? { kind: "year", year: +m[1] } : null;
  m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(s);
  if (m) return okYear(+m[1]) ? { kind: "month", year: +m[1], month: +m[2] } : null;
  m = /^--(0[1-9]|1[0-2])$/.exec(s);
  if (m) return { kind: "monthOnly", month: +m[1] };
  m = /^(\d{4}-(?:0[1-9]|1[0-2]))\/(\d{4}-(?:0[1-9]|1[0-2]))$/.exec(s);
  if (m && okYear(+m[1].slice(0, 4)) && okYear(+m[2].slice(0, 4)) && m[1] <= m[2]) return { kind: "range", from: m[1], to: m[2] };
  return null;
}

/** Canonical vocabulary values per facet, keyed by their folded form. An event-type keyword expands (§6.4). */
function lookup(pl: PreparedLibrary): Record<Exclude<AIFacet, "when">, Map<string, string[]>> {
  const values = facetValues(pl.lib);
  const out = {} as Record<Exclude<AIFacet, "when">, Map<string, string[]>>;
  for (const facet of Object.keys(values) as Exclude<AIFacet, "when">[]) {
    out[facet] = new Map(values[facet].map((x) => [fold(x), [x]]));
  }
  for (const [keyword, bases] of Object.entries(pl.lib.vocab.eventTypes)) if (bases.length) out.event.set(fold(keyword), bases);
  return out;
}

const KIND_LABEL: Record<string, string> = { photo: "Photos", screenshot: "Screenshots", document: "Documents" };

function labelFor(facet: Facet, values: Value[]): string {
  const one = (x: Value) => (typeof x !== "string" ? whenLabel(x) : facet === "words" ? `“${x}”` : facet === "kind" ? KIND_LABEL[x] ?? x : x);
  return values.map(one).join(" or ");
}

/**
 * Check the model's answer against the vocabulary and turn it into terms.
 * Returns null (reject everything) if any value isn't real (§8.2, edgecase §3.4).
 * `text` lets two deterministic rules drop what the person didn't say:
 * a person only named inside an event ("kabir bday" → Kabir's birthday, not
 * also who Kabir), and a kind that repeats a thing ("screenshot" twice).
 */
export function validateAI(raw: unknown, pl: PreparedLibrary, text = "", why: string[] = []): AIResult | null {
  if (!raw || typeof raw !== "object") return null;
  const { terms, unmatched } = raw as { terms?: RawTerm[]; unmatched?: unknown[] };
  if (!Array.isArray(terms) || !Array.isArray(unmatched)) return null;
  const vocab = lookup(pl);
  const said = new Set(fold(text).split(" "));
  // "A and B" is two details; "A or B" (or "ya", Hinglish) is one with alternatives.
  const offersAlternatives = /\b(or|ya|either)\b|\//.test(fold(text));
  const rawTerms = terms.flatMap((t) =>
    Array.isArray(t.or) && t.or.length && t.facet !== "when" && !offersAlternatives
      ? [t.value, ...t.or].map((value) => ({ ...t, value, or: [] }))
      : [t],
  );
  let out: Term[] = [];
  for (const t of rawTerms) {
    if (!FACETS.includes(t.facet as AIFacet) || (t.certainty !== "sure" && t.certainty !== "maybe")) return (why.push(`bad term ${JSON.stringify(t)}`), null);
    const facet = t.facet as AIFacet;
    const values: Value[] = [];
    for (const v of [t.value, ...(Array.isArray(t.or) ? t.or : [])]) {
      if (typeof v !== "string") return (why.push(`non-string value in ${facet}`), null);
      if (facet === "when") {
        const w = parseWhen(v);
        if (!w) return (why.push(`bad date "${v}"`), null);
        values.push(w);
      } else {
        const hit = vocab[facet].get(fold(v));
        if (!hit) return (why.push(`${facet} "${v}" not in vocabulary`), null);
        values.push(...hit);
      }
    }
    let unique = values.filter((x, i) => values.findIndex((y) => valueKey(y) === valueKey(x)) === i);
    let label = labelFor(facet, unique);
    // Every event of a type ("shaadi" → both weddings) reads as the keyword, as the local parser labels it.
    const keyword = facet === "event" ? Object.entries(pl.lib.vocab.eventTypes).find(([, bases]) => bases.length === unique.length && bases.every((b) => unique.includes(b))) : undefined;
    if (keyword) {
      unique = [...keyword[1]];
      label = keyword[0][0].toUpperCase() + keyword[0].slice(1);
    }
    const term = makeTerm(facet, unique, label, t.certainty, "ai");
    if (!out.some((x) => x.id === term.id)) out.push(term);
  }
  // "maybe" needs a hedge in the text (rule 1): the model reads "wala" as one otherwise.
  const hedged = HEDGES.test(` ${fold(text)} `) || /[?~]/.test(text);
  if (!hedged) out = out.map((t) => (t.certainty === "maybe" ? { ...t, certainty: "sure" as const } : t));
  const words = fold(text).split(" ");
  const mentions = (name: string) => words.filter((w) => w === fold(name) || w === `${fold(name)}s`).length;
  const grounded = (t: Term) => t.facet === "when" || t.values.some((v) => typeof v === "string" && isGrounded(v, said, pl));
  out = out.filter((t, i) => {
    if (!grounded(t)) return false; // a detail the person never mentioned
    if (t.facet === "when" && out.findIndex((x) => x.facet === "when") !== i) return false; // one date per search
    if (t.facet === "words" && out.some((x) => x !== t && x.facet !== "words" && t.values.every((v) => x.values.some((w) => typeof w === "string" && fold(w) === fold(v as string))))) return false;
    if (t.facet === "who" && t.values.length === 1) {
      const person = t.values[0] as string;
      const inEvent = out.some((e) => e.facet === "event" && e.values.some((v) => typeof v === "string" && fold(v).startsWith(`${fold(person)}s `)));
      if (inEvent && mentions(person) <= 1) return false;
    }
    if (t.facet === "kind") return !out.some((x) => x.facet === "what" && t.values.every((v) => x.values.includes(v)));
    return true;
  });
  return { terms: out, unmatched: unmatched.filter((u): u is string => typeof u === "string") };
}

/**
 * Is a vocabulary value grounded in what was typed: one of its own words
 * (3+ letters), or an alias of it (App. F synonyms, event-type keywords, D16
 * place aliases, a person inside an event's name), or a near spelling of a
 * long word? Hinglish the vocabulary doesn't know ("parcha") is the AI's
 * job, so a value is also grounded when the AI's term replaced only words
 * the local parser couldn't use (checked by the caller via `said`).
 */
function isGrounded(value: string, said: Set<string>, pl: PreparedLibrary): boolean {
  const v = pl.lib.vocab;
  const own = fold(value).split(" ").filter((w) => w.length >= 3);
  const near = (w: string) => [...said].some((s) => s === w || (w.length >= 5 && s.length >= 4 && (s.startsWith(w.slice(0, 4)) || w.startsWith(s))));
  if (own.some(near)) return true;
  if (own.some((w) => said.has(`${w}s`) || said.has(w.replace(/s$/, "")))) return true;
  for (const [alias, canonical] of Object.entries(v.synonyms)) {
    if (canonical !== value && !(v.eventTypes[canonical] ?? []).includes(value)) continue;
    if (fold(alias).split(" ").every((w) => said.has(w))) return true;
  }
  for (const [keyword, bases] of Object.entries(v.eventTypes)) if (bases.includes(value) && said.has(keyword)) return true;
  return false;
}

// ---- Union merge (D17) --------------------------------------------------------------------------

/**
 * Does the AI's term cover this local term: same facet, every value included?
 * A title covers a word written in it ("ROADMAP 2024" covers "ROADMAP").
 */
const covers = (a: Term, t: Term) =>
  a.facet === t.facet &&
  t.values.every((v) =>
    a.values.some((w) => valueKey(w) === valueKey(v) || (a.facet === "words" && typeof w === "string" && typeof v === "string" && ` ${fold(w)} `.includes(` ${fold(v)} `))),
  );

/**
 * A local term the AI may drop: a leftover word matched as free text, or a
 * single word found written in some photo ("not sure" matching a board's
 * NOT and SURE). Numbers are kept: amounts are what free text is for.
 */
const weak = (t: Term) => (t.facet === "text" || t.facet === "words") && t.values.every((v) => typeof v === "string" && !/\d/.test(v) && !v.includes(" "));

/**
 * The AI's reading, plus every recognised local detail it didn't represent
 * (the AI can combine, re-facet or hedge a detail, and add one, but never
 * delete one the local parser recognised from the vocabulary). A term both
 * agree on keeps its local label and place in the text; one the AI changed
 * or added is marked origin "ai". Words the AI used aren't "not found".
 */
export function mergeAI(q: Query, ai: AIResult, text: string): Query {
  const rows: { term: Term; start: number; end: number }[] = [];
  // The AI's "kind: screenshot" for a typed "screenshot" (a thing, locally) is the same detail.
  const localWhen = q.terms.some((t) => t.facet === "when");
  const sameWord = (a: Term, t: Term) => a.facet !== t.facet && a.values.length === 1 && t.values.length === 1 && typeof a.values[0] === "string" && typeof t.values[0] === "string" && fold(a.values[0]) === fold(t.values[0]);
  const aiTerms = ai.terms.filter(
    (a) =>
      // Dates are read deterministically; the AI only adds one the local parser couldn't read ("last diwali").
      !(a.facet === "when" && localWhen && !q.terms.some((t) => t.facet === "when" && covers(a, t))) &&
      // One word, one detail: the local reading of a word wins over the AI giving it another facet.
      !q.terms.some((t) => sameWord(a, t)) &&
      !(a.facet === "kind" && q.terms.some((t) => t.facet === "what" && a.values.every((v) => t.values.includes(v)))),
  );
  for (const a of aiTerms) {
    const same = q.terms.findIndex((t) => t.id === a.id);
    if (same >= 0) {
      const local = q.terms[same];
      const term = local.certainty === a.certainty ? local : { ...local, certainty: a.certainty, origin: "ai" as const };
      rows.push({ term, start: q.spans[same].start, end: q.spans[same].end });
      continue;
    }
    const covered = q.terms.findIndex((t) => covers(a, t));
    rows.push({ term: a, start: covered >= 0 ? q.spans[covered].start : text.length, end: covered >= 0 ? q.spans[covered].end : text.length });
  }
  q.terms.forEach((t, i) => {
    if (!aiTerms.some((a) => covers(a, t)) && !weak(t)) rows.push({ term: t, start: q.spans[i].start, end: q.spans[i].end });
  });
  rows.sort((a, b) => a.start - b.start);
  const unused = new Set(ai.unmatched.flatMap((u) => fold(u).split(" ")));
  const ignored = q.ignored.filter((w) => unused.has(fold(w)));
  return {
    ...q,
    terms: rows.map((r) => r.term),
    spans: rows.map((r) => ({ termId: r.term.id, start: r.start, end: r.end })),
    ignored,
    unmatchedSpans: q.unmatchedSpans.filter((u) => !q.ignored.includes(u.word) || ignored.includes(u.word)),
  };
}

/** Spec §8.5: ask the AI only when the local parse left a word over, or the text is long. */
export function shouldAskAI(q: Query, contentTokens: number): boolean {
  return q.unmatched.length >= 1 || contentTokens >= 6;
}
