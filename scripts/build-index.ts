/**
 * build-index — turns the shot plan into the library the app runs on.
 *
 *   scripts/plan/shots.ts  ──▶  data/library.json
 *                              public/library/{full,thumb}/p0001.webp …
 *                              public/people/{name}.webp
 *                              data/credits.json
 *
 * Deterministic (seed 20260929): the same plan gives byte-identical output on
 * every run, so a git diff on library.json shows exactly what a plan change did.
 *
 * P1 runs in **placeholder mode**: every image is a flat colour card labelled
 * "{event label} · {first 3 things}" (spec §6.8), and documents show their
 * text. Real photos and rendered documents replace these at P5 without
 * changing a single id, date or tag.
 *
 * Usage: npx tsx scripts/build-index.ts [--no-images] [--with-photos]
 *   --with-photos  use approved real photos from scripts/cache/original (after PM sign-off)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { GROUPS, PEOPLE, PLACES, flatOn, shotIdOf, type ShotGroup, type ShotOverride } from "./plan/shots";
import { CANONICAL_THINGS, EVENT_TYPES, MONTHS, STOPWORDS, SUB_EVENTS, SYNONYMS } from "../lib/engine/lexicon";
import { DEMO_TODAY, SEED } from "../lib/engine/constants";
import { dayNumber, fromDayNumber, hashString, istTimestamp, partsOf, randInt, seededRandom, shuffled } from "../lib/seeded";
import type { Item, Library, Vocabulary } from "../lib/engine/types";

const withImages = !process.argv.includes("--no-images");
// Real photos are used only when asked for, after the PM has approved the contact sheet
// (architecture §11.2: nothing reaches the app unreviewed). Default: placeholders.
const withPhotos = process.argv.includes("--with-photos");

// Real photos (P5): a stock shot uses its approved Pixabay photo when the pipeline
// has selected AND downloaded it (scripts/photos.ts); otherwise it keeps a placeholder.
type Selection = { unit?: string; pixabayId: number; user: string; pageURL: string; visible?: string[]; source?: "pixabay" | "ai"; file?: string; model?: string };
const selections: Record<string, Selection> = existsSync("scripts/plan/selections.json")
  ? JSON.parse(readFileSync("scripts/plan/selections.json", "utf8"))
  : {};
/** Rendered documents, boards and screenshots (scripts/render-docs.ts), used with --with-photos. */
const renderedOf = (shotId: string) => {
  const path = `scripts/cache/render/${shotId.replace(/\//g, "__")}.png`;
  return withPhotos && existsSync(path) ? path : null;
};
/** The vision check's verdicts (P5a): used to keep people tags true of the chosen photo. */
const vision: Record<string, { peopleVisible?: "none" | "silhouettes" | "some" }> = existsSync("scripts/plan/vision.json")
  ? JSON.parse(readFileSync("scripts/plan/vision.json", "utf8"))
  : {};
const WHERE_VISIBLE_TAGS = new Set(["candles"]); // mirrors scripts/photos.ts WHERE_VISIBLE
const originalOf = (key: string) => {
  if (!withPhotos) return null;
  const s = selections[key];
  const path = s ? (s.source === "ai" && s.file ? s.file : `scripts/cache/original/${s.pixabayId}.jpg`) : "";
  return s && existsSync(path) ? { ...s, path } : null;
};

// ---- 1. Expand every group into shots ----------------------------------------------

type Draft = Omit<Item, "id" | "src" | "thumb"> & { groupId: string; label: string; stock: boolean };

const eventLabel = (base: string, start: string) => {
  const { year, month } = partsOf(`${start}T00:00`);
  return `${base} · ${MONTHS[month - 1]} ${year}`;
};

/** Evenly spread shot days across the group's range: shot i of n sits in the middle of its slice. */
function spreadDay(group: ShotGroup, index: number): string {
  const first = dayNumber(group.from);
  const span = dayNumber(group.to ?? group.from) - first + 1;
  return fromDayNumber(first + Math.floor(((index - 0.5) * span) / group.count));
}

function placeFor(group: ShotGroup, index: number, ymd: string, override?: ShotOverride): Item["place"] {
  let name: string | null =
    override?.place ??
    (Array.isArray(group.place) ? group.place[(index - 1) % group.place.length] : group.place);
  if (name === "flat") name = flatOn(ymd);
  if (name === null) return null;
  const place = PLACES.find((p) => p.name === name);
  if (!place) throw new Error(`${group.id}: unknown place "${name}"`);
  return { ...place };
}

const drafts: Draft[] = [];
for (const group of GROUPS) {
  const rand = seededRandom(SEED ^ hashString(`${group.id}/${group.shotName ?? ""}`));
  for (let i = 1; i <= group.count; i++) {
    const o = group.shots?.[i];

    // When: an exact override, else the document's own date, else an even spread;
    // time of day from the group's window (default 07:00–22:00), seeded.
    let takenAt: string;
    if (o?.takenAt) {
      takenAt = o.takenAt;
    } else {
      const day = o?.doc?.date || spreadDay(group, i);
      const [h0, h1] = group.hours ?? [7, 22];
      const minutes = randInt(rand, h0 * 60, h1 * 60);
      takenAt = istTimestamp(day, Math.floor(minutes / 60), minutes % 60);
    }
    const ymd = takenAt.slice(0, 10);

    // Who: an exact override, else a seeded subset of the options.
    let people: string[] = o?.people ?? [];
    if (!o?.people && group.peopleCount) {
      const [min, max] = group.peopleCount;
      people = shuffled(rand, group.people).slice(0, randInt(rand, min, max));
    }
    people = PEOPLE.filter((p) => people.includes(p)); // canonical order, stable output
    // Tagging rule (spec §6.2) on the real photo: nobody is tagged in a stock photo the vision
    // check saw no people in. AI images were generated from their people list, so they keep it.
    const photo = group.source.type === "pixabay" ? originalOf(shotIdOf(group, i)) : null;
    if (photo && photo.source !== "ai" && vision[`${photo.unit}::${photo.pixabayId}`]?.peopleVisible === "none") people = [];

    // "Candles where visible" (spec App. A): with a real photo, keep such a tag only if the photo shows it.
    const chosen = group.source.type === "pixabay" ? originalOf(shotIdOf(group, i)) : null;
    const things = (o?.things ?? group.things).filter((t) => !(chosen && WHERE_VISIBLE_TAGS.has(t) && !chosen.visible?.includes(t)));
    const text = o?.doc?.text ?? [];
    const isTitled = group.kind === "document" || things.includes("whiteboard");
    const event = group.event
      ? { id: group.event.id, base: group.event.base, label: eventLabel(group.event.base, group.event.start) }
      : null;

    drafts.push({
      groupId: group.id,
      stock: group.source.type === "pixabay",
      label: event ? event.label : group.id.split("/")[0],
      kind: group.kind,
      takenAt,
      place: placeFor(group, i, ymd, o),
      people,
      event,
      subEvent: group.subEvent ?? null,
      things,
      text,
      title: isTitled && text.length ? text[0] : null,
      caption: o?.caption ?? group.caption,
      shotId: shotIdOf(group, i),
    });
  }
}

// ---- 2. Order chronologically and assign ids p0001… (spec §6.8.5) ------------------------

drafts.sort((a, b) => (a.takenAt < b.takenAt ? -1 : a.takenAt > b.takenAt ? 1 : a.shotId < b.shotId ? -1 : 1));

const items: Item[] = drafts.map((d, n) => {
  const id = `p${String(n + 1).padStart(4, "0")}`;
  const real = d.stock ? originalOf(d.shotId) : null;
  return {
    id,
    src: `/library/full/${id}.webp`,
    thumb: `/library/thumb/${id}.webp`,
    kind: d.kind,
    takenAt: d.takenAt,
    place: d.place,
    people: d.people,
    event: d.event,
    subEvent: d.subEvent,
    things: d.things,
    text: d.text,
    title: d.title,
    caption: d.caption,
    shotId: d.shotId,
    ...(real
      ? {
          credit:
            real.source === "ai"
              ? { source: "ai" as const, id: real.model ?? "ai", photographer: `AI-generated (${real.model})`, url: "" }
              : { source: "pixabay" as const, id: real.pixabayId, photographer: real.user, url: real.pageURL },
        }
      : {}),
  };
});
const stockCount = drafts.filter((d) => d.stock).length;
const realCount = items.filter((it) => it.credit).length;
const renderedCount = items.filter((it) => !it.credit && renderedOf(it.shotId)).length;

// ---- 3. Vocabulary (spec §8.3, plus D16 place aliases) ---------------------------------

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();

const eventBases = [...new Set(items.flatMap((it) => (it.event ? [it.event.base] : [])))].sort();
const cities = [...new Set(PLACES.map((p) => p.city))].sort();
const thingsInLibrary = CANONICAL_THINGS.filter((t) => items.some((it) => it.things.includes(t)));

/** Every event-type keyword (§6.4) → the base names whose name contains it. */
const eventTypes: Record<string, string[]> = {};
for (const keyword of Object.values(EVENT_TYPES)) {
  eventTypes[keyword] = eventBases.filter((b) => fold(b).split(" ").includes(keyword));
}

/** Upper-case tokens (≥ 3 characters, not purely digits) from every visible text line. */
const words = [
  ...new Set(
    items.flatMap((it) =>
      it.text.flatMap((line) =>
        fold(line)
          .split(" ")
          .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOPWORDS.has(w))
          .map((w) => w.toUpperCase().replace(/'/g, "")),
      ),
    ),
  ),
].sort();

/**
 * D16: a distinctive-token alias for each place, e.g. "koramangala" → Koramangala flat.
 * A token qualifies only if it names exactly one place and isn't a thing, city,
 * person, stopword, or a generic word that would steal ordinary queries.
 */
const GENERIC = new Set(["old", "new", "town", "white", "road", "valley", "lawns", "beach", "flat", "home", "park", "fc", "om"]);
const personTokens = new Set(PEOPLE.map((p) => p.toLowerCase()));
const tokenPlaces = new Map<string, string[]>();
for (const place of PLACES) {
  for (const token of new Set(fold(place.name).replace(/'s\b/g, "").replace(/'/g, "").split(" "))) {
    tokenPlaces.set(token, [...(tokenPlaces.get(token) ?? []), place.name]);
  }
}
const placeAliases: Record<string, string> = {};
for (const [token, names] of [...tokenPlaces.entries()].sort()) {
  if (names.length !== 1) continue;
  if (token.length < 3 || GENERIC.has(token) || STOPWORDS.has(token) || personTokens.has(token)) continue;
  if ((CANONICAL_THINGS as readonly string[]).includes(token)) continue;
  if (cities.some((c) => fold(c) === token)) continue;
  if (fold(names[0]) === token) continue; // a one-word place name matches itself
  placeAliases[token] = names[0];
}

const vocab: Vocabulary = {
  people: [...PEOPLE],
  places: PLACES.map((p) => ({ ...p })),
  cities,
  events: eventBases.map((base) => ({
    base,
    labels: [...new Set(items.flatMap((it) => (it.event?.base === base ? [it.event.label] : [])))],
  })),
  eventTypes,
  subEvents: [...SUB_EVENTS],
  things: [...thingsInLibrary],
  words,
  titles: [...new Set(items.flatMap((it) => (it.title ? [it.title] : [])))].sort(),
  kinds: ["photo", "screenshot", "document"],
  synonyms: { ...SYNONYMS, ...placeAliases },
};

// ---- 4. People avatars and albums (shell only: architecture §6) ----------------------------

const people = PEOPLE.map((name) => ({ name, avatar: `/people/${name.toLowerCase()}.webp` }));

const newestThumb = (ids: string[]) => items.find((it) => it.id === ids[ids.length - 1])!.thumb;
const albums: Library["albums"] = [];
for (const base of eventBases.filter((b) => /trip|wedding/i.test(b))) {
  const ids = items.filter((it) => it.event?.base === base).map((it) => it.id);
  albums.push({ id: fold(base).replace(/[^a-z0-9]+/g, "-"), title: base, cover: newestThumb(ids), itemIds: ids });
}
for (const [id, title, kind] of [["documents", "Documents", "document"], ["screenshots", "Screenshots", "screenshot"]] as const) {
  const ids = items.filter((it) => it.kind === kind).map((it) => it.id);
  albums.push({ id, title, cover: newestThumb(ids), itemIds: ids });
}

// ---- 5. Write the library ------------------------------------------------------------------

const library: Library = {
  version: realCount === stockCount && renderedCount === items.length - stockCount ? "real" : realCount === stockCount ? "real-photos" : "placeholder",
  demoToday: DEMO_TODAY,
  persona: {
    name: "Riya Sharma",
    blurb: "26, product analyst in Bengaluru. Grew up in Jaipur; college in Pune (2016–2020).",
  },
  items,
  vocab,
  people,
  albums,
};

mkdirSync("data", { recursive: true });
writeFileSync("data/library.json", JSON.stringify(library, null, 1) + "\n");
writeFileSync(
  "data/credits.json",
  JSON.stringify(
    [
      ...items.flatMap((it) => (it.credit ? [{ itemId: it.id, shotId: it.shotId, ...it.credit }] : [])),
      // The People row's portraits (one per person, architecture §11.3).
      ...PEOPLE.flatMap((name) => {
        const a = originalOf(`avatar:${name}`);
        if (!a) return [];
        const credit = a.source === "ai" ? { source: "ai", id: a.model ?? "ai", photographer: `AI-generated (${a.model})`, url: "" } : { source: "pixabay", id: a.pixabayId, photographer: a.user, url: a.pageURL };
        return [{ itemId: `avatar:${name}`, shotId: `people/${name.toLowerCase()}`, ...credit }];
      }),
    ],
    null,
    1,
  ) + "\n",
);

// ---- 6. Placeholder images (spec §6.8, placeholder mode) -------------------------------------

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if ((line + " " + word).trim().length > max) {
      if (line) lines.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function placeholderSvg(item: Item, groupKey: string): string {
  const hue = hashString(groupKey) % 360;
  if (item.kind !== "photo" || item.things.includes("whiteboard")) {
    // Documents, boards and screenshots show their own text, so the placeholder is legible.
    const lines = item.text.slice(0, 9).map((l, i) =>
      `<text x="90" y="${170 + i * 58}" font-size="${i === 0 ? 40 : 30}" font-weight="${i === 0 ? 700 : 400}" fill="#202124">${escapeXml(l.slice(0, 34))}</text>`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800">
      <rect width="800" height="800" fill="hsl(${hue},18%,78%)"/>
      <rect x="60" y="80" width="680" height="640" rx="10" fill="#fdfdfb"/>
      ${lines.join("\n")}
    </svg>`;
  }
  const label = `${item.event?.label ?? groupKey} · ${item.things.slice(0, 3).join(", ")}`;
  const lines = wrap(label, 24).map(
    (l, i, all) => `<text x="400" y="${400 + (i - (all.length - 1) / 2) * 48}" font-size="36" text-anchor="middle" fill="#ffffff">${escapeXml(l)}</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800">
    <rect width="800" height="800" fill="hsl(${hue},45%,52%)"/>
    ${lines.join("\n")}
  </svg>`;
}

async function writeImages() {
  mkdirSync("public/library/full", { recursive: true });
  mkdirSync("public/library/thumb", { recursive: true });
  mkdirSync("public/people", { recursive: true });
  const groupKeyOf = new Map(drafts.map((d, n) => [items[n].id, d.event?.id ?? d.groupId]));
  for (const item of items) {
    const real = item.credit ? originalOf(item.shotId) : null;
    const rendered = item.credit ? null : renderedOf(item.shotId);
    const source = real
      ? await sharp(real.path).rotate().toBuffer()
      : rendered
        ? await sharp(rendered).toBuffer()
        : await sharp(Buffer.from(placeholderSvg(item, groupKeyOf.get(item.id)!))).png().toBuffer();
    // Full size: long side 1,080 px, WebP quality 78 (spec §6.8.2).
    await sharp(source).resize(1080, 1080, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(`public/library/full/${item.id}.webp`);
    await writeThumb(source, `public/library/thumb/${item.id}.webp`);
  }
  for (const person of people) {
    const real = originalOf(`avatar:${person.name}`);
    if (real) {
      await sharp(real.path).rotate().resize(256, 256, { fit: "cover", position: "attention" }).webp({ quality: 75 }).toFile(`public${person.avatar}`);
      continue;
    }
    const hue = hashString(person.name) % 360;
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">
      <rect width="256" height="256" fill="hsl(${hue},40%,55%)"/>
      <text x="128" y="160" font-size="110" text-anchor="middle" fill="#ffffff">${person.name[0]}</text>
    </svg>`);
    await sharp(svg).webp({ quality: 75 }).toFile(`public${person.avatar}`);
  }
}

/** 256×256 centre crop (spec §6.8.2), quality 70, stepped down until ≤ 25 KB (spec §6.8.2, §15.3). */
async function writeThumb(source: Buffer, path: string) {
  for (let quality = 70; quality >= 40; quality -= 10) {
    const buf = await sharp(source).resize(256, 256, { fit: "cover" }).webp({ quality }).toBuffer();
    if (buf.length <= 25 * 1024 || quality === 40) {
      writeFileSync(path, buf);
      return;
    }
  }
}

// ---- 7. Cluster statistics (spec §6.8.5) -----------------------------------------------------

function stats() {
  const has = (it: Item, ...t: string[]) => t.every((x) => it.things.includes(x));
  const count = (f: (it: Item) => boolean) => items.filter(f).length;
  const rows: [string, number][] = [
    ["items", items.length],
    ["photos / documents / screenshots", -1],
    ["cakes", count((it) => has(it, "cake"))],
    ["chocolate cakes", count((it) => has(it, "cake", "chocolate"))],
    ["birthday cakes", count((it) => has(it, "cake") && !!it.event?.base.includes("birthday"))],
    ["whiteboards", count((it) => has(it, "whiteboard"))],
    ["beach sunsets", count((it) => has(it, "beach", "sunset"))],
    ["AC bills", count((it) => has(it, "ac repair"))],
    ["wedding photos", count((it) => !!it.event?.base.includes("wedding"))],
    ["Manali snow", count((it) => has(it, "snow") && it.place?.city === "Manali")],
  ];
  const kinds = ["photo", "document", "screenshot"].map((k) => count((it) => it.kind === k)).join(" / ");
  console.log(`\nLibrary: ${items[0].takenAt.slice(0, 10)} → ${items[items.length - 1].takenAt.slice(0, 10)}`);
  for (const [name, n] of rows) console.log(`  ${name.padEnd(34)} ${n < 0 ? kinds : n}`);
  console.log(`  ${"vocab: people/places/events/things/words/titles".padEnd(34)} ${vocab.people.length}/${vocab.places.length}/${vocab.events.length}/${vocab.things.length}/${vocab.words.length}/${vocab.titles.length}`);
  console.log(`  ${"place aliases (D16)".padEnd(34)} ${Object.keys(placeAliases).join(", ")}`);
}

(async () => {
  if (withImages) await writeImages();
  stats();
  console.log(`  ${"real stock photos".padEnd(34)} ${realCount}/${stockCount}${realCount === stockCount ? "" : " (the rest are placeholders)"}`);
  console.log(`  ${"rendered documents".padEnd(34)} ${renderedCount}/${items.length - stockCount}`);
  console.log(`\n✓ wrote data/library.json${withImages ? " and images" : " (images skipped)"}`);
})();
