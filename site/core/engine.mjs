// Turns an engine file into a controller. This is the only way that a controller gets onto the page.

/** @typedef {import("./every-case.mjs").Controller} Controller */

/**
 * @param {WebAssembly.Exports} exports
 * @param {string} name
 */
function functionOf(exports, name) {
  const found = Object.entries(exports).find(([key]) => key === name)?.[1];
  if (typeof found !== "function") throw new Error(`The engine has no function called ${name}`);
  const call = /** @type {(...numbers: number[]) => number} */ (found);
  // WebAssembly gives whole numbers as signed ones, and a state isn't signed.
  return (/** @type {number[]} */ ...numbers) => call(...numbers) >>> 0;
}

/**
 * An engine may ask for nothing from the page, so what it answers can only depend on what it's given.
 * @param {BufferSource} bytes
 * @returns {Promise<Controller>}
 */
export async function loadEngine(bytes) {
  const module = await WebAssembly.compile(bytes);
  const [first] = WebAssembly.Module.imports(module);
  if (first)
    throw new Error(`The engine asks for ${first.module}.${first.name}, and may ask for nothing`);
  const { exports } = await WebAssembly.instantiate(module);
  return {
    start: functionOf(exports, "start"),
    step: functionOf(exports, "step"),
    lamps: functionOf(exports, "lamps"),
  };
}
