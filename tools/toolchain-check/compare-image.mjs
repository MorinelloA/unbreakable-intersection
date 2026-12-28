// Compares the proof image's copy of Rattle with the official one, file by file:
//
//   git clone https://github.com/anthropics/rattle out/rattle
//   node tools/toolchain-check/compare-image.mjs out/rattle [--save]
//
// With --save, what it finds goes to evidence/toolchain/image.txt.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PROOF_IMAGE } from "../lib/proof-image.mjs";
import { run } from "../lib/run.mjs";

const COMMIT = "3237c1496bb7566637d2bacf51c67d8c984d4e56";
/** The folders in the image's /opt/rattle that come from Rattle's repository. */
const COPIED = ["antt", "rattle", "x86-model"];

const project = resolve(import.meta.dirname, "../..");
const [clone = "", save] = process.argv.slice(2);

/**
 * Runs a program and gives its output line by line. It has to work.
 * @param {string} program
 * @param {string[]} args
 */
async function linesOf(program, args) {
  const { code, output } = await run(program, args);
  if (code === 0) return output.trimEnd().split("\n");
  console.error(`${program} ended with exit code ${code}:\n${output}`);
  process.exit(2);
}

/** @param {string[]} command Run in the image, with the repo at /project. */
const inImage = ([program = "", ...args]) => {
  const options = ["--rm", "--network", "none", "--volume", `${project}:/project:ro`];
  return linesOf("docker", ["run", ...options, "--entrypoint", program, PROOF_IMAGE, ...args]);
};

// Git's own list: "100644 blob HASH", a tab, and the path.
const tree = ["-C", clone, "-c", "core.quotePath=false", "ls-tree", "-r", COMMIT];
const official = new Map(
  (await linesOf("git", tree)).map((line) => {
    const [about = "", path = ""] = line.split("\t");
    return [path, about.split(" ").at(-1)];
  }),
);

const hashes = "/project/tools/toolchain-check/blobs.pl";
const copied = await Promise.all(
  COPIED.map(async (folder) => {
    const lines = await inImage(["perl", hashes, `/opt/rattle/${folder}`]);
    return lines.map((line) => ({ hash: line.slice(0, 40), path: `${folder}/${line.slice(41)}` }));
  }),
);
const files = copied.flat();
const added = files.filter(({ path }) => !official.has(path));
const different = files.filter(({ hash, path }) => (official.get(path) ?? hash) !== hash);
const same = files.length - added.length - different.length;

const count = `cd /opt/rattle && for each in *; do echo "$each: $(find "$each" ! -type d | wc -l)"; done`;
const others = (await inImage(["sh", "-c", count])).filter(
  (line) => !COPIED.some((folder) => line.startsWith(`${folder}:`)),
);

const report = `The image ${PROOF_IMAGE}
Rattle's commit ${COMMIT}

In ${COPIED.join(", ")}, which come from Rattle's repository:
  Files that are the same as in that commit: ${same}
  Files that are different: ${different.length}${different.map(({ path }) => `\n    ${path}`).join("")}
  Files that it doesn't have: ${added.length}${added.map(({ path }) => `\n    ${path}`).join("")}

What else the image has in /opt/rattle, with the number of files:
${others.map((line) => `  ${line}`).join("\n")}
`;
console.log(report);
if (save === "--save") writeFileSync(`${project}/evidence/toolchain/image.txt`, report);
if (different.length > 0) process.exit(1);
