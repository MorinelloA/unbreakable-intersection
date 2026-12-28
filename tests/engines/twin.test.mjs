import { describe, expect, it } from "vitest";
import { BUGS } from "../../model/bugs.mjs";
import { everyCase } from "../../site/core/every-case.mjs";
import { answersOf, sha256 } from "../support/answers.mjs";
import { loadNamed } from "../support/engines.mjs";
import { finish } from "../support/finish.mjs";

const LONG = 60_000;
const twin = await loadNamed("twin");

describe("the twin's engine", () => {
  it(
    "answers as the model with the twin's bug does",
    () => {
      const model = new BUGS["the twin's bug"]();
      expect(sha256(answersOf(twin).words)).toBe(sha256(answersOf(model).words));
    },
    LONG,
  );

  it("is refused by the checker, for a siren on N that stops and one on E three ticks later", () => {
    expect(finish(everyCase(twin)).broken).toEqual({
      rule: "North straight went from green to red with no yellow",
      inputs: [0, 0, 0, 0, 0, 0, 0, 0, 0, 32, 0, 0, 0, 64],
    });
  });
});
