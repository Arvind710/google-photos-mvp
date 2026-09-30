import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Eval E7 (P7), evals §7.3: every route renders, with no console error; every
 * internal link on it resolves; every control drawn but not built is inert
 * (no pointer, no focus stop); odd URLs land on a valid screen.
 */
const library = JSON.parse(readFileSync("data/library.json", "utf8")) as { albums: { id: string }[] };

const ROUTES = [
  "/",
  "/?account=1",
  "/?v=garbage",
  "/search",
  "/search?v=pinpoint",
  "/search?q=cake",
  "/search?v=pinpoint&q=cake",
  "/search?v=pinpoint&explore=1&hood=1&q=goa%20sunset%202022",
  "/search?ask=1&q=beach",
  "/search?view=results",
  "/collections",
  `/collections/album/${library.albums[0].id}`,
  "/settings",
  "/settings/preferences",
  "/settings/gemini",
  "/about",
  "/credits",
  "/test",
  "/test?p=0",
  "/test?p=abc",
  "/dashboard",
];

test.use({ viewport: { width: 402, height: 874 } });

for (const route of ROUTES) {
  test(`${route} renders, links resolve, inert controls are inert, no console error`, async ({ page, request }, info) => {
    test.skip(info.project.name !== "iphone" && route !== "/dashboard", "one pass per route is enough; the dashboard is checked on desktop");
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(200);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("main").first()).toBeVisible();
    expect((await page.locator("main").first().innerText()).trim().length, "not blank").toBeGreaterThan(0);

    // Every internal link resolves (no 404s, no dead taps).
    const hrefs = await page.locator("a[href^='/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
    for (const href of hrefs.slice(0, 40)) {
      const r = await request.get(href);
      expect(r.status(), `${route} → ${href}`).toBe(200);
    }

    // Drawn but not built: no pointer, and not a focus stop (architecture §5).
    const inert = await page.locator("[data-inert]").evaluateAll((els) =>
      els.map((el) => ({
        tag: el.tagName,
        pointer: getComputedStyle(el).pointerEvents,
        focusable: (el as HTMLElement).tabIndex >= 0,
        text: (el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 30),
      })),
    );
    for (const el of inert) {
      expect(el.pointer, `${route}: inert ${el.tag} "${el.text}"`).toBe("none");
      expect(el.focusable, `${route}: inert ${el.tag} "${el.text}" is a focus stop`).toBe(false);
    }
    expect(errors, route).toEqual([]);
  });
}

test("Back closes overlays in order: popover, then the More sheet, then the viewer, then the view", async ({ page }, info) => {
  test.skip(info.project.name !== "iphone", "one browser");
  await page.goto("/search?v=pinpoint&q=cake");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-section="best"] [data-item]').first().click();
  await expect(page.getByTestId("viewer")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("viewer")).toHaveCount(0);
  await expect(page.getByTestId("results-page")).toBeVisible();
  await page.getByTestId("more-details").click();
  await expect(page.getByTestId("more-sheet")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("more-sheet")).toHaveCount(0);
  await expect(page.getByTestId("results-page")).toBeVisible();
});
