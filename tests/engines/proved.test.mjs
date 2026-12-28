import { describe, expect, it } from "vitest";
import { Controller } from "../../model/controller.mjs";
import { everyCase } from "../../site/core/every-case.mjs";
import { answersOf, provedAnswers, sha256 } from "../support/answers.mjs";
import { loadNamed } from "../support/engines.mjs";
import { finish } from "../support/finish.mjs";

const LONG = 60_000;
const proved = await loadNamed("proved");

describe("the proved engine", () => {
  it(
    "answers all 6,603,264 cases as the Linux program with every proof on does",
    () => {
      const answers = answersOf(proved);
      expect(answers.states * 512).toBe(6_603_264);
      expect(sha256(answers.words)).toBe(provedAnswers());
    },
    LONG,
  );

  it(
    "gives the checker nothing to refuse",
    () => {
      const all = { states: 12_897, cases: 6_603_264, broken: null, done: true };
      expect(finish(everyCase(proved))).toEqual(all);
    },
    LONG,
  );

  it("answers a million random pairs of 32-bit numbers as the model does", () => {
    const model = new Controller();
    let seed = 1;
    // A linear congruential generator, so that every run tries the same pairs.
    const random = () => (seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0);
    let different = 0;
    for (let pair = 0; pair < 1_000_000; pair++) {
      // Few 32-bit numbers are valid states, so half the pairs start from a smaller one.
      const state = pair % 2 === 0 ? random() : random() % 70_000;
      const input = random();
      if (proved.step(state, input) !== model.step(state, input)) different++;
      if (proved.lamps(state) !== model.lamps(state)) different++;
    }
    expect(different).toBe(0);
  });
});
