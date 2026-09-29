/**
 * The engine's results in the spec's exact words (Appendix E). Shared by the
 * UI, the sweep report and the tests, so every surface says the same thing.
 */
import { fill } from "../copy";
import type { CheckResult } from "./check";
import type { Rescue } from "./rescue";
import type { SearchState } from "./types";

export function statusLine(state: SearchState, n: number): string {
  switch (state) {
    case "EMPTY":
    case "UNRECOGNISED":
      return fill("status.empty");
    case "ZERO":
      return fill("status.zero");
    case "FITS":
      return n === 1 ? fill("status.fitsOne") : fill("status.fits", { N: n });
    case "TOO_BROAD":
      return fill("status.tooBroad", { N: n });
  }
}

export function ignoredLine(words: string[]): string | null {
  return words.length ? fill("status.ignored", { words: words.join(", ") }) : null;
}

export function checkLine(check: CheckResult): string {
  return `${fill("check.lead", { term: check.term.label })} ${check.siblings.map((s) => `${s.label} · ${s.count}`).join(", ")}`;
}

export function rescueLine(r: Rescue): string {
  if (r.kind === "fewer") return fill("rescue.fewer");
  if (r.kind === "single") return fill("rescue.single", { term: r.term.label });
  return fill("rescue.lead", {
    term: r.term.label,
    isAre: r.K === 1 ? "is" : "are",
    K: r.K,
    photoPhotos: r.K === 1 ? "photo" : "photos",
    timePhrase: r.timePhrase,
  });
}

export function showLabel(n: number): string {
  return n === 0 ? fill("show.none") : n === 1 ? fill("show.one") : fill("show.many", { N: n });
}

/** Today's search result count (App. E results.countPlain, with a singular form). */
export function countPlain(n: number): string {
  return n === 0 ? fill("results.nonePlain") : n === 1 ? fill("results.countPlainOne") : fill("results.countPlain", { N: n });
}
