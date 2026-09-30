/**
 * The AI parser's golden set (evals.md §4.9), run by hand against the real
 * model: `npm run eval:ai -- gpt-4.1-mini gpt-4.1-nano …`. Costs a few cents.
 *
 * For each model: every query goes through the SAME call /api/parse makes
 * (lib/parse/openai.ts), is validated against the vocabulary, union-merged
 * with the local parse, and compared with the expected terms (facet, values,
 * certainty; order ignored). Bar: 100% valid, ≥ 90% exact, p95 ≤ 1.2 s.
 */
import { readFileSync } from "node:fs";
import OpenAI from "openai";
import { prepareLibrary, valueKey } from "../lib/engine/index";
import { resolveQuery } from "../lib/engine/search";
import { mergeAI, validateAI } from "../lib/parse/ai";
import { callParseModel } from "../lib/parse/openai";
import type { Library, Term, Value } from "../lib/engine/types";

type Want = [string, (string | { year?: number; month?: number })[], ("sure" | "maybe")?];
const lib = JSON.parse(readFileSync("data/library.json", "utf8")) as Library;
const pl = prepareLibrary(lib);
const { cases } = JSON.parse(readFileSync("tests/ai/golden.json", "utf8")) as { cases: [string, Want[]][] };

const toValue = (v: Want[1][number]): Value =>
  typeof v === "string" ? v : v.year && v.month ? { kind: "month", year: v.year, month: v.month } : v.year ? { kind: "year", year: v.year } : { kind: "monthOnly", month: v.month! };
const sig = (facet: string, values: Value[], certainty: string) => `${facet}:${values.map(valueKey).sort().join("|")}:${certainty}`;
const got = (terms: Term[]) => new Set(terms.map((t) => sig(t.facet, t.values, t.certainty)));
const want = (w: Want[]) => new Set(w.map(([f, vs, c]) => sig(f, vs.map(toValue), c ?? "sure")));
const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));

async function run(model: string) {
  const openai = new OpenAI({ maxRetries: 0 });
  const times: number[] = [];
  let valid = 0;
  let exact = 0;
  let tokens = 0;
  const misses: string[] = [];
  for (const [text, expected] of cases) {
    const t0 = performance.now();
    let result = null;
    const why: string[] = [];
    try {
      const { json, usage } = await callParseModel(openai, model, text, lib);
      tokens += usage?.total_tokens ?? 0;
      result = validateAI(json, pl, text, why);
    } catch (e) {
      misses.push(`  ${text} → error ${(e as Error).message.slice(0, 80)}`);
    }
    times.push(performance.now() - t0);
    if (!result) {
      if (!misses.some((m) => m.startsWith(`  ${text} → error`))) misses.push(`  ${text} → INVALID: ${why.join("; ")}`);
      continue;
    }
    valid++;
    const merged = mergeAI(resolveQuery(text, pl), result, text).terms;
    if (same(got(merged), want(expected))) exact++;
    else misses.push(`  ${text}\n      got  ${[...got(merged)].join("  ")}\n      want ${[...want(expected)].join("  ")}`);
  }
  times.sort((a, b) => a - b);
  const p = (q: number) => Math.round(times[Math.min(times.length - 1, Math.floor(q * times.length))]);
  console.log(`\n${model}: valid ${valid}/${cases.length} · exact ${exact}/${cases.length} (${Math.round((100 * exact) / cases.length)}%) · p50 ${p(0.5)} ms · p95 ${p(0.95)} ms · ${Math.round(tokens / cases.length)} tokens/call`);
  if (process.argv.includes("--misses")) console.log(misses.join("\n"));
}

(async () => {
  const models = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  for (const m of models.length ? models : ["gpt-4.1-mini"]) await run(m);
})();
