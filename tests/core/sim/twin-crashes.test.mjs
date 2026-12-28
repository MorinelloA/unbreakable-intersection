import { describe, expect, it } from "vitest";
import { loadNamed } from "../../support/engines.mjs";
import { SEEDS, busyWorld, run } from "../../support/worlds.mjs";

const twin = await loadNamed("twin");

describe("the twin", () => {
  it("crashes within a minute of one press on Send everything, in at least 9 of 10 runs", () => {
    const seeds = Array.from({ length: 100 }, (_, index) => index + 1);
    const crashed = seeds.filter((seed) => {
      const world = busyWorld(twin, seed);
      expect(world.crashes).toEqual([]);
      world.sendEverything();
      run(world, 60);
      return world.crashes.length > 0;
    });
    expect(crashed.length).toBeGreaterThanOrEqual(90);
  }, 60_000);

  it("doesn't crash without sirens, because its bug is about two of them", () => {
    for (const seed of SEEDS) {
      const world = busyWorld(twin, seed);
      run(world, 120, (step) => step % 24 === 0 && world.sendCar((step / 24) % 4));
      expect(world.crashes).toEqual([]);
      expect(world.brokenRule).toBeNull();
    }
  }, 60_000);
});
