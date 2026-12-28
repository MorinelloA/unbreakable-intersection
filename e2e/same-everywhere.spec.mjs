// What only a real browser can show: its WebAssembly and its arithmetic give the same as Node's do.
import { World } from "../site/core/sim/world.mjs";
import { answersOf, provedAnswers } from "../tests/support/answers.mjs";
import { loadNamed } from "../tests/support/engines.mjs";
import { abuse, positions } from "../tests/support/worlds.mjs";
import { expect, open, test } from "./helpers.mjs";

/** @typedef {import("../site/core/every-case.mjs").Controller} Controller */

/**
 * Ten minutes at an intersection, with everyone's exact position once a second.
 * @param {typeof World} Place
 * @param {Controller} controller
 * @param {typeof abuse} bother
 * @param {typeof positions} look
 */
function longRun(Place, controller, bother, look) {
  const world = new Place(controller, { seed: 77, hasArrivals: true });
  const seen = [];
  for (let step = 0; step < 600 * 32; step++) {
    bother(world, step);
    world.step();
    if (step % 32 === 0) seen.push(look(world));
  }
  return seen;
}

/**
 * Code that runs in the page, with the page's own modules. The functions are the ones that ran in Node.
 * @param {string} engine
 * @param {string} result
 */
const inThePage = (engine, result) => `(async () => {
  const { loadEngine } = await import("./core/engine.mjs");
  const { World } = await import("./core/sim/world.mjs");
  const file = await fetch("./engines/${engine}.wasm");
  const controller = await loadEngine(await file.arrayBuffer());
  return ${result};
})()`;

test("the engine gives the proved build's 6,603,264 answers @once", async ({ page }) => {
  await open(page);
  const code = `(async ({ states, words }) => ({
    states,
    sha256: Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", words)),
      (byte) => byte.toString(16).padStart(2, "0")).join(""),
  }))((${answersOf.toString()})(controller))`;
  expect(await page.evaluate(inThePage("proved", `await ${code}`))).toEqual({
    states: 12_897,
    sha256: provedAnswers(),
  });
});

for (const name of /** @type {const} */ (["proved", "twin"])) {
  test(`ten minutes with the ${name} controller go as they do in Node @once`, async ({ page }) => {
    await open(page);
    const [run, bother, look] = [longRun, abuse, positions].map(String);
    /** @type {string[]} */
    const seen = await page.evaluate(
      inThePage(name, `(${run})(World, controller, (${bother}), (${look}))`),
    );
    const expected = longRun(World, await loadNamed(name), abuse, positions);
    expect(seen).toHaveLength(600);
    expect(seen.findIndex((moment, second) => moment !== expected.at(second))).toBe(-1);
  });
}

test("Check every case passes the proved controller and refuses the twin", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Check every case" }).click();
  await expect(page.locator("#proved-cases")).toHaveText("6,603,264", { timeout: 45_000 });
  await expect(page.locator("#proved-verdict")).toHaveText(
    /^All passed, in [\d.]+ seconds\. That's 12,897 states with 512 inputs each\.$/,
  );
  await expect(page.locator("#twin-verdict")).toHaveText(
    /^Broke a rule after [\d.]+ seconds\. North straight went from green to red with no yellow\./,
    { timeout: 45_000 },
  );
  await expect(page.locator("#twin-cases")).toHaveText("819,265");
});
