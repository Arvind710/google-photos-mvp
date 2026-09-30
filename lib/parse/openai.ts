/**
 * One OpenAI call for the parser (Structured Outputs, strict schema), shared
 * by /api/parse and scripts/ai-eval.ts so the eval measures what ships.
 * Server-only: never import this from a client component.
 */
import type OpenAI from "openai";
import type { Library } from "../engine/types";
import { outputSchema, systemMessage, userMessage } from "./ai";

const schemas = new WeakMap<Library, Record<string, unknown>>();
const schemaFor = (lib: Library) => schemas.get(lib) ?? (schemas.set(lib, outputSchema(lib)), schemas.get(lib)!);

export async function callParseModel(openai: OpenAI, model: string, text: string, lib: Library, signal?: AbortSignal): Promise<{ json: unknown; usage?: OpenAI.CompletionUsage }> {
  // The gpt-5 family reasons by default and rejects `temperature`; ask it not to.
  const reasoning = model.startsWith("gpt-5")
    ? { max_completion_tokens: 1500, reasoning_effort: (/^gpt-5(-|$)/.test(model) ? "minimal" : "none") as "minimal" }
    : { temperature: 0, max_tokens: 500 };
  const r = await openai.chat.completions.create(
    {
      model,
      ...reasoning,
      messages: [
        { role: "system", content: systemMessage(lib) },
        { role: "user", content: userMessage(text) },
      ],
      response_format: { type: "json_schema", json_schema: { name: "search_terms", strict: true, schema: schemaFor(lib) } },
    },
    { signal },
  );
  return { json: JSON.parse(r.choices[0]?.message?.content ?? "null"), usage: r.usage };
}
