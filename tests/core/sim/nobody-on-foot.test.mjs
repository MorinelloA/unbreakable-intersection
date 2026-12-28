import { describe, expect, it } from "vitest";
import { CROSSWALK, RED, colorOf, lightAt } from "../../../site/core/lights.mjs";
import { overlap } from "../../../site/core/sim/overlap.mjs";
import { ROAD } from "../../../site/core/sim/roads.mjs";
import { loadNamed } from "../../support/engines.mjs";
import { SEEDS, busyWorld, run } from "../../support/worlds.mjs";

const proved = await loadNamed("proved");
const twin = await loadNamed("twin");

describe.each([
  ["proved", proved],
  ["twin", twin],
])("nobody on foot, with the %s controller,", (_, controller) => {
  it("is ever hit, or is on the road at a red light", () => {
    let [hits, atRed, crossings] = [0, 0, 0];
    for (const seed of SEEDS) {
      const world = busyWorld(controller, seed);
      run(world, 300, (step) => {
        // Sirens stop people from getting their turn, so leave some time between them.
        if (step % 1600 === 0) world.sendEverything();
        if (step % 64 === 0) world.sendWalker((step / 64) % 4);
        for (const { x, y, dx, dy, along, arm } of world.people.walkers) {
          if (Math.abs(along) > ROAD) continue;
          crossings++;
          if (colorOf(world.lamps, lightAt(arm, CROSSWALK)) === RED) atRed++;
          const outline = { x, y, dx, dy, length: 1, width: 1 };
          if (world.traffic.vehicles.some((vehicle) => overlap(vehicle, outline))) hits++;
        }
      });
    }
    expect(crossings).toBeGreaterThan(100_000);
    expect({ hits, atRed }).toEqual({ hits: 0, atRed: 0 });
  }, 60_000);
});
