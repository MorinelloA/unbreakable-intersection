// Runs several npm scripts at the same time: node tools/run-together.mjs lint test …
// It prints each one's output as it ends, and fails if any of them did.
import { run } from "./lib/run.mjs";

const names = process.argv.slice(2);
if (names.length === 0) {
  console.error("Name at least one npm script.");
  process.exit(2);
}

/** @param {string} name */
function runScript(name) {
  const npm = process.env.npm_execpath;
  const args = ["run", "--silent", name];
  return npm ? run(process.execPath, [npm, ...args]) : run("npm", args, { shell: true });
}

const results = await Promise.all(
  names.map(async (name) => {
    const { code, output, seconds } = await runScript(name);
    const verdict = code === 0 ? "ok" : `FAILED (exit code ${code})`;
    console.log(`\n== ${name}: ${verdict}, ${seconds.toFixed(1)} s`);
    if (output.trim()) console.log(output.trim());
    return { name, ok: code === 0 };
  }),
);

const failed = results.filter(({ ok }) => !ok).map(({ name }) => name);
if (failed.length > 0) {
  console.error(`\nFAILED: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`\nAll ${names.length} passed.`);
