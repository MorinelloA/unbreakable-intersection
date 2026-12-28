/**
 * The one change that a patch makes.
 * @param {string} patch
 */
export function changeIn(patch) {
  const [, ...hunks] = patch.split(/^@@ .*\n/m);
  const [hunk = ""] = hunks;
  if (hunks.length !== 1) throw new Error(`The patch has ${hunks.length} changes, not 1`);
  const lines = hunk.split("\n").slice(0, -1);
  /** @param {string} other */
  const side = (other) =>
    lines
      .filter((line) => !line.startsWith(other))
      .map((line) => line.slice(1))
      .join("\n");
  return { before: side("+"), after: side("-") };
}

/**
 * @param {string} text
 * @param {string} patch
 */
export function applyPatch(text, patch) {
  const { before, after } = changeIn(patch);
  const parts = text.split(before);
  if (parts.length !== 2) throw new Error("The patch doesn't fit");
  return parts.join(after);
}
