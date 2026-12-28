import { expect, open, setPace, test } from "./helpers.mjs";

/** @typedef {typeof globalThis & { work: number[] }} Timed */

/** How much slower than this computer a phone may be, and how long its frames may take then. */
const SLOWER = 4;
const MOST = 8;
const FRAMES = 300;

// Chromium can slow the processor down by itself. But it does that by stopping the page for up to 10 ms at a
// time, so even a fixed sum takes twice as long on one frame as on the next. Multiplying is steadier.
test("a frame's work takes less than 8 ms on a slow phone, with every road full", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const timed = /** @type {Timed} */ (globalThis);
    timed.work = [];
    const ask = globalThis.requestAnimationFrame.bind(globalThis);
    globalThis.requestAnimationFrame = (draw) =>
      ask((now) => {
        const from = performance.now();
        draw(now);
        timed.work.push(performance.now() - from);
      });
  });
  await open(page);
  await setPace(page, "4×");
  const everything = page.getByRole("button", { name: "Send everything" });
  await everything.click();
  await everything.click();
  await page.evaluate(() => {
    /** @type {Timed} */ (globalThis).work = [];
  });
  await page.waitForFunction(
    (frames) => /** @type {Timed} */ (globalThis).work.length >= frames,
    FRAMES,
    // Otherwise Playwright looks on every frame, and its own frames would count too.
    { polling: 250 },
  );
  const work = await page.evaluate(() => /** @type {Timed} */ (globalThis).work);
  const sorted = work.map((time) => SLOWER * time).toSorted((a, b) => a - b);
  const [half = 0, most = 0] = [0.5, 0.95].map((part) => sorted.at(part * sorted.length) ?? 0);
  console.log(`    half the frames take ${half.toFixed(1)} ms, and 95% at most ${most.toFixed(1)}`);
  expect(most).toBeLessThan(MOST);
});
