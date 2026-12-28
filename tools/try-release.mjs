// Does with the packed release what a stranger would: node tools/try-release.mjs [--save]
//
// In each kind of shell it unpacks the archive into an empty folder and types what README.md says. `signal` has
// to answer the sample as the model does. The one command has to pass the download as it is, and refuse it with
// one byte of `signal` changed and with the twin's bug, planted the way README.md explains it. Then it compares
// the unpacked `signal` with the model on a million random lines, in a plain Ubuntu container.
//
// On Windows the shells are PowerShell and Ubuntu's, under WSL. Elsewhere it's sh. With --save, what they showed
// goes to evidence/release.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Controller } from "../model/controller.mjs";
import { codeIn } from "./lib/download.mjs";
import { emptyOutput } from "./lib/proof-image.mjs";
import { run } from "./lib/run.mjs";
import { printedFor } from "./lib/signal-text.mjs";

const UBUNTU = ["--distribution", "Ubuntu-24.04"];
/** A stranger's folder can have a space in its name. */
const FOLDER = "My downloads";

const project = resolve(import.meta.dirname, "..");
const release = join(project, "release");

/**
 * @typedef {object} Shell
 * @property {string} name
 * @property {string} made What to delete at the end.
 * @property {string} folder An empty folder in there, as Node sees it.
 * @property {(command: string, inside: string) => ReturnType<typeof run>} type Runs a command in a folder
 *   inside that one.
 */

/** @returns {Shell} */
function powershell() {
  const made = emptyOutput("stranger");
  const folder = join(made, FOLDER);
  mkdirSync(folder);
  return {
    name: "powershell",
    made,
    folder,
    type: (command, inside) =>
      run("powershell.exe", ["-NoProfile", "-Command", `${command}; exit $LASTEXITCODE`], {
        cwd: join(folder, inside),
      }),
  };
}

/** @returns {Promise<Shell>} */
async function ubuntu() {
  const { output } = await run("wsl.exe", [...UBUNTU, "--exec", "mktemp", "--directory"]);
  const temporary = output.trim();
  // It's deleted at the end, so it has to be that new folder and nothing else.
  if (!/^\/tmp\/tmp\.\w+$/.test(temporary)) throw new Error(`Ubuntu made no folder: ${output}`);
  const made = `//wsl.localhost/Ubuntu-24.04${temporary}`;
  const folder = `${made}/${FOLDER}`;
  mkdirSync(folder);
  const own = `${temporary}/${FOLDER}`;
  return {
    name: "ubuntu",
    made,
    folder,
    type: (command, inside) =>
      run("wsl.exe", [...UBUNTU, "--cd", `${own}/${inside}`, "--exec", "bash", "-s"], {
        input: command,
      }),
  };
}

/** @returns {Shell} */
function sh() {
  const made = emptyOutput("stranger");
  const folder = join(made, FOLDER);
  mkdirSync(folder);
  return {
    name: "sh",
    made,
    folder,
    type: (command, inside) => run("sh", ["-c", command], { cwd: join(folder, inside) }),
  };
}

/** @param {string} file */
function changeOneByte(file) {
  const program = readFileSync(file);
  const last = program.length - 1;
  program.writeUInt8(program.readUInt8(last) ^ 1, last);
  writeFileSync(file, program);
}

const [archive = ""] = readdirSync(release).filter((file) => file.endsWith(".tar.gz"));
if (archive === "") {
  console.error("There's no archive in release/. Run `npm run pack` first.");
  process.exit(2);
}
const packed = readFileSync(join(release, archive));
const sum = `${createHash("sha256").update(packed).digest("hex")}  ${archive}\n`;
if (readFileSync(join(release, `${archive}.sha256`), "utf8") !== sum) {
  console.error("The archive isn't the one that the checksum beside it is for.");
  process.exit(1);
}
const name = archive.replace(".tar.gz", "");

/** @type {string[]} */
const problems = [];

/** @param {Shell} shell */
async function visit({ name: shell, folder, type }) {
  /** @type {string[]} */
  const seen = [];
  /**
   * Types a command, and checks its exit code and its output.
   * @param {string} command
   * @param {{ inside?: string, code?: number, isRight?: (output: string) => boolean }} [expected]
   */
  const enter = async (command, { inside = "", code = 0, isRight = () => true } = {}) => {
    const result = await type(command, inside);
    const output = result.output.replaceAll("\r\n", "\n");
    const ok = result.code === code && isRight(output);
    const last = output.trimEnd().split("\n").at(-1) ?? "";
    if (!ok) problems.push(`${shell}: ${command}\n  exit code ${result.code}, ${last}`);
    seen.push(`> ${command}\n${output}exit code ${result.code}\n`);
    console.log(`${ok ? "ok   " : "WRONG"} ${shell}, ${result.seconds.toFixed(0)} s: ${last}`);
  };
  /** @param {string} title */
  const say = (title) => seen.push(`# ${title}\n`);
  const unpack = () => enter(`tar -xzf ${archive}`);

  writeFileSync(join(folder, archive), packed);
  say("Unpack it in an empty folder, and run signal on the sample input");
  await unpack();
  const here = join(folder, name);
  const { verify, run: sample, line, bug } = codeIn(readFileSync(join(here, "README.md"), "utf8"));
  const inputs = readFileSync(join(here, "crash-the-twin.txt"), "utf8")
    .trimEnd()
    .split("\n")
    .map((text) => Number.parseInt([...text].reverse().join(""), 2));
  const isRight = (/** @type {string} */ output) => output === printedFor(new Controller(), inputs);
  await enter(sample, { inside: name, isRight });
  if (shell !== "powershell") {
    await enter("./signal < crash-the-twin.txt", { inside: name, isRight });
  }

  say("The one command, on the download as it is");
  await enter(verify, { inside: name, isRight: (output) => /^PASS: .*$/m.test(output) });

  say("With one byte of signal changed");
  changeOneByte(join(here, "signal"));
  await enter(verify, {
    inside: name,
    code: 1,
    isRight: (output) => /^FAIL: .* builds a different program$/m.test(output),
  });

  say("Unpacked again, with the twin's bug planted as README.md says");
  await unpack();
  const source = join(here, "prover/controller/src/lib.rt");
  const parts = readFileSync(source, "utf8").split(line);
  if (parts.length !== 2) problems.push(`${shell}: the line that README.md names isn't there once`);
  writeFileSync(source, parts.join(bug));
  await enter(verify, {
    inside: name,
    code: 1,
    isRight: (output) => /^FAIL: Rattle refused this source$/m.test(output),
  });
  return { shell, text: seen.join("\n") };
}

const shells = process.platform === "win32" ? [powershell(), await ubuntu()] : [sh()];
const visits = [];
// One after the other: two builds at once take longer than that.
for (const shell of shells) visits.push(await visit(shell));

const program = join(shells[0]?.folder ?? "", name, "signal");
const compare = join(project, "tools/try-signal.mjs");
const long = await run(process.execPath, [compare, program, "ubuntu:24.04"], { cwd: project });
if (long.code !== 0) problems.push(long.output);
console.log(long.output.trimEnd());
visits.push({ shell: "long-input", text: long.output });
for (const { made } of shells) rmSync(made, { recursive: true });

if (problems.length > 0) {
  console.error(`\nFAILED:\n${problems.join("\n")}`);
  process.exit(1);
}
if (process.argv.includes("--save")) {
  const evidence = join(project, "evidence/release");
  mkdirSync(evidence, { recursive: true });
  for (const { shell, text } of visits) writeFileSync(join(evidence, `${shell}.txt`), text);
}
console.log("\nThe release does what its README says.");
