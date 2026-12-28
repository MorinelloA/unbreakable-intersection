import { describe, expect, it } from "vitest";
import {
  ALL_TURNS,
  BOARD,
  BOX,
  LANE,
  ROAD,
  pointOn,
  turned,
  wayOf,
} from "../../../site/core/sim/roads.mjs";

/** @typedef {import("../../../site/core/sim/roads.mjs").Point} Point */

const everyWay = [0, 1, 2, 3].flatMap((arm) => ALL_TURNS.map((turn) => wayOf(arm, turn)));

/**
 * @param {Point} a
 * @param {Point} b
 */
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe("the ways over the board", () => {
  it.each([
    ["left", { x: 0, y: -BOARD }, { x: BOARD, y: LANE }, 1],
    ["straight", { x: -LANE, y: -BOARD }, { x: -LANE, y: BOARD }, 2],
    ["right", { x: -LANE, y: -BOARD }, { x: -BOARD, y: -LANE }, 3],
  ])("a car from the north that goes %s ends up in the right lane", (turn, from, to, exit) => {
    const way = wayOf(0, /** @type {import("../../../site/core/sim/roads.mjs").Turn} */ (turn));
    expect(way.exit).toBe(exit);
    expect(distance(pointOn(way, 0), from)).toBeLessThan(1e-9);
    expect(distance(pointOn(way, way.end), to)).toBeLessThan(1e-9);
  });

  it("are the same from every arm, a quarter turn further each time", () => {
    for (const way of everyWay) {
      const north = pointOn(wayOf(0, way.turn), 27);
      expect(distance(pointOn(way, 27), turned(north, way.arm))).toBe(0);
    }
  });

  it("are as long as they say, with no jump anywhere", () => {
    for (const way of everyWay) {
      for (let at = -5; at < way.end + 5; at += 0.1) {
        const went = distance(pointOn(way, at), pointOn(way, at + 0.1));
        expect(Math.abs(went - 0.1)).toBeLessThan(0.0002);
      }
    }
  });

  it("leave the box where they say", () => {
    for (const way of everyWay) {
      const { x, y } = pointOn(way, way.out);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeCloseTo(BOX, 9);
    }
  });

  it("stay on the road outside the box", () => {
    for (const way of everyWay) {
      for (const at of [0, 10, way.out + 1, way.end]) {
        const { x, y } = pointOn(way, at);
        expect(Math.min(Math.abs(x), Math.abs(y))).toBeLessThan(ROAD - 1);
      }
    }
  });

  it("let two cars that turn left past each other", () => {
    const [mine, theirs] = [wayOf(0, "left"), wayOf(2, "left")];
    let closest = Infinity;
    for (let a = 15; a < 45; a += 0.25) {
      for (let b = 15; b < 45; b += 0.25) {
        closest = Math.min(closest, distance(pointOn(mine, a), pointOn(theirs, b)));
      }
    }
    // The widest vehicle that turns is 2.3 meters wide.
    expect(closest).toBeGreaterThan(3.5);
  });
});
