// Random abuse of an intersection, and a lookout for what must never happen there.
import { CROSSWALK, GREEN, LIGHT_COUNT, RED, colorOf, lightAt } from "../../site/core/lights.mjs";
import { LINE, STEP, STEPS_PER_TICK } from "../../site/core/sim/driving.mjs";
import { overlap } from "../../site/core/sim/overlap.mjs";
import { Random } from "../../site/core/sim/random.mjs";
import { ROAD } from "../../site/core/sim/roads.mjs";
import { World } from "../../site/core/sim/world.mjs";

/** @typedef {import("../../site/core/every-case.mjs").Controller} Controller */

/** After its green, a light is yellow for 3 seconds, and then everything is red for at least 2. */
const CLEARS_IN = 5;

/** Watches a world step by step. */
export class Lookout {
  /** On how many steps someone on foot was hit. */
  hits = 0;
  /** On how many steps someone was on the road without WALK or a countdown. */
  atRed = 0;
  /** On how many steps someone was on the road at all. */
  crossings = 0;
  /**
   * How long before the end of all red the last car was out of the box, in seconds. That's a car that came too
   * fast to stop for the yellow. It only means something for a controller that never skips the yellow.
   */
  closestCall = Infinity;
  /** @type {(number | null)[]} The step on which each light's last green ended, if this has seen it. */
  #ended = Array.from({ length: LIGHT_COUNT }, () => null);
  #before = 0;

  /**
   * Call it after every step.
   * @param {World} world
   */
  look(world) {
    this.lookAtCars(world);
    this.lookAtPeople(world);
  }

  /** @param {World} world */
  lookAtCars({ lamps, steps, traffic }) {
    for (let light = 0; light < LIGHT_COUNT; light++) {
      const isOut = colorOf(this.#before, light) === GREEN && colorOf(lamps, light) !== GREEN;
      if (isOut) this.#ended.splice(light, 1, steps - 1);
    }
    this.#before = lamps;
    for (const { at, length, way, light } of traffic.vehicles) {
      const ended = this.#ended.at(light) ?? null;
      const isInTheBox = at > LINE && at - length < way.out;
      if (ended === null || !isInTheBox || colorOf(lamps, light) === GREEN) continue;
      // It's still in there, so it needs at least one more step.
      this.closestCall = Math.min(this.closestCall, CLEARS_IN - (steps + 1 - ended) * STEP);
    }
  }

  /** @param {World} world */
  lookAtPeople({ lamps, traffic, people }) {
    for (const { x, y, dx, dy, along, arm } of people.walkers) {
      if (Math.abs(along) > ROAD) continue;
      this.crossings++;
      if (colorOf(lamps, lightAt(arm, CROSSWALK)) === RED) this.atRed++;
      const outline = { x, y, dx, dy, length: 1, width: 1 };
      if (traffic.vehicles.some((vehicle) => overlap(vehicle, outline))) this.hits++;
    }
  }
}

/** How often a visitor presses each kind of button, in presses a second. Each mood lasts a minute. */
const MOODS = Object.freeze([
  { everything: 0, car: 0, siren: 0, walker: 0 },
  { everything: 0.05, car: 0, siren: 0, walker: 0 },
  { everything: 0.05, car: 0.5, siren: 0.3, walker: 0.2 },
  { everything: 0, car: 1, siren: 0, walker: 0.5 },
  { everything: 0, car: 0.2, siren: 0.1, walker: 0.1 },
  { everything: 0, car: 0.5, siren: 2, walker: 0 },
  { everything: 2, car: 8, siren: 8, walker: 8 },
]);
const MOOD_LASTS = 60 * STEPS_PER_TICK;

/**
 * One run of random abuse. The seed alone decides what's pressed and when, so two controllers with the same seed
 * get exactly the same.
 * @param {Controller} controller
 * @param {number} seed
 * @param {number} seconds
 */
export function soak(controller, seed, seconds) {
  const world = new World(controller, { seed, hasArrivals: true });
  const visitor = new Random(seed + 1_000_000);
  const lookout = new Lookout();
  let [presses, mood] = [0, MOODS[0]];
  for (let step = 0; step < seconds * STEPS_PER_TICK; step++) {
    if (step % MOOD_LASTS === 0) mood = MOODS.at(visitor.below(MOODS.length)) ?? MOODS[0];
    for (const [what, rate] of Object.entries(mood ?? {})) {
      const isPressed = visitor.next() < rate * STEP;
      const side = visitor.below(4);
      if (!isPressed) continue;
      presses++;
      if (what === "everything") world.sendEverything();
      else world.send(/** @type {"car" | "siren" | "walker"} */ (what), side);
    }
    world.step();
    lookout.look(world);
  }
  const { hits, atRed, closestCall } = lookout;
  return {
    presses,
    vehicles: world.traffic.through + 2 * world.crashes.length,
    crashes: world.crashes.length,
    brokenRules: world.brokenRule === null ? 0 : 1,
    hits,
    atRed,
    closestCall,
  };
}
