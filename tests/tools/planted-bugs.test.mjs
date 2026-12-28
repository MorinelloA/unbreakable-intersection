import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUGS } from "../../model/bugs.mjs";
import { Controller } from "../../model/controller.mjs";
import {
  ACCEPTED,
  PLANTED_BUGS,
  SIGNAL_BUGS,
  problemsWith,
  problemsWithSignal,
} from "../../tools/lib/planted-bugs.mjs";
import { inputLine, printedFor } from "../../tools/lib/signal-text.mjs";

const bug = PLANTED_BUGS[0];
if (!bug) throw new Error("no bugs");

const refusals = {
  code: "error: `is_over` has goals that its tactic doesn't prove\n",
  both: "error: the two types differ\n  --> controller/lemmas/Moves.antt:153:5\n",
  refuted: `${ACCEPTED}\n`,
};
const counterexample = "-- What happens.\n\nrefuted : NoShortcuts (history start [ 1 ]) → ⊥\n";

/** @param {string} path */
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");

describe("what counts as a refusal", () => {
  it("accepts two refusals that name the right place, and a counterexample that passes", () => {
    expect(problemsWith(bug, refusals, counterexample)).toEqual([]);
  });

  it.each([
    ["a build that passes", { code: ACCEPTED }],
    ["a refusal of another function", { code: "error: `step` has goals\n" }],
    ["a typo", { code: "error: expected `;`\n  --> controller/src/lib.rt:9:1\n" }],
    ["a build that ran out of memory", { both: "ERROR: (Killed): rattle failed\n" }],
    ["lemmas that still hold", { both: ACCEPTED }],
    ["a counterexample that's refused", { refuted: "rattle-check: REJECTED (exit 1)\n" }],
    ["no output at all", { code: "", both: "", refuted: "" }],
  ])("doesn't count %s", (_, wrong) => {
    expect(problemsWith(bug, { ...refusals, ...wrong }, counterexample)).not.toEqual([]);
  });

  it("doesn't count a counterexample to something else", () => {
    const other = counterexample.replace("NoShortcuts", "StartsRed");
    expect(problemsWith(bug, refusals, other)).toEqual([
      "refuted: the counterexample isn't about NoShortcuts",
    ]);
  });
});

describe("the planted bugs", () => {
  it("are the model's, and one more for rule D", () => {
    const names = PLANTED_BUGS.map((planted) => planted.bug.toLowerCase());
    const extra = "a green has no limit while cars keep coming";
    const inModel = Object.keys(BUGS).map((name) => name.toLowerCase());
    expect(names.map((name) => name.replace(" 9 ticks", " 9"))).toEqual([...inModel, extra]);
  });

  it("have a folder each, with nothing left over", () => {
    const folders = readdirSync("bugs", { withFileTypes: true }).filter((it) => it.isDirectory());
    const known = [...PLANTED_BUGS, ...SIGNAL_BUGS].map(({ name }) => name);
    expect(new Set(folders.map(({ name }) => name))).toEqual(new Set(known));
  });

  it.each(PLANTED_BUGS)("$name was refused, by the saved outputs", (planted) => {
    const folder = `evidence/planted-bugs/${planted.name}`;
    const outputs = {
      code: read(`${folder}/code.txt`),
      both: read(`${folder}/both.txt`),
      refuted: read(`${folder}/refuted.txt`),
    };
    expect(problemsWith(planted, outputs, read(`bugs/${planted.name}/Refuted.antt`))).toEqual([]);
  });
});

describe("the bugs in signal", () => {
  const signalBug = { name: "a-bug", bug: "It hides something", lines: 1, code: 0 };
  const outputs = {
    code: "error: no such field\n  --> signal/proofs/Lib.antt:9:1\n\nfound 1 error\n",
    refuted: `${ACCEPTED}\n`,
    run: "RRRRRRRRRRRR\nexit 0\n",
  };

  it("count as refused if the program does what the counterexample says", () => {
    expect(problemsWithSignal(signalBug, outputs)).toEqual([]);
  });

  it.each([
    ["a build that passes", { code: ACCEPTED }],
    ["a build that ran out of memory", { code: "ERROR: (Killed): rattle failed\n" }],
    ["a counterexample that's refused", { refuted: "rattle-check: REJECTED (exit 1)\n" }],
    ["a program that exits with 2", { run: "RRRRRRRRRRRR\nexit 2\n" }],
    ["a program that prints more", { run: "RRRRRRRRRRRR\nRRRRRRRRRRRR\nexit 0\n" }],
  ])("doesn't count %s", (_, wrong) => {
    expect(problemsWithSignal(signalBug, { ...outputs, ...wrong })).not.toEqual([]);
  });

  it.each(SIGNAL_BUGS)("$name was refused, by the saved outputs", (planted) => {
    const folder = `evidence/planted-bugs/${planted.name}`;
    const saved = {
      code: read(`${folder}/code.txt`),
      refuted: read(`${folder}/refuted.txt`),
      run: read(`${folder}/run.txt`),
    };
    expect(problemsWithSignal(planted, saved)).toEqual([]);
  });

  it.each(["signal-skips-malformed-lines", "signal-hides-a-cut-off-line"])(
    "%s was run with the bytes in its counterexample",
    (name) => {
      const bytes = [...readFileSync(`bugs/${name}/input.txt`)].join(", ");
      expect(read(`bugs/${name}/Refuted.antt`)).toContain(`bytes_in 0 calls ≡ [ ${bytes} ]`);
    },
  );

  it("signal-starts-late was run with no input, like in its counterexample", () => {
    expect(existsSync("bugs/signal-starts-late/input.txt")).toBe(false);
    const claim = 'is_transfer "read" 0 first ≡ true → Answering [ first ] → ⊥';
    expect(read("bugs/signal-starts-late/Refuted.antt")).toContain(claim);
  });

  it("signal-prints-stale-lights was run with the inputs in its counterexample", () => {
    const folder = "bugs/signal-prints-stale-lights";
    const list = /^inputs_read = \[(.*)\]$/m.exec(read(`${folder}/Refuted.antt`))?.[1] ?? "";
    // The latest input comes first there.
    const inputs = list.split(",").map(Number).reverse();
    expect(read(`${folder}/input.txt`)).toBe(inputs.map(inputLine).join(""));
    expect(printedFor(new Controller(), inputs)).not.toBe("RRRRRRRRRRRR\n".repeat(11));
  });
});
