import { STEPS_PER_TICK } from "../../site/core/sim/driving.mjs";
import { World } from "../../site/core/sim/world.mjs";

/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */
/** @typedef {import("../../site/core/sim/traffic.mjs").Vehicle} Vehicle */

/**
 * What `lamps` gives when all twelve lights show one color, which no controller here ever does.
 * @param {number} color
 */
export const everyLight = (color) =>
  Array.from({ length: 12 }).reduce((/** @type {number} */ lamps) => lamps * 4 + color, 0);

/**
 * @param {{ step: () => void }} world
 * @param {number} seconds
 * @param {(step: number) => void} [before] Called before each step.
 */
export function run(world, seconds, before) {
  for (let step = 0; step < seconds * STEPS_PER_TICK; step++) {
    before?.(step);
    world.step();
  }
}

/**
 * A world in full swing: 40 seconds after its start.
 * @param {Controller} controller
 * @param {number} seed
 */
export function busyWorld(controller, seed) {
  const world = new World(controller, { seed, hasArrivals: true });
  run(world, 40);
  return world;
}

/**
 * Everyone's exact position, as text. Two runs with the same text went the same way.
 * @param {World} world
 */
export function positions({ traffic, people, lamps }) {
  const everyone = [...traffic.vehicles, ...people.walkers];
  return JSON.stringify([lamps, ...everyone.map(({ id, x, y, dx, dy }) => [id, x, y, dx, dy])]);
}

/** The seeds that the long tests run with. */
export const SEEDS = Array.from({ length: 20 }, (_, index) => index + 1);

/**
 * Every way to bother an intersection: a press on "Send everything" now and then, and single sirens, cars and
 * walkers in between.
 * @param {World} world
 * @param {number} step
 */
export function abuse(world, step) {
  if (step % 640 === 0) world.sendEverything();
  if (step % 96 === 0) world.sendSiren((step / 96) % 4);
  if (step % 40 === 0) world.sendCar((step / 40) % 4);
  if (step % 160 === 0) world.sendWalker((step / 160) % 4);
}
