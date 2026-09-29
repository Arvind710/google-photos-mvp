import { expect, test } from "@playwright/test";

/**
 * Eval E3 (P3a): the Photos tab and viewer, against reference-capture.md §3 and §7.
 * Fidelity itself is judged side by side in claude-in-chrome; these guard structure.
 */
test.describe("E3 · Photos tab", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("header, memories, 3-column grid, tab bar, and no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/");
    await expect(page.getByAltText("Google Photos")).toBeVisible();
    await expect(page.getByRole("button", { name: /1 year ago/ })).toBeVisible();
    const tiles = page.locator("[data-item]");
    await expect(tiles).toHaveCount(462);
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Photos" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByText("Create")).toHaveAttribute("data-inert", "true");
    expect(errors).toEqual([]);
  });

  test("the date pill appears once the grid is under it", async ({ page }) => {
    await page.goto("/");
    const pill = page.getByTestId("date-pill");
    await expect(pill).toHaveClass(/opacity-0/);
    await expect(page.locator("[data-item]").first()).toBeVisible();
    // Scroll in steps, as a person does: the listener attaches at hydration.
    await expect
      .poll(async () => {
        await page.evaluate(() => window.scrollBy(0, 400));
        return pill.getAttribute("class");
      }, { timeout: 10_000 })
      .toMatch(/opacity-100/);
    await expect(pill).not.toHaveText(/^\s*$/);
  });

  test("a photo opens in the viewer, swipes, and the back button closes it", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-item]").nth(3).click();
    const viewer = page.getByTestId("viewer");
    await expect(viewer).toBeVisible();
    await expect(viewer.getByText(/\d{1,2} \w{3} 20\d\d/)).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(viewer).toBeVisible();
    await page.goBack();
    await expect(viewer).toBeHidden();
  });
});
