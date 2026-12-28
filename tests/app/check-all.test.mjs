import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CheckAll, sayVerdict } from "../../site/app/check-all.mjs";
import { element, openPage, textOf } from "../support/page.mjs";

/** @typedef {import("../../site/app/check-worker.mjs").Report} Report */
/** @typedef {import("../../site/app/engines.mjs").Engine} Engine */

/** Stands in for a worker, so that a test can say what it answers. */
class FakeWorker extends EventTarget {
  /** @type {FakeWorker[]} */
  static all = [];
  /** @type {unknown[]} */
  heard = [];
  isOver = false;

  /** @param {URL} url */
  constructor(url) {
    super();
    this.url = url;
    FakeWorker.all.push(this);
  }

  /** @param {unknown} message */
  postMessage(message) {
    this.heard.push(message);
  }

  terminate() {
    this.isOver = true;
  }

  /** @param {unknown} data */
  answer(data) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
}

/** @type {Report} */
const STARTED = { states: 100, cases: 51_200, broken: null, done: false, seconds: 0.1 };
/** @type {Report} */
const PASSED = { states: 12_897, cases: 6_603_264, broken: null, done: true, seconds: 0.42 };
/** @type {Report} */
const BROKEN = {
  ...{ states: 1700, cases: 819_265, done: true, seconds: 0.1 },
  broken: { rule: "A light skipped its yellow", inputs: [0, 32] },
};

const engineOf = (/** @type {number} */ size) =>
  /** @type {Engine} */ (/** @type {unknown} */ ({ bytes: new ArrayBuffer(size) }));
const engines = { proved: engineOf(1), twin: engineOf(2) };

/** @type {AbortController} */
let life = new AbortController();

/** @param {number} index */
function worker(index) {
  const found = FakeWorker.all.at(index);
  if (!found) throw new Error(`There is no worker ${index}`);
  return found;
}

beforeEach(() => {
  FakeWorker.all = [];
  vi.stubGlobal("Worker", FakeWorker);
  openPage();
  life = new AbortController();
  new CheckAll(engines).listen(life.signal);
});
afterEach(() => {
  life.abort();
  vi.unstubAllGlobals();
});

describe("Check every case", () => {
  it("checks the page's own proved controller, and then its twin", () => {
    element("check").click();
    expect(textOf("check-text")).toBe("Stop");
    expect(worker(0).heard).toEqual([{ bytes: engines.proved.bytes }]);
    worker(0).answer(STARTED);
    expect(textOf("proved-cases")).toBe("51,200");
    expect(textOf("proved-verdict")).toBe("Checking");
    worker(0).answer(PASSED);
    expect(textOf("proved-verdict")).toBe(
      "All passed, in 0.4 seconds. That's 12,897 states with 512 inputs each.",
    );
    expect(worker(0).isOver).toBe(true);
    expect(worker(1).heard).toEqual([{ bytes: engines.twin.bytes }]);
    worker(1).answer(BROKEN);
    expect(textOf("twin-cases")).toBe("819,265");
    expect(textOf("aside")).toBe(`the twin: 819,265 cases. ${sayVerdict(BROKEN)}`);
    expect(textOf("check-text")).toBe("Check every case");
    expect(worker(1).isOver).toBe(true);
  });

  it("can be stopped, and starts from zero the next time", () => {
    element("check").click();
    worker(0).answer(STARTED);
    element("check").click();
    expect(worker(0).isOver).toBe(true);
    expect(textOf("check-text")).toBe("Check every case");
    element("check").click();
    expect(textOf("proved-cases")).toBe("0");
    expect(textOf("proved-verdict")).toBe("Not checked yet");
    expect(FakeWorker.all).toHaveLength(2);
  });

  it("says so if the worker fails", () => {
    element("check").click();
    worker(0).answer({ error: "RuntimeError: unreachable" });
    expect(textOf("proved-verdict")).toBe("The check couldn't run. RuntimeError: unreachable.");
    expect(textOf("check-text")).toBe("Check every case");
  });

  it("says so if the worker doesn't load", () => {
    element("check").click();
    worker(0).dispatchEvent(new ErrorEvent("error"));
    expect(textOf("proved-verdict")).toBe("The check couldn't run. Its worker didn't load.");
  });

  it("stops with the engines that it checks", () => {
    element("check").click();
    life.abort();
    expect(worker(0).isOver).toBe(true);
    element("check").click();
    expect(FakeWorker.all).toHaveLength(1);
  });
});
