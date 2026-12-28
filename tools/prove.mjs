// Proves the controller and signal, and builds the Linux programs, with the network off:
//
//   node tools/prove.mjs [--save]
//
// The programs go to out/proved. What every_case answers, which the tests compare the browser's engine and
// the model with, has to match evidence/proved.json, and so does signal, byte for byte. With --save it's
// written there instead.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { emptyOutput, runInProofImage } from "./lib/proof-image.mjs";

const evidence = new URL("../evidence/proved.json", import.meta.url);

/** @param {string} path From the repo's folder. */
function checksum(path) {
  const file = readFileSync(new URL(`../${path}`, import.meta.url));
  return createHash("sha256").update(file).digest("hex");
}

/** @param {string} problem */
function fail(problem) {
  console.error(`\nFAILED: ${problem}`);
  process.exit(1);
}

const { code, output } = await runInProofImage("tools/prove/build.sh", [], emptyOutput("proved"));
if (code !== 0) fail(`the build ended with exit code ${code}`);

const proved = {
  controller: checksum("prover/controller/src/lib.rt"),
  answers: /^ANSWERS (\w{64})$/m.exec(output)?.[1],
  signal: checksum("out/proved/signal"),
};
const found = `${JSON.stringify(proved, null, 2)}\n`;
if (process.argv.includes("--save")) writeFileSync(evidence, found);
if (readFileSync(evidence, "utf8") !== found) fail(`evidence/proved.json isn't this:\n${found}`);
console.log("\nEvery proof passed, and the programs are the recorded ones.");
