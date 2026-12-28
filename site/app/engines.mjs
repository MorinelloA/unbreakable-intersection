// Fetches the two engine files.
import { loadEngine } from "../core/engine.mjs";

/** @typedef {import("../core/engine.mjs").Controller} Controller */
/** @typedef {{ bytes: ArrayBuffer, controller: Controller }} Engine */

/**
 * @param {string} name
 * @returns {Promise<Engine>}
 */
async function loadNamed(name) {
  const response = await fetch(new URL(`../engines/${name}.wasm`, import.meta.url));
  if (!response.ok) throw new Error(`${name}.wasm didn't load (${response.status})`);
  const bytes = await response.arrayBuffer();
  return { bytes, controller: await loadEngine(bytes) };
}

/** Loads both, or fails. Nothing ever stands in for an engine that didn't load. */
export async function loadEngines() {
  const [proved, twin] = await Promise.all([loadNamed("proved"), loadNamed("twin")]);
  return { proved, twin };
}
