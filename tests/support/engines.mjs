import { readFile } from "node:fs/promises";
import { loadEngine } from "../../site/core/engine.mjs";

/** @param {"proved" | "twin"} name */
export const engineFile = (name) => readFile(`site/engines/${name}.wasm`);

/** @param {"proved" | "twin"} name */
export const loadNamed = async (name) => loadEngine(await engineFile(name));
