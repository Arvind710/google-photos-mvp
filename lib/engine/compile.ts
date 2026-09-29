/**
 * How Pinpoint's chips would run in each of Google Photos' searches
 * (spec §9.10.6). Template-built, no AI: Under the hood shows that the same
 * chips work whichever search a person is in (H3).
 *
 * Regular search: the sure keywords, `date: …` for sure dates, and the maybe
 * details listed as `soft: …` (regular search can't use them today).
 * Ask Photos: one sentence (App. E hood.askTemplate), "maybe" before each
 * maybe detail, e.g. "Sunset photos in Goa, maybe around 2022."
 */
import type { Term } from "./types";

export function toRegularQuery(terms: Term[]): { query: string; soft: string[] } {
  const sure = terms.filter((t) => t.certainty === "sure");
  const keywords = sure.filter((t) => t.facet !== "when").map((t) => t.label.replace(/[“”]/g, '"').toLowerCase());
  const dates = sure.filter((t) => t.facet === "when").map((t) => `date: ${t.label}`);
  return {
    query: [...keywords, ...dates].join(" "),
    soft: terms.filter((t) => t.certainty === "maybe").map((t) => t.label),
  };
}

export function toAskSentence(terms: Term[], cities: readonly string[]): string {
  const isCity = (t: Term) => t.values.every((v) => typeof v === "string" && cities.includes(v));
  const maybe = (t: Term) => (t.certainty === "maybe" ? "maybe " : "");
  const list = (ts: Term[], word = "and") =>
    ts.map((t) => t.label).reduce((acc, l, i, all) => (i === 0 ? l : i === all.length - 1 ? `${acc} ${word} ${l}` : `${acc}, ${l}`), "");
  const of = (facet: Term["facet"]) => terms.filter((t) => t.facet === facet);

  const what = of("what");
  const kinds = of("kind");
  const noun = kinds.length ? kinds[0].label.toLowerCase() : "photos";
  const head = what.length ? `${capitalise(list(what))} ${noun}` : capitalise(noun);

  const clauses: { text: string; maybe: boolean }[] = [];
  for (const t of of("who")) clauses.push({ text: `${maybe(t)}with ${t.label}`, maybe: t.certainty === "maybe" });
  for (const t of of("where")) clauses.push({ text: `${maybe(t)}${isCity(t) ? "in" : "at"} ${t.label}`, maybe: t.certainty === "maybe" });
  // A sub-event reads with its event: "during the Sangeet at Rohan's wedding".
  const subs = of("subEvent");
  const events = of("event");
  if (subs.length) {
    const s0 = subs[0];
    const at = events.length ? ` at ${events.map((e) => `${maybe(e)}${e.label}`).join(" or ")}` : "";
    clauses.push({ text: `${maybe(s0)}during the ${s0.label}${at}`, maybe: s0.certainty === "maybe" });
  } else {
    for (const t of events) clauses.push({ text: `${maybe(t)}during ${t.label}`, maybe: t.certainty === "maybe" });
  }
  for (const t of of("words")) clauses.push({ text: `${maybe(t)}showing ${t.label}`, maybe: t.certainty === "maybe" });
  for (const t of of("text")) clauses.push({ text: `${maybe(t)}about ${t.label}`, maybe: t.certainty === "maybe" });
  for (const t of of("when")) clauses.push({ text: t.certainty === "maybe" ? `maybe around ${t.label}` : `in ${t.label}`, maybe: t.certainty === "maybe" });

  // A maybe clause is set off with a comma: "Sunset photos in Goa, maybe around 2022."
  const body = clauses.map((c, i) => (i > 0 && c.maybe ? `, ${c.text}` : ` ${c.text}`)).join("");
  return `${head}${body}.`.replace(/\bac\b/gi, "AC");
}

const capitalise = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
