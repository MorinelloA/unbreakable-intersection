// Runs a session on the screen: the visitor's clock, pause, speed, and one drawing for each frame.
import { Clock } from "../core/clock.mjs";
import { STEPS_PER_TICK } from "../core/sim/driving.mjs";

/** @typedef {import("../core/session.mjs").Session} Session */
/** @typedef {import("./scene/scene.mjs").Scene} Scene */

/** A siren's two lamps take turns, two flashes a second. More than three could hurt someone. */
const LAMP_STAYS = 250;

export class Player {
  pace = 1;
  isPaused;
  #session;
  #scene;
  #isCalm;
  #onFrame;
  #onFailure;
  #clock = new Clock();
  #frame = 0;
  #last = 0;

  /**
   * @param {object} parts
   * @param {Session} parts.session
   * @param {Scene} parts.scene
   * @param {boolean} parts.isCalm For visitors who asked for less motion: it starts paused, moves one whole tick
   *   at a time, and nothing flashes.
   * @param {() => void} parts.onFrame Called after each drawing.
   * @param {(error: unknown) => void} parts.onFailure Called if a controller fails. Everything has stopped then.
   */
  constructor({ session, scene, isCalm, onFrame, onFailure }) {
    this.#session = session;
    this.#scene = scene;
    this.#isCalm = isCalm;
    this.isPaused = isCalm;
    this.#onFrame = onFrame;
    this.#onFailure = onFailure;
  }

  /**
   * Changes how much it moves, if the visitor's setting changes.
   * @param {boolean} isCalm
   */
  calm(isCalm) {
    this.#isCalm = isCalm;
    if (isCalm) this.stepOneTick();
  }

  start() {
    this.#last = performance.now();
    this.#ask();
  }

  /**
   * Does something that may run a controller. If that fails, everything stops.
   * @param {() => void} act
   */
  attempt(act) {
    try {
      act();
    } catch (error) {
      cancelAnimationFrame(this.#frame);
      this.#onFailure(error);
    }
  }

  #ask() {
    this.#frame = requestAnimationFrame((now) => this.#show(now));
  }

  /** Goes on to the end of a tick, and pauses there. */
  stepOneTick() {
    this.isPaused = true;
    this.#clock.left = 0;
    this.#advance(STEPS_PER_TICK - (this.#session.world.steps % STEPS_PER_TICK));
  }

  /** @param {number} steps */
  #advance(steps) {
    for (let step = 0; step < steps; step++) this.#session.step();
  }

  /** @param {number} now */
  #show(now) {
    this.#ask();
    const seconds = Math.max(0, now - this.#last) / 1000;
    this.#last = now;
    this.attempt(() => {
      if (!this.isPaused) {
        this.#advance(this.#clock.pass(seconds, this.pace, this.#isCalm ? STEPS_PER_TICK : 1));
      }
      this.#draw(now);
      this.#onFrame();
    });
  }

  /** @param {number} now */
  #draw(now) {
    const isLeft = Math.floor(now / LAMP_STAYS) % 2 === 0;
    this.#scene.draw(this.#session.world, {
      later: this.#isCalm ? 0 : this.#clock.left,
      pace: this.pace,
      beacon: { left: this.#isCalm || isLeft, right: this.#isCalm || !isLeft },
    });
  }
}
