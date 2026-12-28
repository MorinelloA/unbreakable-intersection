import { createHash } from "node:crypto";
import { INPUTS } from "../../site/core/every-case.mjs";

/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */

/**
 * Everything that a controller answers, in the order and the form that prover/every_case writes it: for each
 * state that it can reach, the state, its lamps, and the next state for each input. Two controllers with the
 * same list are the same on every case.
 * @param {Controller} controller
 */
export function answersOf(controller) {
  const states = [controller.start()];
  const known = new Set(states);
  /** @type {number[][]} */
  const answers = [];
  for (const state of states) {
    const nexts = Array.from({ length: INPUTS }, (_, input) => controller.step(state, input));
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
