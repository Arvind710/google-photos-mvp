/**
 * The Ask Photos summary paragraph (capture §5, D24): TEMPLATED from the
 * engine's actual results, never a live model, so every sentence is true of
 * the photos below it and the same on every run (architecture P2, P3).
 *
 *   "You have 43 photos with cakes. Most are from Aarav's birthday (15) and
 *    Riya's birthday (12). They span Jun 2019 to May 2025."
 */
import { MONTHS } from "./lexicon";
import type { Item, Term } from "./types";

const monthOf = (it: Item) => `${MONTHS[Number(it.takenAt.slice(5, 7)) - 1]} ${it.takenAt.slice(0, 4)}`;

/** Things you don't count: "with snow", not "with snows". */
const UNCOUNTABLE = new Set(["snow", "rain", "food", "sand", "sky", "chai", "coffee", "holi colors", "haldi", "yellow", "street food", "lights", "decoration", "sweets", "fruit", "night", "city"]);

const IRREGULAR: Record<string, string> = { dance: "dancing", candles: "candles", sweets: "sweets", "sticky notes": "sticky notes", "holi colors": "Holi colours" };

function plural(thing: string): string {
  if (IRREGULAR[thing]) return IRREGULAR[thing];
  if (UNCOUNTABLE.has(thing)) return thing;
  if (/(s|sh|ch|x)$/.test(thing)) return `${thing}es`;
  if (/[^aeiou]y$/.test(thing)) return `${thing.slice(0, -1)}ies`;
  return `${thing}s`;
}

/** "with cakes in Goa, with Kabir, from Rohan's wedding" — the details the person gave. */
function subject(terms: Term[], cities: ReadonlySet<string>): string {
  const parts: string[] = [];
  const what = terms.filter((t) => t.facet === "what").map((t) => plural(t.label));
  if (what.length) parts.push(`with ${what.join(" and ")}`);
  for (const t of terms.filter((x) => x.facet === "who")) parts.push(`with ${t.label}`);
  for (const t of terms.filter((x) => x.facet === "where")) parts.push(`${t.values.every((v) => typeof v === "string" && cities.has(v)) ? "in" : "at"} ${t.label}`);
  // A sub-event reads with its event: "from the Sangeet at Rohan's wedding".
  const subs = terms.filter((x) => x.facet === "subEvent");
  const events = terms.filter((x) => x.facet === "event");
  if (subs.length) parts.push(`from the ${subs[0].label}${events.length ? ` at ${events.map((e) => e.label).join(" or ")}` : ""}`);
  else for (const t of events) parts.push(`from ${t.label}`);
  for (const t of terms.filter((x) => x.facet === "words")) parts.push(`showing ${t.label}`);
  for (const t of terms.filter((x) => x.facet === "when")) parts.push(t.certainty === "maybe" ? `from around ${t.label}` : `from ${t.label}`);
  return parts.join(" ");
}

export type Summary = { text: string; related: { label: string; query: string }[] };

export function summarise(terms: Term[], results: Item[], cities: readonly string[] = []): Summary {
  const citySet = new Set(cities);
  if (!terms.length) return { text: "I'm sorry, I don't understand your request. Could you please rephrase it?", related: [] };
  const about = subject(terms, citySet);
  if (!results.length) {
    return { text: `I couldn't find any photos${about ? ` ${about}` : ""}. Try describing it differently.`, related: [] };
  }
  const n = results.length;
  const sentences = [`You have ${n === 1 ? "one photo" : `${n} photos`}${about ? ` ${about}` : ""}.`];

  const events = new Map<string, number>();
  for (const it of results) if (it.event) events.set(it.event.base, (events.get(it.event.base) ?? 0) + 1);
  const top = [...events.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 2);
  const typedEvent = terms.some((t) => t.facet === "event" && t.values.includes(top[0]?.[0] ?? ""));
  if (top.length === 1 && top[0][1] === n) {
    if (!typedEvent) sentences.push(`They're all from ${top[0][0]}.`); // don't echo what they typed
  }
  else if (top.length && !(top.length === 1 && typedEvent)) sentences.push(`Most are from ${top.map(([e, c]) => `${e} (${c})`).join(" and ")}.`);

  const oldest = results.reduce((a, b) => (a.takenAt < b.takenAt ? a : b));
  const newest = results.reduce((a, b) => (a.takenAt > b.takenAt ? a : b));
  if (n > 1) sentences.push(monthOf(oldest) === monthOf(newest) ? `All are from ${monthOf(oldest)}.` : `They span ${monthOf(oldest)} to ${monthOf(newest)}.`);

  const related = [...events.keys()]
    .sort((a, b) => (events.get(b)! - events.get(a)!) || (a < b ? -1 : 1))
    .slice(0, 2)
    .map((base) => ({ label: base, query: base }));
  return { text: sentences.join(" "), related };
}
