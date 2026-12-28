// License inventory: reads `npm query "*"` on stdin (every installed package with its manifest),
// lists the licenses and fails on any that is missing or not on the allow list.
import { readJson } from "../lib/json.mjs";

const allowed = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "CC-BY-4.0",
  "MPL-2.0",
  "Python-2.0",
  "Unlicense",
]);

// Tools that only run on a developer's machine and on GitHub, and are never part of what is
// published, may also carry these. The page itself ships no packages.
const allowedForTooling = new Set(["LGPL-3.0-only", "LGPL-3.0-or-later"]);

/** @typedef {{ name: string, version: string, location: string, dev?: boolean, license?: unknown }} Package */

const packages = /** @type {Package[]} */ (readJson(0));
if (!Array.isArray(packages) || packages.length < 2) {
  console.error("No package list on stdin. Run this through `npm run licenses`.");
  process.exit(1);
}

/**
 * Whether a package may be used under at least one of the licenses it names.
 * @param {Package} pkg
 * @param {string} license
 */
function isAllowed(pkg, license) {
  const parts = license.replaceAll(/[()]/g, "").split(/ OR | AND /);
  return parts.some(
    (part) => allowed.has(part.trim()) || (pkg.dev === true && allowedForTooling.has(part.trim())),
  );
}

/** @type {Map<string, number>} */
const counts = new Map();
/** @type {string[]} */
const problems = [];

for (const pkg of packages) {
  // The first entry is this project itself.
  if (pkg.location === "") continue;
  const license = typeof pkg.license === "string" ? pkg.license : "";
  const label = license || "(none)";
  counts.set(label, (counts.get(label) ?? 0) + 1);
  if (!isAllowed(pkg, license)) problems.push(`${pkg.name}@${pkg.version}: ${label}`);
}

for (const [license, count] of [...counts].sort((a, b) => b[1] - a[1])) {
  console.log(`${String(count).padStart(4)}  ${license}`);
}
if (problems.length > 0) {
  console.error(`\nLicenses not on the allow list:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`\n${packages.length - 1} packages, all on the allow list.`);
