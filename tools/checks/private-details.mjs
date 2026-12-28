// Fails if a file that Git would publish holds something private or has Windows line endings:
// a path in someone's home folder, an email address, this computer's user name, or an added credit line.
//
// Words to keep out that shouldn't be named here go in .git/info/private-words, one to a line. Git never
// publishes that file.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { userInfo } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Names that say nothing about who someone is.
const SHARED_NAMES = new Set(["runner", "root", "ubuntu", "user", "admin", "node"]);

const HOME_FOLDERS = [
  { what: "a Windows home folder", pattern: /[a-z]:[\\/]+users[\\/]/i },
  { what: "a Linux home folder", pattern: /\/home\/(?!ubuntu)\w/ },
  { what: "a Windows drive, as Linux sees it", pattern: /\/[a-z]\/users\//i },
];

// The address in them is GitHub's own.
const BOT_LINES = /^(?:signed-off-by|co-authored-by): dependabot\[bot\] <[^<>\s]*github\.com>$/gim;

/**
 * A commit message without the lines that GitHub's update bot signs with.
 * @param {string} message
 */
export function withoutBotLines(message) {
  return message.replaceAll(BOT_LINES, "");
}

/** @param {string} text */
function hasEmail(text) {
  return (text.match(/\w@\w[\w.-]*/g) ?? []).some((found) => {
    const labels = found.slice(2).replace(/\.$/, "").split(".");
    return labels.length > 1 && /^[a-z]{2,}$/i.test(labels.at(-1) ?? "");
  });
}

/** @param {string} text */
function hasCreditLine(text) {
  const lines = text.toLowerCase().split("\n");
  return lines.some((line) => /^\s*(?:co-authored-by|[a-z]+-session):/.test(line));
}

/**
 * @param {string} user
 * @param {string[]} words
 */
export function privateWords(user, words) {
  const named = user.length > 3 && !SHARED_NAMES.has(user.toLowerCase()) ? [user] : [];
  return [...named, ...words]
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word !== "");
}

/**
 * What's wrong with one file's contents.
 * @param {string} text The contents, one character for each byte.
 * @param {string[]} words In lower case.
 * @returns {string[]}
 */
export function problemsIn(text, words) {
  const isText = !text.includes("\0");
  const lower = text.toLowerCase();
  return [
    ...HOME_FOLDERS.filter(({ pattern }) => pattern.test(text)).map(({ what }) => `names ${what}`),
    ...words.filter((word) => lower.includes(word)).map((word) => `says "${word}"`),
    ...(isText && hasEmail(text) ? ["has an email address"] : []),
    ...(isText && hasCreditLine(text) ? ["has an added credit line"] : []),
    ...(isText && text.includes("\r\n") ? ["has Windows line endings"] : []),
  ];
}

/**
 * @param {string} folder
 * @param {string[]} args
 */
function git(folder, args) {
  return execFileSync("git", ["-C", folder, ...args], { encoding: "utf8", maxBuffer: 2 ** 28 });
}

/**
 * Every problem in the files that Git has or would add, and in the commit messages.
 * @param {string} folder
 */
export function privateProblems(folder) {
  const listed = join(
    folder,
    git(folder, ["rev-parse", "--git-path", "info/private-words"]).trim(),
  );
  const lines = existsSync(listed) ? readFileSync(listed, "utf8").split("\n") : [];
  const words = privateWords(userInfo().username, lines);
  const files = git(folder, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
    .split("\0")
    .filter((file) => file !== "" && existsSync(join(folder, file)));
  const inFiles = files.flatMap((file) =>
    problemsIn(readFileSync(join(folder, file), "latin1"), words).map(
      (found) => `${file} ${found}`,
    ),
  );
  const inMessages = git(folder, ["log", "--format=%s%n%b%x1e"])
    .split("\x1e")
    .map((message) => message.trim())
    .flatMap((message) =>
      problemsIn(withoutBotLines(message), words).map(
        (found) => `the commit "${message.split("\n")[0]}" ${found}`,
      ),
    );
  return { count: files.length, problems: [...inFiles, ...inMessages] };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { count, problems } = privateProblems(".");
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log(`${count} files and every commit message are fit to publish.`);
}
