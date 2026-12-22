import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { attempts, type LogEvent } from "../../lib/task/metrics";
import { schedule, type TaskId } from "../../lib/task/schedule";

/**
 * Eval E6, the key L5 test (evals §8.3): five synthetic participants complete
 * whole sessions with scripted behaviour on a paused clock; their downloaded
 * files go into /dashboard; every attempt and every card must equal
 * tests/fixtures/expected-metrics.json, which was worked out by hand from
 * these scripts.
 *
 *   p=1  Pinpoint paths; in Today's search types a failing query first
 *        (and scrolls to the buried cake)
 *   p=2  one wrong pick on every task, then finds it
 *   p=3  gives up before any results once; times out once
 *   p=4  reloads mid-search and resumes
 *   p=5  types a hedge in Today's search ("goa sunset maybe 2022")
 */
const library = JSON.parse(readFileSync("data/library.json", "utf8")) as { items: { id: string; shotId: string }[] };
const tasks = JSON.parse(readFileSync("data/tasks.json", "utf8")) as { id: string; targetShotId: string }[];
const targetId = (task: string) => library.items.find((it) => it.shotId === tasks.find((t) => t.id === task)!.targetShotId)!.id;
const expected = JSON.parse(readFileSync("tests/fixtures/expected-metrics.json", "utf8"));

type Move = { q: string } | { first: string; then: string } | { buried: string } | { giveUp: true } | { timeout: string };
type Bot = { p: number; wrong?: boolean; reloadIn?: TaskId; today: Partial<Record<TaskId, Move>>; pref: string };

const TODAY: Record<TaskId, string> = { P0: "hawa mahal", T1: "aarav cake", T2: "goa sunset", T3: "ac repair", T4: "roadmap", T5: "haldi dance", T6: "manali snow", C1: "prescription" };
const BOTS: Bot[] = [
  { p: 1, today: { T2: { first: "goa sunset 2022", then: "goa sunset" }, T5: { first: "rohan wedding sangeet dance", then: "haldi dance" }, T1: { buried: "cake" } }, pref: "Version 2" },
  { p: 2, wrong: true, today: { T4: { q: "whiteboard maybe jan 2024" } }, pref: "Version 1" },
  { p: 3, today: { T3: { giveUp: true }, T4: { timeout: "whiteboard" } }, pref: "Version 2" },
  { p: 4, reloadIn: "T6", today: {}, pref: "Version 1" },
  { p: 5, today: { T2: { q: "goa sunset maybe 2022" } }, pref: "No preference" },
];

const THINK = 10_000;
const LOOK = 5_000;

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 402, height: 874 } });

const files: { name: string; mimeType: string; buffer: Buffer }[] = [];

const cont = (page: Page) => page.getByRole("button", { name: "Continue", exact: true }).click();
const input = (page: Page) => page.getByTestId("search-input");
/** Let results render and be measured (two animation frames) on the paused clock. */
const settle = (page: Page) => page.clock.runFor(100);

async function toSearch(page: Page) {
  await expect(page.locator('[data-testid="memory-moment"][data-ready]')).toBeVisible();
  await page.clock.fastForward(5_500);
  await cont(page);
  await page.getByTestId("start-search").click();
  await expect(page.getByTestId("task-search")).toBeVisible();
}

async function wrongPick(page: Page, task: TaskId) {
  await page.locator(`[data-section="best"] [data-item]:not([data-item="${targetId(task)}"])`).first().click();
  await page.getByTestId("this-is-it").click();
  await expect(page.getByTestId("task-toast")).toHaveText("That's not the one — keep looking.");
  await page.getByTestId("viewer-back").click();
  await expect(page.getByTestId("viewer")).toHaveCount(0);
  await page.clock.fastForward(LOOK);
}

async function pick(page: Page, task: TaskId) {
  await page.locator(`[data-testid="results"] [data-item="${targetId(task)}"]`).first().click();
  await page.getByTestId("this-is-it").click();
  await expect(page.getByTestId("task-toast")).toHaveText("Found it!");
  await page.clock.fastForward(2_000);
}

async function today(page: Page, q: string) {
  await input(page).fill(q);
  await input(page).press("Enter");
  await expect(page.getByTestId("results-page")).toBeVisible();
  await settle(page);
}

/** The task's Pinpoint path, as a person would do it (think, type, one tap, Show). */
async function path(page: Page, task: TaskId) {
  const typed: Record<TaskId, string> = { P0: "hawa mahal", T1: "cake", T2: "goa sunset 2022", T3: "ac repair bill march", T4: "whiteboard", T5: "rohan wedding sangeet dance", T6: "manali snow december 2022", C1: "prescription" };
  await input(page).fill(`${typed[task]} `);
  await page.clock.fastForward(600);
  if (task === "T1") await page.locator("[data-hint=\"Aarav's birthday\"]").click();
  if (task === "T2" || task === "T6") await page.locator('[data-rescue="maybe"]').click();
  if (task === "T3") await page.locator('[data-sibling="Feb"]').click();
  if (task === "T5") await page.locator('[data-sibling="Haldi"]').click();
  if (task === "T4") {
    await page.getByTestId("more-details").click();
    await page.getByRole("tab", { name: "Text in photo" }).click();
    await page.getByTestId("more-sheet").getByPlaceholder(/filter/i).fill("road");
    await page.locator('[data-row="“ROADMAP 2024”"]').getByRole("button", { name: /Add .* as a maybe/ }).waitFor();
    await page.locator('[data-row="“ROADMAP 2024”"]').getByRole("button", { name: "Add “ROADMAP 2024”", exact: true }).click();
  }
  await page.getByTestId("show-button").click();
  await expect(page.getByTestId("results")).toBeVisible();
  await settle(page);
}

async function runTask(page: Page, bot: Bot, task: TaskId, condition: "A" | "B") {
  await toSearch(page);
  await page.clock.fastForward(THINK);
  if (condition === "B") {
    if (bot.reloadIn === task) {
      await input(page).fill("manali snow december 2022 ");
      await page.clock.fastForward(600);
      await page.reload();
      await page.getByTestId("resume").click();
      await toSearch(page);
      await page.clock.fastForward(THINK);
    }
    await path(page, task);
  } else {
    const move = bot.today[task] ?? { q: TODAY[task] };
    if ("giveUp" in move) {
      await page.clock.fastForward(31_000 - THINK);
      await page.getByTestId("give-up").click();
      return;
    }
    if ("timeout" in move) {
      await today(page, move.timeout);
      await page.clock.runFor(180_000 - THINK - 100);
      await expect(page.getByTestId("task-toast")).toHaveText("Time's up — let's move on.");
      await page.clock.fastForward(2_000);
      return;
    }
    if ("first" in move) {
      await today(page, move.first);
      await page.clock.fastForward(LOOK);
      await page.getByRole("button", { name: "Back" }).click();
      await today(page, move.then);
    } else await today(page, "buried" in move ? move.buried : move.q);
  }
  await page.clock.fastForward(LOOK);
  if (bot.wrong) await wrongPick(page, task);
  await pick(page, task);
}

for (const bot of BOTS) {
  test(`bot p=${bot.p} completes a session with the expected metrics`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one browser is enough for the synthetic sessions");
    test.setTimeout(180_000);
    await page.clock.install({ time: new Date("2026-10-05T04:30:00Z") });
    await page.route("**/api/log", (route) => route.fulfill({ json: { ok: true } }));
    await page.goto(`/test?p=${bot.p}`);
    // Pause only once the page is up: a paused clock during load can stall hydration over a real network.
    await expect(page.getByTestId("task-consent")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.clock.pauseAt(new Date("2026-10-05T04:31:00Z"));
    await page.getByTestId("consent-check").check();
    await cont(page);
    await cont(page);
    await page.clock.fastForward(31_000);
    await page.getByTestId("tour-continue").click();
    for (const block of schedule(bot.p).blocks) {
      await cont(page); // "Version n"
      if (block.condition === "B" && (block.block === 1 || schedule(bot.p).blocks[0].condition === "A")) {
        for (let i = 0; i < 3; i++) await cont(page);
        await input(page).fill("beach ");
        await page.getByTestId("tutorial-continue").click();
      }
      for (const task of block.tasks) await runTask(page, bot, task, block.condition);
      await page.getByRole("radio", { name: block.condition === "A" ? "4" : "6" }).click();
      await cont(page);
    }
    await page.getByRole("radio", { name: bot.pref }).click();
    await cont(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download").click()]);
    const buffer = readFileSync((await download.path())!);
    files.push({ name: download.suggestedFilename(), mimeType: "application/json", buffer });

    const events = JSON.parse(buffer.toString("utf8")).events as LogEvent[];
    const got = attempts(events).map((a) => [a.taskId, a.condition, a.outcome, a.timeMs, a.resultScreens, a.firstTargetRank, a.firstScreenSuccess, a.wrongPicks, a.msToFirstResults, a.restarts]);
    const want = expected.attempts[String(bot.p)] as unknown[][];
    expect(got).toHaveLength(want.length);
    got.forEach((row, i) => {
      // msToFirstResults: exact but for the two animation frames the measurement waits for.
      const [ms, wantMs] = [row[8] as number | null, want[i][8] as number | null];
      if (wantMs === null) expect(ms).toBeNull();
      else expect(ms! - wantMs).toBeGreaterThanOrEqual(0), expect(ms! - wantMs).toBeLessThan(50);
      expect([...row.slice(0, 8), row[9]], `${row[0]}`).toEqual([...want[i].slice(0, 8), want[i][9]]);
    });
    for (const a of attempts(events)) expect(a.mismatches, a.taskId).toEqual([]);
  });
}

test("the dashboard reproduces every expected number from the five files (and flags nothing)", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one browser is enough for the synthetic sessions");
  expect(files).toHaveLength(5);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard");
  // The same file twice is one session (de-duplicated by participant and start time).
  await page.getByTestId("dashboard-files").setInputFiles([...files, files[0]]);
  await expect(page.getByText("6 files read · 5 sessions")).toBeVisible();
  await expect(page.getByTestId("dashboard-flags")).toHaveCount(0);

  const cards = page.getByTestId("summary-cards");
  for (const [label, [a, b]] of Object.entries(expected.cards as Record<string, [string, string]>)) {
    const card = cards.locator("div", { has: page.getByText(label, { exact: true }) }).last();
    await expect(card, label).toContainText(`Today's ${a}`);
    await expect(card, label).toContainText(`Pinpoint ${b}`);
  }
  const diag = await page.getByTestId("diagnostics").locator("p.text-\\[18px\\]").allTextContents();
  expect(diag).toEqual(expected.diagnostics);
  const met = await page.getByTestId("targets").locator("[data-met]").evaluateAll((els) => els.map((e) => e.getAttribute("data-met")));
  expect(met).toEqual(expected.targetsMet);
  await expect(page.getByTestId("targets")).toContainText(expected.preference);

  const c1 = (c: "A" | "B") => page.locator(`[data-task="C1${c}"] td`);
  await expect(c1("A").nth(2)).toHaveText(expected.control.A[0]);
  await expect(c1("A").nth(5)).toHaveText(expected.control.A[1]);
  await expect(c1("B").nth(2)).toHaveText(expected.control.B[0]);
  await expect(c1("B").nth(5)).toHaveText(expected.control.B[1]);

  // The CSVs carry the same numbers.
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-attempts").click()]);
  const csv = readFileSync((await dl.path())!, "utf8").trim().split("\n");
  expect(csv).toHaveLength(1 + 5 * 8);
  expect(csv[0]).toContain("firstScreenSuccess,rankWithin24");

  // "To Sheets" copies the same rows tab-separated and opens a blank sheet.
  await page.evaluate(() => {
    const w = window as unknown as { __copied?: string; __opened?: string };
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => void (w.__copied = t) }, configurable: true });
    window.open = (u?: string | URL) => ((w.__opened = String(u)), null);
  });
  await page.getByTestId("sheets-attempts").click();
  await expect(page.getByTestId("sheets-status")).toContainText("Attempts copied");
  const copied = await page.evaluate(() => {
    const w = window as unknown as { __copied: string; __opened: string };
    return { __copied: w.__copied, __opened: w.__opened };
  });
  const tsv = copied.__copied.trim().split("\n");
  expect(tsv).toHaveLength(1 + 5 * 8);
  expect(tsv[0].split("\t").slice(0, 4)).toEqual(csv[0].split(",").slice(0, 4));
  expect(copied.__opened).toBe("https://sheets.new");
});

test("the dashboard lists a bad file and a duplicate participant number", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop tool");
  await page.goto("/dashboard");
  const one = { meta: { participant: 7, group: 3, startedAt: "2026-10-05T10:00:00.000Z", schedule: { blocks: [{ block: 1, condition: "A" }, { block: 2, condition: "B" }] } }, events: [] };
  const again = { ...one, meta: { ...one.meta, startedAt: "2026-10-05T11:00:00.000Z" } };
  await page.getByTestId("dashboard-files").setInputFiles([
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") },
    { name: "a.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(one)) },
    { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(again)) },
  ]);
  const flags = page.getByTestId("dashboard-flags");
  await expect(flags).toContainText("Skipped notes.txt: not JSON");
  await expect(flags).toContainText("participant number used twice");
  await expect(flags).toContainText("incomplete");
  await expect(page.getByTestId("targets")).toContainText("— (n = 0)");
});

test("the dashboard opens on the real study, and a drop replaces it", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop tool");
  await page.goto("/dashboard");
  await expect(page.getByTestId("study-note")).toBeVisible();
  await expect(page.getByText("3 files read · 3 sessions")).toBeVisible();
  await expect(page.getByTestId("dashboard-flags")).toHaveCount(0);
  // Each task ran with one version only, so the by-task table shows just the rows with data.
  await expect(page.getByTestId("task-table").locator("tbody tr")).toHaveCount(7);
  await expect(page.getByTestId("targets")).toContainText("3/3 Pinpoint");
  // Every attempt is listed as its own entry: 3 testers × 8 tasks.
  await expect(page.getByTestId("attempts-table").locator("tbody tr")).toHaveCount(24);
  await page.getByTestId("dashboard-files").setInputFiles([files[0]]);
  await expect(page.getByText("1 file read · 1 session")).toBeVisible();
  await expect(page.getByTestId("study-note")).toHaveCount(0);
});

test("demo mode (?demo=1) runs the full test and sends nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one browser is enough");
  test.setTimeout(180_000);
  const bot = BOTS[0];
  let posts = 0;
  await page.clock.install({ time: new Date("2026-10-05T04:30:00Z") });
  await page.route("**/api/log", (route) => ((posts += 1), route.fulfill({ json: { ok: true } })));
  await page.goto("/test?demo=1");
  await expect(page.getByTestId("task-consent")).toBeVisible();
  await expect(page).toHaveURL(/\/test\?p=1&demo=1$/);
  await page.waitForLoadState("networkidle");
  await page.clock.pauseAt(new Date("2026-10-05T04:31:00Z"));
  await page.getByTestId("consent-check").check();
  await cont(page);
  await cont(page);
  await page.clock.fastForward(31_000);
  await page.getByTestId("tour-continue").click();
  for (const block of schedule(1).blocks) {
    await cont(page);
    if (block.condition === "B" && (block.block === 1 || schedule(1).blocks[0].condition === "A")) {
      for (let i = 0; i < 3; i++) await cont(page);
      await input(page).fill("beach ");
      await page.getByTestId("tutorial-continue").click();
    }
    for (const task of block.tasks) await runTask(page, bot, task, block.condition);
    await page.getByRole("radio", { name: block.condition === "A" ? "4" : "6" }).click();
    await cont(page);
  }
  await page.getByRole("radio", { name: bot.pref }).click();
  await cont(page);
  await expect(page.getByTestId("task-thanks-demo")).toBeVisible();
  await expect(page.getByTestId("download")).toHaveCount(0);
  expect(posts).toBe(0);
});
