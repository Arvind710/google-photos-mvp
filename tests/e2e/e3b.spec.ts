import { expect, test } from "@playwright/test";
import { classic } from "./classic";

/** Eval E3 (P3b): classic search, against reference-capture.md §4 and spec §10. */
test.describe("E3 · classic search", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("the sheet opens from the tab bar with faces, recents and categories", async ({ page }) => {
    await page.goto(classic("/"));
    await page.getByRole("link", { name: "Search" }).click();
    await expect(page.getByTestId("search-sheet")).toBeVisible();
    await expect(page.getByPlaceholder("Search your photos")).toBeVisible();
    await expect(page.getByRole("button", { name: "Screenshots", exact: true })).toBeVisible();
  });

  test("typing shows suggestions from the library; the input never autocorrects or zooms (edgecase §10)", async ({ page }) => {
    await page.goto(classic("/search"));
    await page.waitForLoadState("networkidle");
    const input = page.getByTestId("search-input");
    await expect(input).toHaveAttribute("autocorrect", "off");
    await expect(input).toHaveAttribute("autocapitalize", "off");
    await expect(input).toHaveAttribute("spellcheck", "false");
    await expect(input).toHaveAttribute("enterkeyhint", "search");
    expect(await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    await input.fill("bea");
    await expect(page.getByText("Suggestions")).toBeVisible();
    await expect(page.getByText("Text matches")).toBeVisible();
  });

  test("results: the query chip, Best match (7 + '+N') and Recent (acceptance: same engine)", async ({ page }) => {
    await page.goto(classic("/search?q=cake"));
    await expect(page.getByTestId("query-chip")).toHaveText(/cake/);
    const best = page.locator('[data-section="best"] [data-item]');
    await expect(best).toHaveCount(8);
    await expect(page.getByRole("button", { name: "36 more best matches" })).toBeVisible();
    await expect(page.locator('[data-section="recent"] [data-item]')).toHaveCount(43);
  });

  test("acceptance 9: 'goa sunset 2022' shows the real no-results screen, and no count, hints or rescue", async ({ page }) => {
    await page.goto(classic("/search?q=goa%20sunset%202022"));
    await expect(page.getByTestId("no-results")).toContainText("Try searching for a similar word");
    await expect(page.getByText(/photos match/)).toHaveCount(0);
    await expect(page.getByText(/Without “2022”/)).toHaveCount(0);
  });

  test("submitting from the sheet goes to results, and back returns to the sheet", async ({ page }) => {
    await page.goto(classic("/search"));
    await page.waitForLoadState("networkidle");
    await page.getByTestId("search-input").fill("hawa mahal");
    await page.getByTestId("search-input").press("Enter");
    await expect(page).toHaveURL(/q=hawa(%20|\+)mahal/);
    await expect(page.locator('[data-section="best"] [data-item]')).toHaveCount(2);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByTestId("search-sheet")).toBeVisible();
  });
});
