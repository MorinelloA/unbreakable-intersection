import { createHash } from "node:crypto";
import { readJson } from "../../tools/lib/json.mjs";

/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */

/**
 * Everything that a controller answers, in the order and the form that prover/every_case writes it: for each
 * state that it can reach, the state, its lamps, and the next state for each input. Two controllers with the
 * same list are the same on every case.
 *
 * The browser tests run it inside the page, so it uses nothing from outside itself.
 * @param {Controller} controller
 */
export function answersOf(controller) {
  const states = [controller.start()];
  const known = new Set(states);
  /** @type {number[][]} */
  const answers = [];
  for (const state of states) {
    const nexts = Array.from({ length: 512 }, (_, input) => controller.step(state, input));
    answers.push([state, controller.lamps(state), ...nexts]);
    for (const next of nexts) {
      if (known.has(next)) continue;
      known.add(next);
      states.push(next);
    }
  }
  return { states: states.length, words: Uint32Array.from(answers.flat()) };
}

/** @param {Uint32Array} words */
export const sha256 = (words) => createHash("sha256").update(words).digest("hex");

/**
 * The checksum of what every_case answered, the Linux program that's built with every proof on.
 * @returns {string}
 */
export function provedAnswers() {
  const file = new URL("../../evidence/proved.json", import.meta.url);
  const { answers } = /** @type {{ answers: string }} */ (readJson(file));
  return answers;
}
