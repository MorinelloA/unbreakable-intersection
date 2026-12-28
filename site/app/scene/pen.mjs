// Small helpers for drawing. Everything is in meters: whoever calls these has scaled the pen already.
import { COLORS } from "./colors.mjs";

/** @typedef {CanvasRenderingContext2D} Pen */
/** @typedef {import("../../core/sim/roads.mjs").Pose} Pose */

/** How thick a toy's dark outline is. */
export const OUTLINE = 0.26;

/** @param {HTMLCanvasElement} canvas */
export function penOf(canvas) {
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser can't draw on a canvas");
  return pen;
}

/**
 * Draws with the pen moved to a pose, so that x runs ahead and y to the right.
 * @param {Pen} pen
 * @param {Pose} pose
 * @param {() => void} draw
 */
export function at(pen, { x, y, dx, dy }, draw) {
  pen.save();
  pen.transform(dx, dy, -dy, dx, x, y);
  draw();
  pen.restore();
}

/**
 * Draws the same thing on all four arms. The first is the north arm, as it is.
 * @param {Pen} pen
 * @param {(arm: number) => void} draw
 */
export function onEachArm(pen, draw) {
  for (let arm = 0; arm < 4; arm++) {
    pen.save();
    pen.rotate((arm * Math.PI) / 2);
    draw(arm);
    pen.restore();
  }
}

/**
 * A box with round corners, given by its middle.
 * @param {Pen} pen
 * @param {{ x?: number, y?: number, length: number, width: number, radius: number }} box
 * @param {string} color
 * @param {number} [outline] The thickness of its outline, if it has one.
 */
export function box(pen, { x = 0, y = 0, length, width, radius }, color, outline = 0) {
  pen.beginPath();
  pen.roundRect(x - length / 2, y - width / 2, length, width, radius);
  paint(pen, color, outline);
}

/**
 * @param {Pen} pen
 * @param {{ x?: number, y?: number, radius: number }} disc
 * @param {string} color
 * @param {number} [outline]
 */
export function disc(pen, { x = 0, y = 0, radius }, color, outline = 0) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, 2 * Math.PI);
  paint(pen, color, outline);
}

/**
 * A shape with straight sides.
 * @param {Pen} pen
 * @param {readonly (readonly [number, number])[]} points
 * @param {string} color
 * @param {number} [outline]
 */
export function shape(pen, points, color, outline = 0) {
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x, y);
  pen.closePath();
  paint(pen, color, outline);
}

/**
 * Fills the path. Its outline lies outside, so a thin shape keeps its color.
 * @param {Pen} pen
 * @param {string} color
 * @param {number} outline
 */
function paint(pen, color, outline) {
  if (outline > 0) {
    pen.lineWidth = 2 * outline;
    pen.lineJoin = "round";
    pen.strokeStyle = COLORS.outline;
    pen.stroke();
  }
  pen.fillStyle = color;
  pen.fill();
}
