/**
 * The photo pipeline (architecture §11.2, D21): real stock photos for Riya's
 * library, chosen by rules and checked by a vision model, then reviewed by the
 * PM before anything reaches the app.
 *
 *   npx tsx scripts/photos.ts search    Pixabay candidates for every stock group and
 *                                        avatar; AI-generated and low-quality results dropped;
 *                                        640px previews saved (Pixabay links expire)
 *   npx tsx scripts/photos.ts vision    OpenAI vision check of each candidate against its
 *                                        group: scene match, which tags are VISIBLE, faces,
 *                                        brand text. Cached in scripts/plan/vision.json
 *   npx tsx scripts/photos.ts select    assign candidates to individual shots by each shot's
 *                                        exact needs, targets first → scripts/plan/selections.json
 *   npx tsx scripts/photos.ts sheet     scripts/cache/review.html, the PM's contact sheet
 *   npx tsx scripts/photos.ts download  full-size originals for every selection (fresh links by id)
 *
 * The vision model only accepts or rejects; tags and captions stay authored
 * (architecture P6, D5). Nothing it says is written into the library.
 * Needs PIXABAY_API_KEY and OPENAI_API_KEY (read from .env, never printed).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import OpenAI from "openai";
import { GROUPS, shotIdOf, type Person, type ShotGroup } from "./plan/shots";
import type { Thing } from "../lib/engine/lexicon";

const PIXABAY = process.env.PIXABAY_API_KEY;
const VISION_MODEL = process.env.VISION_MODEL ?? "gpt-4.1-mini";
const CACHE = "scripts/cache";
const PREVIEWS = `${CACHE}/preview`;
const ORIGINALS = `${CACHE}/original`;
const CANDIDATES = `${CACHE}/candidates.json`;
const VISION = "scripts/plan/vision.json";
const SELECTIONS = "scripts/plan/selections.json";

// ---- Units of work: stock groups, plus one portrait per person ----------------------------

type Unit = {
  key: string;             // "goa-2021/sunset", "rohan-wedding-2023/haldi#dance", "avatar:Riya"
  description: string;     // what the photo must show (the group caption)
  queries: string[];
  checklist: string[];     // tags the model reports as visible or not
  need: number;            // how many shots to fill
  group?: ShotGroup;
};

const AVATARS: [Person, string, string][] = [
  ["Riya", "young indian woman portrait smiling", "a young South Asian woman in her mid-twenties"],
  ["Mom", "indian mother portrait", "a South Asian woman in her fifties"],
  ["Dad", "indian father portrait", "a South Asian man in his fifties"],
  ["Meera", "indian woman portrait", "a South Asian woman in her early thirties"],
  ["Aarav", "indian boy child portrait", "a South Asian boy aged about five"],
  ["Kabir", "young indian man portrait", "a young South Asian man"],
  ["Ananya", "young indian woman portrait", "a young South Asian woman"],
  ["Rohan", "indian man portrait smiling", "a young South Asian man"],
  ["Tanvi", "indian woman portrait traditional", "a young South Asian woman"],
  ["Neha", "indian girl portrait", "a young South Asian woman"],
  ["Arjun", "indian man portrait office", "a South Asian man around thirty"],
  ["Sana", "young woman portrait india", "a young South Asian woman"],
  ["Kavya", "indian bride portrait", "a young South Asian woman"],
];

function units(): Unit[] {
  const out: Unit[] = [];
  for (const g of GROUPS) {
    if (g.source.type !== "pixabay") continue;
    const shotThings = Array.from({ length: g.count }, (_, i) => g.shots?.[i + 1]?.things ?? g.things);
    out.push({
      key: g.shotName ? `${g.id}#${g.shotName}` : g.id,
      description: g.caption,
      queries: [g.source.query, ...g.source.alt],
      checklist: [...new Set([...shotThings.flat(), "people"])],
      need: g.count,
      group: g,
    });
  }
  for (const [name, query, who] of AVATARS) {
    out.push({ key: `avatar:${name}`, description: `A head-and-shoulders portrait of ${who}, face clearly visible.`, queries: [query, "indian portrait face"], checklist: ["portrait"], need: 1 });
  }
  return out;
}

// ---- Candidates ---------------------------------------------------------------------------

type Candidate = { id: number; query: string; tags: string; user: string; userURL: string; pageURL: string; width: number; height: number };
type CandidateFile = Record<string, Candidate[]>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback);

async function pixabay(params: Record<string, string>) {
  if (!PIXABAY) throw new Error("PIXABAY_API_KEY missing (see .env)");
  const url = new URL("https://pixabay.com/api/");
  url.search = new URLSearchParams({ key: PIXABAY, image_type: "photo", safesearch: "true", ...params }).toString();
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) {
      await sleep(15000);
      continue;
    }
    if (!res.ok) throw new Error(`Pixabay ${res.status}`);
    await sleep(700); // stay under 100 requests / minute
    return (await res.json()) as { hits: Record<string, never>[] };
  }
  throw new Error("Pixabay rate limit");
}

async function search() {
  mkdirSync(PREVIEWS, { recursive: true });
  const file = readJson<CandidateFile>(CANDIDATES, {});
  for (const u of units()) {
    if (file[u.key]?.length) continue; // resumable
    const want = Math.min(40, u.need * 4 + 6);
    const seen = new Set<number>();
    const list: Candidate[] = [];
    for (const query of u.queries) {
      if (list.length >= want) break;
      const res = await pixabay({ q: query, per_page: "40" });
      for (const h of res.hits as unknown as Record<string, string | number | boolean>[]) {
        if (list.length >= want) break;
        if (h.isAiGenerated || h.isLowQuality || seen.has(h.id as number)) continue;
        seen.add(h.id as number);
        const id = h.id as number;
        const preview = `${PREVIEWS}/${id}.jpg`;
        if (!existsSync(preview)) {
          const img = await fetch(h.webformatURL as string);
          if (!img.ok) continue;
          writeFileSync(preview, Buffer.from(await img.arrayBuffer()));
        }
        list.push({ id, query, tags: h.tags as string, user: h.user as string, userURL: `https://pixabay.com/users/${h.user_id}/`, pageURL: h.pageURL as string, width: h.imageWidth as number, height: h.imageHeight as number });
      }
    }
    file[u.key] = list;
    writeFileSync(CANDIDATES, JSON.stringify(file, null, 1));
    console.log(`${u.key.padEnd(44)} ${String(list.length).padStart(3)} candidates  (need ${u.need})`);
  }
}

// ---- Refill: more wordings, only for groups that still have gaps ------------------------------

const EXTRA: [RegExp, string[]][] = [
  [/move-(hsr|blr)/, ["cardboard boxes moving", "packing boxes home", "moving house boxes"]],
  [/\/cake|dessert/, ["chocolate cake", "chocolate cake slice", "chocolate truffle cake", "chocolate birthday cake"]],
  [/pune-.*\/(rain|street|friends)/, ["umbrella rain street", "people umbrellas rainy day", "india monsoon street", "rain umbrella friends"]],
  [/chai/, ["masala chai", "tea glass india", "cutting chai"]],
  [/rangoli/, ["rangoli", "rangoli art colors"]],
  [/card/, ["greeting card", "thank you card envelope"]],
  [/decor/, ["balloons party", "birthday balloons"]],
  [/pheras/, ["wedding mandap", "mandap decoration", "hindu wedding ritual", "indian bride groom"]],
  [/haldi/, ["haldi", "haldi ceremony", "indian wedding yellow", "turmeric ceremony", "mehndi dance"]],
  [/sangeet/, ["sangeet", "indian wedding dance", "bollywood dance", "indian wedding guests", "indian wedding night"]],
  [/manali-2022\/snow/, ["people playing snow", "friends snow", "snow fun mountains", "snowball"]],
  [/aarav-bday.*\/(cake|family)/, ["indian child birthday", "kid birthday party", "child birthday cake", "boy birthday cake candles", "indian family birthday"]],
  [/diwali.*family|riya-bday-2020\/family/, ["diwali family", "indian family festival", "indian family", "family diwali lights"]],
  [/farewell.*group|college-fest.*dance/, ["indian students group", "indian office team", "colleagues group photo", "stage dance performance", "group dance"]],
  [/bday.*(friends|group)/, ["indian friends party", "friends birthday party", "indian friends", "south asian friends celebrating"]],
];

async function refill() {
  const file = readJson<CandidateFile>(CANDIDATES, {});
  const sel = readJson<SelectionFile>(SELECTIONS, {});
  for (const u of units()) {
    if (!u.group) continue;
    const ids = Array.from({ length: u.group.count }, (_, i) => shotIdOf(u.group!, i + 1));
    const missing = ids.filter((id) => !sel[id]).length;
    if (!missing) continue;
    const extra = EXTRA.filter(([re]) => re.test(u.key)).flatMap(([, q]) => q);
    const have = new Set((file[u.key] ?? []).map((c) => c.id));
    const queried = new Set((file[u.key] ?? []).map((c) => c.query));
    const list = [...(file[u.key] ?? [])];
    let added = 0;
    for (const query of extra.filter((q) => !queried.has(q))) {
      const res = await pixabay({ q: query, per_page: "40" });
      for (const h of res.hits as unknown as Record<string, string | number | boolean>[]) {
        if (added >= 60) break;
        if (h.isAiGenerated || h.isLowQuality || have.has(h.id as number)) continue;
        have.add(h.id as number);
        const id = h.id as number;
        const preview = `${PREVIEWS}/${id}.jpg`;
        if (!existsSync(preview)) {
          const img = await fetch(h.webformatURL as string);
          if (!img.ok) continue;
          writeFileSync(preview, Buffer.from(await img.arrayBuffer()));
        }
        list.push({ id, query, tags: h.tags as string, user: h.user as string, userURL: `https://pixabay.com/users/${h.user_id}/`, pageURL: h.pageURL as string, width: h.imageWidth as number, height: h.imageHeight as number });
        added++;
      }
    }
    file[u.key] = list;
    writeFileSync(CANDIDATES, JSON.stringify(file, null, 1));
    if (added) console.log(`${u.key.padEnd(44)} +${added} candidates for ${missing} gaps`);
  }
}

// ---- Vision check -------------------------------------------------------------------------

type Verdict = {
  matchesScene: boolean;
  visible: string[];
  peopleVisible: "none" | "silhouettes" | "some";
  facesSouthAsian: "yes" | "no" | "unclear" | "n/a";
  brandOrText: boolean;
  looksAiGenerated: boolean;
  quality: number;
  reason: string;
};
type VisionFile = Record<string, Verdict>; // key: `${unit}::${id}`

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["matchesScene", "visible", "peopleVisible", "facesSouthAsian", "brandOrText", "looksAiGenerated", "quality", "reason"],
  properties: {
    matchesScene: { type: "boolean" },
    visible: { type: "array", items: { type: "string" } },
    peopleVisible: { type: "string", enum: ["none", "silhouettes", "some"] },
    facesSouthAsian: { type: "string", enum: ["yes", "no", "unclear", "n/a"] },
    brandOrText: { type: "boolean" },
    looksAiGenerated: { type: "boolean" },
    quality: { type: "integer" },
    reason: { type: "string" },
  },
} as const;

/**
 * v2: judge the MAIN SUBJECT leniently. A caption is written for search, not
 * as a photo brief; v1 judged it literally and rejected a plain beach for
 * "rocky shore" and a plate of food for "no restaurant visible". The tag-by-tag
 * checklist below stays strict, and it's what protects search (P6).
 */
function prompt(u: Unit): string {
  return [
    "You check stock photos for a photo-library prototype. The library belongs to a young woman in India; the photos should look like an ordinary person's phone photos.",
    `The shot: "${u.description}"`,
    "matchesScene: true if the photo's MAIN SUBJECT and situation fit the shot. Be lenient about context you can't verify from an image (which city or venue, whose event, the time of year); false only if the main subject is wrong.",
    `Checklist (report in "visible" only the items clearly visible): ${u.checklist.join(", ")}.`,
    "peopleVisible: none, silhouettes (unrecognisable), or some (faces or bodies recognisable).",
    "facesSouthAsian: if faces are visible, do the people plausibly look South Asian? n/a if no faces.",
    "brandOrText: true if any readable brand name, logo, watermark or text overlay is visible.",
    "looksAiGenerated: true if it looks synthetic. quality: 1–5 as a realistic, well-exposed phone-style photo.",
    "Do not name or guess the identity of any person. reason: at most 15 words.",
  ].join("\n");
}

async function vision(limitPerUnit?: number) {
  const openai = new OpenAI();
  const file = readJson<VisionFile>(VISION, {});
  const cands = readJson<CandidateFile>(CANDIDATES, {});
  const jobs: { u: Unit; c: Candidate }[] = [];
  for (const u of units()) {
    const take = limitPerUnit ?? Math.min((cands[u.key] ?? []).length, u.need * 3 + 3);
    // limitPerUnit 0 = every candidate (used after a refill)
    for (const c of (cands[u.key] ?? []).slice(0, take || undefined)) if (!file[`${u.key}::${c.id}`]) jobs.push({ u, c });
  }
  console.log(`vision: ${jobs.length} candidates to check with ${VISION_MODEL}`);
  let done = 0;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { u, c } = job;
      const image = readFileSync(`${PREVIEWS}/${c.id}.jpg`).toString("base64");
      try {
        const r = await openai.chat.completions.create({
          model: VISION_MODEL,
          temperature: 0,
          messages: [
            { role: "user", content: [{ type: "text", text: prompt(u) }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}`, detail: "low" } }] },
          ],
          response_format: { type: "json_schema", json_schema: { name: "verdict", strict: true, schema: SCHEMA } },
        });
        file[`${u.key}::${c.id}`] = JSON.parse(r.choices[0].message.content ?? "{}") as Verdict;
      } catch (e) {
        console.warn(`  ${u.key} ${c.id}: ${(e as Error).message.slice(0, 100)}`);
      }
      if (++done % 25 === 0) {
        writeFileSync(VISION, JSON.stringify(file, null, 1));
        console.log(`  ${done} checked`);
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  writeFileSync(VISION, JSON.stringify(sortKeys(file), null, 1));
  console.log(`vision: done, ${Object.keys(file).length} verdicts cached`);
}

const sortKeys = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

// ---- Assign photos to shots ----------------------------------------------------------------

/** Tags that describe context rather than something a photo must visibly show. */
const SOFT = new Set<string>(["friends", "group", "family", "home", "city", "office", "restaurant", "performance", "portrait", "dessert", "room", "terrace", "balcony", "monument", "lights", "night", "sky", "flowers", "decoration", "sand", "tree", "sea", "coffee", "crowd", "street food", "thali", "garland", "yellow", "stage lights", "gift", "cafe", "park", "palace"]);
/**
 * Tagged only where the chosen photo shows them (spec App. A: "candles where
 * visible"): not required of a shot, and dropped from its tags by build-index
 * if its photo doesn't show them. A target still requires them (its card says so).
 */
export const WHERE_VISIBLE = new Set<string>(["candles"]);
/** Close-up subjects: with nobody tagged, no faces may show (tagging rule, spec §6.2). */
const CLOSEUP = new Set<string>(["cake", "food", "chai", "sweets", "medicine", "thermometer", "card", "rangoli", "diya", "balloons", "plant", "laptop", "desk", "boxes", "mandap", "coffee", "dessert"]);

type Selection = { unit: string; pixabayId: number; user: string; userURL: string; pageURL: string; reason: string; visible: string[] };
type SelectionFile = Record<string, Selection>; // key: shotId or avatar:Name

function select() {
  const cands = readJson<CandidateFile>(CANDIDATES, {});
  const verdicts = readJson<VisionFile>(VISION, {});
  const pinned = readJson<SelectionFile>(SELECTIONS, {}); // PM swaps survive re-selection
  const used = new Set(Object.values(pinned).map((s) => s.pixabayId));
  const out: SelectionFile = { ...pinned };
  const gaps: string[] = [];

  const all = units();
  // Targets first, so the best candidates go where the audience looks hardest.
  const shots: { u: Unit; shotId: string; things: Thing[]; tagged: boolean; untaggedCloseup: boolean; isTarget: boolean }[] = [];
  for (const u of all) {
    if (!u.group) {
      shots.push({ u, shotId: u.key, things: ["portrait"], tagged: true, untaggedCloseup: false, isTarget: false });
      continue;
    }
    const g = u.group;
    for (let i = 1; i <= g.count; i++) {
      const o = g.shots?.[i];
      const things = (o?.things ?? g.things) as Thing[];
      const tagged = !!o?.people?.length || (g.peopleCount?.[0] ?? 0) > 0;
      const untaggedCloseup = !o?.people?.length && !g.people.length && things.some((t) => CLOSEUP.has(t));
      shots.push({ u, shotId: shotIdOf(g, i), things, tagged, untaggedCloseup, isTarget: g.target?.index === i });
    }
  }
  shots.sort((a, b) => Number(b.isTarget) - Number(a.isTarget));

  for (const s of shots) {
    if (out[s.shotId]) continue;
    const must = s.things.filter((t) => !SOFT.has(t) && (s.isTarget || !WHERE_VISIBLE.has(t)));
    // Own candidates first; then — only for shots with a concrete subject — any
    // other group's candidate that matched ITS scene and shows every required tag.
    const own = (cands[s.u.key] ?? []).map((c, order) => ({ c, order, v: verdicts[`${s.u.key}::${c.id}`] }));
    const borrowed = must.length
      ? all.filter((o) => o.key !== s.u.key && o.group).flatMap((o) => (cands[o.key] ?? []).map((c, order) => ({ c, order: 1000 + order, v: verdicts[`${o.key}::${c.id}`] })))
      : [];
    const eligible = [...own, ...borrowed]
      .filter(({ c, v }) => {
        if (!v || used.has(c.id)) return false;
        if (!v.matchesScene || v.brandOrText || v.looksAiGenerated || v.quality < 3) return false;
        if (!must.every((t) => v.visible.includes(t))) return false;
        if (s.tagged && v.peopleVisible !== "some") return false;
        if (s.untaggedCloseup && v.peopleVisible !== "none") return false;
        return true;
      })
      .sort((a, b) => {
        const faces = (x: Verdict) => (x.facesSouthAsian === "yes" ? 2 : x.facesSouthAsian === "n/a" ? 1 : 0);
        return (s.tagged ? faces(b.v) - faces(a.v) : 0) || b.v.quality - a.v.quality || a.order - b.order;
      });
    const pick = eligible[0];
    if (!pick) {
      gaps.push(`${s.shotId}${s.isTarget ? "  ← TARGET" : ""}  needs: ${must.join(", ") || "(scene)"}${s.tagged ? " + people" : ""}${s.untaggedCloseup ? " + no faces" : ""}`);
      continue;
    }
    used.add(pick.c.id);
    out[s.shotId] = { unit: s.u.key, pixabayId: pick.c.id, user: pick.c.user, userURL: pick.c.userURL, pageURL: pick.c.pageURL, reason: pick.v.reason, visible: pick.v.visible };
  }
  writeFileSync(SELECTIONS, JSON.stringify(sortKeys(out), null, 1) + "\n");
  console.log(`select: ${Object.keys(out).length}/${shots.length} shots filled, ${gaps.length} gaps`);
  if (gaps.length) console.log(`gaps (vision-check more candidates, add queries, or decide with the PM):\n  ${gaps.join("\n  ")}`);
}

// ---- The PM's contact sheet --------------------------------------------------------------------

function sheet() {
  const sel = readJson<SelectionFile>(SELECTIONS, {});
  const verdicts = readJson<VisionFile>(VISION, {});
  const targets = GROUPS.filter((g) => g.target).map((g) => ({ shotId: shotIdOf(g, g.target!.index), task: g.target!.taskId, caption: g.shots?.[g.target!.index]?.caption ?? g.caption }));
  const tile = (shotId: string, big = false) => {
    const s = sel[shotId];
    if (!s) return `<figure class="gap ${big ? "big" : ""}"><div>GAP</div><figcaption>${shotId}</figcaption></figure>`;
    const v = verdicts[`${s.unit}::${s.pixabayId}`];
    return `<figure class="${big ? "big" : ""}"><a href="${s.pageURL}" target="_blank"><img src="preview/${s.pixabayId}.jpg" loading="lazy"></a><figcaption><b>${shotId}</b><br>#${s.pixabayId} · ${s.user}<br><i>${v?.reason ?? ""}</i></figcaption></figure>`;
  };
  let html = `<!doctype html><meta charset="utf-8"><title>Contact sheet — Riya's library</title><style>
    body{font:14px system-ui;margin:24px;color:#222} h2{margin-top:32px} .grid{display:flex;flex-wrap:wrap;gap:12px}
    figure{margin:0;width:200px} figure.big{width:420px} img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:6px;background:#eee}
    figcaption{font-size:12px;color:#555;margin-top:4px} .gap div{aspect-ratio:1;display:grid;place-items:center;background:#fde;border-radius:6px;font-weight:700}
    .note{background:#f4f6fb;padding:12px 16px;border-radius:8px}</style>
    <h1>Contact sheet — Riya's library</h1>
    <p class="note">Review the <b>targets</b> first: each must match its memory card. For any photo you don't like, note its shot id and I'll swap it. Click a photo to open it on Pixabay.</p>
    <h2>Targets (what testers see in the memory moment)</h2><div class="grid">`;
  for (const t of targets) html += tile(t.shotId, true).replace("<figcaption>", `<figcaption>${t.task} — ${t.caption}<br>`);
  html += `</div>`;
  for (const u of units()) {
    const ids = u.group ? Array.from({ length: u.group.count }, (_, i) => shotIdOf(u.group!, i + 1)) : [u.key];
    html += `<h2>${u.key} <small>— ${u.description}</small></h2><div class="grid">${ids.map((id) => tile(id)).join("")}</div>`;
  }
  writeFileSync(`${CACHE}/review.html`, html);
  console.log(`sheet: open ${CACHE}/review.html`);
}

// ---- Originals ---------------------------------------------------------------------------------

async function download() {
  mkdirSync(ORIGINALS, { recursive: true });
  const sel = readJson<SelectionFile>(SELECTIONS, {});
  for (const s of Object.values(sel)) {
    const path = `${ORIGINALS}/${s.pixabayId}.jpg`;
    if (existsSync(path)) continue;
    const res = await pixabay({ id: String(s.pixabayId) });
    const hit = res.hits[0] as unknown as { largeImageURL: string } | undefined;
    if (!hit) {
      console.warn(`  #${s.pixabayId} no longer on Pixabay`);
      continue;
    }
    const img = await fetch(hit.largeImageURL);
    writeFileSync(path, Buffer.from(await img.arrayBuffer()));
  }
  console.log(`download: ${Object.keys(sel).length} originals in ${ORIGINALS}`);
}

// ---- CLI ------------------------------------------------------------------------------------------

const [cmd, arg] = process.argv.slice(2);
const run: Record<string, () => unknown> = {
  search,
  refill,
  vision: () => vision(arg ? Number(arg) : undefined),
  select,
  sheet,
  download,
};
if (!run[cmd]) {
  console.error("usage: npx tsx scripts/photos.ts search | refill | vision [perUnit|0=all] | select | sheet | download");
  process.exit(1);
}
Promise.resolve(run[cmd]()).catch((e) => {
  console.error(e);
  process.exit(1);
});
