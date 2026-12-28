import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PROOF_IMAGE } from "./proof-image.mjs";

const project = resolve(import.meta.dirname, "../..");

/** The one command that repeats the proof. It works unchanged in PowerShell, WSL2 and Linux. */
export const VERIFY_COMMAND = `docker run --rm --network none -v "\${PWD}:/project:ro" ${PROOF_IMAGE} sh /project/verify.sh`;

/** Rattle's license and notices, from its own repo at the commit that the image has. */
const RATTLE_TERMS = ["LICENSE", "NOTICE", "rattle/NOTICE"];

/** The files in prover/ that signal is built from, by the list that verify.sh goes by. */
export function sourceFiles() {
  const script = readFileSync(join(project, "download", "verify.sh"), "utf8");
  const list = /^source="\n([^"]*)\n"$/m.exec(script)?.[1];
  if (list === undefined) throw new Error("download/verify.sh has no list of files");
  return list.split("\n");
}

/**
 * Puts together the folder that people download.
 * @param {string} folder
 * @param {string} program The build of signal that goes in it.
 */
export function assembleDownload(folder, program) {
  const inPlace = [
    "LICENSE",
    "docs/rules.md",
    ...RATTLE_TERMS.map((file) => `third_party/rattle/${file}`),
    ...sourceFiles().map((file) => `prover/${file}`),
  ];
  const files = [
    ...inPlace.map((file) => [file, file]),
    ...["README.md", "crash-the-twin.txt", "verify.sh"].map((file) => [`download/${file}`, file]),
    [program, "signal"],
  ];
  for (const [from = "", to = ""] of files) {
    mkdirSync(dirname(join(folder, to)), { recursive: true });
    cpSync(join(project, from), join(folder, to));
  }
}

/**
 * What the download's README tells people to type, and what it shows them.
 * @param {string} readme
 */
export function codeIn(readme) {
  const blocks = [...readme.matchAll(/^```(\w+)\n([^`]*)^```$/gm)];
  /** @param {string} wanted */
  const all = (wanted) =>
    blocks.filter(([, language]) => language === wanted).map(([, , code = ""]) => code);
  const [verify, run] = all("sh").map((command) => command.trimEnd());
  const [line, bug] = all("rattle");
  const [lights] = all("text");
  if (!verify || !run || !line || !bug || !lights) throw new Error("The README lacks some code");
  return { verify, run, line, bug, lights };
}
