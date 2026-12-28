// The suite was written from docs/rules.md alone, by someone who didn't know that there is a twin. The twin
// passes it all the same.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Controller } from "../../model/controller.mjs";
import { loadNamed } from "../support/engines.mjs";
import { signalTests } from "./suite.mjs";

/** @typedef {import("vitest").RunnerTask} Task */

const proved = await loadNamed("proved");
const twin = await loadNamed("twin");

describe("the ordinary tests", () => {
  signalTests("the model", new Controller());
  signalTests("the proved engine", proved);
  signalTests("the twin's engine", twin);
});

/**
 * @param {Task} task
 * @returns {number}
 */
const testsIn = (task) =>
  "tasks" in task ? task.tasks.reduce((sum, inner) => sum + testsIn(inner), 0) : 1;

it("are as many as the page says, for each of the three", ({ task }) => {
  const [suite] = task.file.tasks;
  if (!suite || !("tasks" in suite)) throw new Error("There is no suite");
  const said = Number(
    /the same (\d+) ordinary\s+tests/.exec(readFileSync("site/index.html", "utf8"))?.[1],
  );
  expect(suite.tasks.map(testsIn)).toEqual([said, said, said]);
});
