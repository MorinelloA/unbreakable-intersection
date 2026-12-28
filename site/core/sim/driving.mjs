// How a driver picks a speed, 32 times a second. Everything is in meters and seconds.
//
// Drivers trust their light and keep their distance to whoever is ahead in their own lane. They don't look
// out for traffic from the side, so only the lights keep that apart.
import { BOARD, STOP_LINE } from "./roads.mjs";

/** @typedef {import("./roads.mjs").Way} Way */

export const STEPS_PER_TICK = 32;
/** The length of a step. One tick is one second. */
export const STEP = 1 / STEPS_PER_TICK;

/** The stop line, along every way. */
export const LINE = BOARD - STOP_LINE;
/** Where the first car stands at a red light: half a meter before the line. */
const HALT = LINE - 0.5;
/** Between two cars that stand in a line. */
export const GAP = 1.2;

const BRAKE = 4;
/** If a driver would have to brake harder than this to stop at the line, they go on. */
const HARDEST_BRAKE = 4.6;
/** The most that anyone brakes for a light. */
const LIGHT_BRAKE = 6;
const TURN_BRAKE = 3;
const REACTION = 0.35;

const LEFT_TURN_SPEED = 7;
const RIGHT_TURN_SPEED = 6;

/**
 * The highest speed that still leaves room to stop, if whoever is ahead brakes as hard as they can.
 * @param {number} gap The room to where they are now.
 * @param {number} speedAhead
 */
export function safeSpeed(gap, speedAhead) {
  const slack = BRAKE * REACTION;
  const room = slack * slack + speedAhead * speedAhead + 2 * BRAKE * Math.max(0, gap);
  return Math.sqrt(room) - slack;
}

/**
 * The highest speed for a car whose light isn't green. A car that can't stop in time goes on.
 * @param {number} at
 * @param {number} speed
 */
export function speedAtRed(at, speed) {
  const room = HALT - at;
  if (speed * speed > 2 * HARDEST_BRAKE * room + 0.05) return Infinity;
  return Math.max(safeSpeed(room, 0), speed - LIGHT_BRAKE * STEP);
}

/**
 * The highest speed for a curve, on the way to it and in it.
 * @param {Way} way
 * @param {number} at
 * @param {number} length The car's.
 */
export function speedInTurn(way, at, length) {
  if (way.turn === "straight" || at - length / 2 > way.curveTo) return Infinity;
  const speed = way.turn === "left" ? LEFT_TURN_SPEED : RIGHT_TURN_SPEED;
  const before = Math.max(0, way.curveFrom - at);
  return Math.sqrt(speed * speed + 2 * TURN_BRAKE * before);
}
