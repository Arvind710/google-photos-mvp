/**
 * Key-leak check, run after `next build` (evals.md §7.6).
 *
 * `OPENAI_API_KEY` is read only in route handlers (architectureplan.md §8.2).
 * This scans everything shipped to the browser for an OpenAI-style key prefix
 * and, when the key is present in the environment, for its literal value.
 * Exits non-zero on any hit, which fails the build and the deploy.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = ".next/static";

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const files = walk(ROOT);
if (!files.length) {
  console.error(`✗ key check: ${ROOT} is empty — run next build first`);
  process.exit(1);
}

const secret = process.env.OPENAI_API_KEY;
const hits: string[] = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (/(?<![A-Za-z0-9-])sk-(proj-)?[A-Za-z0-9_-]{20,}/.test(text)) hits.push(`${file}: OpenAI-style key pattern`);
  if (secret && text.includes(secret)) hits.push(`${file}: the OPENAI_API_KEY value itself`);
}

if (hits.length) {
  console.error(`✗ key leak in the client bundle:\n${hits.join("\n")}`);
  process.exit(1);
}
console.log(`✓ key check: ${files.length} client files, no key material`);
