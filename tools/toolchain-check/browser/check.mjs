// Calls `fibonacci` from second-state's example, built by its own build-wasm.sh and copied here.

/** @typedef {(index: number) => [number | bigint, bigint, bigint, bigint]} Fibonacci */

/**
 * An `Option<u128>` comes back as four numbers: whether there is one, a gap, then its low and high halves.
 * @param {Fibonacci} call
 * @param {number} index
 */
function fibonacci(call, index) {
  const [some, , low, high] = call(index);
  if (Number(some) === 0) return "too large";
  return String((BigInt.asUintN(64, high) << 64n) | BigInt.asUintN(64, low));
}

async function answers() {
  const { module, instance } = await WebAssembly.instantiateStreaming(fetch("handlers.wasm"), {});
  const imports = WebAssembly.Module.imports(module).length;
  const call = /** @type {Fibonacci} */ (instance.exports.fibonacci);
  const values = [0, 1, 10, 90, 186, 187].map((n) => `fibonacci(${n}) = ${fibonacci(call, n)}`);
  return `${imports} imports. ${values.join("; ")}.`;
}

const text = await answers().catch((error) => `Failed: ${String(error)}`);
document.getElementById("answer")?.replaceChildren(text);
