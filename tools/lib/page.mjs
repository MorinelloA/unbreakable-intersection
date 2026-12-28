// What the page is made of, and what may never be in it. tools/build.mjs puts it together.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import ts from "typescript";
import { everyCase } from "../../site/core/every-case.mjs";
import { loadEngine } from "../../site/core/engine.mjs";
import { readJson } from "./json.mjs";
import { VERIFY_COMMAND } from "./download.mjs";

const project = resolve(import.meta.dirname, "../..");

/** What the browser loads first: the page's own code, and later the worker that checks every case. */
const [MAIN, WORKER] = ["app/main.mjs", "app/check-worker.mjs"];
export const ENGINES = Object.freeze(["proved", "twin"]);
/** Everything else that ships, by name. A file that isn't here or imported stays out. */
const OTHER_FILES = [
  "404.html",
  "apple-touch-icon.png",
  "icon.svg",
  "og.png",
  "page.css",
  "fonts/mona-sans-latin-wdth-normal.woff2",
  "fonts/OFL.txt",
  ...ENGINES.map((name) => `engines/${name}.wasm`),
];

/** Words that promise more than a proof can. */
const NEVER_SAID = ["bug-free", "bug free", "guaranteed safe", "certified"];

/** So many lines in a row that are also in the model can't be chance. */
const COPIED_LINES = 4;

/** @param {string | Uint8Array} data */
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** @param {string} path From the project's folder. */
const read = (path) => readFileSync(join(project, path), "utf8");

/**
 * The modules that the browser loads, found by following their imports.
 * @param {string} folder The page's folder.
 * @param {string[]} [entries]
 * @returns {string[]} Paths from there.
 */
export function modulesOf(folder, entries = [MAIN, WORKER]) {
  const found = [...entries];
  for (const module of found) {
    const { importedFiles } = ts.preProcessFile(readFileSync(join(folder, module), "utf8"));
    for (const { fileName } of importedFiles) {
      const path = posix.join(posix.dirname(module), fileName);
      if (!fileName.startsWith(".") || path.startsWith("..")) {
        throw new Error(`${module} imports ${fileName}, which isn't part of the page`);
      }
      if (!found.includes(path)) found.push(path);
    }
  }
  return found.sort((a, b) => a.localeCompare(b, "en"));
}

/**
 * The lines of code in a text: no comments, and nothing that's only a bracket or so.
 * @param {string} text
 */
const codeLines = (text) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /\w{2}/.test(line) && !/^(?:\/\/|\/?\*)/.test(line));

/**
 * The JavaScript model checks the engines, so it must never be one. This finds it even if someone copies it
 * into the page's folder.
 * @param {Map<string, string>} modules The page's modules and their text.
 * @param {string} [model] The folder with the model.
 * @returns {string[]} What's wrong.
 */
export function modelProblems(modules, model = join(project, "model")) {
  const known = new Set();
  /** @param {string} text */
  const runsOf = (text) => {
    const lines = codeLines(text);
    return lines
      .slice(COPIED_LINES - 1)
      .map((_, end) => lines.slice(end, end + COPIED_LINES).join("\n"));
  };
  for (const file of readdirSync(model)) {
    for (const run of runsOf(readFileSync(join(model, file), "utf8"))) known.add(run);
  }
  return [...modules]
    .filter(([, text]) => runsOf(text).some((run) => known.has(run)))
    .map(([name]) => `${name} has code from the model, which must never run the lights`);
}

/**
 * Both engines have to be the recorded files, built from the source that's here.
 * @param {string} folder The page's folder.
 * @returns {string[]} What's wrong.
 */
export function engineProblems(folder) {
  const recorded = readJson(join(folder, "engines/checksums.json"));
  const found = {
    controller: sha256(read("prover/controller/src/lib.rt")),
    patch: sha256(read("twin/twin.patch")),
    ...Object.fromEntries(
      ENGINES.map((name) => [name, sha256(readFileSync(join(folder, `engines/${name}.wasm`)))]),
    ),
  };
  const isTheSame = JSON.stringify(recorded) === JSON.stringify(found);
  return isTheSame ? [] : ["the engines aren't the recorded ones, or their source has changed"];
}

/**
 * Tries every case on an engine, as the page does.
 * @param {string} folder The page's folder.
 * @param {string} name
 */
async function tryEveryCase(folder, name) {
  const steps = everyCase(await loadEngine(readFileSync(join(folder, `engines/${name}.wasm`))));
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/**
 * @param {string} name A file's name.
 * @param {string} text
 * @returns {string[]} What's wrong.
 */
export function claimProblems(name, text) {
  const lower = text.toLowerCase();
  return NEVER_SAID.filter((words) => lower.includes(words)).map(
    (words) => `${name} says "${words}"`,
  );
}

/** @param {string} text */
const escaped = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/**
 * A patch's one change as HTML, moved to the left as far as it goes.
 * @param {string} patch
 */
export function patchAsHtml(patch) {
  const changed = patch.split("\n").filter((line) => /^[+-](?![+-])/.test(line));
  const indent = Math.min(...changed.map((line) => line.slice(1).search(/\S/)));
  return changed
    .map((line) => {
      const tag = line.startsWith("+") ? "ins" : "del";
      return `<${tag}>${line.charAt(0)} ${escaped(line.slice(1 + indent))}</${tag}>`;
    })
    .join("\n");
}

/**
 * What Rattle says about the function that it refuses, without the pages of details after it.
 * @param {string} output The whole output of the build.
 */
export function refusalOf(output) {
  const lines = output.split("\n");
  const from = lines.findIndex((line) => line.startsWith("error: `step` has goals"));
  const to = lines.findIndex((line, index) => index > from && /^\s*\|\s*\^/.test(line));
  if (from < 0 || to < 0) throw new Error("Rattle's output doesn't refuse `step`");
  return lines.slice(from, to + 1).join("\n");
}

/** @typedef {{ address: string, checksum: string } | null} Release Null until the download is published. */

/** The page says this part of the release's address itself, so the link can't be anything else. */
const HTTPS = "https://";

/**
 * The release that the page may tell people about. Its address is in release.json, and it's empty until the
 * release is out.
 * @param {string} folder The page's folder.
 * @param {string} archive The folder with the release's archive and its checksum.
 * @returns {Release}
 */
export function publishedRelease(folder, archive) {
  const { address } = /** @type {{ address: string }} */ (readJson(join(folder, "release.json")));
  if (address === "") return null;
  if (!address.startsWith(HTTPS)) throw new Error(`release.json needs an address with ${HTTPS}`);
  const files = existsSync(archive) ? readdirSync(archive) : [];
  const [file] = files.filter((name) => name.endsWith(".sha256"));
  if (!file) throw new Error("release.json has an address, but there's no checksum to go with it");
  return { address, checksum: readFileSync(join(archive, file), "utf8").slice(0, 64) };
}

/**
 * Leaves out what's only for later, for as long as the download isn't published.
 * @param {string} html
 * @param {boolean} isReleased
 */
export function forNow(html, isReleased) {
  const [first = "", ...others] = html.split("<!-- if released -->");
  const kept = others.map((text) => {
    const [part = "", rest] = text.split("<!-- end released -->");
    if (rest === undefined) throw new Error("A part that's only for later has no end");
    return isReleased ? part + rest : rest;
  });
  return [first, ...kept].join("");
}

/**
 * Puts the values into the text. Each has to be used, and nothing may be left over.
 * @param {string} html
 * @param {Record<string, string>} values As HTML.
 */
export function filledIn(html, values) {
  const used = new Set();
  const text = html.replaceAll(/\{\{([\w-]+)\}\}/g, (_, /** @type {string} */ name) => {
    const value = Object.entries(values).find(([key]) => key === name)?.[1];
    if (value === undefined) throw new Error(`The page asks for ${name}, which nothing gives`);
    used.add(name);
    return value;
  });
  const unused = Object.keys(values).filter((name) => !used.has(name));
  if (unused.length > 0) throw new Error(`The page doesn't use ${unused.join(", ")}`);
  return text;
}

/** @typedef {{ hours: number, proved: SoakResult, twin: SoakResult }} Soak */
/** @typedef {{ crashes: number, closestCall: number }} SoakResult */

/**
 * The page's HTML, with the numbers and the quotes from evidence/.
 * @param {string} folder The page's folder.
 * @param {object} facts
 * @param {number} facts.cases How many cases the engine was tried on.
 * @param {number} facts.states
 * @param {Release} facts.release
 */
export function pageHtml(folder, { cases, states, release }) {
  const soak = /** @type {Soak} */ (readJson(join(project, "evidence/soak.json")));
  /** @param {number} number */
  const grouped = (number) => number.toLocaleString("en-US");
  const preloads = modulesOf(folder, [MAIN]).map(
    (module) => `<link rel="modulepreload" href="${module}" />`,
  );
  return filledIn(forNow(readFileSync(join(folder, "index.html"), "utf8"), release !== null), {
    modules: preloads.join("\n    "),
    "twin-patch": patchAsHtml(read("twin/twin.patch")),
    refusal: escaped(refusalOf(read("evidence/planted-bugs/twin/code.txt"))),
    cases: grouped(cases),
    states: grouped(states),
    "soak-hours": grouped(soak.hours),
    "soak-proved": grouped(soak.proved.crashes),
    "soak-twin": grouped(soak.twin.crashes),
    "closest-call": String(Math.floor(100 * soak.proved.closestCall) / 100),
    ...(release && {
      "release-address": escaped(release.address.slice(HTTPS.length)),
      "release-checksum": escaped(release.checksum),
      "verify-command": escaped(VERIFY_COMMAND),
    }),
  });
}

/**
 * Everything that ships, by its path on the page, or an error that says what may not.
 * @param {string} folder The page's folder.
 * @param {Release} release
 * @returns {Promise<Map<string, string | Buffer>>}
 */
export async function pageFiles(folder, release) {
  const texts = new Map(
    modulesOf(folder).map((name) => [name, readFileSync(join(folder, name), "utf8")]),
  );
  const problems = [...modelProblems(texts), ...engineProblems(folder)];
  if (problems.length > 0) throw new Error(problems.join("\n"));

  const { states, cases, broken } = await tryEveryCase(folder, "proved");
  if (broken) throw new Error(`The proved engine breaks a rule: ${broken.rule}`);
  const twin = await tryEveryCase(folder, "twin");
  if (!twin.broken) throw new Error("The twin's engine breaks no rule, so there's nothing to show");

  /** @type {Map<string, string | Buffer>} */
  const files = new Map(texts);
  files.set("index.html", pageHtml(folder, { cases, states, release }));
  for (const name of OTHER_FILES) files.set(name, readFileSync(join(folder, name)));
  const claims = [...files]
    .filter(([name]) => /\.(?:html|mjs|css)$/.test(name))
    .flatMap(([name, text]) => claimProblems(name, text.toString()));
  if (claims.length > 0) throw new Error(claims.join("\n"));
  return files;
}
