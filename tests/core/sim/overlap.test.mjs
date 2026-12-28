import { describe, expect, it } from "vitest";
import { overlap } from "../../../site/core/sim/overlap.mjs";
import { Random } from "../../../site/core/sim/random.mjs";

/** @typedef {import("../../../site/core/sim/overlap.mjs").Outline} Outline */

/**
 * @param {number} x
 * @param {number} y
 * @param {number} [degrees] Clockwise from east.
 * @returns {Outline}
 */
function car(x, y, degrees = 0) {
  const angle = (degrees * Math.PI) / 180;
  return { x, y, dx: Math.cos(angle), dy: Math.sin(angle), length: 4, width: 2 };
}

/**
 * @param {Outline} outline
 * @returns {[number, number][]}
 */
function corners({ x, y, dx, dy, length, width }) {
  const [l, w] = [length / 2, width / 2];
  return [
    [x + l * dx - w * dy, y + l * dy + w * dx],
    [x - l * dx - w * dy, y - l * dy + w * dx],
    [x - l * dx + w * dy, y - l * dy - w * dx],
    [x + l * dx + w * dy, y + l * dy - w * dx],
  ];
}

/**
 * How much two outlines share, worked out by cutting one along each side of the other. It has nothing in
 * common with the code under test.
 * @param {Outline} a
 * @param {Outline} b
 */
function sharedArea(a, b) {
  let shape = corners(a);
  for (const [nx, ny, reach] of [
    [b.dx, b.dy, b.length / 2],
    [-b.dx, -b.dy, b.length / 2],
    [-b.dy, b.dx, b.width / 2],
    [b.dy, -b.dx, b.width / 2],
  ]) {
    const outside = (/** @type {[number, number]} */ [x, y]) =>
      (x - b.x) * (nx ?? 0) + (y - b.y) * (ny ?? 0) - (reach ?? 0);
    /** @type {[number, number][]} */
    const kept = [];
    shape.forEach((point, index) => {
      const next = shape.at((index + 1) % shape.length) ?? point;
      const [from, to] = [outside(point), outside(next)];
      if (from <= 0) kept.push(point);
      if (from < 0 !== to < 0) {
        const part = from / (from - to);
        kept.push([point[0] + part * (next[0] - point[0]), point[1] + part * (next[1] - point[1])]);
      }
    });
    shape = kept;
  }
  const twice = shape.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = shape.at((index + 1) % shape.length) ?? [0, 0];
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(twice) / 2;
}

describe("two cars", () => {
  it.each([
    ["one behind the other, 1 cm apart", car(0, 0), car(4.01, 0), false],
    ["bumper to bumper, only touching", car(0, 0), car(4, 0), false],
    ["bumper to bumper, 1 cm too close", car(0, 0), car(3.99, 0), true],
    ["side by side, 1 cm apart", car(0, 0), car(0, 2.01), false],
    ["side by side, only touching", car(0, 0), car(0, 2), false],
    ["side by side, 1 cm too close", car(0, 0), car(0, 1.99), true],
    ["at a right angle, 1 cm apart", car(0, 0), car(3.01, 0, 90), false],
    ["at a right angle, 1 cm too close", car(0, 0), car(2.99, 0, 90), true],
    ["at a right angle, corner past corner", car(0, 0), car(3.01, 3.01, 90), false],
    // Only a look along the tilted car's own sides tells these two from the pair after them.
    ["at 45 degrees, a corner 1 cm from a side", car(0, 0), car(2.12 + 2.01, 2.13, 45), false],
    ["at 45 degrees, a corner in a side", car(0, 0), car(3.2, 1.6, 45), true],
    ["in the same place", car(1, 1, 30), car(1, 1, 75), true],
    ["far apart", car(-20, 5, 10), car(20, -5, 80), false],
  ])("%s", (_, one, other, expected) => {
    expect(overlap(one, other)).toBe(expected);
    expect(overlap(other, one)).toBe(expected);
    expect(sharedArea(one, other) > 0.000001).toBe(expected);
  });

  it("overlap exactly when they share some ground, for 50,000 random pairs", () => {
    const random = new Random(3);
    let [together, wrong] = [0, 0];
    for (let pair = 0; pair < 50_000; pair++) {
      const a = car(0, 0, random.below(360));
      const b = car(8 * random.next() - 4, 8 * random.next() - 4, random.below(360));
      b.length = 3 + 5 * random.next();
      const shared = sharedArea(a, b);
      // Skip the pairs that touch so closely that rounding decides.
      if (shared > 0 && shared < 0.000001) continue;
      if (overlap(a, b) !== shared > 0) wrong++;
      if (shared > 0) together++;
    }
    expect(wrong).toBe(0);
    expect(together).toBeGreaterThan(10_000);
    expect(together).toBeLessThan(45_000);
  });
});
