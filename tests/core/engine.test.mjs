import { describe, expect, it } from "vitest";
import { loadEngine } from "../../site/core/engine.mjs";

const HEADER = [0, 97, 115, 109, 1, 0, 0, 0];
/** @param {string} text */
const name = (text) => [text.length, ...new TextEncoder().encode(text)];
// The type of a function that takes nothing and gives an i32.
const TYPES = [1, 5, 1, 96, 0, 1, 127];

/**
 * The smallest engine with these functions, each of which gives -1.
 * @param {string[]} functions
 */
function engineWith(...functions) {
  const exports = functions.flatMap((it) => [...name(it), 0, 0]);
  return new Uint8Array([
    ...HEADER,
    ...TYPES,
    ...[3, 2, 1, 0],
    ...[7, exports.length + 1, functions.length, ...exports],
    ...[10, 6, 1, 4, 0, 65, 127, 11],
  ]);
}

describe("loading an engine", () => {
  it("gives its three functions, and reads what they give as unsigned", async () => {
    const engine = await loadEngine(engineWith("start", "step", "lamps"));
    expect([engine.start(), engine.step(0, 0), engine.lamps(0)]).toEqual([
      4_294_967_295, 4_294_967_295, 4_294_967_295,
    ]);
  });

  it("refuses an engine that lacks one", async () => {
    await expect(loadEngine(engineWith("start", "step"))).rejects.toThrow(
      "no function called lamps",
    );
  });

  it("refuses an engine that asks the page for anything", async () => {
    const asked = [1, ...name("env"), ...name("now"), 0, 0];
    const engine = new Uint8Array([...HEADER, ...TYPES, 2, asked.length, ...asked]);
    await expect(loadEngine(engine)).rejects.toThrow("asks for env.now");
  });

  it("refuses a file that is cut short", async () => {
    await expect(loadEngine(engineWith("start", "step", "lamps").slice(0, 40))).rejects.toThrow();
  });
});
