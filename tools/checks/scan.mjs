// Runs the scanners that aren't npm packages, each in its own pinned image with the network off:
// leaked secrets over the whole history, shell scripts, the GitHub workflow, and security lint.
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { run } from "../lib/run.mjs";

const GITLEAKS =
  "ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f";
const SHELLCHECK =
  "koalaman/shellcheck:v0.11.0@sha256:61862eba1fcf09a484ebcc6feea46f1782532571a34ed51fedf90dd25f925a8d";
const ACTIONLINT =
  "rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667";
const SEMGREP =
  "semgrep/semgrep:1.186.0@sha256:6e1b04340e60e910fbb4ddbf3c857ab0918f064417ad5ac530014ccb3cf8c8f1";

const RULE_SETS = ["javascript", "security-audit", "github-actions"];
const RULE_FOLDER = "node_modules/.cache/semgrep";
const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Downloads a set of security rules, unless last week's copy is still here. Some sets come as YAML and some as
 * JSON, and that changes from time to time. JSON is YAML too, so that's what they're all saved as.
 * @param {string} name
 */
async function fetchRules(name) {
  const file = `${RULE_FOLDER}/${name}.yaml`;
  const saved = statSync(file, { throwIfNoEntry: false });
  if (saved && Date.now() - saved.mtimeMs < WEEK) return file;
  const response = await fetch(`https://semgrep.dev/c/p/${name}`);
  const rules = await response.text();
  if (!response.ok || !/^(?:\{\s*"rules"|rules:)/.test(rules)) {
    const start = JSON.stringify(rules.slice(0, 80));
    throw new Error(`Couldn't download the ${name} rules: HTTP ${response.status}, ${start}`);
  }
  mkdirSync(RULE_FOLDER, { recursive: true });
  writeFileSync(file, rules);
  return file;
}

const listed = await run("git", ["ls-files", "-z"]);
const files = listed.output.split("\0").filter((file) => file !== "");
const scripts = files.filter((file) => file.endsWith(".sh"));
const rules = await Promise.all(RULE_SETS.map(fetchRules));

/**
 * @param {string} name
 * @param {string} image
 * @param {string[]} args
 */
async function scan(name, image, args, input = "") {
  const options = ["--rm", "-i", "--quiet", "--network", "none"];
  const folder = ["-v", `${process.cwd()}:/repo:ro`, "-w", "/repo"];
  const all = ["run", ...options, ...folder, image, ...args];
  const { code, output, seconds } = await run("docker", all, { input });
  console.log(`${name}: ${code === 0 ? "ok" : "FAILED"}, ${seconds.toFixed(1)} s`);
  if (code !== 0) console.error(output.trim());
  return code === 0;
}

// Semgrep takes minutes over a folder that Docker shares with Windows, and seconds over a copy.
const SEMGREP_ON_A_COPY = [
  "mkdir /tmp/copy",
  "tar -cf /tmp/copy.tar -T -",
  "tar -xf /tmp/copy.tar -C /tmp/copy",
  "cd /tmp/copy",
  `semgrep scan --error --metrics=off --disable-version-check ${rules
    .map((file) => `--config /repo/${file}`)
    .join(" ")} .`,
].join(" && ");

const results = await Promise.all([
  scan("gitleaks", GITLEAKS, ["git", "--redact", "--no-banner", "/repo"]),
  scan("shellcheck", SHELLCHECK, scripts),
  scan("actionlint", ACTIONLINT, ["-no-color"]),
  scan("semgrep", SEMGREP, ["sh", "-c", SEMGREP_ON_A_COPY], files.join("\n")),
]);
process.exit(results.every(Boolean) ? 0 : 1);
