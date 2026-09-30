import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * The executive walkthrough as a test (evals §7.2): every beat of
 * Docs/walkthrough.md with its exact on-screen text. Run it against production
 * before every showing (`npm run walkthrough`), in India and California time
 * (evals §7.5: the same dates and numbers for a viewer anywhere).
 */
const library = JSON.parse(readFileSync("data/library.json", "utf8")) as { items: { id: string; shotId: string }[] };
const tasks = JSON.parse(readFileSync("data/tasks.json", "utf8")) as { id: string; targetShotId: string }[];
const targetId = (task: string) => library.items.find((it) => it.shotId === tasks.find((t) => t.id === task)!.targetShotId)!.id;

const input = (page: Page) => page.getByTestId("search-input");
const status = (page: Page) => page.getByTestId("status-main");
const chips = (page: Page) => page.getByTestId("token-input").first().locator("[data-chip]");
/** At least half the tile inside the visible screen (the frame on a desktop, the window on a phone). */
const onScreen = async (page: Page, id: string) =>
  page.evaluate((item) => {
    const el = document.querySelector(`[data-testid="results"] [data-item="${item}"]`);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const frame = document.querySelector(".device-viewport")!.getBoundingClientRect();
    const bottom = Math.min(frame.bottom, window.innerHeight);
    return Math.min(r.bottom, bottom) - Math.max(r.top, Math.max(frame.top, 0)) >= r.height / 2;
  }, id);

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
}

async function type(page: Page, text: string) {
  const clear = page.getByRole("button", { name: "Clear" });
  if (await clear.count()) await clear.first().click();
  await input(page).fill(text);
}

for (const timezoneId of ["Asia/Kolkata", "America/Los_Angeles"]) {
  test.describe(`walkthrough · ${timezoneId}`, () => {
    // Each project's own device (iPhone 13, iPhone SE, Pixel 7, desktop frame): the demo must hold on all of them.
    test.use({ timezoneId });

    test("beats 1–2: today's search fails; the same words in Pinpoint are rescued in one tap", async ({ page }) => {
      // Pinpoint is on by default (PM, P7): the demo opens Today's search on purpose for beat 1.
      await open(page, "/search?explore=1&v=today");
      await type(page, "goa sunset 2022");
      await input(page).press("Enter");
      // The app opens in Ask Photos (PM, P7): Ask's honest no-results sentence.
      await expect(page.getByTestId("ask-summary")).toHaveText("I couldn't find any photos with sunsets in Goa from 2022. Try describing it differently.");
      await page.getByRole("radio", { name: "Pinpoint" }).click();
      await expect(chips(page)).toHaveText(["Goa", "sunset", "2022"]);
      await expect(status(page)).toHaveText("No photos match all of these");
      await expect(page.getByTestId("rescue-lead")).toHaveText("Without “2022”, there are 6 photos — all from Dec 2021.");
      await page.getByRole("button", { name: "Make “2022” a maybe" }).click();
      await expect(chips(page).last()).toHaveText("~2022");
      await expect(page.getByTestId("results")).toBeVisible();
      expect(await onScreen(page, targetId("T2"))).toBe(true);
    });

    test("beat 2 by the settings path: the Labs switch, and the words carry across", async ({ page }) => {
      await open(page, "/search?v=today");
      await type(page, "goa sunset 2022");
      await page.goto("/?account=1&v=today");
      await page.getByTestId("row-settings").click();
      await expect(page).toHaveURL(/\/settings(\?|$)/);
      await page.getByTestId("row-preferences").click();
      await expect(page).toHaveURL(/\/settings\/preferences/);
      await page.getByTestId("row-gemini").click();
      await expect(page).toHaveURL(/\/settings\/gemini/);
      await page.getByTestId("switch-pinpoint").click();
      await expect(page.getByTestId("switch-pinpoint")).toHaveAttribute("aria-checked", "true");
      await page.goto("/search?v=pinpoint");
      await type(page, "goa sunset 2022 ");
      await expect(page.getByTestId("rescue-lead")).toContainText("all from Dec 2021");
    });

    test("beat 3: 'cake' is too broad; a hint makes it fit; the cake is on screen", async ({ page }) => {
      await open(page, "/search?v=pinpoint");
      await type(page, "cake ");
      await expect(status(page)).toHaveText("43 photos match · too many for one screen");
      await expect(page.getByText("Remember any of these?")).toBeVisible();
      await expect(page.locator("[data-hint=\"Aarav's birthday\"]")).toHaveText("Aarav's birthday · 15");
      await page.locator("[data-hint=\"Aarav's birthday\"]").click();
      await expect(status(page)).toHaveText("15 photos match · fits on one screen");
      await page.getByTestId("show-button").click();
      await expect(page.getByTestId("results")).toBeVisible();
      expect(await onScreen(page, targetId("T1"))).toBe(true);
    });

    test("beat 4: check your guess offers Haldi · 4", async ({ page }) => {
      await open(page, "/search?v=pinpoint");
      await type(page, "rohan wedding sangeet dance ");
      await expect(status(page)).toHaveText("6 photos match · fits on one screen");
      await expect(page.getByTestId("check-row")).toContainText("Not sure about “Sangeet”? Also:");
      await page.locator('[data-sibling="Haldi"]').click();
      await expect(status(page)).toHaveText("4 photos match · fits on one screen");
    });

    test("beat 5: More details → Words → “ROADMAP 2024” · 1", async ({ page }) => {
      await open(page, "/search?v=pinpoint");
      await type(page, "whiteboard ");
      await page.getByTestId("more-details").click();
      await page.getByRole("tab", { name: "Text in photo" }).click();
      await page.getByTestId("more-sheet").getByPlaceholder("Filter").fill("road");
      const row = page.locator('[data-row="“ROADMAP 2024”"]');
      await expect(row).toContainText("1 photo");
      await row.getByRole("button", { name: "Add “ROADMAP 2024”", exact: true }).click();
      await expect(status(page)).toHaveText("1 photo matches · fits on one screen");
    });

    test("beat 6 (offline alternative): Hinglish and 'shayad' read locally", async ({ page }) => {
      await open(page, "/search?v=pinpoint");
      await type(page, "shaadi wali dance shayad 2023 ");
      await expect(chips(page)).toHaveText(["Wedding", "dance", "~2023"]);
    });

    test("beat 7: Under the hood compiles the Ask sentence", async ({ page }) => {
      await open(page, "/search?v=pinpoint&explore=1");
      await type(page, "goa sunset maybe 2022 ");
      await page.getByTestId("hood-button").click();
      await expect(page.getByTestId("hood-ask")).toHaveText("Sunset photos in Goa, maybe around 2022.");
    });

    test("if someone takes the phone: an unknown word is named", async ({ page }) => {
      await open(page, "/search?v=pinpoint");
      await type(page, "dog ");
      await expect(status(page)).toHaveText("Not found in any photo: dog");
    });

    test("dates read the same anywhere: the viewer shows India time", async ({ page }) => {
      await open(page, `/search?v=pinpoint&q=${encodeURIComponent("goa sunset maybe 2022")}`);
      await page.locator(`[data-testid="results"] [data-item="${targetId("T2")}"]`).first().click();
      await expect(page.getByTestId("viewer")).toContainText("18 Dec 2021");
      await expect(page.getByTestId("viewer")).toContainText("6:05 PM");
    });
  });
}

test("beat 6: the AI reads 'the ac guy' as AC repair (needs the network; production only)", async ({ page }) => {
  test.skip(!process.env.EVAL_BASE_URL, "the local test server runs with the AI off");
  await open(page, "/search?v=pinpoint");
  await input(page).fill("that bill when the ac guy came, feb or march i think");
  await expect(page.getByTestId("token-input").first().locator('[data-chip="what:ac repair"]')).toBeVisible({ timeout: 8000 });
  await expect(status(page)).toHaveText("2 photos match · fits on one screen");
});
