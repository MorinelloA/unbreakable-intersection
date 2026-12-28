// Everyone on foot. They wait at a corner with the walk button pressed, start only on WALK, and are across
// before the countdown ends.
import { CROSSWALK as CROSSWALK_LIGHT, GREEN, INPUT, colorOf, lightAt } from "../lights.mjs";
import { STEP } from "./driving.mjs";
import { CROSSWALK, ROAD, turned } from "./roads.mjs";

export const WALKING_SPEED = 1.6;
/** The places at each end of a crosswalk where someone can wait, two to a row. */
const SPOTS = Object.freeze([0, 1, 2, 3]);

/** Where they start to walk, from the middle of the road, and how far apart two rows are. */
const FIRST_ROW = ROAD + 0.9;
const ROWS_APART = 1.3;
/** Nobody goes past this point if it isn't WALK. */
const CURB = ROAD + 0.3;
/** They keep to the right of a crosswalk's middle, side by side. */
const TO_THE_RIGHT = 0.4;
const COLUMNS_APART = 0.75;
/** How far they walk on when they're across. */
const WALK_ON = 3;

/**
 * @typedef {object} Walker
 * @property {number} id
 * @property {number} look A number from 0 up to 1. The page picks a color by it.
 * @property {number} arm The arm that they cross.
 * @property {1 | -1} side Where they start. Seen from the middle, 1 is on the left of the arm.
 * @property {number} spot Where they wait, from 0 to 3.
 * @property {number} along From the middle of the road to them. It's `side` times something that shrinks.
 * @property {boolean} hasStarted Whether they're past the curb.
 * @property {boolean} isWalking
 * @property {number} x
 * @property {number} y
 * @property {number} dx
 * @property {number} dy
 */

/**
 * Where a walker is, and which way they face, `along` meters from the middle of the road.
 * @param {Pick<Walker, "arm" | "side" | "spot">} walker
 * @param {number} along
 * @returns {import("./roads.mjs").Pose}
 */
export function poseOfWalker({ arm, side, spot }, along) {
  const right = TO_THE_RIGHT + COLUMNS_APART * (spot % 2);
  const middle = (CROSSWALK.inner + CROSSWALK.outer) / 2;
  const { x, y } = turned({ x: side * along, y: -middle - side * right }, arm);
  const { x: dx, y: dy } = turned({ x: -side, y: 0 }, arm);
  return { x, y, dx, dy };
}

/** @param {Walker} walker */
function place(walker) {
  Object.assign(walker, poseOfWalker(walker, walker.along));
}

export class People {
  /** @type {Walker[]} */
  walkers = [];
  #count = 0;

  /**
   * The first free place at an end of a crosswalk, if there is one.
   * @param {number} arm
   * @param {1 | -1} side
   */
  #freeSpot(arm, side) {
    const taken = this.walkers
      .filter((walker) => walker.arm === arm && walker.side === side && !walker.hasStarted)
      .map(({ spot }) => spot);
    return SPOTS.find((spot) => !taken.includes(spot));
  }

  /**
   * @param {number} arm
   * @param {1 | -1} side
   */
  hasRoom(arm, side) {
    return this.#freeSpot(arm, side) !== undefined;
  }

  /**
   * Brings someone to an end of a crosswalk, if there's room to wait.
   * @param {number} arm
   * @param {1 | -1} side
   * @param {number} look
   */
  send(arm, side, look) {
    const spot = this.#freeSpot(arm, side);
    if (spot === undefined) return false;
    const along = FIRST_ROW + ROWS_APART * Math.floor(spot / 2);
    /** @type {Walker} */
    const walker = {
      ...{ id: this.#count++, look, arm, side, spot, along, hasStarted: false, isWalking: false },
      ...{ x: 0, y: 0, dx: 0, dy: 0 },
    };
    place(walker);
    this.walkers.push(walker);
    return true;
  }

  /** The walk button's bit. Whoever waits keeps it pressed. */
  inputs() {
    return this.walkers.some(({ hasStarted }) => !hasStarted) ? INPUT.walk : 0;
  }

  /**
   * Moves everyone by one step.
   * @param {number} lamps
   */
  step(lamps) {
    for (const walker of this.walkers) {
      const mayStart = colorOf(lamps, lightAt(walker.arm, CROSSWALK_LIGHT)) === GREEN;
      walker.isWalking = walker.hasStarted || mayStart;
      if (!walker.isWalking) continue;
      walker.along -= WALKING_SPEED * STEP;
      if (walker.along < CURB) walker.hasStarted = true;
      place(walker);
    }
    this.walkers = this.walkers.filter(({ along }) => along > -(FIRST_ROW + WALK_ON));
  }
}
