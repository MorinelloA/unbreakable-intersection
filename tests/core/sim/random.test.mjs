import { describe, expect, it } from "vitest";
import { Random } from "../../../site/core/sim/random.mjs";

describe("Random", () => {
  it("gives the same numbers for the same seed, today and later", () => {
    const random = new Random(1);
    expect([random.next(), random.next(), random.next()]).toEqual([
      0.6270739405881613, 0.002735721180215478, 0.5274470399599522,
    ]);
  });

  it("gives other numbers for another seed", () => {
    expect(new Random(2).next()).not.toBe(new Random(1).next());
  });

  it("spreads whole numbers evenly over their range", () => {
    const random = new Random(7);
    const counts = [0, 0, 0, 0];
    for (let draw = 0; draw < 40_000; draw++) {
      const number = random.below(4);
      counts.splice(number, 1, (counts.at(number) ?? NaN) + 1);
    }
    expect(counts).toHaveLength(4);
    for (const count of counts) expect(Math.abs(count - 10_000)).toBeLessThan(400);
  });
});
