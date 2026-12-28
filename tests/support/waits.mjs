/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */

/**
 * The most ticks that can pass before the lights satisfy `isServed`, from any of the given states and over
 * every choice of the given inputs. It's infinite if someone could wait forever.
 * @param {Controller} controller
 * @param {Iterable<number>} states
 * @param {number[]} inputs
 * @param {(lamps: number) => boolean} isServed
 */
export function longestWait(controller, states, inputs, isServed) {
  /** @type {Map<number, number>} */
  const known = new Map();

  /**
   * @param {number} state
   * @returns {number}
   */
  function waitFrom(state) {
    if (isServed(controller.lamps(state))) return 0;
    const before = known.get(state);
    if (before !== undefined) return before;
    // Coming back here before it's served would mean going around in a circle.
    known.set(state, Infinity);
    const nexts = new Set(inputs.map((input) => controller.step(state, input)));
    const wait = 1 + Math.max(...[...nexts].map(waitFrom));
    known.set(state, wait);
    return wait;
  }

  return Math.max(...[...states].map(waitFrom));
}
