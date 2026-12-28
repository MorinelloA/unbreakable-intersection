import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sourceFiles } from "../../tools/lib/download.mjs";

const script = readFileSync("download/verify.sh", "utf8");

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
