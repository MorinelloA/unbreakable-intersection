import { describe, expect, it } from "vitest";
import {
  GREEN,
  INPUT,
  LEFT,
  RED,
  STRAIGHT,
  lightAt,
  sirenBit,
} from "../../../site/core/lights.mjs";
import { GAP, LINE, STEPS_PER_TICK } from "../../../site/core/sim/driving.mjs";
import { CARS, CARS_PER_ARM, SIRENS, Traffic } from "../../../site/core/sim/traffic.mjs";
import { everyLight } from "../../support/worlds.mjs";

/** @typedef {import("../../../site/core/sim/roads.mjs").Turn} Turn */
/** @typedef {import("../../../site/core/sim/traffic.mjs").Vehicle} Vehicle */

const [NORTH, EAST, SOUTH, WEST] = [0, 1, 2, 3];
const [ALL_RED, ALL_GREEN] = [everyLight(RED), everyLight(GREEN)];
const [, sedan] = CARS;
const [police] = SIRENS;
if (!sedan || !police) throw new Error("no vehicles");

/**
 * @param {Traffic} traffic
 * @param {number} arm
 * @param {Turn} [turn]
 */
const sendCar = (traffic, arm, turn = "straight") => traffic.send(arm, turn, sedan, 0);

/**
 * @param {Traffic} traffic
 * @param {number} lamps
 * @param {number} seconds
 */
function run(traffic, lamps, seconds) {
  return Array.from({ length: seconds * STEPS_PER_TICK }).flatMap(() => traffic.step(lamps));
}

/**
 * Traffic with cars that stand where they're told.
 * @param {[number, Turn, number][]} cars
 */
function standing(cars) {
  const traffic = new Traffic();
  for (const [arm, turn] of cars) sendCar(traffic, arm, turn);
  traffic.step(ALL_RED);
  for (const [index, vehicle] of traffic.vehicles.entries()) {
    vehicle.at = cars.at(index)?.[2] ?? 0;
    vehicle.speed = 0;
  }
  return traffic;
}

describe("cars at a red light", () => {
  it("stand behind the line and each other", () => {
    const traffic = new Traffic();
    for (let car = 0; car < 3; car++) sendCar(traffic, NORTH);
    run(traffic, ALL_RED, 20);
    const [first, second, third] = traffic.vehicles.map(({ at }) => at);
    expect(first).toBeCloseTo(LINE - 0.5, 1);
    expect((first ?? 0) - (second ?? 0)).toBeCloseTo(sedan.length + GAP, 1);
    expect((second ?? 0) - (third ?? 0)).toBeCloseTo(sedan.length + GAP, 1);
  });

  it("go when it's green, and leave the board", () => {
    const traffic = new Traffic();
    sendCar(traffic, NORTH);
    run(traffic, ALL_RED, 10);
    expect(run(traffic, ALL_GREEN, 10)).toEqual([]);
    expect(traffic.vehicles).toEqual([]);
  });

  it("go by the light of their own lane", () => {
    const traffic = new Traffic();
    sendCar(traffic, NORTH, "left");
    sendCar(traffic, NORTH, "right");
    run(traffic, ALL_RED, 10);
    run(traffic, GREEN * 4 ** lightAt(NORTH, STRAIGHT), 9);
    expect(traffic.vehicles.map(({ way }) => way.turn)).toEqual(["left"]);
    run(traffic, GREEN * 4 ** lightAt(NORTH, LEFT), 9);
    expect(traffic.vehicles).toEqual([]);
  });
});

describe("a full arm", () => {
  it("takes eight cars and no more, and has room again when one has gone", () => {
    const traffic = new Traffic();
    const sent = Array.from({ length: CARS_PER_ARM + 2 }, () => sendCar(traffic, EAST));
    expect(sent.filter(Boolean)).toHaveLength(CARS_PER_ARM);
    run(traffic, ALL_RED, 20);
    expect(sendCar(traffic, EAST)).toBe(false);
    expect(sendCar(traffic, WEST)).toBe(true);
    run(traffic, GREEN * 4 ** lightAt(EAST, STRAIGHT), 2);
    expect(sendCar(traffic, EAST)).toBe(true);
  });

  it("still takes a siren, but only one", () => {
    const traffic = new Traffic();
    for (let car = 0; car < CARS_PER_ARM; car++) sendCar(traffic, EAST);
    expect(traffic.send(EAST, "straight", police, 0)).toBe(true);
    expect(traffic.send(EAST, "straight", police, 0)).toBe(false);
    expect(traffic.carsOn(EAST)).toBe(CARS_PER_ARM);
  });

  it("lets everyone through without a scratch", () => {
    const traffic = new Traffic();
    for (let car = 0; car < CARS_PER_ARM; car++) {
      sendCar(traffic, SOUTH, /** @type {const} */ (["straight", "right"])[car % 2]);
    }
    run(traffic, ALL_RED, 20);
    expect(run(traffic, ALL_GREEN, 40)).toEqual([]);
    expect(traffic.vehicles).toEqual([]);
  });
});

describe("what the controller hears", () => {
  it.each([
    [NORTH, "left", INPUT.northSouthLeft],
    [SOUTH, "straight", INPUT.northSouthStraight],
    [EAST, "left", INPUT.eastWestLeft],
    [WEST, "right", INPUT.eastWestStraight],
  ])("a car on arm %d that goes %s", (arm, turn, bit) => {
    const traffic = new Traffic();
    expect(traffic.inputs()).toBe(0);
    sendCar(traffic, arm, /** @type {Turn} */ (turn));
    traffic.step(ALL_RED);
    expect(traffic.inputs()).toBe(bit);
  });

  it("nothing of a car that's past the line", () => {
    const traffic = standing([[NORTH, "straight", LINE + 0.1]]);
    expect(traffic.inputs()).toBe(0);
  });

  it("a siren from when it's sent until its vehicle is out of the box", () => {
    const traffic = new Traffic();
    traffic.send(WEST, "straight", police, 0);
    expect(traffic.inputs()).toBe(sirenBit(WEST));
    traffic.step(ALL_GREEN);
    const [siren] = traffic.vehicles;
    while (siren && siren.at - siren.length < siren.way.out) {
      expect(traffic.hasSiren(WEST)).toBe(true);
      traffic.step(ALL_GREEN);
    }
    expect(traffic.hasSiren(WEST)).toBe(false);
    expect(traffic.vehicles).toHaveLength(1);
    expect(traffic.inputs()).toBe(0);
  });
});

describe("crashes", () => {
  // The straight ways from the north and from the east cross 26.5 meters along the one and 33.5 along the
  // other. A car's middle is there when its front is half a car further.
  const [onNorth, onEast] = [26.5 + sedan.length / 2, 33.5 + sedan.length / 2];

  it("count once, and both cars are gone", () => {
    const traffic = standing([
      [NORTH, "straight", onNorth],
      [EAST, "straight", onEast],
    ]);
    const crashes = traffic.step(ALL_GREEN);
    expect(crashes).toHaveLength(1);
    expect(crashes[0]?.vehicles.map(({ way }) => way.arm)).toEqual([NORTH, EAST]);
    expect(crashes[0]?.x).toBeCloseTo(-3.5, 0);
    expect(crashes[0]?.y).toBeCloseTo(-3.5, 0);
    expect(traffic.vehicles).toEqual([]);
    expect(run(traffic, ALL_GREEN, 2)).toEqual([]);
  });

  it("don't count a near miss", () => {
    const apart = (sedan.length + sedan.width) / 2;
    expect(
      standing([
        [NORTH, "straight", onNorth + apart + 0.05],
        [EAST, "straight", onEast],
      ]).step(ALL_GREEN),
    ).toEqual([]);
    expect(
      standing([
        [NORTH, "straight", onNorth + apart - 0.05],
        [EAST, "straight", onEast],
      ]).step(ALL_GREEN),
    ).toHaveLength(1);
  });

  it("take two cars at a time in a pile-up, and leave the third", () => {
    const traffic = standing([
      [NORTH, "straight", onNorth],
      [EAST, "straight", onEast],
      [SOUTH, "left", 33],
    ]);
    const crashes = traffic.step(ALL_GREEN);
    expect(crashes).toHaveLength(1);
    expect(traffic.vehicles).toHaveLength(1);
  });

  it("happen for real when everyone has green at once", () => {
    const traffic = new Traffic();
    sendCar(traffic, EAST);
    run(traffic, ALL_GREEN, 0.5);
    sendCar(traffic, NORTH);
    expect(run(traffic, ALL_GREEN, 5)).toHaveLength(1);
  });

  it("turn off the siren of a vehicle that crashed", () => {
    const traffic = new Traffic();
    traffic.send(EAST, "straight", police, 0);
    run(traffic, ALL_GREEN, 0.5);
    traffic.send(NORTH, "straight", police, 0);
    expect(run(traffic, ALL_GREEN, 5)).toHaveLength(1);
    expect(traffic.inputs()).toBe(0);
  });

  it("don't hold up the cars behind", () => {
    const traffic = new Traffic();
    for (let car = 0; car < 3; car++) {
      sendCar(traffic, NORTH);
      sendCar(traffic, EAST);
    }
    run(traffic, ALL_RED, 10);
    run(traffic, ALL_GREEN, 20);
    expect(traffic.vehicles).toEqual([]);
  });
});
