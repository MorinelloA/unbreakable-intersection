import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyPatch, changeIn } from "../../tools/lib/patch.mjs";

const header = "--- a/file\n+++ b/file\n";
const patch = `${header}@@ -1,3 +1,3 @@ fn step\n one\n-two\n+TWO\n three\n`;

describe("applyPatch", () => {
  it("makes the change", () => {
    expect(applyPatch("zero\none\ntwo\nthree\n", patch)).toBe("zero\none\nTWO\nthree\n");
  });

  it.each([
    ["isn't there", "one\n2\nthree\n"],
    ["is there twice", "one\ntwo\nthree\none\ntwo\nthree\n"],
  ])("refuses a text where the old part %s", (_, text) => {
    expect(() => applyPatch(text, patch)).toThrow("The patch doesn't fit");
  });

  it("refuses a patch with two changes", () => {
    expect(() => changeIn(`${patch}@@ -9 +9 @@\n-a\n+b\n`)).toThrow("2 changes, not 1");
  });
});

it("the twin is the proved controller with one line of `step` replaced", () => {
  const { before, after } = changeIn(readFileSync("twin/twin.patch", "utf8"));
  const old = before.split("\n");
  const changed = old.findIndex((line) => line.startsWith("        GO => "));
  const rest = old.length - changed - 1;
  expect(old.at(changed)).toBe("        GO => pack(stage, CLEARING, 1, last, waiting),");
  expect(after.split("\n").slice(0, changed)).toEqual(old.slice(0, changed));
  expect(after.split("\n").slice(-rest)).toEqual(old.slice(-rest));
});
