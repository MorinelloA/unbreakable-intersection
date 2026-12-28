import { expect, it } from "vitest";
import { Controller } from "../../model/controller.mjs";
import { answersOf, provedAnswers, sha256 } from "../support/answers.mjs";

it("the model answers every case as the Linux program with every proof on does", () => {
  expect(sha256(answersOf(new Controller()).words)).toBe(provedAnswers());
}, 60_000);
