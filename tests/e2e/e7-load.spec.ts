import { expect, test } from "@playwright/test";

/**
 * Eval E7 (P7), evals §7.4 and spec §15.3.
 * Cold open: a fresh browser on "Fast 4G" (9 Mbps down, 1.5 up, 60 ms latency) and a
 * 4× slower CPU; the largest paint lands in under 3 s and nothing shifts (CLS < 0.05).
 * Offline: once loaded, the demo beats still work with no network; the AI is simply off.
 * Chromium only (the throttling is a Chrome DevTools feature).
 */
test.use({ viewport: { width: 402, height: 874 } });

for (const path of ["/", "/search?v=pinpoint", "/test?p=40"]) {
  test(`cold open on Fast 4G: ${path} paints in < 3 s with no layout shift`, async ({ page, browserName }, info) => {
    test.skip(browserName !== "chromium" || info.project.name !== "desktop", "Chrome's network and CPU throttling");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      const w = window as unknown as { __lcp: number; __cls: number };
      w.__lcp = 0;
      w.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => {
          const s = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
          if (!s.hadRecentInput) w.__cls += s.value;
        }),
      ).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const { lcp, cls } = await page.evaluate(() => {
      const w = window as unknown as { __lcp: number; __cls: number };
      return { lcp: w.__lcp, cls: w.__cls };
    });
    console.log(`${path}: LCP ${Math.round(lcp)} ms, CLS ${cls.toFixed(3)}`);
    expect(lcp, `${path} largest contentful paint (ms)`).toBeLessThan(3000);
    expect(cls, `${path} cumulative layout shift`).toBeLessThan(0.05);
  });
}

test("offline after load: the headline beats still work, and the AI is simply off", async ({ page, context }, info) => {
  test.skip(info.project.name !== "iphone", "one browser");
  // As in the room: open the app, then lose the network, then go to Search.
  await page.goto("/?v=pinpoint&explore=1");
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("link", { name: "Search" }).click();
  const input = page.getByTestId("search-input");
  await expect(input).toBeVisible();
  await input.fill("goa sunset 2022 ");
  await expect(page.getByTestId("rescue-lead")).toHaveText("Without “2022”, there are 6 photos — all from Dec 2021.");
  await page.getByRole("button", { name: "Make “2022” a maybe" }).click();
  await page.getByTestId("show-button").click();
  await expect(page.getByTestId("results")).toBeVisible();
  // Back to the sheet and forward again, still offline.
  await page.goBack();
  await expect(page.getByTestId("search-sheet")).toBeVisible();
  await page.goForward();
  await expect(page.getByTestId("results")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByTestId("search-sheet")).toBeVisible();
  await page.getByTestId("token-input").first().getByRole("button", { name: "Clear" }).click();
  await input.fill("cake ");
  await expect(page.getByTestId("status-main")).toHaveText("43 photos match · too many for one screen");
  // A sentence the local parser can't fully read would ask the AI; offline, the local reading stands, silently.
  await input.fill("that bill when the ac guy came, feb or march i think");
  await expect(page.getByTestId("status-main")).toContainText("photos match");
  await page.waitForTimeout(2500);
  await expect(page.getByTestId("token-input").first().locator('[data-chip="what:ac repair"]')).toHaveCount(0);
  await context.setOffline(false);
});
