import { describe, expect, it } from "vitest";
import { Replay } from "../../site/core/replay.mjs";
import { STEPS_PER_TICK } from "../../site/core/sim/driving.mjs";
import { loadNamed } from "../support/engines.mjs";
import { SEEDS, positions } from "../support/worlds.mjs";

/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */

const proved = await loadNamed("proved");
const twin = await loadNamed("twin");

/**
 * Plays a replay to its end.
 * @param {Controller} controller
 * @param {number} [seed]
 */
function play(controller, seed) {
  const replay = new Replay(controller, seed);
  const path = [positions(replay.world)];
  while (!replay.isOver && replay.world.ticks < 90) {
    replay.step();
    path.push(positions(replay.world));
  }
  return { ...replay, isOver: replay.isOver, path };
}

describe("the replay", () => {
  it("crashes the twin, which skips the yellow", () => {
    const { world, isOver } = play(twin);
    expect(isOver).toBe(true);
    expect(world.crashes.length).toBeGreaterThan(0);
    expect(world.brokenRule).toBe("North straight went from green to red with no yellow");
  });

  it("gets everyone through on the proved controller", () => {
    const { world, isOver } = play(proved);
    expect(isOver).toBe(true);
    expect(world.crashes).toEqual([]);
    expect(world.brokenRule).toBeNull();
    expect(world.traffic.through).toBe(8);
  });

  it("does both with any seed, so the one that it uses isn't a lucky find", () => {
    for (const seed of SEEDS) {
      expect(play(twin, seed).world.crashes.length).toBeGreaterThan(0);
      expect(play(proved, seed).world.crashes).toEqual([]);
    }
  });

  it("goes the same way every time", () => {
    expect(play(twin).path).toEqual(play(twin).path);
  });

  it("sends a fire truck from the north and an ambulance from the east, as the page says", () => {
    const sirens = new Map();
    const replay = new Replay(proved);
    while (!replay.isOver) {
      replay.step();
      for (const { hasSiren, model, way } of replay.world.traffic.vehicles) {
        if (hasSiren) sirens.set(way.arm, model.name);
      }
    }
    expect(Object.fromEntries(sirens)).toEqual({ 0: "fire", 1: "ambulance" });
  });

  it("comes into view just before the first green light, with cars that wait for it", () => {
    const { world } = new Replay(twin);
    expect(world.steps).toBe(7 * STEPS_PER_TICK);
    expect(world.lamps).toBe(0);
    expect(world.traffic.vehicles.filter(({ hasSiren }) => !hasSiren)).toHaveLength(6);
  });
});
