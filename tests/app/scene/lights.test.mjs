import { describe, expect, it } from "vitest";
import { COLORS } from "../../../site/app/scene/colors.mjs";
import { Letters } from "../../../site/app/scene/letters.mjs";
import { drawLights } from "../../../site/app/scene/lights.mjs";
import { FakePen } from "../../support/pens.mjs";
import { everyLight } from "../../support/worlds.mjs";

/**
 * Draws twelve lights and gives what was drawn.
 * @param {number} lamps
 */
function draw(lamps) {
  const pen = new FakePen();
  drawLights(pen.asPen, lamps, (arm) => 5 + arm, new Letters());
  expect(pen.open).toBe(0);
  return pen;
}

/** Which arm of the board a point is on: 0 is north, and so on around. */
const armOf = (/** @type {{ x: number, y: number }} */ { x, y }) => {
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 1 : 3;
  return y < 0 ? 0 : 2;
};

describe("the lights on the road", () => {
  it("are one bar for each lane at red, and nothing on the crosswalks", () => {
    const { fills, words } = draw(everyLight(0));
    expect(fills.map(({ color }) => color)).toEqual(Array.from({ length: 8 }, () => COLORS.red));
    expect(fills.map(armOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(words).toEqual([]);
  });

  it("are a broken bar at yellow, and a number on every crosswalk that stands upright", () => {
    const { fills, words } = draw(everyLight(1));
    // Three pieces for each of the two lanes, and a plate behind the number.
    expect(fills.map(({ color }) => color)).toEqual(
      Array.from({ length: 4 * 7 }, () => COLORS.yellow),
    );
    expect(words.map(({ text }) => text)).toEqual(["5", "6", "7", "8"]);
    expect(words.map(armOf)).toEqual([0, 1, 2, 3]);
    expect(words.map(({ upright }) => upright)).toEqual([1, 1, 1, 1]);
  });

  it("are an arrow for each lane at green, and WALK", () => {
    const { fills, words } = draw(everyLight(2));
    expect(fills.filter(({ color }) => color === COLORS.green)).toHaveLength(8);
    expect(words.map(({ text }) => text)).toEqual(["WALK", "WALK", "WALK", "WALK"]);
    // North and South have it level, and none of the four is upside down.
    expect(words.map(({ upright }) => upright)).toEqual([1, 0, 1, 0]);
  });

  it("have different shapes for straight on and left", () => {
    const { fills } = draw(everyLight(2));
    const [straight, left] = fills;
    expect(straight?.color).toBe(left?.color);
    expect((left?.x ?? 0) - (straight?.x ?? 0)).not.toBeCloseTo(3.4, 1);
  });
});
