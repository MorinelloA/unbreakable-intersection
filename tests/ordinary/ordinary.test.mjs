// The suite was written from docs/rules.md alone, by someone who didn't know that there is a twin. The twin
// passes it all the same.

import { describe } from "vitest";
import { Controller } from "../../model/controller.mjs";
import { loadNamed } from "../support/engines.mjs";
import { signalTests } from "./suite.mjs";

const proved = await loadNamed("proved");
const twin = await loadNamed("twin");

describe("the ordinary tests", () => {
  signalTests("the model", new Controller());
  signalTests("the proved engine", proved);
  signalTests("the twin's engine", twin);
});
