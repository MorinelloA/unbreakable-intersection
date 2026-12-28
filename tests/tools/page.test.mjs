import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { VERIFY_COMMAND } from "../../tools/lib/download.mjs";
import { readJson } from "../../tools/lib/json.mjs";
import {
  filledIn,
  claimProblems,
  forNow,
  pageFiles,
  pageHtml,
  patchAsHtml,
  publishedRelease,
  refusalOf,
} from "../../tools/lib/page.mjs";

const RELEASE = { address: "https://example.test/release?a=1&b=2", checksum: "ab".repeat(32) };

const files = await pageFiles("site", null);
const plain = String(files.get("index.html"));
const released = pageHtml("site", { cases: 6_603_264, states: 12_897, release: RELEASE });

/** The text of some HTML, as a browser shows it. @param {string} page */
const wordsOf = (page) => page.replaceAll(/<[^<>]*>/g, "").replaceAll(/\s+/g, " ");

describe("the build", () => {
  it("ships what the page loads and nothing else", () => {
    const shipped = [...files.keys()];
    const inFolder = readdirSync("site", { recursive: true, encoding: "utf8" })
      .map((file) => file.replaceAll("\\", "/"))
      .filter((file) => /\.\w+$/.test(file));
    const notShipped = inFolder.filter((file) => !shipped.includes(file));
    expect(new Set(notShipped)).toEqual(new Set(["engines/checksums.json", "release.json"]));
    expect(shipped.filter((file) => !inFolder.includes(file))).toEqual([]);
  });

  it("takes the numbers from what was measured", () => {
    const words = wordsOf(plain);
    const soak = /** @type {import("../../tools/lib/page.mjs").Soak} */ (
      readJson("evidence/soak.json")
    );
    expect(words).toContain("in all 6,603,264 cases");
    expect(words).toContain("in each of the 12,897 states");
    expect(words).toContain(
      `${soak.hours} simulated hours of random abuse gave the proved controller 0 crashes and the twin ${soak.twin.crashes.toLocaleString("en-US")}.`,
    );
    expect(words).toContain(`The closest call had ${soak.proved.closestCall} seconds to spare.`);
    expect(words).not.toMatch(/\{\{|\}\}/);
  });

  it("quotes the twin's bug and the proof's refusal", () => {
    expect(plain).toContain("<ins>+ GO =&gt; if stage &gt;= SIREN_N &amp;&amp; ticks &gt;= 4");
    expect(plain).toContain("error: `step` has goals that its tactic doesn't prove");
  });

  it("says nothing about the download until it's published", () => {
    expect(plain).not.toMatch(/Verify it yourself|machine code|docker run|github\.com\/Morinello/);
    expect(plain).not.toContain("released -->");
  });

  it("shows the download with its address, its checksum and the one command", () => {
    expect(released).toContain('href="https://example.test/release?a=1&amp;b=2"');
    expect(released).toContain(RELEASE.checksum);
    expect(released).toContain(VERIFY_COMMAND.replaceAll('"', "&quot;"));
    expect(wordsOf(released)).toContain("down to its machine code");
  });

  it("asks people for as much as the check really needs", () => {
    const measured = readFileSync("evidence/verify/README.md", "utf8");
    expect(measured).toContain("| 2 GB | 57 to 190 seconds |");
    expect(measured).toContain("a 2.5 GB download and takes 12 GB on the disk");
    expect(measured).toContain("writes another 8 GB");
    expect(wordsOf(released)).toContain(
      "20 GB of free disk. The first run downloads 2.5 GB. After that it takes one to three minutes with 2 GB of memory.",
    );
  });
});

describe("the build refuses", () => {
  let folder = "";
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "page-"));
    cpSync("site", folder, { recursive: true });
  });
  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  /**
   * @param {string} file
   * @param {string} from
   * @param {string} to
   */
  function change(file, from, to) {
    const text = readFileSync(join(folder, file), "utf8");
    if (!text.includes(from)) throw new Error(`${file} doesn't have ${from}`);
    writeFileSync(join(folder, file), text.replace(from, to));
  }

  /** @param {string} file */
  const sha256 = (file) =>
    createHash("sha256")
      .update(readFileSync(join(folder, file)))
      .digest("hex");

  it("the model in place of an engine", async () => {
    change(
      "app/engines.mjs",
      'import { loadEngine } from "../core/engine.mjs";',
      'import { Controller } from "../../model/controller.mjs";',
    );
    await expect(pageFiles(folder, null)).rejects.toThrow(
      "app/engines.mjs imports ../../model/controller.mjs, which isn't part of the page",
    );
  });

  it("a copy of the model among the page's own files", async () => {
    cpSync("model/controller.mjs", join(folder, "core/engine.mjs"));
    await expect(pageFiles(folder, null)).rejects.toThrow(
      "core/engine.mjs has code from the model, which must never run the lights",
    );
  });

  it("a part of the model in another file", async () => {
    const model = readFileSync("model/controller.mjs", "utf8");
    const part = model.slice(
      model.indexOf("  lights(stage) {"),
      model.indexOf("  allRedTicks() {"),
    );
    change("core/clock.mjs", "  left = 0;", `  left = 0;\n${part}`);
    await expect(pageFiles(folder, null)).rejects.toThrow("core/clock.mjs has code from the model");
  });

  it("a package from npm", async () => {
    change("app/dom.mjs", "//", 'import "happy-dom";\n//');
    await expect(pageFiles(folder, null)).rejects.toThrow("app/dom.mjs imports happy-dom");
  });

  it("an engine that isn't the recorded one", async () => {
    cpSync(join(folder, "engines/twin.wasm"), join(folder, "engines/proved.wasm"));
    await expect(pageFiles(folder, null)).rejects.toThrow("the engines aren't the recorded ones");
  });

  it("the twin in the proved engine's place, even if someone records it as that", async () => {
    const [proved, twin] = ["engines/proved.wasm", "engines/twin.wasm"].map(sha256);
    cpSync(join(folder, "engines/twin.wasm"), join(folder, "engines/proved.wasm"));
    change("engines/checksums.json", proved ?? "", twin ?? "");
    await expect(pageFiles(folder, null)).rejects.toThrow(
      "The proved engine breaks a rule: North straight went from green to red with no yellow",
    );
  });

  it("a twin that has no bug", async () => {
    const [proved, twin] = ["engines/proved.wasm", "engines/twin.wasm"].map(sha256);
    cpSync(join(folder, "engines/proved.wasm"), join(folder, "engines/twin.wasm"));
    change("engines/checksums.json", twin ?? "", proved ?? "");
    await expect(pageFiles(folder, null)).rejects.toThrow("The twin's engine breaks no rule");
  });

  it("words that promise more than a proof can, in whatever the page may say", async () => {
    change("app/words.mjs", "Every light is red.", "Every light is certified.");
    await expect(pageFiles(folder, null)).rejects.toThrow('app/words.mjs says "certified"');
    expect(claimProblems("x", "Bug-free and guaranteed safe")).toEqual([
      'x says "bug-free"',
      'x says "guaranteed safe"',
    ]);
    expect(claimProblems("x", "The proof covers four rules.")).toEqual([]);
  });

  it("an address that is no link, or has no checksum", () => {
    writeFileSync(join(folder, "release.json"), '{ "address": "example.test" }');
    expect(() => publishedRelease(folder, join(folder, "nothing"))).toThrow("with https://");
    writeFileSync(join(folder, "release.json"), '{ "address": "https://example.test" }');
    expect(() => publishedRelease(folder, join(folder, "nothing"))).toThrow("no checksum");
    writeFileSync(join(folder, "x.tar.gz.sha256"), `${RELEASE.checksum}  x.tar.gz\n`);
    expect(publishedRelease(folder, folder)).toEqual({
      address: "https://example.test",
      checksum: RELEASE.checksum,
    });
  });
});

describe("the page's text", () => {
  it("has to use every value, and gets no other", () => {
    expect(filledIn("{{a}} and {{b}}", { a: "1", b: "2" })).toBe("1 and 2");
    expect(() => filledIn("{{a}}", {})).toThrow("The page asks for a, which nothing gives");
    expect(() => filledIn("", { a: "1" })).toThrow("The page doesn't use a");
  });

  it("can hold parts for later", () => {
    const page = "1<!-- if released -->2<!-- end released -->3";
    expect(forNow(page, false)).toBe("13");
    expect(forNow(page, true)).toBe("123");
    expect(() => forNow("1<!-- if released -->2", true)).toThrow("has no end");
  });

  it("shows a patch from the left, with its signs", () => {
    const patch = "--- a/x\n+++ b/x\n@@ -1 +1 @@\n same\n-    a < b\n+    a\n+      b\n";
    expect(patchAsHtml(patch)).toBe("<del>- a &lt; b</del>\n<ins>+ a</ins>\n<ins>+   b</ins>");
  });

  it("can't quote a refusal that isn't there", () => {
    expect(() => refusalOf("Build completed successfully")).toThrow("doesn't refuse");
  });
});
