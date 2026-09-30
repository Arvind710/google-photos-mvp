/**
 * Performance budgets, run after `next build` (spec §15.3, evals §7.6).
 *
 *   - First-load JavaScript per phone page ≤ 250 KB gzipped, not counting the
 *     library data (spec: "excluding library.json")
 *   - library.json ≤ 400 KB gzipped
 *   - every thumbnail ≤ 25 KB
 *
 * /dashboard is a desktop tool for the PM, not a phone screen; its size is
 * printed but not held to the phone budget (DECISIONS P7).
 * Exits non-zero on any miss, which fails the build and the deploy.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const failures: string[] = [];
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

// Chunks carrying the library data: they contain its items' shot ids.
const LIBRARY_MARK = '"shotId"';
const PHONE_PAGES = ["index", "search", "collections", "settings", "about", "credits", "test"];
const JS_BUDGET = 250 * 1024;

for (const page of [...PHONE_PAGES, "dashboard"]) {
  const file = `.next/server/app/${page}.html`;
  if (!existsSync(file)) {
    failures.push(`${page}: no prerendered HTML at ${file}`);
    continue;
  }
  const html = readFileSync(file, "utf8");
  const scripts = [...new Set([...html.matchAll(/\/_next\/static\/[^"' ]+\.js/g)].map((m) => m[0]))];
  let total = 0;
  let library = 0;
  for (const src of scripts) {
    const path = `.next${src.replace("/_next", "")}`;
    if (!existsSync(path)) continue;
    const buf = readFileSync(path);
    const gz = gzipSync(buf).length;
    total += gz;
    if (buf.includes(LIBRARY_MARK)) library += gz;
  }
  const own = total - library;
  const phone = PHONE_PAGES.includes(page);
  console.log(`  ${page.padEnd(12)} ${kb(own).padStart(9)} JS (+ ${kb(library)} library)${phone ? "" : "  · desktop tool, not budgeted"}`);
  if (phone && own > JS_BUDGET) failures.push(`${page}: ${kb(own)} of JavaScript, over ${kb(JS_BUDGET)}`);
}

const lib = gzipSync(readFileSync("data/library.json")).length;
console.log(`  library.json ${kb(lib)} gzipped`);
if (lib > 400 * 1024) failures.push(`library.json ${kb(lib)} gzipped, over 400 KB`);

const thumbs = readdirSync("public/library/thumb").map((f) => join("public/library/thumb", f));
const big = thumbs.filter((f) => statSync(f).size > 25 * 1024);
console.log(`  thumbnails   ${thumbs.length}, largest ${kb(Math.max(...thumbs.map((f) => statSync(f).size)))}`);
for (const f of big) failures.push(`${f}: ${kb(statSync(f).size)}, over 25 KB`);

if (failures.length) {
  console.error(`✗ budgets (${failures.length}):\n${failures.map((f) => `  ${f}`).join("\n")}`);
  process.exit(1);
}
console.log("✓ budgets: JS per phone page ≤ 250 KB, library ≤ 400 KB, thumbnails ≤ 25 KB");
