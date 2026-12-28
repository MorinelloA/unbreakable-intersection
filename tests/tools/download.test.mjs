import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Controller } from "../../model/controller.mjs";
import { watch } from "../../site/core/checker.mjs";
import { Replay } from "../../site/core/replay.mjs";
import {
  VERIFY_COMMAND,
  assembleDownload,
  codeIn,
  sourceFiles,
} from "../../tools/lib/download.mjs";
import { applyPatch } from "../../tools/lib/patch.mjs";
import { inputLine, printedFor } from "../../tools/lib/signal-text.mjs";
import { loadNamed } from "../support/engines.mjs";

const script = readFileSync("download/verify.sh", "utf8");
const readme = readFileSync("download/README.md", "utf8");
const twin = await loadNamed("twin");

/**
 * What the twin's sensors see in the page's replay, tick by tick.
 * @type {number[]}
 */
const inputs = [];
const replay = new Replay({
  ...twin,
  step: (state, input) => {
    inputs.push(input);
    return twin.step(state, input);
  },
});
while (!replay.isOver) replay.step();

/**
 * The first rule that a controller breaks on those inputs, and the line that it does so on.
 * @param {import("../../site/core/every-case.mjs").Controller} controller
 */
function firstBroken(controller) {
  let state = controller.start();
  let { after: history } = watch(null, controller.lamps(state));
  for (const [index, input] of inputs.entries()) {
    state = controller.step(state, input);
    const { after, broken } = watch(history, controller.lamps(state));
    if (broken) return { line: index + 1, broken };
    history = after;
  }
  return null;
}

/** @param {string} crate */
const filesOf = (crate) =>
  readdirSync(`prover/${crate}`, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(rt|antt)$/.test(file))
    .map((file) => `${crate}/${file.replaceAll("\\", "/")}`);

describe("verify.sh", () => {
  it("copies all of the source, and nothing else", () => {
    const files = [...filesOf("controller"), ...filesOf("signal")];
    expect(new Set(sourceFiles())).toEqual(new Set(files));
    expect(sourceFiles()).toHaveLength(files.length);
  });

  it.each(["MODULE.bazel", "controller/BUILD.bazel", "signal/BUILD.bazel"])(
    "writes the same %s that this repo builds with",
    (file) => {
      const start = `cat > "$work/project/${file}" <<'END'\n`;
      const written = script.split(start)[1]?.split("END\n")[0];
      expect(written).toBe(readFileSync(`prover/${file}`, "utf8"));
    },
  );

  it("uses the same version of Bazel", () => {
    const version = readFileSync("prover/.bazelversion", "utf8").trim();
    expect(script).toContain(`echo ${version} > "$work/project/.bazelversion"`);
  });
});

describe("the sample input", () => {
  it("is what the twin's sensors see in the page's replay", async () => {
    const lines = inputs.map(inputLine).join("");
    await expect(lines).toMatchFileSnapshot("../../download/crash-the-twin.txt");
  });

  it("makes the twin skip a yellow on the line that the README names, and only the twin", () => {
    expect(readme).toContain("On its line 14, a siren in the north has stopped");
    expect(firstBroken(twin)).toEqual({
      line: 14,
      broken: "North straight went from green to red with no yellow",
    });
    expect(firstBroken(new Controller())).toBeNull();
  });
});

describe("README.md", () => {
  const { verify, line, bug, lights } = codeIn(readme);

  it("gives the one command", () => {
    expect(verify).toBe(VERIFY_COMMAND);
  });

  it("shows what signal answers to lines 13 to 18 of the sample", () => {
    const printed = printedFor(new Controller(), inputs).split("\n");
    expect(lights.trimEnd().split("\n")).toEqual(printed.slice(13, 19));
  });

  it("plants exactly the twin's bug", () => {
    const source = readFileSync("prover/controller/src/lib.rt", "utf8");
    const patch = readFileSync("twin/twin.patch", "utf8");
    expect(source.split(line)).toHaveLength(2);
    expect(source.replace(line, bug)).toBe(applyPatch(source, patch));
  });

  it("explains every exit code of verify.sh", () => {
    const used = [...script.matchAll(/\bfail (\d)/g)].map(([, code]) => Number(code));
    const [, table = ""] = readme.split("| Exit code |");
    const [rows = ""] = table.split("\n\n");
    const explained = [...rows.matchAll(/^\| (\d) +\|/gm)].map(([, code]) => Number(code));
    expect(new Set(explained)).toEqual(new Set([0, ...used]));
  });

  it("asks for as much as the check needs", () => {
    const measured = readFileSync("evidence/verify/README.md", "utf8");
    expect(measured).toContain("| 2 GB | 57 to 190 seconds |");
    expect(measured).toContain("a 2.5 GB download and takes 12 GB on the disk");
    expect(readme).toContain("2 GB of free memory and 20 GB of free disk");
    expect(readme).toContain("Docker downloads 2.5 GB");
    expect(readme).toContain("one to three minutes");
  });
});

describe("the folder that people download", () => {
  const folder = mkdtempSync(join(tmpdir(), "download-"));
  beforeAll(() => {
    assembleDownload(folder, "download/verify.sh");
  });
  afterAll(() => {
    rmSync(folder, { recursive: true });
  });

  it("holds what the README lists, and nothing else", () => {
    const [, list = ""] = readme.split("## What's here");
    const listed = [...list.matchAll(/^\| `([^`]+)`/gm)].map(([, path = ""]) => path);
    const files = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
      .map((file) => file.replaceAll("\\", "/"));
    for (const path of listed) {
      expect(files.some((file) => file === path || file.startsWith(`${path}/`))).toBe(true);
    }
    const others = files.filter(
      (file) => !listed.some((path) => file === path || file.startsWith(`${path}/`)),
    );
    expect(others).toEqual(["README.md"]);
  });
});
