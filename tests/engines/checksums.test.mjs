import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";

/** @param {string} path From the repo's folder. */
async function checksum(path) {
  const bytes = await readFile(new URL(`../../${path}`, import.meta.url));
  return createHash("sha256").update(bytes).digest("hex");
}

it("the engines were built from this source: if not, run tools/engines/build.sh", async () => {
  const recorded = new URL("../../site/engines/checksums.json", import.meta.url);
  expect(JSON.parse(await readFile(recorded, "utf8"))).toEqual({
    controller: await checksum("prover/controller/src/lib.rt"),
    patch: await checksum("twin/twin.patch"),
    proved: await checksum("site/engines/proved.wasm"),
    twin: await checksum("site/engines/twin.wasm"),
  });
});

it("every_case was built from this source: if not, run npm run prove -- --save", async () => {
  const recorded = new URL("../../evidence/proved.json", import.meta.url);
  expect(JSON.parse(await readFile(recorded, "utf8"))).toMatchObject({
    controller: await checksum("prover/controller/src/lib.rt"),
  });
});
