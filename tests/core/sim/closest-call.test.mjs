import { describe, expect, it } from "vitest";
import { Lookout } from "../../../tools/lib/soak.mjs";
import { loadNamed } from "../../support/engines.mjs";
import { SEEDS, abuse, busyWorld, run } from "../../support/worlds.mjs";

const proved = await loadNamed("proved");

describe("the proved controller, whatever comes", () => {
  it("has no crash, breaks no rule, and has every car out of the box before all red ends", () => {
    const calls = SEEDS.map((seed) => {
      const world = busyWorld(proved, seed);
      const lookout = new Lookout();
      run(world, 300, (step) => {
        abuse(world, step);
        if (step > 0) lookout.lookAtCars(world);
      });
      expect(world.crashes).toEqual([]);
      expect(world.brokenRule).toBeNull();
      return lookout.closestCall;
    });
    // The closest call is a car that turned left at the last moment.
    expect(Math.min(...calls)).toBeGreaterThan(0.25);
    expect(Math.min(...calls)).toBeLessThan(1);
  }, 60_000);
});
