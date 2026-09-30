import { expect, test, type Page, type Route } from "@playwright/test";
import { classic } from "./classic";

/**
 * Eval E5 (P5b): the AI parser in the browser, against a stubbed /api/parse
 * (evals §4.9's mocked tests, D17): the union merge, the sparkle, late
 * answers dropped after submit, the same reading in both versions, and
 * criterion 13 (no AI → everything works, the hood says so).
 */
const answer = (terms: unknown[], unmatched: string[] = []) => ({ ok: true, model: "stub", ms: 5, terms, unmatched });
// Ids as the engine makes them (makeTerm): facet:value|value.
const term = (facet: string, values: string[], label: string, certainty = "sure") => ({ id: `${facet}:${values.join("|")}`, facet, values, certainty, label, origin: "ai" });

async function open(page: Page, url: string) {
  await page.goto(classic(url));
  await page.waitForLoadState("networkidle");
}
const chips = (page: Page) => page.getByTestId("token-input").locator("[data-chip]");

test.describe("E5 · AI parser", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("union merge: the AI adds 'ac repair' (with the sparkle); the local 'bill' and month stay", async ({ page }) => {
    await page.route("**/api/parse", (r: Route) =>
      r.fulfill({ json: answer([term("what", ["ac repair"], "ac repair"), term("what", ["bill"], "bill")], ["guy", "came"]) }),
    );
    await open(page, "/search?v=pinpoint");
    await page.getByTestId("search-input").fill("that bill when the ac guy came march ");
    await expect(chips(page)).toHaveText(["bill", "March", "ac repair"], { timeout: 5000 });
    await expect(page.getByLabel("read by AI")).toHaveCount(1);
    await expect(page.getByTestId("status-main")).toHaveText("1 photo matches · fits on one screen");
  });

  test("an answer after submit is dropped: the results never reshuffle", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/parse", async (r: Route) => {
      calls++;
      await new Promise((res) => setTimeout(res, 3000));
      await r.fulfill({ json: answer([term("where", ["Goa"], "Goa")]) });
    });
    await open(page, "/search?v=pinpoint");
    await page.getByTestId("search-input").fill("cake glowing");
    await page.getByTestId("search-input").press("Enter");
    await expect(page.getByTestId("results-page")).toBeVisible({ timeout: 4000 });
    const before = await chips(page).allTextContents();
    await page.waitForTimeout(3000);
    expect(await chips(page).allTextContents()).toEqual(before);
    expect(before).toEqual(["cake"]);
    expect(calls).toBe(1);
  });

  test("the same AI reading drives both versions (P4)", async ({ page }) => {
    await page.route("**/api/parse", (r: Route) => r.fulfill({ json: answer([term("who", ["Kabir"], "Kabir"), term("what", ["snow"], "snow")], ["throwing"]) }));
    const ids = async () => page.locator("[data-section] [data-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-item")));
    await open(page, "/search");
    await page.getByTestId("search-input").fill("kabir throwing snow");
    await page.getByTestId("search-input").press("Enter");
    await expect(page.getByTestId("results-page")).toBeVisible();
    const today = await ids();
    await open(page, "/search?v=pinpoint");
    await page.getByTestId("search-input").fill("kabir throwing snow");
    await page.getByTestId("show-button").click();
    await expect(page.getByTestId("results-page")).toBeVisible();
    expect(new Set(await ids())).toEqual(new Set(today));
    expect(today.length).toBeGreaterThan(0);
  });

  test("criterion 13: with the AI off, search works and Under the hood says so", async ({ page }) => {
    test.skip(!!process.env.EVAL_BASE_URL, "production has the AI on");
    await open(page, "/search?v=pinpoint&explore=1");
    await page.getByTestId("search-input").fill("the photo rohan sent me");
    await expect(page.getByTestId("status-line")).toContainText("Not found in any photo: sent");
    await page.getByTestId("search-input").press("Enter");
    await expect(page.getByTestId("results-page")).toBeVisible();
    await page.getByTestId("hood-button").click();
    await expect(page.getByTestId("hood-parser")).toContainText("AI parser off");
  });
});

test.describe("E5 · about, credits, offline", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("Settings → About carries the disclaimer; credits list every stock photo and flag AI images", async ({ page }) => {
    await open(page, "/settings");
    await page.getByTestId("about-link").click();
    await expect(page.getByTestId("disclaimer")).toContainText("Not affiliated with or endorsed by Google");
    await page.getByTestId("credits-link").click();
    const rows = page.getByTestId("credits").locator("li");
    await expect(rows).toHaveCount(381);
    await expect(page.getByTestId("credits").getByText(/^AI-generated/).first()).toBeVisible();
    await expect(page.getByTestId("credits").getByRole("link", { name: /on Pixabay$/ }).first()).toHaveAttribute("href", /^https:\/\/pixabay\.com\//);
  });

  test("offline, a photo whose full image isn't loaded shows its thumbnail, not a grey tile (D20)", async ({ page, context }) => {
    await open(page, "/search?q=cake");
    await context.setOffline(true);
    const last = page.locator('[data-section="recent"] [data-item]').last();
    const id = await last.getAttribute("data-item");
    await last.click();
    const img = page.getByTestId("viewer").locator("img[alt]").last();
    await expect(img).toHaveAttribute("src", `/library/thumb/${id}.webp`);
    await context.setOffline(false);
  });
});
