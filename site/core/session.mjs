// A visit: which controller is on, how often each one has crashed, and the replay while there is one. It
// knows nothing about the page.
import { Replay } from "./replay.mjs";
import { STEPS_PER_TICK } from "./sim/driving.mjs";
import { World } from "./sim/world.mjs";

/** @typedef {import("./every-case.mjs").Controller} Controller */
/** @typedef {"proved" | "twin"} Name */
/** @typedef {{ crashes: number, through: number }} Count */

/**
 * What the page tells the visitor about.
 * @typedef {(
 *   | { what: "crash", name: Name, brokenRule: string | null }
 *   | { what: "replay-part", name: Name }
 *   | { what: "replay-over", crashes: Record<Name, number> }
 * )} News
 */

/** A new world runs this long before anyone sees it, so there's traffic, and the restart is over. */
const WARM_UP = 40 * STEPS_PER_TICK;

export class Session {
  /** @type {Name} */
  name = "proved";
  /** @type {Record<Name, Count>} */
  counts = { proved: { crashes: 0, through: 0 }, twin: { crashes: 0, through: 0 } };
  /** @type {World} */
  world;
  #controllers;
  #seed;
  /** @type {{ run: Replay, before: Name, crashes: Record<Name, number> } | null} */
  #replay = null;
  /** @type {News[]} */
  #news = [];

  /**
   * @param {Record<Name, Controller>} controllers
   * @param {number} seed
   */
  constructor(controllers, seed) {
    this.#controllers = controllers;
    this.#seed = seed;
    this.world = this.#freshWorld();
  }

  #controller() {
    return this.name === "twin" ? this.#controllers.twin : this.#controllers.proved;
  }

  #freshWorld() {
    this.#seed += 2;
    const world = new World(this.#controller(), { seed: this.#seed, hasArrivals: true });
    while (world.steps < WARM_UP) world.step();
    return world;
  }

  get isReplaying() {
    return this.#replay !== null;
  }

  /**
   * Hands the lights to a controller. It clears the road, so every crash belongs to the one that's on.
   * @param {Name} name
   */
  use(name) {
    if (this.isReplaying || name === this.name) return;
    this.name = name;
    this.world = this.#freshWorld();
  }

  /** Plays the saved list on the twin, and then on the proved controller. */
  startReplay() {
    if (this.isReplaying) return;
    const before = this.name;
    this.#replay = { run: this.#playOn("twin"), before, crashes: { proved: 0, twin: 0 } };
  }

  /** @param {Name} name */
  #playOn(name) {
    this.name = name;
    this.#news.push({ what: "replay-part", name });
    const run = new Replay(this.#controller());
    this.world = run.world;
    return run;
  }

  /** Goes back to live traffic, on the controller that was on before the replay. */
  stopReplay() {
    if (!this.#replay) return;
    this.name = this.#replay.before;
    this.#replay = null;
    this.world = this.#freshWorld();
  }

  step() {
    const { world } = this;
    const count = this.counts[this.name];
    const { through } = world.traffic;
    const before = world.crashes.length;
    if (this.#replay) this.#replay.run.step();
    else world.step();
    count.through += world.traffic.through - through;
    const crashes = world.crashes.length - before;
    count.crashes += crashes;
    if (this.#replay) this.#replay.crashes[this.name] += crashes;
    if (crashes > 0) {
      this.#news.push({ what: "crash", name: this.name, brokenRule: world.brokenRule });
    }
    this.#followReplay();
  }

  #followReplay() {
    const replay = this.#replay;
    if (!replay?.run.isOver) return;
    if (this.name === "twin") {
      replay.run = this.#playOn("proved");
      return;
    }
    this.#news.push({ what: "replay-over", crashes: replay.crashes });
    this.stopReplay();
  }

  /** What has happened since the last time this was asked. */
  takeNews() {
    return this.#news.splice(0);
  }
}
