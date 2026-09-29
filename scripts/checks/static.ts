/**
 * Static checks run before every build (`npm run check:static`).
 *
 * 1. Clock and randomness ban (edgecase.md E7, evals.md §4.10): the engine,
 *    parser, data and task schedule must give the same output on every device,
 *    in every time zone, on every run.
 * 2. Anti-rigging (evals.md A3): nothing in the engine, parser or Pinpoint UI
 *    may know a task's target. Enforced once data/tasks.json exists (P1).
 * 3. Colour discipline (evals.md §6.2): hex colours live in app/tokens.css
 *    only, so the palette has exactly one place it can be corrected.
 *
 * Exits non-zero on any violation, which fails the build and the deploy.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const failures: string[] = [];

function walk(dir: string, exts: string[]): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path, exts));
    else if (exts.some((e) => name.endsWith(e))) out.push(path);
  }
  return out;
}

function scan(files: string[], test: (line: string) => string | null) {
  for (const file of files) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        const problem = test(line);
        if (problem) failures.push(`${file}:${i + 1}  ${problem}\n    ${line.trim()}`);
      });
  }
}

// Comments may *mention* Date.now() — only code is banned.
const code = (line: string) => line.replace(/\/\/.*$/, "").replace(/^\s*\*.*$/, "");

// 1. Clock and randomness ban.
const deterministic = [
  ...walk("lib/engine", [".ts"]),
  ...walk("lib/parse", [".ts"]),
  ...walk("data", [".ts", ".json"]),
  ...(existsSync("lib/task/schedule.ts") ? ["lib/task/schedule.ts"] : []),
];
scan(deterministic, (raw) => {
  const line = code(raw);
  if (/Date\.now\s*\(/.test(line)) return "Date.now() in deterministic code";
  if (/new Date\s*\(\s*\)/.test(line)) return "new Date() without an argument in deterministic code";
  if (/Math\.random\s*\(/.test(line)) return "Math.random() in deterministic code";
  return null;
});

// 2. Anti-rigging: no target shot id may appear where search logic lives.
if (existsSync("data/tasks.json")) {
  const tasks = JSON.parse(readFileSync("data/tasks.json", "utf8")) as { targetShotId: string }[];
  const targets = tasks.map((t) => t.targetShotId);
  const searchCode = [
    ...walk("lib/engine", [".ts"]),
    ...walk("lib/parse", [".ts"]),
    ...walk("components/pinpoint", [".ts", ".tsx"]),
  ];
  scan(searchCode, (line) => {
    const hit = targets.find((t) => line.includes(t));
    return hit ? `task target "${hit}" referenced in search code (evals.md A3)` : null;
  });
}

// 3. Hex colours only in tokens.css. `themeColor` in the viewport export can't
//    read a CSS variable, so it is the one allowed exception.
const styled = [
  ...walk("app", [".ts", ".tsx", ".css"]),
  ...walk("components", [".ts", ".tsx", ".css"]),
  ...walk("lib", [".ts", ".tsx"]),
].filter((f) => !f.endsWith("app/tokens.css"));
scan(styled, (line) => {
  if (/themeColor/.test(line)) return null;
  const hex = line.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/);
  return hex ? `hex colour ${hex[0]} outside app/tokens.css (evals.md §6.2)` : null;
});

if (failures.length) {
  console.error(`✗ static checks failed (${failures.length}):\n\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("✓ static checks: clock ban, anti-rigging, colour discipline");
