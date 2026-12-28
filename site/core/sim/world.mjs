// One intersection: a controller, its lights, and everyone who goes by them. It counts steps and never looks
// at a clock, so the same seed and the same orders always lead to the same positions.
import { watch } from "../checker.mjs";
import { COUNTDOWN, CROSSWALK, YELLOW, lightAt } from "../lights.mjs";
import { STEPS_PER_TICK } from "./driving.mjs";
import { People } from "./people.mjs";
import { Random } from "./random.mjs";
import { CARS, CARS_PER_ARM, SIRENS, Traffic } from "./traffic.mjs";

/** @typedef {import("../every-case.mjs").Controller} Controller */
/** @typedef {import("../checker.mjs").History} History */
/** @typedef {import("./roads.mjs").Turn} Turn */
/** @typedef {import("./traffic.mjs").Crash} Crash */

/** On each tick, how likely it is that a car comes on its own to an arm, or a walker to a corner. */
const CAR_CHANCE = 0.05;
const WALKER_CHANCE = 0.008;

/** How often drivers turn left, and how often they turn right. */
const LEFT_SHARE = 0.3;
const RIGHT_SHARE = 0.2;

/** What "Send everything" sends down each arm, first to last. It fills both lanes. */
const EVERYTHING = Object.freeze(
  /** @type {const} */ ([
    "left",
    "siren",
    "left",
    "straight",
    "left",
    "straight",
    "left",
    "straight",
  ]),
);

/** @param {number} number From 0 up to 1. */
function turnFor(number) {
  if (number < LEFT_SHARE) return "left";
  return number < LEFT_SHARE + RIGHT_SHARE ? "right" : "straight";
}

export class World {
  steps = 0;
  /** @type {(Crash & { step: number })[]} */
  crashes = [];
  /** @type {string | null} The first rule that the lights broke, in the words of the checker. */
  brokenRule = null;
  traffic = new Traffic();
  people = new People();
  #controller;
  #state;
  /** @type {History} */
  #history;
  #orders;
  #arrivals;

  /**
   * @param {Controller} controller
   * @param {{ seed: number, hasArrivals: boolean }} options Without arrivals, only what's sent comes.
   */
  constructor(controller, { seed, hasArrivals }) {
    this.#controller = controller;
    this.#state = controller.start();
    this.lamps = controller.lamps(this.#state);
    this.#history = this.#watch(null);
    // Two lists of numbers, so what a visitor sends never changes who comes on their own.
    this.#orders = new Random(seed);
    this.#arrivals = hasArrivals ? new Random(seed + 1) : null;
  }

  /** @param {History | null} before */
  #watch(before) {
    const { after, broken } = watch(before, this.lamps);
    this.brokenRule ??= broken;
    return after;
  }

  get ticks() {
    return Math.floor(this.steps / STEPS_PER_TICK);
  }

  /**
   * What a crosswalk counts down to, or 0 if it doesn't. It follows from the lights that were on.
   * @param {number} arm
   */
  countdown(arm) {
    const light = lightAt(arm, CROSSWALK);
    const { colors, ages } = this.#history;
    return colors.at(light) === YELLOW ? COUNTDOWN + 1 - (ages.at(light) ?? 0) : 0;
  }

  /**
   * Whether there's room for one more car or siren on an arm, or one more walker on a corner.
   * @param {"car" | "siren" | "walker"} what
   * @param {number} side
   */
  hasRoomFor(what, side) {
    if (what === "car") return this.traffic.carsOn(side) < CARS_PER_ARM;
    if (what === "siren") return !this.traffic.hasSiren(side);
    return this.people.hasRoom(side, 1) || this.people.hasRoom((side + 1) % 4, -1);
  }

  /**
   * Sends one more, if there's room.
   * @param {"car" | "siren" | "walker"} what
   * @param {number} side
   */
  send(what, side) {
    if (what === "car") return this.sendCar(side);
    return what === "siren" ? this.sendSiren(side) : this.sendWalker(side);
  }

  /**
   * Sends a car down an arm. It returns false if the arm is full.
   * @param {number} arm
   * @param {Turn} [turn]
   */
  sendCar(arm, turn) {
    return this.#sendCar(this.#orders, arm, turn);
  }

  /**
   * @param {Random} random
   * @param {number} arm
   * @param {Turn} [turn]
   */
  #sendCar(random, arm, turn) {
    const model = CARS.at(random.below(CARS.length));
    const wish = turnFor(random.next());
    const look = random.next();
    return model !== undefined && this.traffic.send(arm, turn ?? wish, model, look);
  }

  /**
   * Sends a vehicle with a siren. It goes straight on. It returns false if the arm still has one.
   * @param {number} arm
   */
  sendSiren(arm) {
    const model = SIRENS.at(this.#orders.below(SIRENS.length));
    return model !== undefined && this.traffic.send(arm, "straight", model, this.#orders.next());
  }

  /**
   * Brings a walker to a corner, who presses the walk button. It returns false if the corner is full.
   * @param {number} corner Corner 0 is between north and east, and so on around.
   */
  sendWalker(corner) {
    return this.#sendWalker(this.#orders, corner);
  }

  /**
   * @param {Random} random
   * @param {number} corner
   */
  #sendWalker(random, corner) {
    const isFirst = random.next() < 0.5;
    const look = random.next();
    // A corner is an end of two crosswalks.
    const across = () => this.people.send(corner, 1, look);
    const along = () => this.people.send((corner + 1) % 4, -1, look);
    return isFirst ? across() || along() : along() || across();
  }

  /**
   * Sends as much as fits: cars into every lane, a walker to every corner, and a siren down every arm. New
   * sirens wait until the last ones are through, or North would get its green again and again.
   */
  sendEverything() {
    const isQuiet = [0, 1, 2, 3].every((arm) => !this.traffic.hasSiren(arm));
    for (let side = 0; side < 4; side++) {
      for (const what of EVERYTHING) {
        if (what !== "siren") this.sendCar(side, what);
        else if (isQuiet) this.sendSiren(side);
      }
      this.sendWalker(side);
    }
  }

  /** Who comes on their own. It takes the same count of numbers on every tick, whoever has room. */
  #arrive() {
    const random = this.#arrivals;
    if (!random) return;
    for (let side = 0; side < 4; side++) {
      const isCar = random.next() < CAR_CHANCE;
      const isWalker = random.next() < WALKER_CHANCE;
      if (isCar) this.#sendCar(random, side);
      if (isWalker) this.#sendWalker(random, side);
    }
  }

  /** Moves everything by one step. The controller gets its inputs at the start of each tick but the first. */
  step() {
    if (this.steps > 0 && this.steps % STEPS_PER_TICK === 0) {
      const inputs = this.traffic.inputs() | this.people.inputs();
      this.#state = this.#controller.step(this.#state, inputs);
      this.lamps = this.#controller.lamps(this.#state);
      this.#history = this.#watch(this.#history);
      this.#arrive();
    }
    for (const crash of this.traffic.step(this.lamps)) {
      this.crashes.push({ ...crash, step: this.steps });
    }
    this.people.step(this.lamps);
    this.steps++;
  }
}
