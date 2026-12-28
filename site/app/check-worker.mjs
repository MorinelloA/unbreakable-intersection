// Runs a controller through every case, away from the page so that the cars keep moving.
import { loadEngine } from "../core/engine.mjs";
import { everyCase } from "../core/every-case.mjs";

/** @typedef {import("../core/every-case.mjs").Progress & { seconds: number }} Report */

/**
 * @param {ArrayBuffer} bytes An engine file.
 * @param {(report: Report) => void} report Called many times, the last time with `done`.
 */
export async function checkEveryCase(bytes, report) {
  const controller = await loadEngine(bytes);
  const from = performance.now();
  const steps = everyCase(controller);
  for (;;) {
    const { value } = steps.next();
    report({ ...value, seconds: (performance.now() - from) / 1000 });
    if (value.done) return;
  }
}

/** @param {MessageEvent<{ bytes: ArrayBuffer }>} message */
function hear({ data: { bytes } }) {
  checkEveryCase(bytes, (report) => postMessage(report)).catch((/** @type {unknown} */ error) =>
    postMessage({ error: String(error) }),
  );
}
addEventListener("message", hear);
