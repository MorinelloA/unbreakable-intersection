// 24 simulated hours of random abuse on each controller, with the same presses at the same times on both:
//
//   node tools/soak.mjs [--save]
//
// The proved controller may not crash once. The twin has to. The result has to match evidence/soak.json to the
// last digit, on any computer. With --save it's written there instead.
import { readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { loadEngine } from "../site/core/engine.mjs";
import { soak } from "./lib/soak.mjs";

/** @typedef {ReturnType<typeof soak>} Result */

const HOURS = 24;
const HOUR = 60 * 60;
const NAMES = /** @type {const} */ (["proved", "twin"]);
const evidence = new URL("../evidence/soak.json", import.meta.url);

/** One worker's share: every hour whose number leaves `share` when it's divided by `workers`. */
async function work() {
  /** @type {unknown} */
  const data = workerData;
  const { share, workers } = /** @type {{ share: number, workers: number }} */ (data);
  for (const name of NAMES) {
    const engine = await readFile(new URL(`../site/engines/${name}.wasm`, import.meta.url));
    const controller = await loadEngine(engine);
    for (let hour = share; hour < HOURS; hour += workers) {
      parentPort?.postMessage({ name, result: soak(controller, hour + 1, HOUR) });
    }
  }
}

/** @param {Result[]} results */
function total(results) {
  /** @param {(result: Result) => number} count */
  const sum = (count) => results.reduce((all, result) => all + count(result), 0);
  return {
    presses: sum(({ presses }) => presses),
    vehicles: sum(({ vehicles }) => vehicles),
    crashes: sum(({ crashes }) => crashes),
    hoursWithABrokenRule: sum(({ brokenRules }) => brokenRules),
    hitsOnFoot: sum(({ hits }) => hits),
    onFootAtRed: sum(({ atRed }) => atRed),
  };
}

async function soakBoth() {
  /** @type {{ name: string, result: Result }[]} */
  const all = [];
  // Half of the processor, so that the computer stays usable.
  const workers = Math.min(HOURS, Math.max(1, Math.floor(availableParallelism() / 2)));
  await Promise.all(
    Array.from({ length: workers }, (_, share) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { share, workers } });
      worker.on("message", (/** @type {{ name: string, result: Result }} */ one) => all.push(one));
      return new Promise((resolve, reject) => {
        worker.on("error", reject);
        worker.on("exit", resolve);
      });
    }),
  );
  /** @param {string} name */
  const of = (name) => all.filter((one) => one.name === name).map(({ result }) => result);
  /** @param {Result[]} results */
  const closestCall = (results) => Math.min(...results.map((result) => result.closestCall));
  // The twin skips the yellow, so its closest call would mean nothing.
  return {
    hours: HOURS,
    proved: { ...total(of("proved")), closestCall: closestCall(of("proved")) },
    twin: total(of("twin")),
  };
}

/** @param {string} problem */
function fail(problem) {
  console.error(`FAILED: ${problem}`);
  process.exit(1);
}

if (isMainThread) {
  const found = await soakBoth();
  const { proved, twin } = found;
  const text = `${JSON.stringify(found, null, 2)}\n`;
  console.log(text);
  if (proved.crashes + proved.hoursWithABrokenRule > 0) fail("the proved controller crashed");
  if (twin.crashes === 0) fail("the twin didn't crash");
  if (proved.hitsOnFoot + twin.hitsOnFoot > 0) fail("someone on foot was hit");
  if (proved.onFootAtRed + twin.onFootAtRed > 0) fail("someone was on the road at red");
  if (proved.closestCall <= 0) fail("a car was in the box when all red ended");
  if (process.argv.includes("--save")) writeFileSync(evidence, text);
  if (readFileSync(evidence, "utf8") !== text) fail("evidence/soak.json says something else");
} else {
  await work();
}
