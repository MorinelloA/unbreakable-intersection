import { readFileSync } from "node:fs";

/**
 * JSON.parse, but the result has to be given a type before it's used.
 * @param {string} text
 * @returns {unknown}
 */
export function parseJson(text) {
  return JSON.parse(text);
}

/**
 * @param {string | URL | number} file A path, or 0 for what's piped in.
 * @returns {unknown}
 */
export function readJson(file) {
  return parseJson(readFileSync(file, "utf8"));
}
