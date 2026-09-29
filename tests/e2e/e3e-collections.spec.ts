import { expect, test } from "@playwright/test";

/** Eval E3 (P3e): the Collections tab and an album, against reference-capture.md §9. */
test.describe("E3 · Collections", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("the tab bar reaches Collections, with its sections in the captured order", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: "Collections" }).click();
    await expect(page.getByTestId("collections")).toBeVisible();
    await expect(page.getByRole("link", { name: "Collections" })).toHaveAttribute("aria-current", "page");
    const headings = await page.locator("main h2").allTextContents();
    expect(headings.map((h) => h.trim())).toEqual(["Pinned", "Albums", "People and pets", "Wardrobe", "Places", "Documents", "Other collections"]);
  });

  test("an album opens with its title, date range and photos; a photo opens the viewer", async ({ page }) => {
    await page.goto("/collections");
    await page.waitForLoadState("networkidle");
    await page.getByTestId("album-goa-trip").click();
    await expect(page.getByTestId("album")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Goa trip");
    await expect(page.locator("[data-item]")).toHaveCount(30);
    await page.locator("[data-item]").first().click();
    await expect(page.getByTestId("viewer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("viewer")).toHaveCount(0);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByTestId("collections")).toBeVisible();
  });

  test("people and documents open their photos in the viewer; sections collapse", async ({ page }) => {
    await page.goto("/collections");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^Kabir, \d+ photos$/ }).click();
    await expect(page.getByTestId("viewer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("viewer")).toHaveCount(0);
    await page.getByRole("button", { name: /^Receipts, \d+ items$/ }).click();
    await expect(page.getByTestId("viewer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("viewer")).toHaveCount(0);
    await page.getByRole("button", { name: "Collapse Albums" }).click();
    await expect(page.getByTestId("album-goa-trip")).toHaveCount(0);
    await page.getByRole("button", { name: "Expand Albums" }).click();
    await expect(page.getByTestId("album-goa-trip")).toBeVisible();
  });

  test("an unknown album is a 404, not a crash", async ({ page }) => {
    const res = await page.goto("/collections/album/nope");
    expect(res?.status()).toBe(404);
  });
});
