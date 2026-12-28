import AxeBuilder from "@axe-core/playwright";
import { test as base, expect } from "@playwright/test";

/** @typedef {import("@playwright/test").Page} Page */

/**
 * Every test also fails if the page asks any other site for something, or reports an error.
 * @type {import("@playwright/test").TestType<
 *   import("@playwright/test").PlaywrightTestArgs
 *     & import("@playwright/test").PlaywrightTestOptions
 *     & { mayFail: boolean },
 *   import("@playwright/test").PlaywrightWorkerArgs
 * >}
 */
export const test = base.extend({
  /** For the tests that break the page on purpose. */
  mayFail: [false, { option: true }],
  page: async ({ page, baseURL, mayFail }, use) => {
    const { origin } = new URL(baseURL ?? "");
    /** @type {string[]} */
    const elsewhere = [];
    /** @type {string[]} */
    const errors = [];
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== origin) elsewhere.push(request.url());
    });
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await use(page);
    expect(elsewhere, "requests to other sites").toEqual([]);
    if (!mayFail) expect(errors, "errors").toEqual([]);
  },
});

export { expect };

/** @param {Page} page */
export const status = (page) => page.locator("#status");

/**
 * Opens the page and waits until the road is open.
 * @param {Page} page
 */
export async function open(page) {
  await page.goto("./");
  await expect(page.locator("#cover")).toBeHidden();
}

/**
 * @param {Page} page
 * @param {"½×" | "1×" | "2×" | "4×"} pace
 */
export async function setPace(page, pace) {
  await page.getByRole("radio", { name: pace }).check();
}

/**
 * @param {Page} page
 * @param {"Proved" | "Twin"} name
 */
export async function useController(page, name) {
  await page.getByRole("radio", { name }).check();
}

/**
 * What's on the canvas right now.
 * @param {Page} page
 */
export const picture = (page) =>
  page.locator("#scene").evaluate((canvas) => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("no canvas");
    return canvas.toDataURL();
  });

/**
 * The button that says Pause, or Play while it's paused.
 * @param {Page} page
 * @param {"Pause" | "Play"} name
 */
export const playButton = (page, name) => page.getByRole("button", { name, exact: true });

/**
 * Waits until the page has had the chance to draw this many times.
 * @param {Page} page
 * @param {number} count
 */
export const drawFrames = (page, count) =>
  page.evaluate(async (frames) => {
    for (let frame = 0; frame < frames; frame++) {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    }
  }, count);

/** @param {Page} page */
export async function expectNoViolations(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
}
