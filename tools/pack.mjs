// Packs the download into release/, with a file that has its SHA-256: node tools/pack.mjs
//
// It needs out/proved/signal, which `npm run prove` builds. The same files always give the same archive, so
// anyone can pack it again from the repo and compare.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { assembleDownload } from "./lib/download.mjs";
import { readJson } from "./lib/json.mjs";
import { emptyOutput, runInProofImage } from "./lib/proof-image.mjs";

const PROGRAM = "out/proved/signal";

const project = resolve(import.meta.dirname, "..");
const release = join(project, "release");

/** @param {string} file */
const checksum = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** @param {string} problem */
function fail(problem) {
  console.error(`FAILED: ${problem}`);
  process.exit(1);
}

const proved = /** @type {{ signal: string }} */ (readJson(join(project, "evidence/proved.json")));
if (checksum(join(project, PROGRAM)) !== proved.signal) {
  fail(`${PROGRAM} isn't the recorded one. Run \`npm run prove\` first.`);
}

const { version } = /** @type {{ version: string }} */ (readJson(join(project, "package.json")));
const name = `signal-${version}`;
const output = emptyOutput("pack");
assembleDownload(join(output, name), PROGRAM);
const { code } = await runInProofImage("tools/prove/pack.sh", [name], output);
if (code !== 0) fail(`packing ended with exit code ${code}`);

mkdirSync(release, { recursive: true });
// An archive from an earlier version has no place beside this one.
for (const file of readdirSync(release)) {
  if (file.startsWith("signal-")) rmSync(join(release, file));
}
const archive = `${name}.tar.gz`;
copyFileSync(join(output, archive), join(release, archive));
const sha256 = checksum(join(release, archive));
writeFileSync(join(release, `${archive}.sha256`), `${sha256}  ${archive}\n`);
console.log(`release/${archive}\nSHA-256 ${sha256}`);
