import { describe, expect, it } from "vitest";
import { everyCase } from "../../site/core/every-case.mjs";
import { finish } from "../support/finish.mjs";

// Ten ticks of all red, then nothing ever happens. A state is just the number of ticks so far.
const asleep = {
  start: () => 1,
  step: (/** @type {number} */ state) => Math.min(state + 1, 10),
  lamps: () => 0,
};

describe("going through every case", () => {
  it("counts each state it reaches, with 512 inputs in each", () => {
    expect(finish(everyCase(asleep))).toEqual({
      states: 10,
      cases: 5120,
      broken: null,
      done: true,
    });
  });

  it("reports as it goes, so that it can be shown and stopped", () => {
    const steps = everyCase(asleep, 4);
    expect(steps.next().value).toEqual({ states: 4, cases: 2048, broken: null, done: false });
    expect(steps.next().value).toEqual({ states: 8, cases: 4096, broken: null, done: false });
    expect(steps.next()).toEqual({
      value: { states: 10, cases: 5120, broken: null, done: true },
      done: true,
    });
  });

  it("stops at the first broken rule, with the shortest inputs that break it", () => {
    const early = { ...asleep, lamps: (/** @type {number} */ state) => (state === 5 ? 2 : 0) };
    const { broken } = finish(everyCase(early));
    expect(broken?.inputs).toEqual([0, 0, 0, 0]);
    expect(broken?.rule).toMatch(/^North straight came on before the restart/);
  });

  it("finds a rule broken on the very first tick", () => {
    const { broken, cases } = finish(everyCase({ ...asleep, lamps: () => 2 }));
    expect(broken?.inputs).toEqual([]);
    expect(cases).toBe(0);
  });
});
