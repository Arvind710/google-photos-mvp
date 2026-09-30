/**
 * /api/parse's logic (architecture §8.2, D17), separate from the route so it
 * can be tested with a fake model. Server-only: the key is read by the route.
 *
 * - text over 200 characters → 400
 * - kill switch (PARSE_ENABLED=false) or no key → { ok: false, reason: "off" }
 * - 60 requests / minute per IP + user agent, best effort → { ok: false, reason: "rate" }
 * - an in-memory LRU of 500 answers, keyed by the folded text
 * - 2.5 s timeout; any error or an answer that fails validation → { ok: false }
 * Every failure is HTTP 200 except the length cap, so the client simply keeps
 * the local parse (edgecase §3.4).
 */
import { AI_MAX_CHARS, AI_RATE_PER_MIN, AI_TIMEOUT_MS } from "../engine/constants";
import { fold } from "../engine/normalise";
import type { PreparedLibrary } from "../engine/index";
import { validateAI, type AIResult } from "./ai";

export type ParseResponse = ({ ok: true; model: string; ms: number } & AIResult) | { ok: false; reason: "off" | "rate" | "timeout" | "error" | "invalid" };

export type ParseDeps = {
  pl: PreparedLibrary;
  enabled: boolean;
  model: string;
  /** Calls the model; resolves to its parsed JSON. Must honour the abort signal. */
  callModel: ((text: string, signal: AbortSignal) => Promise<unknown>) | null;
  now: () => number;
};

const CACHE_MAX = 500;
const cache = new Map<string, ParseResponse>();
const hits = new Map<string, number[]>();

export function resetParseState() {
  cache.clear();
  hits.clear();
}

export async function handleParse(body: unknown, client: string, deps: ParseDeps): Promise<{ status: number; json: ParseResponse | { error: string } }> {
  const text = typeof (body as { text?: unknown })?.text === "string" ? (body as { text: string }).text : null;
  if (text === null) return { status: 400, json: { error: "text required" } };
  if (text.length > AI_MAX_CHARS) return { status: 400, json: { error: `text over ${AI_MAX_CHARS} characters` } };
  if (!deps.enabled || !deps.callModel) return { status: 200, json: { ok: false, reason: "off" } };

  const key = fold(text);
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached); // refresh its place in the LRU
    return { status: 200, json: cached };
  }

  const now = deps.now();
  const recent = (hits.get(client) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= AI_RATE_PER_MIN) return { status: 200, json: { ok: false, reason: "rate" } };
  hits.set(client, [...recent, now]);

  const started = deps.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  let raw: unknown;
  try {
    raw = await Promise.race([
      deps.callModel(text, controller.signal),
      new Promise((_, reject) => controller.signal.addEventListener("abort", () => reject(new Error("timeout")))),
    ]);
  } catch {
    return { status: 200, json: { ok: false, reason: controller.signal.aborted ? "timeout" : "error" } };
  } finally {
    clearTimeout(timer);
  }
  const result = validateAI(raw, deps.pl, text);
  if (!result) return { status: 200, json: { ok: false, reason: "invalid" } };
  const json: ParseResponse = { ok: true, model: deps.model, ms: Math.round(deps.now() - started), ...result };
  cache.set(key, json);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return { status: 200, json };
}
