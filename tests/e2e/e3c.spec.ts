import { expect, test } from "@playwright/test";
import { classic } from "./classic";

/** Eval E3 (P3c): Ask Photos mode, against reference-capture.md §5 and D24. */
test.describe("E3 · Ask mode", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("the toggle asks for consent once, then shows the templated summary", async ({ page }) => {
    await page.goto(classic("/search?q=cake"));
    await page.waitForLoadState("networkidle");
    await page.getByTestId("gemini-toggle").click();
    await expect(page.getByTestId("gemini-consent")).toBeVisible();
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page).not.toHaveURL(/ask=0/);
    await expect(page.getByTestId("ask-title")).toHaveText("Cake");
    await expect(page.getByTestId("ask-summary")).toHaveText(/You have 43 photos with cakes\. Most are from Aarav's birthday \(15\)/);
    await expect(page.getByTestId("ask-pill")).toBeVisible();
    // Off again: back to the classic chip, no consent the second time.
    await page.getByTestId("gemini-toggle").click();
    await expect(page.getByTestId("query-chip")).toBeVisible();
    await page.getByTestId("gemini-toggle").click();
    await expect(page.getByTestId("gemini-consent")).toHaveCount(0);
    await expect(page.getByTestId("ask-title")).toBeVisible();
  });

  test("'No, thanks' keeps classic search", async ({ page }) => {
    await page.goto(classic("/search?q=cake"));
    await page.waitForLoadState("networkidle");
    await page.getByTestId("gemini-toggle").click();
    await page.getByRole("button", { name: "No, thanks" }).click();
    await expect(page.getByTestId("query-chip")).toBeVisible();
    await expect(page).toHaveURL(/ask=0/);
  });

  test("in Ask mode the sheet's input is at the bottom, and zero results say so honestly", async ({ page }) => {
    await page.goto(classic("/search?ask=1"));
    await expect(page.getByTestId("search-sheet")).toHaveAttribute("data-mode", "ask");
    await expect(page.getByPlaceholder("Search or ask")).toBeVisible();
    await page.goto(classic("/search?q=goa%20sunset%202022&ask=1"));
    await expect(page.getByTestId("ask-summary")).toHaveText("I couldn't find any photos with sunsets in Goa from 2022. Try describing it differently.");
  });
});
