import { expect, test } from "@playwright/test";
import library from "../../data/library.json";
import tasks from "../../data/tasks.json";

/**
 * Eval E1 (evals.md §10), in the browser: the placeholder library is served,
 * complete, and every task target's thumbnail actually loads.
 * (The rules themselves are proved by validate-library at build time.)
 */
test("the dev view lists the whole library, span and all", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/dev/library");
  await expect(page.getByTestId("dev-summary")).toContainText("462 items");
  await expect(page.getByTestId("dev-summary")).toContainText("2019-02-08 → 2025-06-23");
  expect(errors).toEqual([]);
});

test("every task target's thumbnail is served", async ({ request }) => {
  for (const task of tasks) {
    const item = library.items.find((it) => it.shotId === task.targetShotId)!;
    const res = await request.get(item.thumb);
    expect(res.status(), `${task.id} ${item.thumb}`).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/webp");
  }
});
