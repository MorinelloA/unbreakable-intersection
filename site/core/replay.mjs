// "Replay the crash": one saved list of cars and sirens. On the twin it always ends in a crash. The very
// same list on the proved controller gets everyone through.
//
// Four cars turn left from the north. A fire truck there gets them a green light, and as soon as it's through,
// an ambulance comes from the east. The twin gives that one a green light at once.
import { STEPS_PER_TICK } from "./sim/driving.mjs";
import { World } from "./sim/world.mjs";

/** @typedef {import("./every-case.mjs").Controller} Controller */
/** @typedef {import("./sim/roads.mjs").Turn} Turn */

/**
 * @typedef {object} Action
 * @property {number} tick When it's sent. It counts from the controller's first tick.
 * @property {"car" | "siren"} what
 * @property {number} arm
 * @property {Turn} turn
 */

const [NORTH, EAST] = [0, 1];

/** @type {readonly Action[]} */
export const ACTIONS = Object.freeze([
  { tick: 0, what: "car", arm: NORTH, turn: "left" },
  { tick: 0, what: "car", arm: NORTH, turn: "left" },
  { tick: 0, what: "car", arm: NORTH, turn: "left" },
  { tick: 0, what: "car", arm: NORTH, turn: "left" },
  { tick: 1, what: "car", arm: EAST, turn: "left" },
  { tick: 2, what: "car", arm: EAST, turn: "left" },
  { tick: 6, what: "siren", arm: NORTH, turn: "straight" },
  { tick: 12, what: "siren", arm: EAST, turn: "straight" },
]);

/**
 * The seed picks the kind and the color of each vehicle. With this one, North gets a fire truck and East an
 * ambulance, and no two of the others look the same. The twin crashes with the others too.
 */
const SEED = 15;
/** The restart's ten red ticks are no fun to watch, so the replay comes into view near their end. */
const SHOWN_FROM = 7 * STEPS_PER_TICK;
/** How long the empty road stays in view at the end. */
const LINGERS = STEPS_PER_TICK;

export class Replay {
  world;
  /** @type {number | null} The step on which the last vehicle was gone. */
  #emptySince = null;

  /**
   * @param {Controller} controller
   * @param {number} [seed]
   */
  constructor(controller, seed = SEED) {
    this.world = new World(controller, { seed, hasArrivals: false });
    while (this.world.steps < SHOWN_FROM) this.step();
  }

  /** Whether everyone is through, or has crashed. */
  get isOver() {
    return this.#emptySince !== null && this.world.steps >= this.#emptySince + LINGERS;
  }

  step() {
    const { world } = this;
    if (world.steps % STEPS_PER_TICK === 0) {
      for (const { tick, what, arm, turn } of ACTIONS) {
        if (tick !== world.ticks) continue;
        if (what === "car") world.sendCar(arm, turn);
        else world.sendSiren(arm);
      }
    }
    world.step();
    const isLate = world.ticks > (ACTIONS.at(-1)?.tick ?? 0);
    if (isLate && world.traffic.vehicles.length === 0) this.#emptySince ??= world.steps;
  }
}
