import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { attempts, type LogEvent } from "../../lib/task/metrics";

/**
 * Eval E6 (P6): task mode, /test?p=<n> (spec §12–§13, evals §8).
 * Whole sessions run on a fake clock, so the 30 s tour, 5 s memory moments and
 * 180 s limits take no real time. At every step the page is scanned for the
 * version names (criterion 12).
 */
const library = JSON.parse(readFileSync("data/library.json", "utf8")) as { items: { id: string; shotId: string }[] };
const tasks = JSON.parse(readFileSync("data/tasks.json", "utf8")) as { id: string; targetShotId: string }[];
const targetId = (task: string) => library.items.find((it) => it.shotId === tasks.find((t) => t.id === task)!.targetShotId)!.id;

test.use({ viewport: { width: 402, height: 874 } });

const cont = (page: Page) => page.getByRole("button", { name: "Continue", exact: true }).click();

/** Criterion 12: participants never see "Pinpoint", "Today's search" or "baseline" (text, labels or the URL). */
async function noLeak(page: Page) {
  const seen = await page.evaluate(() => `${document.body.innerText} ${[...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" ")} ${document.title}`);
  expect(seen).not.toMatch(/pinpoint|today'?s search|baseline/i);
  // The app never adds a version to the path or query. (The production host name is a separate
  // matter: testers get a link on a host without the word, DECISIONS P6.)
  const url = new URL(page.url());
  expect(url.pathname + url.search).not.toMatch(/pinpoint|v=|explore/i);
  // Testers get the neutral host (photo-search-study.vercel.app); run with it as EVAL_BASE_URL to check the whole URL.
  if (process.env.EVAL_BASE_URL?.includes("photo-search-study")) expect(url.host).not.toMatch(/pinpoint/i);
}

async function start(page: Page, p: number) {
  await page.clock.install();
  await page.goto(`/test?p=${p}`);
  await page.getByTestId("consent-check").check();
  await noLeak(page);
  await cont(page);
  await expect(page.getByText("Meet Riya")).toBeVisible();
  await cont(page);
  await expect(page.getByTestId("tour-continue")).toBeDisabled();
  await page.clock.fastForward(31_000);
  await page.getByTestId("tour-continue").click();
}

/** Memory moment (5 s) → distraction → card → the search screen. */
async function toSearch(page: Page) {
  await expect(page.getByTestId("memory-moment")).toHaveAttribute("data-ready", "true");
  await page.clock.fastForward(5_500);
  await expect(page.getByTestId("task-distract")).toBeVisible();
  await cont(page);
  await noLeak(page);
  await page.getByTestId("start-search").click();
  await expect(page.getByTestId("task-search")).toBeVisible();
  await expect(page.getByTestId("give-up")).toBeDisabled();
}

async function pickTarget(page: Page, task: string) {
  await page.locator(`[data-testid="results"] [data-item="${targetId(task)}"]`).first().click();
  await noLeak(page);
  await page.getByTestId("this-is-it").click();
  await expect(page.getByTestId("task-toast")).toHaveText("Found it!");
  await page.clock.fastForward(2_000);
}

const input = (page: Page) => page.getByTestId("search-input");

async function todaySearch(page: Page, q: string) {
  await input(page).fill(q);
  await input(page).press("Enter");
  await expect(page.getByTestId("results-page")).toBeVisible();
}

async function pinpointType(page: Page, q: string) {
  await input(page).fill(`${q} `);
  await expect(page.getByTestId("pinpoint-panel")).toBeVisible();
  await page.clock.fastForward(600); // a person takes longer than terms_changed's 500 ms debounce
}

const show = async (page: Page) => {
  await page.getByTestId("show-button").click();
  await expect(page.getByTestId("results")).toBeVisible();
};

test.describe("E6 · task mode", () => {
  test("a whole session (p=2: Pinpoint first) completes, logs every metric, and never names a version", async ({ page }) => {
    const posts: { reason: string; events: LogEvent[] }[] = [];
    await page.route("**/api/log", async (route) => {
      posts.push(JSON.parse(route.request().postData() ?? "{}"));
      await route.fulfill({ json: { ok: true } });
    });
    await start(page, 2);

    // Version 1 = Pinpoint for p=2 (g = 2): the tutorial comes first.
    await expect(page.getByText("Version 1")).toBeVisible();
    await noLeak(page);
    await cont(page);
    for (let i = 0; i < 3; i++) await cont(page);
    await input(page).fill("beach ");
    await expect(page.getByTestId("tutorial-banner")).toContainText("These suggestions come from Riya's own photos");
    await expect(page.getByTestId("hint-row")).toBeVisible();
    await noLeak(page);
    await page.getByTestId("tutorial-continue").click();

    // P0, then T5, T1, T2 (rotation p mod 3 = 2), each by its Pinpoint path.
    await toSearch(page);
    await pinpointType(page, "hawa mahal");
    await show(page);
    await pickTarget(page, "P0");

    await toSearch(page);
    // Typed letter by letter: hints flash up at "rohan " on the way; a flash isn't "shown" (DECISIONS P6).
    await input(page).pressSequentially("rohan wedding sangeet dance ");
    await page.clock.fastForward(600);
    await page.locator('[data-sibling="Haldi"]').click();
    await show(page);
    await pickTarget(page, "T5");

    await toSearch(page);
    await pinpointType(page, "cake");
    await page.locator("[data-hint=\"Aarav's birthday\"]").click();
    await show(page);
    await pickTarget(page, "T1");

    await toSearch(page);
    await pinpointType(page, "goa sunset 2022");
    await page.locator('[data-rescue="maybe"]').click();
    await show(page);
    await noLeak(page);
    await pickTarget(page, "T2");

    await expect(page.getByTestId("task-seq")).toBeVisible();
    await page.getByRole("radio", { name: "6" }).click();
    await cont(page);

    // Version 2 = Today's search: T6, T3, T4, then C1.
    await expect(page.getByText("Version 2")).toBeVisible();
    await cont(page);
    await toSearch(page);
    await todaySearch(page, "manali snow december 2022"); // the designed failure first
    await expect(page.getByText("Try searching for a similar word")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await todaySearch(page, "manali snow");
    // Criterion 11: a wrong pick says so, and the attempt goes on.
    await page.locator('[data-section="best"] [data-item]').first().click();
    await page.getByTestId("this-is-it").click();
    await expect(page.getByTestId("task-toast")).toHaveText("That's not the one — keep looking.");
    await page.getByTestId("viewer-back").click();
    await expect(page.getByTestId("viewer")).toHaveCount(0);
    await pickTarget(page, "T6");

    for (const [task, q] of [["T3", "ac repair 2024"], ["T4", "roadmap"], ["C1", "prescription"]]) {
      await toSearch(page);
      await todaySearch(page, q);
      await noLeak(page);
      await pickTarget(page, task);
    }
    await page.getByRole("radio", { name: "3" }).click();
    await cont(page);

    await page.getByRole("radio", { name: "Version 1" }).click();
    await page.getByTestId("final-comment").fill("The suggestions helped.");
    await noLeak(page);
    await cont(page);
    await expect(page.getByTestId("task-thanks")).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download").click()]);
    expect(download.suggestedFilename()).toMatch(/^pinpoint_p2_\d{8}-\d{4}\.json$/);
    const file = JSON.parse(readFileSync((await download.path())!, "utf8")) as { meta: { participant: number }; events: LogEvent[] };
    expect(file.meta.participant).toBe(2);
    const types = new Set(file.events.map((e) => e.type));
    for (const t of ["session_start", "tour_seconds", "tutorial_done", "block_start", "task_start", "card_shown", "search_started", "terms_changed", "hints_shown", "hint_tapped", "check_shown", "check_used", "rescue_shown", "rescue_action", "results_shown", "photo_opened", "pick", "task_end", "seq", "preference", "comment", "session_end"]) {
      expect(types, t).toContain(t);
    }

    const all = attempts(file.events);
    expect(all.map((a) => `${a.taskId}${a.condition}`)).toEqual(["P0B", "T5B", "T1B", "T2B", "T6A", "T3A", "T4A", "C1A"]);
    for (const a of all) {
      expect(a.outcome).toBe("found");
      expect(a.mismatches, a.taskId).toEqual([]);
    }
    // Every Pinpoint path puts the target on the first screen, measured in the browser (D26).
    for (const a of all.filter((x) => x.condition === "B")) expect(a.firstScreenSuccess, a.taskId).toBe(true);
    // T5, typed letter by letter: only what stayed on screen counts as shown.
    expect(all.find((a) => a.taskId === "T5")).toMatchObject({ tooBroadSeen: false, checkShown: 1, checkUsed: 1 });
    // T6 in Today's search: the first search was the designed failure; the wrong pick counted.
    expect(all.find((a) => a.taskId === "T6")).toMatchObject({ firstScreenSuccess: false, firstTargetRank: null, wrongPicks: 1, resultScreens: 2, firstQuery: "manali snow december 2022" });
    // results_shown isFirst exactly once per attempt.
    const firsts = file.events.filter((e) => e.type === "results_shown" && e.data.isFirst).length;
    expect(firsts).toBe(8);

    // D12: posted at each block end and at the end.
    await expect.poll(() => posts.map((p) => p.reason)).toEqual(["block 1", "block 2", "end"]);
  });

  test("the memory moment can't be skipped and restarts in full if the tab is hidden (D20)", async ({ page }) => {
    await start(page, 5);
    await cont(page); // Version 1
    await expect(page.getByTestId("memory-moment")).toHaveAttribute("data-ready", "true");
    await page.clock.fastForward(3_000);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.fastForward(10_000);
    await expect(page.getByTestId("memory-moment")).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.fastForward(4_000);
    await expect(page.getByTestId("memory-moment")).toBeVisible();
    await page.clock.fastForward(1_500);
    await expect(page.getByTestId("task-distract")).toBeVisible();
  });

  test("Give up waits 30 s; Back is swallowed; the timeout closes the viewer first", async ({ page }) => {
    await start(page, 1); // Version 1 = Today's search for p=1
    await cont(page);
    await toSearch(page);
    await page.goBack();
    await expect(page.getByTestId("task-search")).toBeVisible();
    await page.clock.fastForward(30_500);
    await expect(page.getByTestId("give-up")).toBeEnabled();
    await todaySearch(page, "jaipur");
    await page.locator('[data-section="best"] [data-item]').first().click();
    await expect(page.getByTestId("viewer")).toBeVisible();
    await page.clock.fastForward(150_000);
    await expect(page.getByTestId("viewer")).toHaveCount(0);
    await expect(page.getByTestId("task-toast")).toHaveText("Time's up — let's move on.");
    await page.clock.fastForward(2_000);
    await expect(page.getByTestId("memory-moment")).toBeVisible();
  });

  test("a reload offers Resume, which restarts the current photo and logs it once (D20)", async ({ page }) => {
    await start(page, 3);
    await cont(page);
    await toSearch(page);
    await todaySearch(page, "hawa");
    await page.reload();
    await expect(page.getByTestId("task-resume")).toBeVisible();
    await page.getByTestId("resume").click();
    await toSearch(page);
    await todaySearch(page, "hawa mahal");
    await pickTarget(page, "P0");
    const events = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (k.startsWith("pinpoint:3:")) return JSON.parse(localStorage.getItem(k)!).events;
      }
    });
    const types = (events as LogEvent[]).map((e) => e.type);
    expect(types.filter((t) => t === "task_restarted")).toHaveLength(1);
    const [p0] = attempts(events);
    expect(p0).toMatchObject({ taskId: "P0", restarts: 1, resultScreens: 1, firstQuery: "hawa mahal", firstScreenSuccess: true });
    expect(p0.mismatches).toEqual([]);
  });

  test("a missing participant number is asked for first", async ({ page }) => {
    await page.goto("/test");
    const go = page.getByRole("button", { name: "Continue" });
    await expect(go).toBeDisabled();
    await page.getByTestId("participant-input").fill("0");
    await expect(go).toBeDisabled();
    await page.getByTestId("participant-input").fill("12");
    await go.click();
    await expect(page.getByTestId("task-consent")).toBeVisible();
    await expect(page).toHaveURL(/\/test\?p=12$/);
  });
});
