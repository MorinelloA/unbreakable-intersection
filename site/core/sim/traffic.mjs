// Everything on wheels: who is on the board, how far they've come, and who has crashed.
import { GREEN, LEFT, STRAIGHT, carBit, colorOf, lightAt, sirenBit } from "../lights.mjs";
import { GAP, LINE, STEP, safeSpeed, speedAtRed, speedInTurn } from "./driving.mjs";
import { overlap } from "./overlap.mjs";
import { poseOn, wayOf } from "./roads.mjs";

/** @typedef {import("./roads.mjs").Turn} Turn */
/** @typedef {import("./roads.mjs").Way} Way */

/**
 * A kind of vehicle. `pickUp` is how fast it gains speed.
 * @typedef {object} Model
 * @property {string} name
 * @property {number} length
 * @property {number} width
 * @property {number} topSpeed
 * @property {number} pickUp
 */

/** @type {readonly Model[]} */
export const CARS = Object.freeze([
  { name: "mini", length: 3.8, width: 2.1, topSpeed: 11, pickUp: 5 },
  { name: "sedan", length: 4.6, width: 2.1, topSpeed: 11, pickUp: 5 },
  { name: "pickup", length: 5, width: 2.2, topSpeed: 11, pickUp: 5 },
  { name: "van", length: 4.8, width: 2.3, topSpeed: 11, pickUp: 5 },
]);

/** @type {readonly Model[]} */
export const SIRENS = Object.freeze([
  { name: "police", length: 4.7, width: 2.1, topSpeed: 12, pickUp: 6 },
  { name: "ambulance", length: 5.6, width: 2.3, topSpeed: 12, pickUp: 6 },
  { name: "fire", length: 7.2, width: 2.4, topSpeed: 12, pickUp: 6 },
]);

/** How many cars an arm holds before the stop line, those included that still wait to come onto the board. */
export const CARS_PER_ARM = 8;

/**
 * @typedef {object} Vehicle
 * @property {number} id
 * @property {Model} model
 * @property {boolean} hasSiren
 * @property {number} look A number from 0 up to 1. The page picks a color by it.
 * @property {Way} way
 * @property {number} light The number of the light that it goes by.
 * @property {number} at How far its front has come along its way.
 * @property {number} speed
 * @property {Vehicle | null} ahead The one that came onto its lane before it.
 * @property {boolean} isGone
 * @property {number} length These six are its outline.
 * @property {number} width
 * @property {number} x
 * @property {number} y
 * @property {number} dx
 * @property {number} dy
 */

/** @typedef {{ x: number, y: number, vehicles: [Vehicle, Vehicle] }} Crash */

/** After this much of a right turn, a car is out of the way of the one behind it that goes straight on. */
const TURNED_AWAY = 6;
/** How far before the end of the box a driver looks at the road that they'll leave by. */
const LOOKS_AHEAD = 10;

/** @param {Turn} turn */
const kindOf = (turn) => (turn === "left" ? LEFT : STRAIGHT);

/** @param {{ at: number, length: number }} vehicle */
const rearOf = ({ at, length }) => at - length;

/** @param {Vehicle} vehicle */
const isOutOfTheBox = (vehicle) => rearOf(vehicle) >= vehicle.way.out;

/**
 * Puts a vehicle's outline where it is now.
 * @param {Vehicle} vehicle
 */
function place(vehicle) {
  Object.assign(vehicle, poseOn(vehicle.way, vehicle.at, vehicle.length));
}

/**
 * The highest speed behind the car that came onto the same lane before.
 * @param {Vehicle} vehicle
 */
function speedInLane(vehicle) {
  let { ahead } = vehicle;
  while (ahead?.isGone) ahead = ahead.ahead;
  vehicle.ahead = ahead;
  if (!ahead) return Infinity;
  const partFrom = Math.min(ahead.way.curveFrom, vehicle.way.curveFrom) + TURNED_AWAY;
  if (ahead.way !== vehicle.way && rearOf(ahead) > partFrom) return Infinity;
  return safeSpeed(rearOf(ahead) - GAP - vehicle.at, ahead.speed);
}

export class Traffic {
  /** @type {Vehicle[]} Everyone on the board. Whoever came first is first. */
  vehicles = [];
  /** How many vehicles have come all the way through. */
  through = 0;
  /** @type {Vehicle[][]} For each lane that leads in, those that wait to come onto the board. */
  #outside = Array.from({ length: 8 }, () => []);
  /** @type {(Vehicle | null)[]} For each lane, the last one that came onto the board. */
  #last = Array.from({ length: 8 }, () => null);
  #count = 0;

  /**
   * How many cars are on an arm, before its stop line.
   * @param {number} arm
   */
  carsOn(arm) {
    const isHere = (/** @type {Vehicle} */ { hasSiren, way, at }) =>
      !hasSiren && way.arm === arm && at < LINE;
    return this.#everyone().filter(isHere).length;
  }

  /**
   * Whether an arm's siren is on. It stays on until its vehicle is out of the box.
   * @param {number} arm
   */
  hasSiren(arm) {
    return this.#everyone().some(
      (vehicle) => vehicle.hasSiren && vehicle.way.arm === arm && !isOutOfTheBox(vehicle),
    );
  }

  /** Whoever is on the board, and then whoever waits to come onto it. */
  #everyone() {
    return [...this.vehicles, ...this.#outside.flat()];
  }

  /**
   * Sends a vehicle down an arm, if there's room for it.
   * @param {number} arm
   * @param {Turn} turn
   * @param {Model} model
   * @param {number} look
   */
  send(arm, turn, model, look) {
    const hasSiren = SIRENS.includes(model);
    if (hasSiren ? this.hasSiren(arm) : this.carsOn(arm) >= CARS_PER_ARM) return false;
    const { length, width } = model;
    const way = wayOf(arm, turn);
    const kind = kindOf(turn);
    /** @type {Vehicle} */
    const vehicle = {
      ...{ id: this.#count++, model, hasSiren, look, way, light: lightAt(arm, kind) },
      ...{ at: 0, speed: model.topSpeed, ahead: null, isGone: false },
      ...{ length, width, x: 0, y: 0, dx: 0, dy: 0 },
    };
    this.#outside.at(2 * arm + kind)?.push(vehicle);
    return true;
  }

  /** The bits that the road's sensors and the sirens set. */
  inputs() {
    let bits = 0;
    for (const { way, at, light } of this.vehicles) {
      if (at < LINE) bits |= carBit(way.arm, light % 3);
    }
    for (let arm = 0; arm < 4; arm++) if (this.hasSiren(arm)) bits |= sirenBit(arm);
    return bits;
  }

  /**
   * Moves everyone by one step, and gives the crashes that it led to.
   * @param {number} lamps
   * @returns {Crash[]}
   */
  step(lamps) {
    this.#letIn();
    for (const vehicle of this.vehicles) this.#drive(vehicle, lamps);
    const crashes = this.#crash();
    this.vehicles = this.vehicles.filter(({ isGone }) => !isGone);
    return crashes;
  }

  #letIn() {
    for (const [lane, outside] of this.#outside.entries()) {
      const [vehicle] = outside;
      if (!vehicle) continue;
      const last = this.#last.at(lane) ?? null;
      const room = last && !last.isGone ? rearOf(last) - GAP : Infinity;
      if (room < 1) continue;
      vehicle.ahead = last;
      if (last && !last.isGone)
        vehicle.speed = Math.min(vehicle.speed, safeSpeed(room, last.speed));
      place(vehicle);
      this.vehicles.push(vehicle);
      this.#last.splice(lane, 1, vehicle);
      outside.shift();
    }
  }

  /**
   * @param {Vehicle} vehicle
   * @param {number} lamps
   */
  #drive(vehicle, lamps) {
    const { model, way, at, speed, length } = vehicle;
    const isHeld = at < LINE && colorOf(lamps, vehicle.light) !== GREEN;
    vehicle.speed = Math.min(
      model.topSpeed,
      speed + model.pickUp * STEP,
      speedInTurn(way, at, length),
      isHeld ? speedAtRed(at, speed) : Infinity,
      speedInLane(vehicle),
      this.#speedOnTheWayOut(vehicle),
    );
    vehicle.at += vehicle.speed * STEP;
    place(vehicle);
    if (rearOf(vehicle) <= way.end) return;
    vehicle.isGone = true;
    this.through++;
  }

  /**
   * The highest speed behind a car from another arm that's already on the road that this one leaves by.
   * @param {Vehicle} vehicle
   */
  #speedOnTheWayOut({ way, at }) {
    const past = at - way.out;
    if (past < -LOOKS_AHEAD) return Infinity;
    let highest = Infinity;
    for (const other of this.vehicles) {
      if (other.way.exit !== way.exit || other.way.arm === way.arm) continue;
      const room = rearOf(other) - other.way.out - past;
      const isAhead = other.at > other.way.out && room > 0;
      if (isAhead) highest = Math.min(highest, safeSpeed(room - GAP, other.speed));
    }
    return highest;
  }

  /** Two vehicles that overlap bump and are gone, so nobody can hit them again. */
  #crash() {
    /** @type {Crash[]} */
    const crashes = [];
    for (const [index, a] of this.vehicles.entries()) {
      for (let other = index + 1; other < this.vehicles.length && !a.isGone; other++) {
        const b = /** @type {Vehicle} */ (this.vehicles.at(other));
        if (b.isGone || !overlap(a, b)) continue;
        a.isGone = true;
        b.isGone = true;
        crashes.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vehicles: [a, b] });
      }
    }
    return crashes;
  }
}
