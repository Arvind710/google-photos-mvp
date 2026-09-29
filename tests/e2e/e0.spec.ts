import { expect, test } from "@playwright/test";

/**
 * Eval E0 (evals.md §10): the pipeline and the frame.
 * Device frame correct at 375 / 390 / 768 / 1440, robots and noindex present,
 * no console errors, QR only on desktop.
 */

test.describe("E0 · scaffold", () => {
  test("serves the page with noindex and no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(errors).toEqual([]);
  });

  test("robots.txt disallows everything", async ({ request }) => {
    const body = await (await request.get("/robots.txt")).text();
    expect(body).toMatch(/Disallow: \//);
  });

  for (const width of [375, 390]) {
    test(`phone width ${width}: full-bleed, no QR`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const frame = await page.getByTestId("device-frame").boundingBox();
      expect(frame?.width).toBe(width);
      await expect(page.getByTestId("qr-toggle")).toBeHidden();
    });
  }

  for (const width of [768, 1440]) {
    test(`desktop width ${width}: a 402px phone frame (iPhone 17, D29) with the QR pill`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/");
      const frame = await page.getByTestId("device-frame").boundingBox();
      expect(Math.round(frame?.width ?? 0)).toBe(402);
      await page.getByTestId("qr-toggle").click();
      await expect(page.getByTestId("qr-code")).toHaveAttribute("aria-label", /google-photos-pinpoint\.vercel\.app/);
    });
  }
});
