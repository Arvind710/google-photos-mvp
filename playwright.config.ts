import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end evals run against a production build, not the dev server,
 * because what's being asserted is what Vercel serves. Set EVAL_BASE_URL to
 * run against the deployed URL (`npm run e2e:prod`), with one worker: two
 * workers over the network made Vercel time out a resource at random in the
 * Myntra MVP, and one worker fixed it.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  timeout: 60_000,
  workers: process.env.CI ? 1 : 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "line" : [["list"]],
  use: {
    baseURL: process.env.EVAL_BASE_URL ?? "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [
    // iPhone first: the demo phone and most testers (evals.md §7).
    { name: "iphone", use: { ...devices["iPhone 13"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // The device matrix (evals §7.5, P7): the demo path on a small iPhone and on Android Chrome.
    { name: "iphone-se", use: { ...devices["iPhone SE"] }, testMatch: /walkthrough\.spec\.ts/ },
    { name: "pixel7", use: { ...devices["Pixel 7"] }, testMatch: /walkthrough\.spec\.ts/ },
  ],
  webServer: process.env.EVAL_BASE_URL
    ? undefined
    : {
        // The AI parser is switched off in local runs (criterion 13, and no paid calls
        // from tests); tests that need it stub /api/parse in the page.
        command: "npm run build && PARSE_ENABLED=false npx next start --port 3100",
        url: "http://127.0.0.1:3100",
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
      },
});
