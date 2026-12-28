// "Check every case": all states, all inputs, first on the proved controller and then on the twin.
import { find, setText } from "./dom.mjs";
import { called, grouped, sayInputs } from "./words.mjs";

/** @typedef {import("./check-worker.mjs").Report} Report */
/** @typedef {import("./engines.mjs").Engine} Engine */
/** @typedef {import("../core/session.mjs").Name} Name */

/** @param {Report} report */
export function sayVerdict({ states, broken, done, seconds }) {
  const time = `${seconds.toFixed(1)} seconds`;
  if (broken) {
    return `Broke a rule after ${time}. ${broken.rule}. The shortest way there: ${sayInputs(broken.inputs)}.`;
  }
  return done
    ? `All passed, in ${time}. That's ${grouped(states)} states with 512 inputs each.`
    : "Checking";
}

/** @param {Name} name */
const resultOf = (name) => ({
  name,
  cases: find(`${name}-cases`, HTMLElement),
  verdict: find(`${name}-verdict`, HTMLElement),
});

export class CheckAll {
  #button = find("check", HTMLButtonElement);
  #text = find("check-text", HTMLElement);
  #aside = find("aside", HTMLElement);
  #engines;
  /** @type {Worker | null} */
  #worker = null;

  /** @param {{ proved: Engine, twin: Engine }} engines The page's own, so this checks what it shows. */
  constructor(engines) {
    this.#engines = engines;
  }

  /** @param {AbortSignal} signal Ends when these engines no longer count. */
  listen(signal) {
    this.#button.addEventListener("click", () => this.#toggle(), { signal });
    signal.addEventListener("abort", () => this.#stop());
  }

  #toggle() {
    if (this.#worker) {
      this.#stop();
      return;
    }
    setText(this.#text, "Stop");
    const [proved, twin] = [resultOf("proved"), resultOf("twin")];
    for (const { cases, verdict } of [proved, twin]) {
      setText(cases, "0");
      setText(verdict, "Not checked yet");
    }
    this.#check(proved, this.#engines.proved, () =>
      this.#check(twin, this.#engines.twin, () => this.#stop()),
    );
  }

  #stop() {
    this.#worker?.terminate();
    this.#worker = null;
    setText(this.#text, "Check every case");
  }

  /**
   * @param {ReturnType<typeof resultOf>} result Where to say how it goes.
   * @param {Engine} engine
   * @param {() => void} next
   */
  #check({ name, cases, verdict }, { bytes }, next) {
    this.#worker?.terminate();
    const worker = new Worker(new URL("check-worker.mjs", import.meta.url), { type: "module" });
    this.#worker = worker;
    const fail = (/** @type {string} */ why) => {
      setText(verdict, `The check couldn't run. ${why}.`);
      this.#stop();
    };
    worker.addEventListener("error", ({ message }) => fail(message || "Its worker didn't load"));
    /** @param {MessageEvent<Report | { error: string }>} message */
    const hear = ({ data: report }) => {
      if ("error" in report) {
        fail(report.error);
        return;
      }
      setText(cases, grouped(report.cases));
      setText(verdict, sayVerdict(report));
      if (!report.done) return;
      setText(
        this.#aside,
        `${called(name)}: ${grouped(report.cases)} cases. ${sayVerdict(report)}`,
      );
      next();
    };
    worker.addEventListener("message", hear);
    worker.postMessage({ bytes });
  }
}
