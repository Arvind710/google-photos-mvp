/**
 * Normalisation (spec §8.2, with D16): one folding rule shared by the query,
 * the vocabulary and the library, so both sides of every comparison agree.
 *
 * - lower case; curly quotes to ASCII; diacritics stripped (café → cafe)
 * - apostrophes removed (aarav's → aaravs, b'day → bday); the parser then
 *   strips a trailing "s" only when the rest is a person (rohans → rohan)
 * - digit grouping and ₹ removed (₹2,450 → 2450), so amounts match
 * - `?` and `~` survive as their own tokens (hedges); `-` survives inside a
 *   token (2021-2022); every other punctuation mark becomes a space
 *
 * Stopwords are NOT removed here: the parser needs "i think", "to", "and" and
 * "between" to read hedges and date ranges first (spec §8.4).
 */

export type Token = {
  text: string;   // folded
  start: number;  // char offset in the raw string (inclusive)
  end: number;    // char offset (exclusive)
};

/** Fold one piece of text for comparison (no tokenising). */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‛′`]/g, "'")
    .replace(/[“”„″]/g, '"')
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/₹/g, " ")
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/'/g, "")
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, " ")
    .replace(/(^|\s)-+|-+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** " text " with single spaces, for whole-word `includes` checks. */
export function padded(text: string): string {
  return ` ${fold(text)} `;
}

/** Whole-word (or whole-phrase) containment on folded text. */
export function hasWord(paddedHaystack: string, foldedNeedle: string): boolean {
  return foldedNeedle.length > 0 && paddedHaystack.includes(` ${foldedNeedle} `);
}

/** Tokenise a raw query, keeping char offsets so chips can map back to what was typed. */
export function tokenize(raw: string): Token[] {
  const tokens: Token[] = [];
  const re = /[~?]|[^\s~?]+/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    const piece = m[0];
    if (piece === "~" || piece === "?") {
      tokens.push({ text: piece, start: m.index, end: m.index + 1 });
      continue;
    }
    // A raw piece can fold into several words ("sunset,2022" → "sunset 2022").
    const folded = fold(piece);
    if (!folded) continue;
    for (const word of folded.split(" ")) tokens.push({ text: word, start: m.index, end: m.index + piece.length });
  }
  return tokens;
}

/** Damerau–Levenshtein (optimal string alignment) distance, for the D16 typo step. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Normalised Levenshtein similarity in [0, 1] (spec §9.7: suggestions at ≥ 0.6). */
export function similarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}
