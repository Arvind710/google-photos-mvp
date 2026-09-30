/**
 * render-docs — draws every document, whiteboard and screenshot in the library
 * (spec App. B, §6.8.3) from its own text lines, with Playwright.
 *
 *   data/library.json (text) + scripts/plan/shots.ts (template) → scripts/cache/render/<shot>.png
 *
 * build-index then turns each PNG into the item's full-size and thumbnail WebP.
 * - Bills, prescriptions, notebooks, lists and whiteboards are "photographed":
 *   paper on a table (or a board on a wall), rotated by a seeded −2°…+2°, with
 *   a soft shadow and light noise.
 * - Screenshots are flat 1080×2340 phone screens, no device frame.
 * - Every one carries "Sample document — made for a prototype" (spec §6.7).
 * All businesses are fictional (App. B). Deterministic: the same text and seed
 * give the same image. Fonts come from Google Fonts at render time only; the
 * app never loads them.
 *
 * Usage: npx tsx scripts/render-docs.ts   (then: npm run library -- --with-photos)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { GROUPS, shotIdOf } from "./plan/shots";
import { hashString, seededRandom } from "../lib/seeded";
import type { Item, Library } from "../lib/engine/types";

export const RENDER_DIR = "scripts/cache/render";
export const renderPath = (shotId: string) => `${RENDER_DIR}/${shotId.replace(/\//g, "__")}.png`;

const FOOTER = "Sample document — made for a prototype";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=Permanent+Marker&family=Roboto:wght@400;500;700&family=Roboto+Mono:wght@400;600&display=block" rel="stylesheet">`;

/** "Label — ₹120" → a row with the amount right-aligned. */
function lineRow(line: string, mono = false): string {
  const m = /^(.*) — (₹[\d,]+)$/.exec(line);
  const cls = /^Total/.test(line) ? "row total" : "row";
  if (m) return `<div class="${cls}"><span>${esc(m[1])}</span><span>${esc(m[2])}</span></div>`;
  return `<div class="${mono ? "row" : "meta"}">${esc(line)}</div>`;
}

const noise = `<svg class="noise" xmlns="http://www.w3.org/2000/svg"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="0.10"/></svg>`;

function photographed(inner: string, { w, h, ground, tilt }: { w: number; h: number; ground: string; tilt: number }): string {
  return `<div class="ground" style="width:${w}px;height:${h}px;background:${ground}">
    ${noise}
    <div class="sheet-wrap" style="transform:rotate(${tilt.toFixed(2)}deg)">${inner}</div>
  </div>`;
}

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  body { margin: 0; }
  .ground { position: relative; display: grid; place-items: center; overflow: hidden; }
  .noise { position: absolute; inset: 0; width: 100%; height: 100%; }
  .sheet-wrap { position: relative; }
  .footer { position: absolute; left: 0; right: 0; bottom: 28px; text-align: center; font: 400 22px Roboto, sans-serif; color: #8a8f94; }
`;

// ---- Templates ------------------------------------------------------------------------------------

function bill(item: Item, tilt: number, kind: string): string {
  const [head, ...rest] = item.text;
  const isRx = kind.startsWith("prescription");
  const receipt = kind === "bill_freshmart" || kind === "bill_restaurant" || kind === "bill_sharma" || kind === "bill_phonehub";
  const body = rest.map((l) => lineRow(l, receipt)).join("");
  const accent = isRx ? "#1d6f6a" : kind === "bill_citypower" ? "#b3541e" : kind === "bill_coolair" ? "#1f5fa8" : "#333";
  const sheet = `<div class="paper ${receipt ? "receipt" : ""}">
    <div class="head" style="color:${accent};border-color:${accent}">${esc(head)}${isRx ? `<div class="rx">℞</div>` : ""}</div>
    <div class="body">${body}</div>
    <div class="footer">${FOOTER}</div>
  </div>`;
  const css = `
    .paper { position: relative; width: ${receipt ? 640 : 860}px; min-height: ${receipt ? 1040 : 1220}px; background: #fdfcf8; padding: 70px 64px 110px;
      box-shadow: 0 30px 60px rgba(0,0,0,.28), 0 4px 10px rgba(0,0,0,.18); font: 400 34px Roboto, sans-serif; color: #26292c; }
    .paper.receipt { font-family: "Roboto Mono", monospace; font-size: 30px; }
    .head { font-weight: 700; font-size: 50px; line-height: 1.2; padding-bottom: 26px; margin-bottom: 30px; border-bottom: 4px solid; position: relative; }
    .receipt .head { text-align: center; border-bottom-style: dashed; font-size: 44px; }
    .rx { position: absolute; right: 0; top: 0; font-size: 60px; opacity: .8; }
    .meta { line-height: 1.6; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; gap: 30px; line-height: 1.5; margin: 10px 0; }
    .total { font-weight: 700; border-top: 3px solid #26292c; padding-top: 16px; margin-top: 26px; }`;
  return page(photographed(sheet, { w: 1080, h: 1440, ground: "linear-gradient(135deg,#8c6e52,#6f543d)", tilt }), css);
}

function handwritten(item: Item, tilt: number, notebook: boolean): string {
  const [head, ...rest] = item.text;
  const sheet = `<div class="paper">
    <div class="margin"></div>
    <div class="head">${esc(head)}</div>
    ${rest.map((l) => `<div class="line">${notebook ? "" : "– "}${esc(l)}</div>`).join("")}
    <div class="footer">${FOOTER}</div>
  </div>`;
  const css = `
    .paper { position: relative; width: 860px; height: 1200px; padding: 110px 70px 0 130px; font: 400 50px Kalam, cursive; color: #1d3f8f;
      background: #fffef6 repeating-linear-gradient(to bottom, transparent 0 79px, #a9c3e8 79px 81px); background-position: 0 38px;
      box-shadow: 0 30px 60px rgba(0,0,0,.28), 0 4px 10px rgba(0,0,0,.16); }
    .margin { position: absolute; top: 0; bottom: 0; left: 104px; width: 3px; background: #e59a9a; }
    .head { font-weight: 700; line-height: 80px; text-decoration: underline; }
    .line { line-height: 80px; }`;
  return page(photographed(sheet, { w: 1080, h: 1440, ground: notebook ? "linear-gradient(135deg,#5b6b78,#44515c)" : "linear-gradient(135deg,#b9a88f,#9c8a70)", tilt }), css);
}

function whiteboard(item: Item, tilt: number, rand: () => number): string {
  const [title, ...rest] = item.text;
  const colours = ["#ffe066", "#ffb3c7", "#a5e3a0", "#9fd3ff"];
  const notes = 2 + Math.floor(rand() * 3);
  const stickies = Array.from({ length: notes }, (_, i) => {
    const text = rest[rest.length - 1 - i] ?? "";
    return `<div class="sticky" style="background:${colours[i % 4]};right:${50 + i * 170}px;bottom:${90 + (i % 2) * 40}px;transform:rotate(${(rand() * 8 - 4).toFixed(1)}deg)">${esc(text.split(" ").slice(0, 3).join(" "))}</div>`;
  }).join("");
  const board = `<div class="board">
    <div class="title">${esc(title)}</div>
    ${rest.slice(0, 6).map((l) => `<div class="bullet">• ${esc(l)}</div>`).join("")}
    ${stickies}
    <div class="footer">${FOOTER}</div>
  </div>`;
  const css = `
    .board { position: relative; width: 1300px; height: 900px; padding: 60px 80px; background: #f6f7f4; border: 22px solid #b8bcc0; border-radius: 10px;
      box-shadow: 0 30px 60px rgba(0,0,0,.25); font-family: "Permanent Marker", cursive; color: #1e3a8a; }
    .title { font-size: 96px; color: #b91c1c; margin-bottom: 30px; letter-spacing: 2px; }
    .bullet { font-size: 46px; line-height: 1.5; }
    .sticky { position: absolute; width: 150px; height: 150px; padding: 14px; font-size: 26px; color: #333; box-shadow: 0 6px 10px rgba(0,0,0,.18); }
    .footer { bottom: 14px; font-size: 20px; }`;
  return page(photographed(board, { w: 1440, h: 1080, ground: "linear-gradient(180deg,#d9d6cf,#c9c5bc)", tilt }), css);
}

function screenshot(item: Item, kind: string): string {
  const t = item.text;
  const bar = `<div class="status"><span>9:41</span><span>●●● ▮</span></div>`;
  let body = "";
  let css = "";
  if (kind === "ss_payquick") {
    body = `<div class="app">${esc(t[0])}</div><div class="center">
      <div class="tick">✓</div><div class="ok">${esc(t[1])}</div><div class="amt">${esc(t[2])}</div>
      <div class="to">${esc(t[3])}</div><div class="date">${esc(t[4])}</div></div>`;
    css = `.app{background:#5b3fd6;color:#fff;font:600 56px Roboto;padding:40px 60px}
      .center{text-align:center;padding-top:260px;font-family:Roboto}.tick{width:220px;height:220px;border-radius:50%;background:#1a9e55;color:#fff;font-size:140px;line-height:220px;margin:0 auto 60px}
      .ok{font-size:64px;font-weight:500}.amt{font-size:150px;font-weight:700;margin:40px 0}.to{font-size:52px;color:#444}.date{font-size:44px;color:#777;margin-top:24px}`;
  } else if (kind === "ss_chatbox") {
    body = `<div class="app">${esc(t[0])}</div><div class="chat">${t
      .slice(1)
      .map((m, i) => `<div class="msg ${i % 2 ? "me" : ""}">${esc(m)}</div>`)
      .join("")}</div>`;
    css = `.app{background:#0f766e;color:#fff;font:600 54px Roboto;padding:40px 60px}.chat{display:flex;flex-direction:column;gap:30px;padding:60px 50px;font:400 50px Roboto}
      .msg{align-self:flex-start;background:#fff;padding:26px 36px;border-radius:40px;max-width:760px;box-shadow:0 2px 3px rgba(0,0,0,.1)}.msg.me{align-self:flex-end;background:#d7f7d0}`;
  } else if (kind === "ss_ticket") {
    body = `<div class="app">${esc(t[0])}</div><div class="card"><div class="kind">${esc(t[1])}</div><div class="route">${esc(t[2])}</div>
      ${t.slice(3).map((l) => `<div class="line">${esc(l)}</div>`).join("")}<div class="barcode"></div></div>`;
    css = `.app{background:#c2410c;color:#fff;font:700 60px Roboto;padding:40px 60px}.card{margin:80px 60px;background:#fff;border-radius:40px;padding:70px;font-family:Roboto;box-shadow:0 8px 24px rgba(0,0,0,.12)}
      .kind{font-size:44px;color:#777}.route{font-size:120px;font-weight:700;margin:30px 0 50px}.line{font-size:50px;line-height:1.6}
      .barcode{height:180px;margin-top:70px;background:repeating-linear-gradient(90deg,#111 0 6px,transparent 6px 12px,#111 12px 15px,transparent 15px 24px)}`;
  } else {
    body = `<div class="app">${esc(t[0])}</div><div class="w"><div class="city">${esc(t[1])}</div><div class="temp">${esc(t[2])}</div><div class="cond">${esc(t[3] ?? "")}</div></div>`;
    css = `body .screen{background:linear-gradient(180deg,#3b6fb6,#9cc3ea)!important}.app{color:#fff;font:600 54px Roboto;padding:40px 60px}.w{text-align:center;color:#fff;font-family:Roboto;padding-top:300px}
      .city{font-size:80px}.temp{font-size:300px;font-weight:300;line-height:1.1}.cond{font-size:70px}`;
  }
  return page(`<div class="screen">${bar}${body}<div class="footer">${FOOTER}</div></div>`, `
    .screen { position: relative; width: 1080px; height: 2340px; background: #f3f4f6; }
    .status { display: flex; justify-content: space-between; padding: 40px 70px 20px; font: 600 44px Roboto; color: #111; }
    ${css}`);
}

const page = (body: string, css: string) => `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${BASE_CSS}${css}</style></head><body>${body}</body></html>`;

// ---- Run ------------------------------------------------------------------------------------

async function main() {
  const lib = JSON.parse(readFileSync("data/library.json", "utf8")) as Library;
  const template = new Map<string, string>();
  for (const g of GROUPS) if (g.source.type === "render") for (let i = 1; i <= g.count; i++) template.set(shotIdOf(g, i), g.source.template);
  const todo = lib.items.filter((it) => template.has(it.shotId));

  mkdirSync(RENDER_DIR, { recursive: true });
  const browser = await chromium.launch();
  const page_ = await browser.newPage({ deviceScaleFactor: 1 });
  for (const item of todo) {
    const kind = template.get(item.shotId)!;
    const rand = seededRandom(hashString(item.shotId));
    const tilt = rand() * 4 - 2; // −2° … +2°, seeded by the shot (spec §6.8.3)
    const html = kind.startsWith("ss_")
      ? screenshot(item, kind)
      : kind === "whiteboard"
        ? whiteboard(item, tilt, rand)
        : kind === "notebook" || kind === "list"
          ? handwritten(item, tilt, kind === "notebook")
          : bill(item, tilt, kind);
    const [w, h] = kind.startsWith("ss_") ? [1080, 2340] : kind === "whiteboard" ? [1440, 1080] : [1080, 1440];
    await page_.setViewportSize({ width: w, height: h });
    await page_.setContent(html, { waitUntil: "networkidle" });
    await page_.evaluate(() => document.fonts.ready);
    await page_.screenshot({ path: renderPath(item.shotId), clip: { x: 0, y: 0, width: w, height: h } });
  }
  await browser.close();
  console.log(`✓ render-docs: ${todo.length} documents, boards and screenshots → ${RENDER_DIR}/`);
}

if (process.argv[1]?.endsWith("render-docs.ts")) main();
