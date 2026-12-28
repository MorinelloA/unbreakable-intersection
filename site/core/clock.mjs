// Turns the visitor's time into steps of the world.
import { STEP } from "./sim/driving.mjs";

/** A frame counts for no more than this many seconds, so nothing catches up in a burst after a break. */
const LONGEST_FRAME = 0.1;

export class Clock {
  /** Time that went by and wasn't enough for another step, in the world's seconds. */
  left = 0;

  /**
   * @param {number} seconds How long the frame took.
   * @param {number} pace How many of the world's seconds go by in one.
   * @param {number} [atOnce] Take steps only in groups of this many.
   * @returns {number} How many steps to take now.
   */
  pass(seconds, pace, atOnce = 1) {
    this.left += Math.min(seconds, LONGEST_FRAME) * pace;
    const groups = Math.floor(this.left / (atOnce * STEP));
    this.left -= groups * atOnce * STEP;
    return groups * atOnce;
  }
}
