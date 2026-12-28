// Draws a world onto two canvases: the mat below, which only changes with the board's size, and everything
// that moves on top of it.
import { STEP } from "../../core/sim/driving.mjs";
import { BOARD, poseOn } from "../../core/sim/roads.mjs";
import { BUMP_LASTS, drawBump } from "./bumps.mjs";
import { Letters } from "./letters.mjs";
import { drawLights } from "./lights.mjs";
import { drawMat } from "./mat.mjs";
import { penOf } from "./pen.mjs";
import { drawWalker } from "./people.mjs";
import { Stamps } from "./stamps.mjs";
import { drawShadow, drawVehicle } from "./vehicles.mjs";

/** @typedef {import("../../core/sim/world.mjs").World} World */
/** @typedef {import("./pen.mjs").Pen} Pen */

/** More dots than this for each of the page's pixels can't be seen, and only take time. */
const MOST_DOTS = 3;

export class Scene {
  #mat;
  #top;
  #letters = new Letters();
  #stamps = new Stamps();

  /**
   * @param {HTMLCanvasElement} mat
   * @param {HTMLCanvasElement} top
   */
  constructor(mat, top) {
    this.#mat = penOf(mat);
    this.#top = penOf(top);
  }

  /**
   * Fits the drawing to the board's size on the page.
   * @param {number} size In the page's pixels.
   * @param {number} ratio How many dots the screen has for each of them.
   */
  resize(size, ratio) {
    const dots = Math.max(1, Math.round(size * Math.min(ratio, MOST_DOTS)));
    for (const pen of [this.#mat, this.#top]) {
      pen.canvas.width = dots;
      pen.canvas.height = dots;
      const scale = dots / (2 * BOARD);
      pen.setTransform(scale, 0, 0, scale, dots / 2, dots / 2);
    }
    drawMat(this.#mat);
    this.#stamps.resize(dots / (2 * BOARD));
  }

  /**
   * @param {World} world
   * @param {object} moment
   * @param {number} moment.later How many seconds after the world's last step to draw it.
   * @param {number} moment.pace How many seconds of the world go by in one of the visitor's.
   * @param {import("./vehicles.mjs").Beacon} moment.beacon
   */
  draw(world, { later, pace, beacon }) {
    const pen = this.#top;
    pen.clearRect(-BOARD, -BOARD, 2 * BOARD, 2 * BOARD);
    drawLights(pen, world.lamps, (arm) => world.countdown(arm), this.#letters);
    for (const walker of world.people.walkers) drawWalker(pen, walker, later, this.#stamps);
    const vehicles = world.traffic.vehicles.map((vehicle) => {
      const { way, at, speed, length } = vehicle;
      return { vehicle, pose: poseOn(way, at + speed * later, length) };
    });
    for (const { vehicle, pose } of vehicles) drawShadow(pen, pose, vehicle);
    for (const { vehicle, pose } of vehicles) drawVehicle(pen, pose, vehicle, beacon, this.#stamps);
    for (const crash of world.crashes.slice(-8)) {
      const age = ((world.steps - 1 - crash.step) * STEP + later) / Math.max(1, pace);
      if (age < BUMP_LASTS) drawBump(pen, crash, age, beacon, this.#stamps);
    }
  }
}
