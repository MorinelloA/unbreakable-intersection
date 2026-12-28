// Runs a controller through every state it can reach, with all 512 inputs in each, and has the checker
// watch the lights. It goes tick by tick from `start`, so the first broken rule it finds comes with the
// shortest list of inputs that breaks it.
import { keyOf, watch } from "./checker.mjs";

export const INPUTS = 512;

/**
 * The three functions that every controller has.
 * @typedef {{
 *   start: () => number,
 *   step: (state: number, input: number) => number,
 *   lamps: (state: number) => number,
 * }} Controller
 */

/** @typedef {import("./checker.mjs").History} History */

/**
 * @typedef {object} Progress
 * @property {number} states States gone through so far, each with every input.
 * @property {number} cases
 * @property {{ rule: string, inputs: number[] } | null} broken
 * @property {boolean} done
 */

/** @typedef {{ state: number, history: History, from: number, input: number }} Place */

/**
 * The inputs that lead from `start` to a place.
 * @param {Place[]} places
 * @param {number} index
 */
function inputsTo(places, index) {
  const inputs = [];
  for (let place = places.at(index); place && place.from >= 0; place = places.at(place.from)) {
    inputs.push(place.input);
  }
  return inputs.reverse();
}

/**
 * Gives its progress after every `batch` places, so that a page can show it or stop.
 * @param {Controller} controller
 * @param {number} [batch]
 * @returns {Generator<Progress, Progress, void>}
 */
export function* everyCase(controller, batch = 200) {
  const first = controller.start();
  const { after, broken } = watch(null, controller.lamps(first));
  /** @type {Place[]} */
  const places = [{ state: first, history: after, from: -1, input: 0 }];
  /** @type {Set<string>} */
  const known = new Set([`${first}/${keyOf(after)}`]);
  /** @type {Set<number>} */
  const states = new Set();
  let cases = 0;
  if (broken) return { states: 0, cases, broken: { rule: broken, inputs: [] }, done: true };

  for (let index = 0; index < places.length; index++) {
    const { state, history } = /** @type {Place} */ (places.at(index));
    /** @type {Set<number>} */
    const judged = new Set();
    for (let input = 0; input < INPUTS; input++) {
      const next = controller.step(state, input);
      cases++;
      // Many inputs lead to the same state, and the checker would say the same of each.
      if (judged.has(next)) continue;
      judged.add(next);
      const seen = watch(history, controller.lamps(next));
      if (seen.broken) {
        const inputs = [...inputsTo(places, index), input];
        return { states: states.size, cases, broken: { rule: seen.broken, inputs }, done: true };
      }
      const key = `${next}/${keyOf(seen.after)}`;
      if (known.has(key)) continue;
      known.add(key);
      places.push({ state: next, history: seen.after, from: index, input });
    }
    states.add(state);
    if ((index + 1) % batch === 0) yield { states: states.size, cases, broken: null, done: false };
  }
  return { states: states.size, cases, broken: null, done: true };
}
