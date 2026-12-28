import { defineConfig, devices } from "@playwright/test";

// Runs against the built page in all three browser engines, at the size of a phone and of a desktop.
//
// Set BASE_URL to test a copy that's already being served, such as the live page. It must end with a slash:
// the tests open "./".
const { BASE_URL: served } = process.env;
const PORT = 4174;

/** Tests that would do exactly the same at any size run at one. */
const ONCE = /@once/;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: "50%",
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL: served ?? `http://localhost:${PORT}/intersection/` },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: "speed.spec.mjs" },
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, testIgnore: "speed.spec.mjs" },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: "speed.spec.mjs" },
    {
      name: "chromium-phone",
      use: { ...devices["Pixel 7"] },
      ...{ testIgnore: "speed.spec.mjs", grepInvert: ONCE },
    },
    {
      name: "firefox-phone",
      use: { ...devices["Desktop Firefox"], viewport: { width: 375, height: 812 } },
      ...{ testIgnore: "speed.spec.mjs", grepInvert: ONCE },
    },
    {
      name: "webkit-phone",
      use: { ...devices["iPhone 15"] },
      ...{ testIgnore: "speed.spec.mjs", grepInvert: ONCE },
    },
    {
      // It measures time, so it runs when the others are done.
      name: "speed",
      use: { ...devices["Pixel 7"] },
      testMatch: "speed.spec.mjs",
      dependencies: ["chromium", "firefox", "webkit"],
    },
  ],
  ...(served
    ? {}
    : {
        webServer: {
          command: `npm run build && npx wrangler dev --port ${PORT}`,
          url: `http://localhost:${PORT}/intersection/`,
          reuseExistingServer: false,
          timeout: 60_000,
        },
      }),
});
