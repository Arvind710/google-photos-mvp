import { expect, test, type Page, type Route } from "@playwright/test";
import { classic } from "./classic";

/**
 * Eval E7 · the search bar, keystroke by keystroke (edgecase.md §10B, SB1–SB36;
 * evals.md §7.8). Pinpoint in Classic unless a test says Ask. Real key presses,
 * not `fill`, wherever the order of keys is the point.
 */
test.use({ viewport: { width: 402, height: 874 } });

const PINPOINT = classic("/search?v=pinpoint");
const input = (page: Page) => page.getByTestId("search-input").first();
const bar = (page: Page) => page.getByTestId("token-input").first();
const chips = (page: Page) => bar(page).locator("[data-chip]");
const undo = (page: Page) => page.getByTestId("undo-snackbar");

async function open(page: Page, url = PINPOINT) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await input(page).focus();
}
async function removeByMenu(page: Page, label: string) {
  await chips(page).filter({ hasText: label }).first().click();
  await page.getByRole("menuitemradio", { name: "Remove" }).click();
}

test.describe("E7 · search bar: typing", () => {
  test("SB1 SB2 SB4 SB6 SB7: chips on a space; unknown words stay grey; re-parse; hedges; duplicates", async ({ page }) => {
    await open(page);
    await page.keyboard.type("cake ");
    await expect(chips(page)).toHaveText(["cake"]);
    await expect(input(page)).toHaveValue("");
    await page.keyboard.type("dog ");
    await expect(bar(page).locator("[data-ignored]")).toHaveText(["dog"]);
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("rohan ");
    await expect(chips(page)).toHaveText(["Rohan"]);
    await page.keyboard.type("wedding ");
    await expect(chips(page)).toHaveText(["Rohan's wedding"]);
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("maybe 2022 goa ");
    await expect(chips(page)).toHaveText(["~2022", "Goa"]);
    await expect(bar(page)).not.toContainText("maybe");
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("cake cake ");
    await expect(chips(page)).toHaveText(["cake"]);
  });

  test("SB3 SB5: a pause makes a chip; a half-typed word doesn't change the chips before it", async ({ page }) => {
    await open(page);
    await page.keyboard.type("goa sun");
    await expect(chips(page)).toHaveText(["Goa"]);
    await expect(input(page)).toHaveValue("sun");
    await page.keyboard.type("set");
    await expect(chips(page)).toHaveText(["Goa", "sunset"], { timeout: 3000 }); // the 700 ms pause
    await expect(input(page)).toHaveValue("");
  });

  test("SB10: the bar holds at most 200 characters", async ({ page }) => {
    await open(page);
    await input(page).fill("a".repeat(250));
    expect((await input(page).inputValue()).length).toBeLessThanOrEqual(200);
  });
});

test.describe("E7 · search bar: Backspace", () => {
  test("SB11 SB12 SB13: the PM's sequence — Riya, ⌫⌫, Riya, ⌫⌫ — three rounds, every key does something", async ({ page }) => {
    await open(page);
    for (let round = 0; round < 3; round++) {
      await page.keyboard.type("riya");
      await page.keyboard.press("Backspace"); // SB11: a letter
      await expect(input(page)).toHaveValue("riy");
      await page.keyboard.type("a ");
      await expect(chips(page), `round ${round}`).toHaveText(["Riya"]);
      await page.keyboard.press("Backspace"); // SB12: selects
      await expect(chips(page).first()).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Backspace"); // removes
      await expect(chips(page), `round ${round}`).toHaveCount(0);
      await expect(undo(page)).toBeVisible();
    }
    // Nothing hidden stayed behind: the search is empty, not "riya riya riya".
    await expect(page.getByTestId("status-main")).toHaveText("Type anything you remember — who, where, what, or roughly when.");
  });

  test("SB14 SB15 SB16: a grey word or bare hedges come back to the box; another key clears a selection", async ({ page }) => {
    await open(page);
    await page.keyboard.type("dog ");
    await page.keyboard.press("Backspace");
    await expect(input(page)).toHaveValue(/^dog\s?$/);
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("maybe the ");
    await page.keyboard.press("Backspace");
    await expect(input(page)).toHaveValue(/maybe the\s?$/);
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("goa ");
    await page.keyboard.press("Backspace");
    await expect(chips(page).first()).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.type("b");
    await expect(chips(page).first()).not.toHaveAttribute("aria-pressed", "true");
    await expect(chips(page)).toHaveText(["Goa"]);
  });

  test("SB17 SB18: a maybe chip takes its hedge; a middle chip goes and the others keep their certainty", async ({ page }) => {
    await open(page);
    await page.keyboard.type("maybe 2022 goa ");
    await removeByMenu(page, "2022");
    await expect(chips(page)).toHaveText(["Goa"]);
    await expect(chips(page).first()).toHaveAttribute("data-certainty", "sure");
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("goa sunset 2022 ");
    await chips(page).first().click();
    await page.getByRole("menuitemradio", { name: "Maybe (around)" }).click();
    await removeByMenu(page, "sunset");
    await expect(chips(page)).toHaveText(["~Goa", "2022"]);
  });

  test("SB19 SB21: a chip Check replaced, and a chip from a hint, can be removed", async ({ page }) => {
    await open(page);
    await page.keyboard.type("rohan wedding sangeet dance ");
    await page.locator('[data-sibling="Haldi"]').click();
    await expect(chips(page)).toHaveText(["Rohan's wedding", "Haldi", "dance"]);
    await removeByMenu(page, "Haldi");
    await expect(chips(page)).toHaveText(["Rohan's wedding", "dance"]);
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("cake ");
    await page.locator("[data-hint=\"Aarav's birthday\"]").click();
    await expect(chips(page)).toHaveText(["cake", "Aarav's birthday"]);
    await removeByMenu(page, "Aarav's birthday");
    await expect(chips(page)).toHaveText(["cake"]);
  });

  test("SB20: removing one AI-read chip keeps the other AI chips", async ({ page }) => {
    const term = (facet: string, values: string[], label: string) => ({ id: `${facet}:${values.join("|")}`, facet, values, certainty: "sure", label, origin: "ai" });
    await page.route("**/api/parse", (r: Route) => r.fulfill({ json: { ok: true, model: "stub", ms: 5, terms: [term("what", ["bill"], "bill"), term("what", ["ac repair"], "ac repair")], unmatched: ["guy", "came"] } }));
    await open(page);
    await page.keyboard.type("that bill when the ac guy came ");
    await expect(bar(page).locator('[data-chip="what:ac repair"]')).toBeVisible({ timeout: 5000 });
    await removeByMenu(page, "bill");
    await expect(chips(page)).toHaveText(["ac repair"]);
  });
});

test.describe("E7 · search bar: Clear, Undo, and nothing remembered", () => {
  test("SB22 SB23 SB24: Clear empties everything; Undo restores exactly; typing dismisses Undo", async ({ page }) => {
    await open(page);
    await page.keyboard.type("cake ");
    await page.locator("[data-hint=\"Aarav's birthday\"]").click();
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await expect(chips(page)).toHaveCount(0);
    await expect(undo(page)).toHaveCount(0);
    await expect(input(page)).toBeFocused();
    await page.keyboard.type("goa sunset ");
    await removeByMenu(page, "sunset");
    await undo(page).getByRole("button", { name: "Undo" }).click();
    await expect(chips(page)).toHaveText(["Goa", "sunset"]);
    await removeByMenu(page, "sunset");
    await expect(undo(page)).toBeVisible();
    await input(page).focus();
    await page.keyboard.type("b");
    await expect(undo(page)).toHaveCount(0);
  });

  test("SB25: after a removal, Today's search shows only the words still there", async ({ page }) => {
    await open(page, classic("/search?v=pinpoint&explore=1"));
    await page.keyboard.type("goa sunset 2022 ");
    await removeByMenu(page, "sunset");
    await page.getByRole("radio", { name: "Today's search" }).click();
    await expect(input(page)).toHaveValue(/^goa 2022\s?$/);
  });

  test("SB26 SB33: the search button opens a fresh search; Back from results keeps the words", async ({ page }) => {
    await open(page);
    await page.keyboard.type("goa sunset ");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("results-page")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(chips(page)).toHaveText(["Goa", "sunset"]);
    await page.getByRole("button", { name: "Close search" }).click();
    await expect(page).toHaveURL(/\/(\?.*)?$/);
    await page.getByRole("link", { name: "Search" }).click();
    await expect(page.getByTestId("search-sheet")).toBeVisible();
    await expect(chips(page)).toHaveCount(0);
    await expect(input(page)).toHaveValue("");
    // SB27: the submitted search is one of the two recent rows.
    await expect(page.getByTestId("search-sheet").getByRole("button", { name: "goa sunset", exact: true })).toBeVisible();
  });
});

test.describe("E7 · search bar: Enter, Show, results", () => {
  test("SB29 SB30: Enter commits the word in the box; Enter at zero does nothing", async ({ page }) => {
    await open(page);
    await page.keyboard.type("goa");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("results-page")).toBeVisible();
    await expect(chips(page)).toHaveText(["Goa"]);
    await open(page);
    await page.keyboard.type("dog");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("search-sheet")).toBeVisible();
    await expect(input(page)).toBeFocused();
  });

  test("SB31: Show tapped twice quickly opens one results page", async ({ page }) => {
    await open(page);
    await page.keyboard.type("cake ");
    const before = await page.evaluate(() => history.length);
    await page.getByTestId("show-button").dblclick();
    await expect(page.getByTestId("results-page")).toBeVisible();
    expect(await page.evaluate(() => history.length)).toBe(before + 1);
  });

  test("SB32: the results bar follows the same rules (⌫⌫ removes, Undo restores), live", async ({ page }) => {
    await open(page, classic("/search?q=goa%20sunset&v=pinpoint"));
    await expect(page.getByTestId("results")).toBeVisible();
    await input(page).focus();
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    await expect(chips(page)).toHaveText(["Goa"]);
    await expect(page.getByTestId("status-main")).toContainText("photos match");
    await undo(page).getByRole("button", { name: "Undo" }).click();
    await expect(chips(page)).toHaveText(["Goa", "sunset"]);
  });
});

test.describe("E7 · search bar: Ask's sentence", () => {
  test("SB34 SB35 SB36: the sentence, a removed chip leaving it, a sentence word coming back to the box", async ({ page }) => {
    await open(page, "/search?v=pinpoint&ask=1");
    await page.keyboard.type("goa in december ");
    await expect(bar(page).locator("[data-chip], [data-sentence]")).toHaveText(["Goa", "in", "December"]);
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    await expect(bar(page).locator("[data-chip], [data-sentence]")).toHaveText(["Goa", "in"]);
    await page.keyboard.press("Backspace");
    await expect(input(page)).toHaveValue(/^in\s?$/);
    await expect(chips(page)).toHaveText(["Goa"]);
  });
});

test.describe("E7 · Pinpoint reads as AI; More details; tips (P7)", () => {
  test("the panel, the results row, Check and Rescue carry the AI mark and words", async ({ page }) => {
    await open(page);
    await expect(page.getByTestId("pinpoint-panel").locator("[data-ai-label]").first()).toHaveText("AI search help");
    await expect(bar(page).locator('[data-glyph="ask"]')).toBeVisible();
    await page.keyboard.type("goa sunset 2022 ");
    await expect(page.getByTestId("rescue-card")).toContainText("AI spotted the likely mistake");
    await page.goto(classic("/search?q=cake&v=pinpoint"));
    const row = page.getByTestId("hint-row");
    await expect(row).toContainText("AI suggests:");
    // "More details" is pinned in view however many hints there are.
    await expect(row.getByTestId("more-details")).toBeInViewport({ ratio: 1 });
    await page.goto(classic("/search?q=rohan%20wedding%20sangeet%20dance&v=pinpoint"));
    await expect(page.getByTestId("check-row").locator("svg").first()).toBeVisible();
  });

  test("More details: everyday tab names, and a tab row that shows it scrolls", async ({ page }) => {
    await open(page);
    await page.keyboard.type("whiteboard ");
    await page.getByTestId("more-details").click();
    const tabs = page.getByRole("tab");
    await expect(tabs).toContainText(["Time", "Text in photo"]);
    await expect(page.getByRole("tab", { name: "Who" })).toHaveCount(0);
    await page.getByTestId("more-sheet").getByRole("button", { name: "Close" }).click();
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await page.keyboard.type("cake ");
    await page.getByTestId("more-details").click();
    await expect(tabs.first()).toHaveText("Person");
    const list = page.getByRole("tablist");
    const overflow = await list.evaluate((el) => el.scrollWidth > el.clientWidth);
    if (overflow) expect(await list.evaluate((el) => el.style.maskImage)).toContain("transparent");
  });

  test("tips: an empty Pinpoint search shows tappable examples that run; not in Today's search", async ({ page }) => {
    for (const url of [classic("/search?v=pinpoint"), "/search"]) {
      await open(page, url);
      const tips = page.getByTestId("tip");
      await expect(tips).toHaveCount(6);
      await tips.filter({ has: page.locator('[data-q="cake"]') }).or(page.locator('[data-testid="tip"][data-q="cake"]')).first().click();
      await expect(chips(page)).toHaveText(["cake"]);
      await expect(page.getByTestId("status-main")).toHaveText("43 photos match · too many for one screen");
      await expect(page.getByTestId("pinpoint-tips")).toHaveCount(0);
    }
    await page.goto(classic("/search"));
    await expect(page.getByTestId("pinpoint-tips")).toHaveCount(0);
  });
});
