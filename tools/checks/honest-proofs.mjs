// Fails if anything under prover/ could make a build pass without its proofs.
//
// The build decides whether a proof is good. This checks the things that decide whether the build
// asks for one: the build files, and what the public functions demand of their callers.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";

// Everything a build file here may say. An attribute that isn't on the list, such as `proved`,
// `unproved` or `axioms`, is refused.
const BUILD_WORDS = new Set([
  ...["load", "rattle_library", "rattle_binary"],
  ...["name", "deps", "visibility", "fallback", "o3", "True", "False"],
]);

// Words that skip or assume something in Rattle or AnTT source.
const SOURCE_WORDS = ["unproved", "axiom", "Axiom", "postulate", "unsafe", "extern", "asm"];

/**
 * The words of a file in order, without its comments and quoted text.
 * @param {string} text
 * @param {string} comment What starts a comment.
 */
function wordsOf(text, comment) {
  const code = text.split("\n").map((line) => line.split(comment, 1)[0] ?? "");
  return code
    .join("\n")
    .split('"')
    .filter((_, index) => index % 2 === 0)
    .join(" ")
    .split(/[^\w-]+/)
    .filter((word) => word !== "");
}

/**
 * @param {string} text
 * @returns {string[]}
 */
export function buildFileProblems(text) {
  const words = wordsOf(text, "#");
  const unknown = new Set(words.filter((word) => !BUILD_WORDS.has(word)));
  const off = words.filter((word, index) => words[index + 1] === "False" && word !== "fallback");
  return [
    ...[...unknown].map((word) => `says \`${word}\``),
    ...off.map((word) => `sets \`${word} = False\``),
  ];
}

/**
 * The public functions of a crate, and whether each has a `requires`.
 * @param {string} text
 */
export function publicFunctions(text) {
  const words = wordsOf(text, "//");
  return words.flatMap((word, index) => {
    if (word !== "pub" || words[index + 1] !== "fn") return [];
    const rest = words.slice(index + 3);
    const end = rest.indexOf("fn");
    const contract = end < 0 ? rest : rest.slice(0, end);
    return [{ name: words[index + 2] ?? "", hasRequires: contract.includes("requires") }];
  });
}

/**
 * @param {string} text
 * @param {string} comment
 * @returns {string[]}
 */
export function sourceProblems(text, comment) {
  const words = new Set(wordsOf(text, comment));
  const demanding = publicFunctions(text).filter(({ hasRequires }) => hasRequires);
  return [
    ...SOURCE_WORDS.filter((word) => words.has(word)).map((word) => `says \`${word}\``),
    ...demanding.map(({ name }) => `has a \`requires\` on its public \`${name}\``),
  ];
}

/**
 * @param {string} file
 * @param {string} text
 */
function fileProblems(file, text) {
  const name = basename(file);
  if (name === "BUILD.bazel") return buildFileProblems(text);
  if (name.endsWith(".rt")) return sourceProblems(text, "//");
  if (name.endsWith(".antt")) return sourceProblems(text, "--");
  if (name === "MODULE.bazel" || name === ".bazelversion") return [];
  return ["isn't a kind of file that belongs here"];
}

/**
 * Every problem in a folder of Bazel packages.
 * @param {string} folder
 * @returns {string[]}
 */
export function honestyProblems(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .flatMap((file) =>
      fileProblems(file, readFileSync(file, "utf8")).map((problem) => `${file} ${problem}`),
    );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const problems = honestyProblems("prover");
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log("Nothing under prover/ skips or assumes a proof.");
}
