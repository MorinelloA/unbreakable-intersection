import { describe, expect, it } from "vitest";
import { GREEN, colorOf } from "../../../site/core/lights.mjs";
import { LINE, STEPS_PER_TICK } from "../../../site/core/sim/driving.mjs";
import { loadNamed } from "../../support/engines.mjs";
import { SEEDS, abuse, busyWorld, run } from "../../support/worlds.mjs";

/** @typedef {import("../../../site/core/sim/world.mjs").World} World */

const proved = await loadNamed("proved");

/**
 * How long before the end of all red the last car that entered legally was out of the box, for each light that
 * went out. It takes the proved controller: 3 ticks of yellow and 2 of all red.
 * @param {World} world
 * @param {number} seconds
 */
function closestCall(world, seconds) {
  /** @type {(number | null)[]} */
  const ended = Array.from({ length: 12 }, () => null);
  let [before, least] = [world.lamps, Infinity];
  run(world, seconds, (step) => {
    abuse(world, step);
    for (let light = 0; light < 12; light++) {
      const [was, is] = [colorOf(before, light), colorOf(world.lamps, light)];
      if (was === GREEN && is !== GREEN) ended.splice(light, 1, step);
    }
    before = world.lamps;
    for (const { at, length, way, light } of world.traffic.vehicles) {
      const isInTheBox = at > LINE && at - length < way.out;
      if (!isInTheBox || colorOf(world.lamps, light) === GREEN) continue;
      const since = (step - (ended.at(light) ?? 0)) / STEPS_PER_TICK;
      least = Math.min(least, 5 - since);
    }
  });
  return least;
}

describe("the proved controller, whatever comes", () => {
  it("has no crash, breaks no rule, and has every car out of the box before all red ends", () => {
    let [crashes, least] = [0, Infinity];
    for (const seed of SEEDS) {
      const world = busyWorld(proved, seed);
      least = Math.min(least, closestCall(world, 300));
      crashes += world.crashes.length;
      expect(world.brokenRule).toBeNull();
    }
    expect(crashes).toBe(0);
    // The closest call: about half a second to spare.
    expect(least).toBeGreaterThan(0.4);
    expect(least).toBeLessThan(1);
  }, 60_000);
});
