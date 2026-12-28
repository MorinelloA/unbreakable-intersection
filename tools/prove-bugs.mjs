// Plants each bug and checks that the proof refuses it: node tools/prove-bugs.mjs [--save]
//
// tools/prove/plant.sh says what's built. The outputs go to out/planted-bugs, and with --save also to
// evidence/planted-bugs.
import { cpSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  ACCEPTED,
  PLANTED_BUGS,
  SIGNAL_BUGS,
  problemsWith,
  problemsWithSignal,
} from "./lib/planted-bugs.mjs";
import { emptyOutput, runInProofImage } from "./lib/proof-image.mjs";

// Each takes up to 6 GB of memory, and writes 9 GB of the library's proofs to the disk before its first build.
const CONTAINERS = 2;

const project = resolve(import.meta.dirname, "..");
const output = emptyOutput("planted-bugs");

const names = ["untouched", ...[...SIGNAL_BUGS, ...PLANTED_BUGS].map(({ name }) => name)];
await Promise.all(
  Array.from({ length: CONTAINERS }, (_, turn) => {
    const mine = names.filter((_name, index) => index % CONTAINERS === turn);
    return runInProofImage("tools/prove/plant.sh", mine, output);
  }),
);

/** @param {string[]} path */
function read(...path) {
  try {
    return readFileSync(join(...path), "utf8");
  } catch {
    return "";
  }
}

const untouched = read(output, "untouched", "untouched.txt");
const problems = untouched.includes(ACCEPTED) ? [] : ["untouched: the build didn't pass"];

/**
 * @param {string} name
 * @param {string} title
 * @param {string[]} found
 */
function report(name, title, found) {
  console.log(`${found.length === 0 ? "REFUSED" : "WRONG  "} ${title}`);
  problems.push(...found.map((problem) => `${name}, ${problem}`));
}

for (const bug of PLANTED_BUGS) {
  const folder = join(output, bug.name);
  const outputs = {
    code: read(folder, "code.txt"),
    both: read(folder, "both.txt"),
    refuted: read(folder, "refuted.txt"),
  };
  const counterexample = read(project, "bugs", bug.name, "Refuted.antt");
  report(bug.name, `${bug.rule}: ${bug.bug}`, problemsWith(bug, outputs, counterexample));
}
for (const bug of SIGNAL_BUGS) {
  const folder = join(output, bug.name);
  const outputs = {
    code: read(folder, "code.txt"),
    refuted: read(folder, "refuted.txt"),
    run: read(folder, "run.txt"),
  };
  report(bug.name, `signal: ${bug.bug}`, problemsWithSignal(bug, outputs));
}

if (problems.length > 0) {
  console.error(`\nFAILED:\n${problems.join("\n")}`);
  process.exit(1);
}
if (process.argv.includes("--save")) {
  const evidence = join(project, "evidence", "planted-bugs");
  for (const name of names) {
    rmSync(join(evidence, name), { recursive: true, force: true });
    cpSync(join(output, name), join(evidence, name), { recursive: true });
  }
}
console.log("\nThe untouched project passed, and each bug was refused for the right reason.");
