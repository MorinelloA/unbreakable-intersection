import { chmodSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { run } from "./run.mjs";

// rattle-tools' unofficial image, release 0.2.0-full, by digest. It holds Rattle at the official commit
// 3237c1496bb7566637d2bacf51c67d8c984d4e56.
export const PROOF_IMAGE =
  "ghcr.io/rattle-tools/rattle@sha256:63a26ab8cb51849f2247d9e47f4b2af3a6fcb786e558e908f761bcdba9cdddc8";

const project = resolve(import.meta.dirname, "../..");

/**
 * An empty folder in `out/` that a container may write to, whatever user it runs as.
 * @param {string} name
 */
export function emptyOutput(name) {
  const folder = join(project, "out", name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  chmodSync(folder, 0o777);
  return folder;
}

/**
 * Runs one of this repo's shell scripts in the proof image, with the network off. The repo is /project
 * there, read-only, and `output` is /out.
 * @param {string} script
 * @param {string[]} args
 * @param {string} output
 */
export function runInProofImage(script, args, output) {
  const volumes = ["--volume", `${project}:/project:ro`, "--volume", `${output}:/out`];
  const command = ["--entrypoint", "sh", PROOF_IMAGE, `/project/${script}`, ...args];
  return run("docker", ["run", "--rm", "--network", "none", ...volumes, ...command], {
    echo: true,
  });
}
