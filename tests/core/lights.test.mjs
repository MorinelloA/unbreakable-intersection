import { describe, expect, it } from "vitest";
import {
  ARMS,
  CROSSWALK,
  GREEN,
  INPUT,
  LEFT,
  LIGHT_COUNT,
  RED,
  STRAIGHT,
  YELLOW,
  carBit,
  colorOf,
  lightAt,
  sirenBit,
} from "../../site/core/lights.mjs";

describe("the lights", () => {
  it("are numbered arm by arm: straight, left arrow, crosswalk", () => {
    const numbers = ARMS.flatMap((_, arm) =>
      [STRAIGHT, LEFT, CROSSWALK].map((kind) => lightAt(arm, kind)),
    );
    expect(numbers).toEqual(Array.from({ length: LIGHT_COUNT }, (_, light) => light));
  });

  it("take two bits each, light 0 in the lowest two", () => {
    const lamps = GREEN + YELLOW * 4 + GREEN * 4 ** 11;
    expect([0, 1, 2, 11].map((light) => colorOf(lamps, light))).toEqual([
      GREEN,
      YELLOW,
      RED,
      GREEN,
    ]);
  });
});

describe("the input bits", () => {
  it("are the nine lowest, in the order the rules give", () => {
    const { northSouthLeft, northSouthStraight, eastWestLeft, eastWestStraight, walk } = INPUT;
    const sirens = ARMS.map((_, arm) => sirenBit(arm));
    const cars = [northSouthLeft, northSouthStraight, eastWestLeft, eastWestStraight];
    expect([...cars, walk, ...sirens]).toEqual([1, 2, 4, 8, 16, 32, 64, 128, 256]);
  });

  it("are shared by the two arms that face each other", () => {
    expect(ARMS.map((_, arm) => carBit(arm, STRAIGHT))).toEqual([2, 8, 2, 8]);
    expect(ARMS.map((_, arm) => carBit(arm, LEFT))).toEqual([1, 4, 1, 4]);
  });
});
