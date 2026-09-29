/**
 * validate-library — the E1 gate (evals.md §5.1). Runs inside `npm run build`,
 * so Vercel can't deploy a library that breaks a rule.
 *
 * What it proves, rather than trusts from the shot plan:
 *   1. every item matches the spec §7 schema; ids are chronological; tags are canonical
 *   2. the §6.5 look-alike clusters and their DATED rules (relative to each target)
 *   3. every target has the exact facts in spec §6.6
 *   4. content rules: "ROADMAP" only on T4; no "sent/forwarded/shared" anywhere
 *   5. the tagging rule (§6.2): no people on close-ups, documents or screenshots
 *   6. files: every image exists; thumbnails ≤ 25 KB; library.json ≤ 400 KB gzipped
 *   7. credits for every stock photo (once real photos replace placeholders)
 *   8. the anti-rigging lock (evals.md A4): tasks and targets unchanged
 *
 * Usage: npx tsx scripts/validate-library.ts [--relock]
 *   --relock rewrites data/lock.json. Only after a change the PM approved and
 *   DECISIONS.md records; a silent relock defeats the point of the lock.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { LibrarySchema, TaskSchema } from "../lib/engine/schema";
import { CANONICAL_THINGS } from "../lib/engine/lexicon";
import { DEMO_TODAY } from "../lib/engine/constants";
import { partsOf } from "../lib/seeded";
import { TARGET_FACTS } from "./plan/shots";
import type { Item } from "../lib/engine/types";

const failures: string[] = [];
const fail = (msg: string) => failures.push(msg);
const check = (ok: boolean, msg: string) => ok || fail(msg);

// ---- 1. Schema, order, vocabulary of tags ------------------------------------------

const rawLibrary = readFileSync("data/library.json", "utf8");
const parsed = LibrarySchema.safeParse(JSON.parse(rawLibrary));
if (!parsed.success) {
  console.error("✗ library.json does not match the schema:\n", parsed.error.issues.slice(0, 10));
  process.exit(1);
}
const lib = parsed.data;
const items = lib.items;

const tasksParsed = TaskSchema.array().safeParse(JSON.parse(readFileSync("data/tasks.json", "utf8")));
if (!tasksParsed.success) {
  console.error("✗ tasks.json does not match the schema:\n", tasksParsed.error.issues.slice(0, 10));
  process.exit(1);
}
const tasks = tasksParsed.data;

items.forEach((it, i) => {
  check(it.id === `p${String(i + 1).padStart(4, "0")}`, `${it.id}: ids must run p0001… in order`);
  if (i > 0) check(items[i - 1].takenAt <= it.takenAt, `${it.id}: not in chronological order`);
  for (const t of it.things) check((CANONICAL_THINGS as readonly string[]).includes(t), `${it.id}: "${t}" is not a canonical thing (App. G)`);
  const { hour, minute } = partsOf(it.takenAt);
  check(hour * 60 + minute >= 7 * 60 && hour * 60 + minute <= 22 * 60, `${it.id}: taken at ${hour}:${minute}, outside 07:00–22:00`);
  check(it.takenAt.slice(0, 10) >= "2019-02-08" && it.takenAt.slice(0, 10) <= "2025-06-23", `${it.id}: outside the library span`);
  check(it.takenAt.slice(0, 10) < DEMO_TODAY, `${it.id}: after DEMO_TODAY`);
});
const shotIds = new Set(items.map((it) => it.shotId));
check(shotIds.size === items.length, "shot ids must be unique");
check(items.length >= 440 && items.length <= 480, `library size ${items.length}, expected about 460`);

// ---- 2. Look-alike clusters (spec §6.5), with their dated rules ---------------------------

const byShot = new Map(items.map((it) => [it.shotId, it]));
const target = (taskId: string): Item => {
  const task = tasks.find((t) => t.id === taskId)!;
  const it = byShot.get(task.targetShotId);
  if (!it) throw new Error(`target for ${taskId} (${task.targetShotId}) is missing`);
  return it;
};
const has = (it: Item, ...t: string[]) => t.every((x) => it.things.includes(x));
const after = (ref: Item) => (it: Item) => it.takenAt > ref.takenAt;
const count = (f: (it: Item) => boolean) => items.filter(f).length;
const ym = (it: Item) => it.takenAt.slice(0, 7);

const T1 = target("T1");
const T4 = target("T4");
const cake = (it: Item) => has(it, "cake");
const bdayCake = (it: Item) => cake(it) && !!it.event?.base.endsWith("birthday");

const clusters: [string, number, number][] = [
  ["cakes", count(cake), 43],
  ["cakes after T1's target", count((it) => cake(it) && after(T1)(it)), 30],
  ["chocolate cakes after T1's target", count((it) => has(it, "cake", "chocolate") && after(T1)(it)), 24],
  ["birthday cakes", count(bdayCake), 35],
  ["birthday cakes after T1's target", count((it) => bdayCake(it) && after(T1)(it)), 25],
  ["whiteboards", count((it) => has(it, "whiteboard")), 27],
  ["whiteboards after T4's target", count((it) => has(it, "whiteboard") && after(T4)(it)), 24],
  ["beach sunsets", count((it) => has(it, "beach", "sunset")), 14],
  ["wedding photos", count((it) => !!it.event?.base.endsWith("wedding")), 52],
  ["Rohan's Sangeet dance photos", count((it) => it.event?.base === "Rohan's wedding" && it.subEvent === "Sangeet" && has(it, "dance")), 6],
  ["Rohan's Haldi dance photos", count((it) => it.event?.base === "Rohan's wedding" && it.subEvent === "Haldi" && has(it, "dance")), 4],
  ["Manali snow", count((it) => has(it, "snow") && it.place?.city === "Manali"), 10],
];
for (const [name, n, min] of clusters) check(n >= min, `cluster "${name}": ${n}, needs ≥ ${min} (spec §6.5 — add look-alikes dated after the target; never edit a target)`);

check(count((it) => has(it, "beach", "sunset") && it.takenAt.startsWith("2022")) === 0, "no beach sunset may be dated 2022 (T2)");
const manaliSnow = items.filter((it) => has(it, "snow") && it.place?.city === "Manali");
check(manaliSnow.every((it) => ym(it) === "2022-11"), "every Manali snow photo must be dated Nov 2022 (T6)");
check(count((it) => it.place?.city === "Manali" && ym(it) === "2022-12") === 0, "no Manali photo may be dated Dec 2022 (T6)");
const acBills = items.filter((it) => has(it, "ac repair"));
check(acBills.length === 2, `AC bills: ${acBills.length}, the spec has exactly 2`);
check(acBills.some((it) => ym(it) === "2023-03") && acBills.some((it) => ym(it) === "2024-02"), "AC bills must be one in Mar 2023 (look-alike) and one in Feb 2024 (target)");

// ---- 3. Targets (spec §6.6) ----------------------------------------------------------------

for (const task of tasks) {
  const facts = TARGET_FACTS[task.id];
  check(!!facts && facts.shotId === task.targetShotId, `${task.id}: target shot id disagrees with spec §6.6`);
  const it = byShot.get(task.targetShotId);
  if (!it || !facts) continue;
  check(it.takenAt === facts.takenAt, `${task.id}: taken ${it.takenAt}, spec says ${facts.takenAt}`);
  if (facts.place) check(it.place?.name === facts.place, `${task.id}: place ${it.place?.name}, spec says ${facts.place}`);
  if (facts.people) check([...it.people].sort().join() === [...facts.people].sort().join(), `${task.id}: people ${it.people}, spec says ${facts.people}`);
  if (facts.title) check(it.title === facts.title, `${task.id}: title "${it.title}", spec says "${facts.title}"`);
}

// ---- 4. Content rules --------------------------------------------------------------------------

const allWords = (it: Item) => [...it.text, it.caption, it.title ?? "", ...it.things].join(" ");
for (const it of items) {
  if (/roadmap/i.test(allWords(it))) check(it.shotId === T4.shotId, `${it.id}: "ROADMAP" may appear only on T4's target`);
  const banned = allWords(it).match(/\b(sent|forwarded|shared)\b/i);
  check(!banned, `${it.id}: contains "${banned?.[0]}" (spec App. B.13; keeps "the photo rohan sent me" deterministic)`);
}

// ---- 5. Tagging rule (spec §6.2) -----------------------------------------------------------------

const PEOPLE_SHOTS = ["child", "group", "family", "friends", "selfie", "couple", "portrait"];
for (const it of items) {
  if (it.kind !== "photo") check(it.people.length === 0, `${it.id}: ${it.kind} tagged with people`);
  const closeUp = ["cake", "bill", "medicine", "thermometer", "whiteboard"].some((t) => it.things.includes(t));
  if (closeUp && !PEOPLE_SHOTS.some((t) => it.things.includes(t))) {
    check(it.people.length === 0, `${it.id}: a close-up (${it.things.join(", ")}) tagged with people`);
  }
}

// ---- 6. Files and budgets ---------------------------------------------------------------------

for (const it of items) {
  for (const path of [`public${it.src}`, `public${it.thumb}`]) {
    if (!existsSync(path)) fail(`${it.id}: missing ${path}`);
  }
  if (existsSync(`public${it.thumb}`)) {
    const kb = statSync(`public${it.thumb}`).size / 1024;
    check(kb <= 25, `${it.id}: thumbnail ${kb.toFixed(1)} KB > 25 KB`);
  }
}
for (const p of lib.people) check(existsSync(`public${p.avatar}`), `missing avatar ${p.avatar}`);
const gz = gzipSync(rawLibrary).length / 1024;
check(gz <= 400, `library.json is ${gz.toFixed(0)} KB gzipped, budget 400 KB`);

// ---- 7. Credits ------------------------------------------------------------------------------

const placeholder = lib.version.startsWith("placeholder");
if (!placeholder) {
  const rendered = (it: Item) => it.kind !== "photo" || it.things.includes("whiteboard");
  for (const it of items) if (!rendered(it)) check(!!it.credit, `${it.id}: stock photo without a credit`);
}

// ---- 8. Anti-rigging lock (evals.md A4) ---------------------------------------------------------

const locked = {
  tasks,
  targets: tasks.map((t) => {
    const it = byShot.get(t.targetShotId)!;
    return { task: t.id, shotId: it.shotId, takenAt: it.takenAt, place: it.place, people: [...it.people].sort(), things: it.things, text: it.text, title: it.title };
  }),
};
const hash = createHash("sha256").update(JSON.stringify(locked)).digest("hex");
if (process.argv.includes("--relock")) {
  writeFileSync("data/lock.json", JSON.stringify({ sha256: hash, note: "Hash of tasks.json and the target items (evals.md A4). Change only with a DECISIONS.md entry." }, null, 2) + "\n");
  console.log(`relocked: ${hash.slice(0, 16)}…`);
} else if (!existsSync("data/lock.json")) {
  fail("data/lock.json missing — run with --relock once, deliberately");
} else {
  const lock = JSON.parse(readFileSync("data/lock.json", "utf8"));
  check(lock.sha256 === hash, "tasks or targets changed since they were locked (evals.md A4). If intended, log it in DECISIONS.md and --relock.");
}

// ---- Report --------------------------------------------------------------------------------------

if (failures.length) {
  console.error(`✗ validate-library: ${failures.length} failure(s)\n  ${failures.slice(0, 40).join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ validate-library: ${items.length} items (${placeholder ? "placeholder images" : "real images"}), library.json ${gz.toFixed(0)} KB gzipped`);
for (const [name, n, min] of clusters) console.log(`    ${name.padEnd(36)} ${String(n).padStart(3)}  (≥ ${min})`);
