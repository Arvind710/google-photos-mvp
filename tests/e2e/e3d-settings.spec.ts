import { expect, test } from "@playwright/test";
import { classic } from "./classic";

/** Eval E3 (P3d): the path to the Pinpoint · Labs switch, against reference-capture.md §8 and D28. */
test.describe("E3 · Account sheet and settings", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("avatar → account sheet → settings → preferences → Gemini features", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: "Account" }).click();
    const sheet = page.getByTestId("account-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Riya Sharma");
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toHaveCount(0);

    await page.getByRole("link", { name: "Account" }).click();
    await page.getByTestId("row-settings").click();
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await page.getByTestId("row-preferences").click();
    await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
    await page.getByTestId("row-gemini").click();
    await expect(page.getByRole("heading", { name: "Gemini features in Photos" })).toBeVisible();
    await expect(page.getByTestId("pinpoint-row")).toContainText("Help finding photos you only partly remember");
  });

  test("the sheet is URL-driven, so a tap before hydration isn't lost", async ({ page }) => {
    // The avatar is a real link: a cold-load tap navigates to ?account=1 even before React is live.
    await expect(page.goto("/?account=1")).resolves.toBeTruthy();
    const sheet = page.getByTestId("account-sheet");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page).not.toHaveURL(/account=1/);
    await expect(page.getByRole("link", { name: "Account" })).toHaveAttribute("href", "/?account=1");
  });

  test("the Pinpoint switch flips the version and survives navigation", async ({ page }) => {
    await page.goto(classic("/settings/gemini"));
    await page.waitForLoadState("networkidle");
    const sw = page.getByTestId("switch-pinpoint");
    await expect(sw).toHaveAttribute("aria-checked", "false");
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await expect(page).not.toHaveURL(/v=today/);
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByTestId("row-gemini").click();
    await expect(page.getByTestId("switch-pinpoint")).toHaveAttribute("aria-checked", "true");
    await page.getByTestId("switch-pinpoint").click();
    await expect(page.getByTestId("switch-pinpoint")).toHaveAttribute("aria-checked", "false");
  });

  test("the Ask Photos switch asks for consent once and turns Ask mode on", async ({ page }) => {
    await page.goto(classic("/settings/gemini"));
    await page.waitForLoadState("networkidle");
    await page.getByTestId("switch-ask").click();
    await expect(page.getByTestId("gemini-consent")).toBeVisible();
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByTestId("switch-ask")).toHaveAttribute("aria-checked", "true");
    await page.getByTestId("switch-ask").click();
    await expect(page.getByTestId("switch-ask")).toHaveAttribute("aria-checked", "false");
    await page.getByTestId("switch-ask").click();
    await expect(page.getByTestId("gemini-consent")).toHaveCount(0);
    await expect(page.getByTestId("switch-ask")).toHaveAttribute("aria-checked", "true");
  });

  test("the drawn-only switches don't move", async ({ page }) => {
    await page.goto("/settings/gemini");
    const inert = page.getByRole("switch", { name: "Help me title" });
    await expect(inert).toHaveAttribute("data-inert", "true");
    await expect(inert).toHaveAttribute("aria-checked", "true");
  });
});

test.describe("E3 · long pages", () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test("a page taller than the frame keeps its background all the way down", async ({ page }) => {
    await page.goto("/settings/preferences");
    const [main, content] = await page.evaluate(() => {
      const m = document.querySelector("main")!;
      return [m.getBoundingClientRect().height, m.scrollHeight];
    });
    expect(main).toBeGreaterThanOrEqual(content - 1);
  });
});
