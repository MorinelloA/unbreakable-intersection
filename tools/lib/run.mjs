import { spawn } from "node:child_process";

/**
 * Runs a program to its end. A failure is a result, not an exception.
 * @param {string} program
 * @param {string[]} args
 * @param {{ shell?: boolean, echo?: boolean, input?: string }} [options]
 * @returns {Promise<{ code: number, output: string, seconds: number }>}
 */
export function run(program, args, { shell = false, echo = false, input } = {}) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(program, args, { shell, stdio: "pipe" });
    let output = "";
    /** @param {Buffer} data */
    const collect = (data) => {
      output += data.toString();
      if (echo) process.stdout.write(data);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.on("error", (error) => {
      resolve({ code: 127, output: error.message, seconds: 0 });
    });
    child.on("close", (code) => {
      resolve({ code: code ?? 1, output, seconds: (performance.now() - started) / 1000 });
    });
    child.stdin.end(input);
  });
}
