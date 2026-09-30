import OpenAI from "openai";
import { library, pl } from "@/lib/library";
import { callParseModel } from "@/lib/parse/openai";
import { handleParse } from "@/lib/parse/server";

/**
 * POST /api/parse — the AI parser (spec §8.5, architecture §8.2). The key is
 * read here only, on the server; the build's key check scans the client bundle.
 * The vocabulary is held on the server (a P5 decision): the client sends text.
 */
export const runtime = "nodejs";

const MODEL = process.env.PARSE_MODEL ?? "gpt-4.1-mini";
const key = process.env.OPENAI_API_KEY;
const openai = key ? new OpenAI({ apiKey: key, maxRetries: 0 }) : null;

const callModel = async (text: string, signal: AbortSignal) => (await callParseModel(openai!, MODEL, text, library, signal)).json;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const client = `${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}|${request.headers.get("user-agent") ?? ""}`;
  const { status, json } = await handleParse(body, client, {
    pl,
    enabled: process.env.PARSE_ENABLED !== "false",
    model: MODEL,
    callModel: openai ? callModel : null,
    now: () => performance.now(),
  });
  return Response.json(json, { status, headers: { "cache-control": "no-store" } });
}
