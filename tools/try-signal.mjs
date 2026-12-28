// Runs a build of `signal` in a container and compares it with the model:
//
//   node tools/try-signal.mjs PROGRAM [IMAGE]
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Controller } from "../model/controller.mjs";
import { PROOF_IMAGE, emptyOutput } from "./lib/proof-image.mjs";
import { run } from "./lib/run.mjs";
import { inputLine, printedFor } from "./lib/signal-text.mjs";

const [program, image = PROOF_IMAGE] = process.argv.slice(2);
if (!program) {
  console.error("Name the program to try.");
  process.exit(2);
}

const LONG = 1_000_000;
const MALFORMED = 2;

let seed = 1;
// A linear congruential generator, so that every run tries the same inputs. Its high bits are the random ones.
const random = () => {
  seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
  return seed >>> 23;
};
const longRun = Array.from({ length: LONG }, () =>
  random() < 64 ? random() : random() & random(),
);
const quiet = Array.from({ length: 9 }, () => 0);
const twinTrigger = [...quiet, 32, 0, 0, 0, 64];

/**
 * Files to read. `inputs` are the ticks that it has to answer, and `rest` is what comes after their lines.
 * @type {Record<string, { inputs: number[], rest?: string | Buffer }>}
 */
const cases = {
  empty: { inputs: [] },
  "stage-by-stage": { inputs: [...quiet, 31, ...quiet, ...quiet, 0, 2, 32, 32, 64, 256] },
  "twin-trigger": { inputs: twinTrigger },
  "every-input": { inputs: Array.from({ length: 512 }, (_, input) => input) },
  long: { inputs: longRun },
  "no-last-newline": { inputs: [0, 1], rest: "000000000" },
  "part-of-a-line": { inputs: [0, 1], rest: "0100" },
  "windows-line-endings": { inputs: [], rest: "000000000\r\n000000000\r\n" },
  "stray-character": { inputs: [5], rest: "0000x0000\n000000000\n" },
  "ten-characters": { inputs: [5], rest: "0000000000\n000000000\n" },
  "eight-characters": { inputs: [5], rest: "00000000\n000000000\n" },
  "blank-line": { inputs: [5], rest: "\n000000000\n" },
  "blank-line-at-the-end": { inputs: [5], rest: "\n" },
  spaces: { inputs: [], rest: "0 0 0 0 0 0 0 0 0\n" },
  "a-zero-byte": { inputs: [5], rest: Buffer.alloc(1) },
  "a-high-byte": { inputs: [5], rest: Buffer.from([0xb0, 0x0a]) },
  "malformed-after-a-full-buffer": {
    inputs: Array.from({ length: 409 }, () => 1),
    rest: "000000!",
  },
};

const folder = emptyOutput("signal-cases");
for (const [name, { inputs, rest = "" }] of Object.entries(cases)) {
  const lines = Buffer.from(inputs.map(inputLine).join(""));
  writeFileSync(join(folder, `${name}.in`), Buffer.concat([lines, Buffer.from(rest)]));
}

const project = resolve(import.meta.dirname, "..");
const mounts = [
  `${resolve(program)}:/program:ro`,
  `${folder}:/cases`,
  `${project}/tools/prove/try-signal.sh:/try.sh:ro`,
];
const { code, output, seconds } = await run("docker", [
  ...["run", "--rm", "--network", "none", "--entrypoint", "sh"],
  ...mounts.flatMap((mount) => ["--volume", mount]),
  ...[image, "/try.sh"],
]);
if (code !== 0) {
  console.error(output);
  process.exit(2);
}

/** @param {string} name */
const read = (name) => readFileSync(join(folder, name), "utf8");

const problems = [];
for (const [name, { inputs, rest }] of Object.entries(cases)) {
  const expected = rest === undefined ? 0 : MALFORMED;
  if (read(`${name}.out`) !== printedFor(new Controller(), inputs))
    problems.push(`${name}: output`);
  const found = read(`${name}.code`).trim();
  if (Number(found) !== expected) problems.push(`${name}: exit code ${found}, not ${expected}`);
}
const others = {
  "answers-each-line": ["yes"],
  // 141 is a shell's number for a program that SIGPIPE ended.
  "reader-gone": ["1", "141"],
  "disk-full": ["1"],
  unreadable: ["1"],
};
for (const [name, expected] of Object.entries(others)) {
  const result = read(`${name}.result`).trim();
  if (!expected.includes(result)) problems.push(`${name}: ${result}`);
  console.log(`${name}: ${result}`);
}
const memory = Number(read("memory.result"));
if (!(memory > 0 && memory < 1024)) problems.push(`memory: ${memory} KB`);
console.log(`memory after ${LONG} lines: ${memory} KB`);
if (problems.length > 0) {
  console.error(`FAILED:\n${problems.join("\n")}`);
  process.exit(1);
}
const files = Object.keys(cases).length;
console.log(
  `All ${files} files came out as the model says, one with ${LONG} lines, in ${seconds.toFixed(1)} s.`,
);
