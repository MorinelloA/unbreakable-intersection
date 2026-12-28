import { describe, expect, it } from "vitest";
import {
  GAP,
  LINE,
  STEP,
  safeSpeed,
  speedAtRed,
  speedInTurn,
} from "../../../site/core/sim/driving.mjs";
import { wayOf } from "../../../site/core/sim/roads.mjs";

describe("a driver behind another one", () => {
  it.each([0, 1, 5, 11])(
    "never touches them, however hard they brake from %d m/s",
    (speedAhead) => {
      let [front, frontSpeed] = [0, speedAhead];
      let [mine, speed] = [-GAP - 30, 12];
      let least = Infinity;
      for (let step = 0; step < 20 / STEP; step++) {
        frontSpeed = Math.max(0, frontSpeed - 6 * STEP);
        front += frontSpeed * STEP;
        speed = Math.min(speed + 5 * STEP, 12, safeSpeed(front - GAP - mine, frontSpeed));
        mine += speed * STEP;
        least = Math.min(least, front - mine);
      }
      expect(least).toBeGreaterThan(GAP - 0.01);
      // And they do close up.
      expect(front - mine).toBeLessThan(GAP + 0.1);
    },
  );

  it("may go as fast as they like when nobody is near", () => {
    expect(safeSpeed(1000, 0)).toBeGreaterThan(80);
  });

  it("stands still when there's no room left, or less than none", () => {
    expect(safeSpeed(0, 0)).toBe(0);
    expect(safeSpeed(-1, 0)).toBe(0);
  });
});

/**
 * Where a car ends up that meets a red light at a given point and speed.
 * @param {number} at
 * @param {number} speed
 */
function driveAtRed(at, speed) {
  let hardest = 0;
  for (let step = 0; step < 20 / STEP && at < LINE; step++) {
    const next = Math.min(speed + 5 * STEP, 12, speedAtRed(at, speed));
    hardest = Math.max(hardest, (speed - next) / STEP);
    speed = next;
    at += speed * STEP;
  }
  return { at, speed, hardest };
}

describe("a driver at a light that isn't green", () => {
  it("stops before the line, or was too near and too fast to", () => {
    let [stops, goes] = [0, 0];
    /** @type {string[]} */
    const wrong = [];
    for (let at = 0; at < LINE; at += 0.25) {
      for (let speed = 0; speed <= 12; speed += 0.5) {
        const end = driveAtRed(at, speed);
        const hasStopped = end.at < LINE;
        // Half a meter before the line is where they'd stand, and 4.6 m/s² is as hard as they'd brake.
        const canStop = speed * speed <= 2 * 4.6 * (LINE - 0.5 - at) + 0.05;
        const isFine = hasStopped ? end.speed < 0.05 && end.hardest < 6.01 : true;
        if (hasStopped !== canStop || !isFine) wrong.push(`${speed} m/s at ${at} m`);
        if (hasStopped) stops++;
        else goes++;
      }
    }
    expect(wrong).toEqual([]);
    expect(stops).toBeGreaterThan(500);
    expect(goes).toBeGreaterThan(200);
  });

  it.each([11, 12])("can always stop from the edge of the board, even at %d m/s", (speed) => {
    expect(driveAtRed(0, speed).at).toBeLessThan(LINE);
  });

  it("stays put once it has stopped", () => {
    expect(speedAtRed(LINE - 0.5, 0)).toBe(0);
    expect(speedAtRed(LINE - 0.499, 0.02)).toBe(0);
  });

  it("goes on if it's already past where it would stand", () => {
    expect(speedAtRed(LINE - 0.2, 1.5)).toBe(Infinity);
  });
});

describe("a driver in a curve", () => {
  const [left, right, straight] = [wayOf(0, "left"), wayOf(0, "right"), wayOf(0, "straight")];

  it("has slowed down where it starts, and speeds up again when half the car is through", () => {
    expect(speedInTurn(left, left.curveFrom, 4)).toBe(7);
    expect(speedInTurn(right, right.curveFrom, 4)).toBe(6);
    expect(speedInTurn(left, left.curveTo + 1.9, 4)).toBe(7);
    expect(speedInTurn(left, left.curveTo + 2.1, 4)).toBe(Infinity);
  });

  it("slows down gently on the way to it", () => {
    expect(speedInTurn(left, left.curveFrom - 12, 4)).toBe(11);
  });

  it("doesn't slow down with no curve ahead", () => {
    expect(speedInTurn(straight, straight.curveFrom, 4)).toBe(Infinity);
  });
});
