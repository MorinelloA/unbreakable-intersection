/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */

/**
 * An input as `signal` reads it: a character for each of its nine bits, the lowest first.
 * @param {number} input
 */
export const inputLine = (input) =>
  `${Array.from({ length: 9 }, (_, bit) => (input >>> bit) & 1).join("")}\n`;

/**
 * The lights as `signal` prints them.
 * @param {number} lamps
 */
export const lightsLine = (lamps) =>
  `${Array.from({ length: 12 }, (_, light) => "RYG?".charAt((lamps >>> (2 * light)) & 3)).join("")}\n`;

/**
 * What a controller shows at the start and after each input.
 * @param {Controller} controller
 * @param {Iterable<number>} inputs
 */
export function printedFor(controller, inputs) {
  let state = controller.start();
  const lines = [lightsLine(controller.lamps(state))];
  for (const input of inputs) {
    state = controller.step(state, input);
    lines.push(lightsLine(controller.lamps(state)));
  }
  return lines.join("");
}
