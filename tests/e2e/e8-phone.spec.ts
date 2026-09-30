import { expect, test, type Page } from "@playwright/test";
import { classic } from "./classic";

/**
 * Eval E7 · phone (evals.md §7.7.1, edgecase.md §10A): the keyboard, the two
 * viewports, typing on results, Ask mode's words and title, touch taps, and
 * the viewer's sheet. Browser engines here have no soft keyboard, so an init
 * script replaces `window.visualViewport` with one the test controls:
 * `__kb(height, offsetTop)` "opens" a keyboard of that height (0 closes it),
 * and `offsetTop` > 0 leaves the visual viewport shifted, as iOS sometimes
 * does after the keyboard closes (Docs/a.png). Like iOS, any window scroll
 * re-aligns it. What only a real phone shows is in evals §7.7.2.
 */

const KEYBOARD = 336; // an iPhone keyboard with the predictive bar, in pt

function fakeViewport() {
  let kb = 0;
  let offset = 0;
  const listeners: Record<string, Set<EventListener>> = { resize: new Set(), scroll: new Set() };
  const vv = {
    get height() {
      return window.innerHeight - kb - offset;
    },
    get width() {
      return window.innerWidth;
    },
    get offsetTop() {
      return offset;
    },
    offsetLeft: 0,
    pageLeft: 0,
    get pageTop() {
      return window.scrollY + offset;
    },
    scale: 1,
    onresize: null,
    onscroll: null,
    addEventListener: (type: string, f: EventListener) => listeners[type]?.add(f),
    removeEventListener: (type: string, f: EventListener) => listeners[type]?.delete(f),
    dispatchEvent: () => true,
  };
  Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
  const fire = (type: string) => listeners[type].forEach((f) => f(new Event(type)));
  const w = window as unknown as Record<string, unknown>;
  w.__kb = (height: number, offsetTop = 0) => {
    kb = height;
    offset = offsetTop;
    fire("resize");
  };
  w.__offset = () => offset;
  // Leave the view shifted without any event, as when iOS never reports the change.
  w.__shift = (o: number) => (offset = o);
  // iOS re-aligns the visual viewport when the page scrolls.
  const scrollTo = window.scrollTo.bind(window) as (x: number, y: number) => void;
  window.scrollTo = ((x: number, y: number) => {
    if (offset && !kb) {
      offset = 0;
      fire("scroll");
    }
    scrollTo(x, y);
  }) as typeof window.scrollTo;
}

const kb = (page: Page, height: number, offsetTop = 0) => page.evaluate(([h, o]) => (window as unknown as { __kb: (h: number, o: number) => void }).__kb(h, o), [height, offsetTop]);
const offsetTop = (page: Page) => page.evaluate(() => (window as unknown as { __offset: () => number }).__offset());
const blur = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const box = async (page: Page, testId: string) => (await page.getByTestId(testId).first().boundingBox())!;

test.describe("E7 · phone: keyboard and viewport", () => {
  test.skip(({ isMobile }) => !isMobile, "the phone layout (no desktop frame)");
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(fakeViewport);
  });

  test("PH1–PH2: the Ask bar rides on the keyboard, and Pinpoint's panel fits above it", async ({ page }) => {
    await page.goto("/search?ask=1");
    await page.waitForLoadState("networkidle");
    const input = page.getByPlaceholder("Search or ask");
    await input.focus();
    await kb(page, KEYBOARD);
    const vh = page.viewportSize()!.height;
    const form = (await input.locator("xpath=ancestor::form").boundingBox())!;
    expect(form.y + form.height).toBeLessThanOrEqual(vh - KEYBOARD + 1);
    expect(form.y + form.height).toBeGreaterThan(vh - KEYBOARD - 16);
    await expect(input).toBeFocused();

    // Pinpoint in Ask mode: the panel floats above the lifted bar, inside the screen.
    await page.goto("/search?ask=1&v=pinpoint");
    await page.waitForLoadState("networkidle");
    const bar = page.getByTestId("search-input");
    await bar.focus();
    await kb(page, KEYBOARD);
    await bar.pressSequentially("cake ");
    const panel = (await page.getByTestId("pinpoint-panel").locator("..").boundingBox())!; // its scroll box
    const pill = await box(page, "token-input");
    expect(pill.y + pill.height).toBeLessThanOrEqual(vh - KEYBOARD + 1);
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(pill.y);
    await expect(bar).toBeFocused();
  });

  test("PH3–PH4: when the keyboard closes with the view left shifted, the page re-aligns, and Photos opens with its header", async ({ page }) => {
    await page.goto("/search?ask=1");
    await page.waitForLoadState("networkidle");
    const input = page.getByPlaceholder("Search or ask");
    await input.focus();
    await kb(page, KEYBOARD);
    // The keyboard goes away, but the visual viewport stays 70 pt down (Docs/a.png).
    await blur(page);
    await kb(page, 0, 70);
    await expect.poll(() => offsetTop(page)).toBe(0);
    const vh = page.viewportSize()!.height;
    const form = (await input.locator("xpath=ancestor::form").boundingBox())!;
    expect(Math.abs(vh - 12 - (form.y + form.height))).toBeLessThanOrEqual(2); // no gap under the bar
    await expect(page.getByRole("button", { name: "Back" })).toBeInViewport();

    // Docs/b.png: the shift carried into the Photos tab. Now it's re-aligned on arrival.
    await page.evaluate(() => (window as unknown as { __shift: (o: number) => void }).__shift(70));
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/(\?.*)?$/);
    await expect.poll(() => offsetTop(page)).toBe(0);
    const avatar = page.getByRole("link", { name: "Account" });
    await expect(avatar).toBeInViewport();
    expect((await avatar.boundingBox())!.y).toBeGreaterThanOrEqual(0);
  });

  test("PH5: typing a follow-up on Pinpoint's Ask results never shows the loading shimmer or loses the keyboard", async ({ page }) => {
    await page.goto("/search?q=riya&v=pinpoint&ask=1");
    await expect(page.getByTestId("ask-summary")).toBeVisible();
    const input = page.getByTestId("search-input");
    await input.focus();
    await kb(page, KEYBOARD);
    const el = await input.elementHandle();
    for (const key of " goa") {
      await page.keyboard.type(key);
      await expect(page.getByTestId("ask-shimmer")).toHaveCount(0);
      expect(await page.evaluate((e) => document.activeElement === e, el)).toBe(true);
    }
    await expect(page.getByTestId("ask-title")).toHaveText("Riya goa");
    const pill = await box(page, "token-input");
    expect(pill.y + pill.height).toBeLessThanOrEqual(page.viewportSize()!.height - KEYBOARD + 1);
  });

  test("PH6: typing on Pinpoint's classic results keeps the bar where it is while the grid shrinks", async ({ page }) => {
    await page.goto(classic("/search?q=riya&v=pinpoint"));
    await expect(page.getByTestId("results")).toBeVisible();
    const input = page.getByTestId("search-input");
    await input.focus();
    await kb(page, KEYBOARD);
    const y0 = (await box(page, "token-input")).y;
    for (const key of " goa") {
      await page.keyboard.type(key);
      expect(Math.abs((await box(page, "token-input")).y - y0)).toBeLessThanOrEqual(1);
    }
    await expect(input).toBeFocused();
  });

  test("PH9: a touch tap right after typing lands (Haldi), with the keyboard open", async ({ page }) => {
    await page.goto(classic("/search?v=pinpoint"));
    await page.waitForLoadState("networkidle");
    const input = page.getByTestId("search-input");
    await input.tap();
    await kb(page, KEYBOARD);
    await input.pressSequentially("rohan wedding sangeet dance ");
    await page.locator('[data-sibling="Haldi"]').tap();
    await expect(page.getByTestId("token-input").locator("[data-chip]")).toHaveText(["Rohan's wedding", "Haldi", "dance"]);
  });

  test("PH13: when the view is panned (iOS Chrome's toolbars, the keyboard), the Classic search bar stays on screen", async ({ page }) => {
    for (const url of ["/search", "/search?v=pinpoint", "/search?q=cake&v=pinpoint", "/search?q=cake"]) {
      await page.goto(classic(url));
      await page.waitForLoadState("networkidle");
      const input = page.getByTestId("search-input").first();
      if (await input.count()) await input.focus();
      // The visible area starts 120 pt below the layout's top.
      await kb(page, url.includes("q=") && !url.includes("pinpoint") ? 0 : KEYBOARD, 120);
      const bar = url === "/search?q=cake" ? page.getByTestId("query-chip") : page.getByRole("search").first();
      await expect.poll(async () => (await bar.boundingBox())!.y).toBeGreaterThanOrEqual(120);
      expect((await bar.boundingBox())!.y).toBeLessThan(120 + 80);
      await kb(page, 0, 0);
    }
  });

  test.describe("PH12: iPhone SE", () => {
    test.use({ viewport: { width: 375, height: 667 } });
    test("with the keyboard open, the status line and first hint are above it", async ({ page }) => {
      await page.goto(classic("/search?v=pinpoint"));
      await page.waitForLoadState("networkidle");
      const input = page.getByTestId("search-input");
      await input.focus();
      await kb(page, KEYBOARD);
      await input.pressSequentially("cake ");
      const visible = 667 - KEYBOARD;
      const status = await box(page, "status-main");
      const hint = (await page.locator("[data-hint]").first().boundingBox())!;
      expect(status.y + status.height).toBeLessThanOrEqual(visible);
      expect(hint.y + hint.height).toBeLessThanOrEqual(visible);
    });
  });
});

test.describe("E7 · phone: Ask mode's words and title", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("PH7: Ask bars say 'Search or ask' / 'Search or follow up' with the sparkle glyph; Classic keeps its own", async ({ page }) => {
    await page.goto(classic("/search?v=pinpoint"));
    await expect(page.getByPlaceholder("Search your photos")).toBeVisible();
    // Pinpoint's bar is the AI's, in Classic too (P7); Today's Classic bar keeps the plain magnifier.
    await expect(page.getByTestId("token-input").locator('[data-glyph="ask"]')).toBeVisible();

    await page.goto("/search?v=pinpoint&ask=1");
    await expect(page.getByPlaceholder("Search or ask")).toBeVisible();
    await expect(page.getByTestId("token-input").locator('[data-glyph="ask"]')).toBeVisible();

    await page.goto("/search?q=riya&v=pinpoint&ask=1");
    await expect(page.getByRole("textbox", { name: "Search or follow up" })).toBeAttached();
    await expect(page.getByTestId("token-input").locator('[data-glyph="ask"]')).toBeVisible();

    await page.goto(classic("/search?q=cake&ask=1"));
    await expect(page.getByTestId("ask-pill")).toContainText("Search or follow up");
    await expect(page.getByTestId("ask-pill").locator('[data-glyph="ask"]')).toBeVisible();
  });

  test("PH8: the chat title is what's entered now: a removed chip leaves it, a follow-up joins it", async ({ page }) => {
    await page.goto("/search?q=goa%20sunset&v=pinpoint&ask=1");
    await expect(page.getByTestId("ask-title")).toHaveText("Goa sunset");
    // A chip in the bottom pill opens its menu upwards, on screen.
    await page.locator("[data-chip]").first().click();
    const remove = page.getByRole("menuitemradio", { name: "Remove" });
    await expect(remove).toBeInViewport();
    await remove.click();
    await expect(page.getByTestId("ask-title")).toHaveText("Sunset");
    await page.getByTestId("search-input").focus();
    await page.keyboard.type(" beach");
    await expect(page.getByTestId("ask-title")).toHaveText("Sunset beach");

    // Today's search: a new search after a follow-up takes the new name.
    await page.goto(classic("/search?q=cake&ask=1"));
    await expect(page.getByTestId("ask-title")).toHaveText("Cake");
    await page.getByTestId("ask-pill").click();
    const input = page.getByPlaceholder("Search or ask");
    await input.fill("goa");
    await input.press("Enter");
    await expect(page.getByTestId("ask-title")).toHaveText("Goa");
  });

  test("PH14: in Ask mode, Pinpoint's bar keeps the sentence and tiles the details; Classic stays chips only", async ({ page }) => {
    await page.goto("/search?v=pinpoint&ask=1");
    await page.waitForLoadState("networkidle");
    const bar = page.getByTestId("token-input");
    await page.getByTestId("search-input").pressSequentially("goa in december ");
    await expect(bar.locator("[data-chip], [data-sentence]")).toHaveText(["Goa", "in", "December"]);
    // A hedge word is said by the dashed chip, not repeated as text.
    await bar.getByRole("button", { name: "Clear" }).click();
    await page.getByTestId("search-input").pressSequentially("goa maybe 2022 ");
    await expect(bar.locator("[data-chip], [data-sentence]")).toHaveText(["Goa", "~2022"]);
    await page.getByTestId("show-button").click();
    await expect(page.getByTestId("ask-title")).toHaveText("Goa maybe 2022");
    await expect(page.getByTestId("token-input").locator("[data-chip], [data-sentence]")).toHaveText(["Goa", "~2022"]);

    await page.goto(classic("/search?v=pinpoint"));
    await page.getByTestId("search-input").pressSequentially("goa in december ");
    await expect(page.getByTestId("token-input").locator("[data-sentence]")).toHaveCount(0);
    await expect(page.getByTestId("token-input").locator("[data-chip]")).toHaveText(["Goa", "December"]);
  });

  test("Clear and chips in Ask's bottom bar take one tap (the bar doesn't shrink mid-tap)", async ({ page }) => {
    await page.goto("/search?v=pinpoint&ask=1");
    await page.waitForLoadState("networkidle");
    const bar = page.getByTestId("token-input");
    const input = page.getByTestId("search-input");
    await input.pressSequentially("goa sunset 2022 ");
    await bar.locator("[data-chip]").first().click();
    await expect(page.getByTestId("chip-popover")).toBeVisible();
    await page.keyboard.press("Escape");
    await bar.getByRole("button", { name: "Clear" }).click();
    await expect(bar.locator("[data-chip]")).toHaveCount(0);
    await expect(input).toHaveValue("");
  });

  test("defaults: the app opens in Pinpoint and Ask; ?v=today&ask=0 is the app as it is", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByTestId("search-sheet")).toHaveAttribute("data-version", "pinpoint");
    await expect(page.getByTestId("search-sheet")).toHaveAttribute("data-mode", "ask");
    await page.goto("/search?v=today&ask=0");
    await expect(page.getByTestId("search-sheet")).not.toHaveAttribute("data-version", "pinpoint");
    await expect(page.getByPlaceholder("Search your photos")).toBeVisible();
  });

  test("an Ask summary cut at three lines always offers Show more (and Show less)", async ({ page }) => {
    let cuts = 0;
    for (const width of [402, 320]) {
      await page.setViewportSize({ width, height: 874 });
      for (const q of ["cake", "riya", "goa", "diwali", "snow", "mom", "holi 2025", "whiteboard", "kabir", "aarav"]) {
        await page.goto(classic(`/search?q=${encodeURIComponent(q)}&ask=1`));
        const summary = page.getByTestId("ask-summary");
        await expect(summary).toBeVisible();
        const cut = await summary.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
        await expect(page.getByTestId("ask-more"), `${q} at ${width}`).toHaveCount(cut ? 1 : 0);
        if (cut) {
          cuts++;
          await page.getByTestId("ask-more").click();
          await expect(page.getByTestId("ask-more")).toHaveText("Show less");
          expect(await summary.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
        }
      }
    }
    expect(cuts).toBeGreaterThan(0); // the rule was exercised, not passed vacuously
  });

  test("the viewport readout shows only with ?debug=viewport", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByTestId("viewport-debug")).toHaveCount(0);
    await page.goto("/search?debug=viewport");
    await expect(page.getByTestId("viewport-debug")).toContainText("inner");
  });

  test("PH11: no tap flash and no long-press callout", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("-webkit-tap-highlight-color"))).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    // Desktop engines drop the iOS-only property when parsing, so read the served CSS.
    const css = await page.evaluate(async () => (await Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => fetch(l.href).then((r) => r.text())))).join(" "));
    expect(css).toMatch(/-webkit-touch-callout:\s*none/);
  });
});

test.describe("E7 · phone: the viewer's info sheet follows the finger (PH10)", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  async function openViewer(page: Page) {
    await page.goto(classic("/search?q=goa%20sunset"));
    await page.locator('[data-section="best"] [data-item]').first().click();
    await expect(page.getByTestId("viewer")).toBeVisible();
    const vb = (await page.getByTestId("viewer").boundingBox())!;
    return { x: vb.x + vb.width / 2, bottom: vb.y + vb.height, midY: vb.y + vb.height * 0.6 };
  }

  test("a drag up moves the sheet with the finger and opens it; a short one springs back", async ({ page }) => {
    const v = await openViewer(page);
    const sheet = page.getByTestId("info-sheet");
    await page.mouse.move(v.x, v.midY);
    await page.mouse.down();
    await page.mouse.move(v.x, v.midY - 150, { steps: 15 });
    // Mid-drag: the sheet's top is where the finger has pulled it.
    const mid = (await sheet.boundingBox())!;
    expect(Math.abs(mid.y - (v.bottom - 150))).toBeLessThanOrEqual(6);
    await page.mouse.move(v.x, v.midY - 320, { steps: 15 });
    await page.mouse.up();
    await expect(sheet).toHaveAttribute("data-open", "true");
    await expect(sheet.getByText(/· \d{1,2}:\d\d [AP]M/)).toBeVisible();
    await page.waitForTimeout(350); // the settle animation

    // Down on the open sheet (content at its top): it follows and closes.
    const sb = (await sheet.boundingBox())!;
    await page.mouse.move(v.x, sb.y + 12);
    await page.mouse.down();
    await page.mouse.move(v.x, sb.y + 120, { steps: 12 });
    const moved = (await sheet.boundingBox())!;
    expect(moved.y).toBeGreaterThan(sb.y + 90);
    await page.mouse.move(v.x, sb.y + 320, { steps: 12 });
    await page.mouse.up();
    await expect(sheet).toHaveAttribute("data-open", "false");
    await expect(page.getByTestId("viewer")).toBeVisible();

    // A short, slow drag springs back closed.
    await page.mouse.move(v.x, v.midY);
    await page.mouse.down();
    await page.mouse.move(v.x, v.midY - 25, { steps: 20 });
    await page.mouse.up();
    await expect(sheet).toHaveAttribute("data-open", "false");
  });

  test.describe("on a short screen, where the details scroll", () => {
    test.use({ viewport: { width: 402, height: 560 } });
    test("a drag down on a scrolled sheet doesn't close it", async ({ page }) => {
      const v = await openViewer(page);
      const sheet = page.getByTestId("info-sheet");
      await page.mouse.move(v.x, v.midY);
      await page.mouse.down();
      await page.mouse.move(v.x, v.midY - 250, { steps: 15 });
      await page.mouse.up();
      await expect(sheet).toHaveAttribute("data-open", "true");
      expect(await sheet.evaluate((el) => el.scrollHeight > el.clientHeight + 20)).toBe(true);
      await sheet.evaluate((el) => (el.scrollTop = 40));
      const sb = (await sheet.boundingBox())!;
      await page.mouse.move(v.x, sb.y + 40);
      await page.mouse.down();
      await page.mouse.move(v.x, sb.y + 300, { steps: 12 });
      await page.mouse.up();
      await expect(sheet).toHaveAttribute("data-open", "true");
    });
  });
});

test.describe("The results ⋯ menu: Pinpoint on and off where the results are", () => {
  test.use({ viewport: { width: 402, height: 874 } });

  test("Classic: the app's rows (Docs/c.png) plus Pinpoint; switching it on is the reveal", async ({ page }) => {
    await page.goto(classic("/search?q=goa%20sunset%202022"));
    await expect(page.getByText("Try searching for a similar word")).toBeVisible();
    await page.getByRole("button", { name: "More options" }).click();
    const menu = page.getByTestId("results-menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem")).toHaveText(["Shared with me", "Select", "Layout", "Can't find photo or video", "Send feedback", "Help"]);
    await expect(menu.getByText("Include")).toBeVisible();
    await menu.getByTestId("menu-switch-pinpoint").click();
    await expect(menu).toHaveCount(0);
    await expect(page).not.toHaveURL(/v=today/);
    await expect(page.getByTestId("rescue-lead")).toHaveText("Without “2022”, there are 6 photos — all from Dec 2021.");
  });

  test("Pinpoint: switching off keeps the words, including ones refined on the results page", async ({ page }) => {
    await page.goto(classic("/search?q=cake&v=pinpoint"));
    await expect(page.getByTestId("pinpoint-refine")).toBeVisible();
    await page.getByTestId("search-input").focus();
    await page.keyboard.type(" aarav");
    await page.getByRole("button", { name: "More options" }).click();
    await expect(page.getByTestId("menu-switch-pinpoint")).toHaveAttribute("aria-checked", "true");
    await page.getByTestId("menu-switch-pinpoint").click();
    await expect(page.getByTestId("query-chip")).toHaveText("cake aarav");
    await expect(page).toHaveURL(/v=today/);
    await expect(page).toHaveURL(/q=cake%20aarav/);
  });

  test("Ask: the Gemini-on rows (4-11 n); New search opens an empty sheet", async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 520 }); // short enough that the menu reaches the bottom pill
    await page.goto(classic("/search?q=cake&ask=1"));
    await page.getByRole("button", { name: "More options" }).click();
    const menu = page.getByTestId("results-menu");
    await expect(menu.getByRole("menuitem")).toHaveText(["Select", "Layout", "Can't find photo or video", "Send feedback", "Help", "Retry", "New search", "Which one is you?", "Names and relationships", "Remember List"]);
    await expect(menu.getByRole("menuitem", { name: "Select" })).toHaveCSS("pointer-events", "none");
    // Nothing on the page (Ask's bottom pill) draws over the menu: its last row is on top.
    const last = menu.getByRole("menuitem", { name: "Remember List" });
    await last.scrollIntoViewIfNeeded();
    const b = (await last.boundingBox())!;
    expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-testid="results-menu"]'), [b.x + b.width / 2, b.y + b.height / 2])).toBe(true);
    await menu.getByRole("menuitem", { name: "New search" }).click();
    await expect(page.getByTestId("search-sheet")).toBeVisible();
    await expect(page.getByPlaceholder("Search or ask")).toHaveValue("");
  });
});
