import { describe, expect, it } from "vitest";
import { Lookout } from "../../../tools/lib/soak.mjs";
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
      const lookout = new Lookout();
      run(world, 300, (step) => {
        // Sirens stop people from getting their turn, so leave some time between them.
        if (step % 1600 === 0) world.sendEverything();
        if (step % 64 === 0) world.sendWalker((step / 64) % 4);
        if (step > 0) lookout.lookAtPeople(world);
      });
      hits += lookout.hits;
      atRed += lookout.atRed;
      crossings += lookout.crossings;
    }
    expect(crossings).toBeGreaterThan(100_000);
    expect({ hits, atRed }).toEqual({ hits: 0, atRed: 0 });
  }, 60_000);
});
