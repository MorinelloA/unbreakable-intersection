// The texts that go out beside the page: this repo's README, the download's, and the release notes.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VERIFY_COMMAND } from "../../tools/lib/download.mjs";
import { readJson } from "../../tools/lib/json.mjs";
import { claimProblems } from "../../tools/lib/page.mjs";

const { version } = /** @type {{ version: string }} */ (readJson("package.json"));

describe("the public texts", () => {
  it.each(["README.md", "download/README.md", "release/notes.md"])(
    "%s claims no more than the page may",
    (file) => {
      expect(claimProblems(file, readFileSync(file, "utf8"))).toEqual([]);
    },
  );

  it("has release notes with the real command and the archive's real name", () => {
    const notes = readFileSync("release/notes.md", "utf8");
    expect(notes).toContain(`\n${VERIFY_COMMAND}\n`);
    expect(notes).toContain(`\ntar -xzf signal-${version}.tar.gz\ncd signal-${version}\n`);
    expect(notes.match(/signal-[\d.]+\d/g)?.every((name) => name === `signal-${version}`)).toBe(
      true,
    );
  });
});
