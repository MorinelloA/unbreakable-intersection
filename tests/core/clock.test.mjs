import { describe, expect, it } from "vitest";
import { Clock } from "../../site/core/clock.mjs";
import { STEPS_PER_TICK } from "../../site/core/sim/driving.mjs";

/**
 * How many steps a second's worth of frames makes.
 * @param {number} pace
 * @param {number} [atOnce]
 */
function inOneSecond(pace, atOnce) {
  const clock = new Clock();
  const frames = Array.from({ length: 60 }, () => clock.pass(1 / 60, pace, atOnce));
  // The last bit of a step can be left over, because 1/60 isn't exact.
  const last = clock.pass(0.0001, pace, atOnce);
  return { steps: [...frames, last].reduce((sum, steps) => sum + steps, 0), frames };
}

describe("the clock", () => {
  it.each([
    [0.5, 16],
    [1, 32],
    [2, 64],
    [4, 128],
  ])("at %f× takes %i steps a second", (pace, steps) => {
    expect(inOneSecond(pace).steps).toBe(steps);
  });

  it("spreads the steps over the frames", () => {
    expect(new Set(inOneSecond(1).frames)).toEqual(new Set([0, 1]));
  });

  it("can take whole ticks only", () => {
    const { steps, frames } = inOneSecond(4, STEPS_PER_TICK);
    expect(steps).toBe(4 * STEPS_PER_TICK);
    expect(new Set(frames)).toEqual(new Set([0, STEPS_PER_TICK]));
  });

  it("doesn't catch up after a break", () => {
    const clock = new Clock();
    expect(clock.pass(3600, 1)).toBe(3);
    expect(clock.pass(0, 1)).toBe(0);
  });
});
