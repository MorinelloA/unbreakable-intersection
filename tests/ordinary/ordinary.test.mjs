// The suite was written from docs/rules.md alone, by someone who didn't know that there is a twin.

import { describe } from "vitest";
import { Controller } from "../../model/controller.mjs";
import { loadNamed } from "../support/engines.mjs";
import { signalTests } from "./suite.mjs";

const proved = await loadNamed("proved");

describe("the ordinary tests", () => {
  signalTests("the model", new Controller());
  signalTests("the proved engine", proved);
});
