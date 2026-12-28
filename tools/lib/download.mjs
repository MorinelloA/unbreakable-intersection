import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PROOF_IMAGE } from "./proof-image.mjs";

const project = resolve(import.meta.dirname, "../..");

/** The one command that repeats the proof. It works unchanged in PowerShell, WSL2 and Linux. */
export const VERIFY_COMMAND = `docker run --rm --network none -v "\${PWD}:/project:ro" ${PROOF_IMAGE} sh /project/verify.sh`;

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
  const files = [
    ...sourceFiles().map((file) => [`prover/${file}`, `prover/${file}`]),
    ["download/verify.sh", "verify.sh"],
    [program, "signal"],
  ];
  for (const [from = "", to = ""] of files) {
    mkdirSync(dirname(join(folder, to)), { recursive: true });
    cpSync(join(project, from), join(folder, to));
  }
}
