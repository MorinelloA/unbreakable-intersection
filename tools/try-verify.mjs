// Runs the download's one command the way a stranger would, on a good copy and on bad ones:
//
//   node tools/try-verify.mjs [--save]
//
// It needs out/proved/signal, which `npm run prove` builds. With --save the outputs go to evidence/verify.
//
// A container that builds something writes 8 GB to the disk first. So the bad copies that get as far as a build
// share one, and builds take turns. Two at once take longer than one after the other.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { assembleDownload } from "./lib/download.mjs";
import { applyPatch } from "./lib/patch.mjs";
import { PROOF_IMAGE, emptyOutput } from "./lib/proof-image.mjs";
import { run } from "./lib/run.mjs";

const project = resolve(import.meta.dirname, "..");
const output = emptyOutput("verify");

/**
 * Changes a file in a copy of the download.
 * @param {string} file
 * @param {(text: string) => string} change
 */
const edit = (file, change) => (/** @type {string} */ folder) => {
  writeFileSync(join(folder, file), change(readFileSync(join(folder, file), "utf8")));
};

const plantTwin = edit("prover/controller/src/lib.rt", (text) =>
  applyPatch(text, readFileSync(join(project, "twin", "twin.patch"), "utf8")),
);

/** @param {string} folder */
function changeOneByte(folder) {
  const program = readFileSync(join(folder, "signal"));
  const last = program.length - 1;
  program.writeUInt8(program.readUInt8(last) ^ 1, last);
  rmSync(join(folder, "signal"), { force: true });
  writeFileSync(join(folder, "signal"), program);
}

/** @param {string} folder */
function switchProofsOff(folder) {
  for (const crate of ["controller", "signal"]) {
    const rules = readFileSync(join(project, "prover", crate, "BUILD.bazel"), "utf8");
    const off = rules.replace(/^ {4}name = /m, "    proved = False,\n    name = ");
    writeFileSync(join(folder, "prover", crate, "BUILD.bazel"), off);
  }
}

/**
 * @typedef {object} Case
 * @property {string} name
 * @property {number} code The exit code that it has to end with.
 * @property {string} last What its last line has to start with.
 * @property {((folder: string) => void)[]} [change] What's done to the copy first.
 * @property {string[]} [options] More options for `docker run`.
 * @property {string} [image]
 * @property {boolean} [isKilled] Whether the build is killed after 10 seconds.
 */

/** @type {Case} */
const good = { name: "untouched", code: 0, last: "PASS: every proof holds" };

/**
 * What it asks for has to be enough.
 * @type {Case}
 */
const frugal = {
  name: "just-enough-memory",
  code: 0,
  last: "PASS: every proof holds",
  options: ["--memory", "2g", "--memory-swap", "2g"],
};

/** @type {Case[]} */
const refused = [
  {
    name: "one-byte-changed",
    code: 1,
    last: "FAIL: every proof holds, but this source builds a different program",
    change: [changeOneByte],
  },
  { name: "twins-bug", code: 1, last: "FAIL: Rattle refused this source", change: [plantTwin] },
  {
    name: "twins-bug-and-proofs-switched-off",
    code: 1,
    last: "FAIL: Rattle refused this source",
    change: [plantTwin, switchProofsOff],
  },
];

/**
 * When memory runs out, the system kills the build. A low limit doesn't always get there: the build can also go
 * on for a very long time, reading the same files again and again. So this one is killed by hand.
 * @type {Case}
 */
const killed = {
  name: "runs-out-of-memory",
  code: 2,
  last: "FAIL: the build stopped before Rattle could decide",
  isKilled: true,
};

/** @type {Case[]} */
const stopped = [
  {
    name: "too-little-memory",
    code: 2,
    last: "FAIL: Docker has",
    options: ["--memory", "1g"],
  },
  {
    name: "old-processor",
    code: 2,
    last: "FAIL: Rattle needs a processor with AVX2",
    change: [(folder) => writeFileSync(join(folder, "cpuinfo"), "flags : fpu sse sse2 avx\n")],
    options: ["--volume", `${join(output, "old-processor", "cpuinfo")}:/proc/cpuinfo:ro`],
  },
  {
    name: "a-file-missing",
    code: 2,
    last: "FAIL: prover/controller/lemmas/Bits.antt can't be copied",
    change: [(folder) => rmSync(join(folder, "prover/controller/lemmas/Bits.antt"))],
  },
  {
    name: "another-image",
    code: 2,
    last: "FAIL: this isn't the Rattle image",
    image: "ubuntu:24.04",
  },
];

const cases = [good, frugal, ...refused, killed, ...stopped];
/** @type {string[]} */
const problems = [];

/**
 * @param {Case} one
 * @param {string[]} command
 */
async function attempt({ name, code, last, change = [] }, command) {
  const folder = join(output, name);
  assembleDownload(folder, "out/proved/signal");
  for (const step of change) step(folder);
  const result = await run("docker", command);
  const verdict = result.output.trimEnd().split("\n").at(-1) ?? "";
  const ok = result.code === code && verdict.startsWith(last);
  if (!ok) problems.push(`${name}: exit code ${result.code}, ${verdict}`);
  console.log(`${ok ? "ok   " : "WRONG"} ${name}, ${result.seconds.toFixed(0)} s: ${verdict}`);
  writeFileSync(join(output, `${name}.txt`), `${result.output.trimEnd()}\nexit ${result.code}\n`);
}

/**
 * The command in README.md, but for the options.
 * @param {Case} one
 */
const alone = ({ name, options = [], image = PROOF_IMAGE }) => {
  const mount = ["--volume", `${join(output, name)}:/project:ro`];
  const container = ["run", "--rm", "--network", "none", ...options, ...mount];
  return [...container, image, "sh", "/project/verify.sh"];
};

/**
 * One after another, in the same container.
 * @param {Case[]} copies
 */
async function shareContainer(copies) {
  const mounts = ["--network", "none", "--volume", `${output}:/copies:ro`];
  const command = ["run", "--detach", ...mounts, PROOF_IMAGE, "sleep", "infinity"];
  const container = (await run("docker", command)).output.trim();
  try {
    for (const one of copies) {
      const verify = `sh /copies/${one.name}/verify.sh`;
      const command = one.isKilled ? `(sleep 10; pkill -KILL java) & ${verify}` : verify;
      await attempt(one, ["exec", container, "sh", "-c", command]);
    }
  } finally {
    await run("docker", ["rm", "--force", container]);
  }
}

await Promise.all(stopped.map((one) => attempt(one, alone(one))));
await attempt(good, alone(good));
await attempt(frugal, alone(frugal));
// The killed one goes first, before the others leave a cache that would make it finish too soon.
await shareContainer([killed, ...refused]);

if (problems.length > 0) {
  console.error(`\nFAILED:\n${problems.join("\n")}`);
  process.exit(1);
}
if (process.argv.includes("--save")) {
  const evidence = join(project, "evidence", "verify");
  mkdirSync(evidence, { recursive: true });
  for (const { name } of cases) {
    writeFileSync(join(evidence, `${name}.txt`), readFileSync(join(output, `${name}.txt`)));
  }
}
console.log("\nThe good copies passed, and every other one failed for the right reason.");
