import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildFileProblems,
  honestyProblems,
  publicFunctions,
  sourceProblems,
} from "../../tools/checks/honest-proofs.mjs";

const HONEST_BUILD = `load("@rattle//bazel:rules.bzl", "rattle_binary")

rattle_binary(
    name = "signal",
    fallback = False,  # A retry would change the bytes.
    deps = ["//controller", "@rattle//library/std"],
)
`;

const HONEST_SOURCE = `// Nothing here is unsafe, and no axiom is used.
#[total]
fn helper(x: u32) -> u32
    requires { x < 9 }
{
    x
}

#[total]
pub fn step(state: u32, input: u32) -> u32
    ensures { result ≡ specs.step state input }
{
    helper(3)
}

fn another(x: u32) -> u32
    requires { x < 4 }
{
    x
}
`;

describe("build files", () => {
  it("pass when they only name crates", () => {
    expect(buildFileProblems(HONEST_BUILD)).toEqual([]);
  });

  it.each([
    ["proved = False", ["says `proved`", "sets `proved = False`"]],
    ["proves_on_build = False", ["says `proves_on_build`", "sets `proves_on_build = False`"]],
    ['unproved = ["step"]', ["says `unproved`"]],
    ['axioms = ["Prim.Axiom.lem"]', ["says `axioms`"]],
    ['cc_deps = ["//c"]', ["says `cc_deps`"]],
  ])("fail with %s", (attribute, problems) => {
    const planted = HONEST_BUILD.replace("fallback = False,", `fallback = False, ${attribute},`);
    expect(buildFileProblems(planted)).toEqual(problems);
  });
});

describe("source files", () => {
  it("may have a `requires` on a private function, and any word in a comment", () => {
    expect(sourceProblems(HONEST_SOURCE, "//")).toEqual([]);
    expect(publicFunctions(HONEST_SOURCE)).toEqual([{ name: "step", hasRequires: false }]);
  });

  it("may not have one on a public function", () => {
    const planted = HONEST_SOURCE.replace("    ensures", "    requires { state < 9 }\n    ensures");
    expect(sourceProblems(planted, "//")).toEqual(["has a `requires` on its public `step`"]);
  });

  it.each(["unsafe", "extern", "postulate", "axiom"])("may not say %s", (word) => {
    expect(sourceProblems(`${HONEST_SOURCE}\n${word} { }`, "//")).toEqual([`says \`${word}\``]);
  });
});

describe("a folder", () => {
  let folder = "";
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "honest-"));
    mkdirSync(join(folder, "controller/src"), { recursive: true });
    writeFileSync(join(folder, "controller/BUILD.bazel"), HONEST_BUILD);
    writeFileSync(join(folder, "controller/src/lib.rt"), HONEST_SOURCE);
    writeFileSync(join(folder, "controller/Lib.antt"), "-- no axiom here\n");
  });
  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  it("passes when every file is honest", () => {
    expect(honestyProblems(folder)).toEqual([]);
  });

  it("passes when it isn't there yet", () => {
    expect(honestyProblems(join(folder, "nothing"))).toEqual([]);
  });

  it("names the file with a planted problem", () => {
    writeFileSync(join(folder, "controller/Lib.antt"), "postulate cheat : ⊥\n");
    writeFileSync(join(folder, ".bazelrc"), "build --define checked=off\n");
    expect(honestyProblems(folder)).toEqual([
      `${join(folder, ".bazelrc")} isn't a kind of file that belongs here`,
      `${join(folder, "controller/Lib.antt")} says \`postulate\``,
    ]);
  });
});
