/**
 * Typing completions for classic search (capture §4.2: "bea" → "beard", "beam"),
 * drawn from Riya's own vocabulary so every suggestion finds something.
 */
import { library } from "@/lib/library";
import { fold } from "@/lib/engine/normalise";

const V = library.vocab;
const POOL = [
  ...V.things,
  ...V.people,
  ...V.places.map((p) => p.name),
  ...V.cities,
  ...V.events.map((e) => e.base),
  ...V.subEvents,
].map((label) => ({ label: label.toLowerCase() === label ? label : label, key: fold(label) }));

/** Up to 3 completions whose words start with the typed text (the last word). */
export function completions(text: string): string[] {
  const t = fold(text);
  if (t.length < 2) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const { label, key } of POOL) {
    if (key === t || seen.has(key)) continue;
    if (key.startsWith(t) || key.split(" ").some((w) => w.startsWith(t))) {
      seen.add(key);
      out.push(label);
      if (out.length === 3) break;
    }
  }
  return out;
}
