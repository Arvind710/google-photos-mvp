import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { classic } from "./classic";

/**
 * Eval E4 (P4): Pinpoint in the Search tab, against spec §16.4 acceptance
 * criteria 1–10 (15 as amended by D26/D31), edgecase D13/§8, and evals §7.4.
 */
const library = JSON.parse(readFileSync("data/library.json", "utf8")) as { items: { id: string; shotId: string }[] };
const tasks = JSON.parse(readFileSync("data/tasks.json", "utf8")) as { id: string; targetShotId: string }[];
const targetId = (task: string) => library.items.find((it) => it.shotId === tasks.find((t) => t.id === task)!.targetShotId)!.id;

async function open(page: Page, url = "/search?v=pinpoint") {
  await page.goto(classic(url));
  await page.waitForLoadState("networkidle"); // type only once React owns the input
}
const input = (page: Page) => page.getByTestId("search-input");
const status = (page: Page) => page.getByTestId("status-main");
const chips = (page: Page) => page.getByTestId("token-input").locator("[data-chip]");

test.describe("E4 · Pinpoint", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("criteria 1–2: 'cake' is too broad, hints carry counts, a hint makes it fit — with no check row after it", async ({ page }) => {
    await open(page);
    await input(page).pressSequentially("cake ");
    await expect(chips(page)).toHaveText(["cake"]);
    await expect(status(page)).toHaveText("43 photos match · too many for one screen");
    const hints = page.locator("[data-hint]");
    expect(await hints.count()).toBeGreaterThanOrEqual(2);
    expect(await hints.count()).toBeLessThanOrEqual(4);
    for (const h of await hints.allTextContents()) expect(h).toMatch(/ · \d+$/);
    await page.locator("[data-hint=\"Aarav's birthday\"]").click();
    await expect(chips(page)).toHaveText(["cake", "Aarav's birthday"]);
    await expect(status(page)).toHaveText("15 photos match · fits on one screen");
    await expect(page.getByTestId("pinpoint-panel")).toHaveAttribute("data-state", "FITS");
    await expect(page.getByTestId("check-row")).toHaveCount(0);
  });

  test("criteria 3–4: 'goa sunset 2022' → Rescue names 2022 → maybe → the target is on the first screen", async ({ page }) => {
    await open(page);
    await input(page).fill("goa sunset 2022");
    await expect(status(page)).toHaveText("No photos match all of these");
    await expect(page.getByTestId("rescue-lead")).toHaveText("Without “2022”, there are 6 photos — all from Dec 2021.");
    await page.getByRole("button", { name: "Make “2022” a maybe" }).click();
    const year = page.locator('[data-chip="when:y2022"]');
    await expect(year).toHaveAttribute("data-certainty", "maybe");
    await expect(year).toHaveText("~2022");
    await page.getByTestId("show-button").click();
    await expect(page.getByTestId("results-page")).toBeVisible();
    await expect(page.locator(`[data-section="best"] [data-item="${targetId("T2")}"]`)).toBeInViewport({ ratio: 0.5 });
  });

  test("criterion 5: 'rohan wedding sangeet dance' offers Haldi; tapping it finds the Haldi dances", async ({ page }) => {
    await open(page);
    await input(page).fill("rohan wedding sangeet dance");
    await expect(page.getByTestId("check-row")).toContainText("Not sure about “Sangeet”? Also:");
    await page.locator('[data-sibling="Haldi"]').click();
    await expect(status(page)).toHaveText("4 photos match · fits on one screen");
    await expect(chips(page)).toHaveText(["Rohan's wedding", "Haldi", "dance"]);
  });

  test("the chip bar's input never autocorrects or zooms, as in today's search (edgecase §10, evals §7.5)", async ({ page }) => {
    await open(page);
    const el = input(page);
    for (const [attr, value] of [["autocorrect", "off"], ["autocapitalize", "off"], ["spellcheck", "false"], ["enterkeyhint", "search"]]) {
      await expect(el).toHaveAttribute(attr, value);
    }
    expect(await el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
  });

  test("a tap right after typing lands, even when the chips wrap onto more lines (P6 fix)", async ({ page }) => {
    await open(page);
    await input(page).fill("rohan wedding sangeet dance "); // committed: three chips, the caret on its own line
    await page.locator('[data-sibling="Haldi"]').click();
    await expect(status(page)).toHaveText("4 photos match · fits on one screen");
    await page.getByRole("button", { name: "Clear" }).click();
    await input(page).fill("goa sunset 2022 ");
    await page.locator('[data-rescue="maybe"]').click();
    await expect(chips(page).last()).toHaveAttribute("data-certainty", "maybe");
    await page.getByTestId("show-button").click();
    await expect(page.getByTestId("results")).toBeVisible();
  });

  test("criterion 6: Maybe from the chip's popover — dashed, '~', aria-label ends ', maybe'", async ({ page }) => {
    await open(page);
    await input(page).fill("goa ");
    await chips(page).first().click();
    await page.getByTestId("chip-popover").getByRole("menuitemradio", { name: "Maybe (around)" }).click();
    const chip = chips(page).first();
    await expect(chip).toHaveText("~Goa");
    await expect(chip).toHaveAttribute("aria-label", /, maybe$/);
    expect(await chip.evaluate((el) => getComputedStyle(el).borderStyle)).toBe("dashed");
  });

  test("criterion 7: 'whiteboard' → More details → Words lists “ROADMAP 2024” · 1, and + adds it", async ({ page }) => {
    await open(page);
    await input(page).fill("whiteboard ");
    await page.getByTestId("more-details").click();
    const sheet = page.getByTestId("more-sheet");
    await sheet.getByRole("tab", { name: "Text in photo" }).click();
    const row = sheet.locator('[data-row="“ROADMAP 2024”"]');
    await expect(row).toContainText("1 photo");
    await row.getByRole("button", { name: "Add “ROADMAP 2024”", exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(status(page)).toHaveText("1 photo matches · fits on one screen");
  });

  test("criterion 8: Enter shows results while still too broad; no hint required", async ({ page }) => {
    await open(page);
    await input(page).fill("cake");
    await input(page).press("Enter");
    await expect(page).toHaveURL(/q=cake/);
    await expect(page.getByTestId("pinpoint-refine")).toHaveAttribute("data-state", "TOO_BROAD");
    await expect(page.locator('[data-section="recent"] [data-item]')).toHaveCount(43);
  });

  test("criterion 10: the same words give identical results and order in both versions", async ({ page }) => {
    const ids = async () => page.locator("[data-section] [data-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-item")));
    for (const q of ["cake", "goa beach", "rohan wedding dance", "maybe 2021 goa"]) {
      await open(page, `/search?q=${encodeURIComponent(q)}`);
      await expect(page.locator("[data-section] [data-item]").first()).toBeVisible();
      const today = await ids();
      await open(page, `/search?v=pinpoint&q=${encodeURIComponent(q)}`);
      await expect(page.getByTestId("pinpoint-refine")).toBeVisible();
      const pinpointIds = await ids();
      // Pinpoint's one grid (D31) drops the repeat under Recent; the ranked order must match exactly.
      expect(pinpointIds.slice(0, 7)).toEqual(today.slice(0, 7));
      expect(new Set(pinpointIds)).toEqual(new Set(today));
    }
  });

  test("a reload on Pinpoint's results stays in Pinpoint (the flags live in the URL)", async ({ page }) => {
    await open(page, "/search?v=pinpoint&explore=1");
    await input(page).fill("cake");
    await input(page).press("Enter");
    // Pinpoint is the default, so the URL carries only the other flags; Today's search carries v=today.
    await expect(page).toHaveURL(/q=cake.*explore=1/);
    await expect(page).not.toHaveURL(/v=today/);
    await page.reload();
    await expect(page.getByTestId("results-page")).toHaveAttribute("data-version", "pinpoint");
    await expect(page.getByTestId("explore-bar")).toBeVisible();
    await page.getByRole("radio", { name: "Today's search" }).click();
    await expect(page).toHaveURL(/v=today/);
    await page.reload();
    await expect(page.getByTestId("query-chip")).toHaveText("cake");
  });

  test("D13: 'rohan ' is a person until 'wedding' arrives, then one event chip", async ({ page }) => {
    await open(page);
    await input(page).pressSequentially("rohan ");
    await expect(chips(page)).toHaveText(["Rohan"]);
    await input(page).pressSequentially("wedding ");
    await expect(chips(page)).toHaveText(["Rohan's wedding"]);
  });

  test("a word that finds nothing stays as text and is named (D14)", async ({ page }) => {
    await open(page);
    await input(page).pressSequentially("the photo rohan sent me ");
    await expect(chips(page)).toHaveText(["Rohan"]);
    await expect(page.getByTestId("status-line")).toContainText("Not found in any photo: sent");
  });

  test("Backspace selects, then removes; Undo brings the detail back", async ({ page }) => {
    await open(page);
    await input(page).fill("goa sunset ");
    await input(page).press("Backspace");
    await expect(chips(page).last()).toHaveAttribute("aria-pressed", "true");
    await input(page).press("Backspace");
    await expect(chips(page)).toHaveText(["Goa"]);
    await page.getByTestId("undo-snackbar").getByRole("button", { name: "Undo" }).click();
    await expect(chips(page)).toHaveText(["Goa", "sunset"]);
  });

  test("the reveal: Today's no-results screen becomes Pinpoint's Rescue for the same words", async ({ page }) => {
    await open(page, "/search?q=goa%20sunset%202022&explore=1");
    await expect(page.getByTestId("no-results")).toBeVisible();
    await page.getByRole("radio", { name: "Pinpoint" }).click();
    await expect(page.getByTestId("rescue-lead")).toContainText("all from Dec 2021");
    await expect(chips(page)).toHaveText(["Goa", "sunset", "2022"]);
    await page.getByRole("radio", { name: "Today's search" }).click();
    await expect(page.getByTestId("no-results")).toBeVisible();
  });

  test("Under the hood shows the state, hint scores and both compiled searches", async ({ page }) => {
    await open(page, "/search?v=pinpoint&explore=1");
    await input(page).fill("goa sunset maybe 2022");
    await page.getByTestId("hood-button").click();
    const hood = page.getByTestId("under-the-hood");
    await expect(hood.getByTestId("hood-state")).toHaveText("FITS");
    await expect(hood.getByTestId("hood-parser")).toContainText("Local parser");
    await expect(hood.getByTestId("hood-ask")).toHaveText("Sunset photos in Goa, maybe around 2022.");
    await expect(hood.getByTestId("hood-regular")).toHaveText("goa sunset");
  });

  test("Ask mode: the chips live in the bottom pill and the panel floats above it", async ({ page }) => {
    await open(page, "/search?v=pinpoint&ask=1");
    await expect(page.getByTestId("search-sheet")).toHaveAttribute("data-mode", "ask");
    await input(page).fill("cake ");
    await expect(status(page)).toHaveText("43 photos match · too many for one screen");
    const pill = await page.getByTestId("token-input").boundingBox();
    const panel = await page.getByTestId("pinpoint-panel").boundingBox();
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(pill!.y);
  });

  for (const [fault, text] of [["engine", "hawa mahal"], ["hints", "cake"], ["rescue", "goa sunset 2022"]] as const) {
    test(`error injection (evals §7.4): a '${fault}' fault leaves plain search working, one warning, no error`, async ({ page }) => {
      test.skip(!!process.env.EVAL_BASE_URL, "faults are never honoured on the production deployment");
      await page.addInitScript((f) => (window.__PINPOINT_FAULT__ = f), fault);
      const errors: string[] = [];
      const warnings: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => (m.type() === "error" ? errors : m.type() === "warning" ? warnings : []).push(m.text()));
      await open(page);
      await input(page).fill(text);
      await expect(page.getByTestId("token-input")).toHaveCount(0);
      await expect(page.getByTestId("pinpoint-panel")).toHaveCount(0);
      await input(page).press("Enter");
      await expect(page.getByTestId("results-page")).toBeVisible();
      expect(errors).toEqual([]);
      expect(warnings.filter((w) => w.includes("[pinpoint]"))).toHaveLength(1);
    });
  }
});

/**
 * D26 in the browser, inside the 402×874 phone frame: after each task's
 * Pinpoint path the target is on the first screen, and the measured layout
 * matches the model validate-tasks uses (lib/results.ts LAYOUT).
 */
test.describe("E4 · first screen (D26, D31)", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  const onFirstScreen = async (page: Page, id: string) =>
    page.evaluate((id) => {
      const frame = document.querySelector(".device-frame")!.getBoundingClientRect();
      const tile = document.querySelector(`[data-section] [data-item="${id}"]`)?.getBoundingClientRect();
      if (!tile) return false;
      const visible = Math.min(tile.bottom, frame.bottom) - Math.max(tile.top, frame.top);
      return visible >= tile.height / 2;
    }, id);
  const bestTop = (page: Page) =>
    page.evaluate(() => document.querySelector('[data-section="best"] [data-item]')!.getBoundingClientRect().top - document.querySelector(".device-frame")!.getBoundingClientRect().top);

  test("Today's layout is exactly the model's", async ({ page }) => {
    await open(page, "/search?q=cake");
    expect(await bestTop(page)).toBe(223);
    expect(await onFirstScreen(page, targetId("T1"))).toBe(false);
  });

  const paths: [string, string, (p: Page) => Promise<void>][] = [
    ["T1", "cake ", (p) => p.locator("[data-hint=\"Aarav's birthday\"]").click()],
    ["T2", "goa sunset 2022", (p) => p.locator('[data-rescue="maybe"]').click()],
    ["T3", "ac repair bill march", (p) => p.locator('[data-sibling="Feb"]').click()],
    ["T4", "whiteboard ", async (p) => {
      await p.getByTestId("more-details").click();
      await p.getByRole("tab", { name: "Text in photo" }).click();
      await p.locator('[data-row="“ROADMAP 2024”"]').getByRole("button", { name: "Add “ROADMAP 2024”", exact: true }).click();
    }],
    ["T5", "rohan wedding sangeet dance", (p) => p.locator('[data-sibling="Haldi"]').click()],
    ["T6", "manali snow december 2022", (p) => p.locator('[data-rescue="maybe"]').click()],
  ];
  for (const [task, text, act] of paths) {
    test(`${task}: the Pinpoint path puts the target on the first screen`, async ({ page }) => {
      await open(page);
      await input(page).fill(text);
      await act(page);
      await page.getByTestId("show-button").click();
      await expect(page.getByTestId("results-page")).toBeVisible();
      await expect(page.locator(`[data-item="${targetId(task)}"]`).first()).toBeVisible();
      expect(await bestTop(page)).toBeLessThanOrEqual(349);
      expect(await onFirstScreen(page, targetId(task))).toBe(true);
    });
  }
});
