import { expect, test } from "@playwright/test";

/**
 * Eval E2 in the browser: the engine runs client-side and says exactly what
 * the spec's worked examples say (§9.11). The engine itself is proved by the
 * unit tests and validate-tasks; this checks it ships to the browser intact.
 */
const cases: [string, string, RegExp][] = [
  ["cake", "43 photos match · too many for one screen", /Aarav's birthday · 15/],
  ["goa sunset 2022", "No photos match all of these", /Without “2022”, there are 6 photos — all from Dec 2021\./],
  ["rohan wedding sangeet dance", "6 photos match · fits on one screen", /Not sure about “Sangeet”\? Also: Haldi · 4/],
  ["ac repair bill march", "1 photo matches · fits on one screen", /Also: Feb · 1/],
];

for (const [query, status, extra] of cases) {
  test(`engine in the browser: "${query}"`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/dev/search");
    await page.waitForLoadState("networkidle"); // type only once React owns the input
    await page.getByTestId("dev-query").fill(query);
    await expect(page.getByTestId("dev-status")).toContainText(status);
    await expect(page.getByTestId("dev-output")).toContainText(extra);
    expect(errors).toEqual([]);
  });
}
