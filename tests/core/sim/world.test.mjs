import { describe, expect, it } from "vitest";
import { World } from "../../../site/core/sim/world.mjs";
import { loadNamed } from "../../support/engines.mjs";
import { abuse, positions, run } from "../../support/worlds.mjs";

const proved = await loadNamed("proved");

describe("a world", () => {
  it("goes the same way every time, for the same seed and the same orders", () => {
    const [one, two, other] = [7, 7, 8].map(
      (seed) => new World(proved, { seed, hasArrivals: true }),
    );
    for (const world of [one, two, other]) {
      if (world) run(world, 120, (step) => abuse(world, step));
    }
    if (!one || !two || !other) throw new Error("no worlds");
    expect(positions(two)).toBe(positions(one));
    expect(positions(other)).not.toBe(positions(one));
  });

  it("has the same cars come on their own, whatever a visitor sends", () => {
    /** @param {(world: World, step: number) => void} act */
    const looks = (act) => {
      const world = new World(proved, { seed: 5, hasArrivals: true });
      /** @type {Set<number>} */
      const seen = new Set();
      run(world, 60, (step) => {
        act(world, step);
        for (const { look } of world.traffic.vehicles) seen.add(look);
      });
      return seen;
    };
    const alone = looks(() => {});
    const visited = looks((world, step) => step % 320 === 0 && world.sendCar(0));
    expect(alone.size).toBeGreaterThan(5);
    expect(visited.size).toBeGreaterThan(alone.size);
    expect([...alone].filter((look) => !visited.has(look))).toEqual([]);
  });

  it("stays empty if nobody is sent and nobody comes on their own", () => {
    const world = new World(proved, { seed: 1, hasArrivals: false });
    run(world, 30);
    expect(world.traffic.vehicles).toEqual([]);
    expect(world.lamps).toBe(0);
    expect(world.ticks).toBe(30);
  });

  it("gives the controller its first input when the first tick is over", () => {
    /** @type {number[]} */
    const heard = [];
    const spy = {
      ...proved,
      step: (/** @type {number} */ state, /** @type {number} */ input) => {
        heard.push(input);
        return proved.step(state, input);
      },
    };
    const world = new World(spy, { seed: 1, hasArrivals: false });
    world.sendSiren(0);
    run(world, 1);
    expect(heard).toEqual([]);
    run(world, 2);
    expect(heard).toEqual([32 + 2, 32 + 2]);
  });
});
