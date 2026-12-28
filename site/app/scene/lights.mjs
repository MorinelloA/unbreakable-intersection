// The twelve lights, painted on the road where they count. Each color has a shape of its own: a solid bar
// is red, a broken one is yellow, and an arrow is green. A crosswalk says WALK, counts down, or says nothing.
import {
  CROSSWALK,
  GREEN,
  LEFT,
  RED,
  STRAIGHT,
  YELLOW,
  colorOf,
  lightAt,
} from "../../core/lights.mjs";
import { CROSSWALK as EDGES, LANE, ROAD, STOP_LINE } from "../../core/sim/roads.mjs";
import { COLORS } from "./colors.mjs";
import { box, onEachArm, shape } from "./pen.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */
/** @typedef {import("./letters.mjs").Letters} Letters */

const BAR = { y: -STOP_LINE + 0.55, length: LANE - 0.5, width: 1 };
const THIN = 0.18;

/** An arrow that points down the road, from its tail at 0. */
const AHEAD = /** @type {const} */ ([
  [-0.4, 0],
  [0.4, 0],
  [0.4, 2.1],
  [1.25, 2.1],
  [0, 3.8],
  [-1.25, 2.1],
  [-0.4, 2.1],
]);

/** The same, bent to the driver's left. */
const TO_THE_LEFT = /** @type {const} */ ([
  [-0.6, 0],
  [0.2, 0],
  [0.2, 1.75],
  [0.75, 1.75],
  [0.75, 0.9],
  [2.2, 2.15],
  [0.75, 3.4],
  [0.75, 2.55],
  [-0.6, 2.55],
]);

/**
 * @param {Pen} pen
 * @param {number} x The middle of the lane.
 * @param {number} kind
 * @param {number} color
 */
function drawLaneLight(pen, x, kind, color) {
  if (color === RED) {
    box(pen, { ...BAR, x, radius: 0.3 }, COLORS.red, THIN);
  } else if (color === YELLOW) {
    for (const side of [-1, 0, 1]) {
      box(pen, { ...BAR, x: x + side * 1.12, length: 0.72, radius: 0.2 }, COLORS.yellow, THIN);
    }
  } else if (color === GREEN) {
    pen.save();
    pen.translate(x, -STOP_LINE + 0.25);
    shape(pen, kind === LEFT ? TO_THE_LEFT : AHEAD, COLORS.green, THIN);
    pen.restore();
  }
}

/**
 * How far to turn a word back, so that nobody has to read it upside down. North and South have it level, East
 * and West along their crosswalk. Numbers stand upright everywhere, or a 6 would look like a 9.
 */
const WORD_TURNS = [0, 0, Math.PI, Math.PI];

/**
 * @param {Pen} pen
 * @param {number} arm
 * @param {number} color
 * @param {number} countdown
 * @param {Letters} letters
 */
function drawCrosswalk(pen, arm, color, countdown, letters) {
  if (color === RED) return;
  const y = -(EDGES.inner + EDGES.outer) / 2;
  const width = EDGES.outer - EDGES.inner;
  const isWalk = color === GREEN;
  const length = isWalk ? 2 * ROAD - 0.6 : 3.4;
  box(pen, { y, length, width, radius: 0.4 }, isWalk ? COLORS.paint : COLORS.yellow, THIN);
  pen.save();
  pen.translate(0, y);
  pen.rotate(isWalk ? (WORD_TURNS.at(arm) ?? 0) : (-arm * Math.PI) / 2);
  letters.draw(pen, isWalk ? "WALK" : String(countdown), isWalk ? 2.7 : 2.9);
  pen.restore();
}

/**
 * @param {Pen} pen
 * @param {number} lamps
 * @param {(arm: number) => number} countdown What an arm's crosswalk counts down to.
 * @param {Letters} letters
 */
export function drawLights(pen, lamps, countdown, letters) {
  onEachArm(pen, (arm) => {
    drawLaneLight(pen, -LANE, STRAIGHT, colorOf(lamps, lightAt(arm, STRAIGHT)));
    drawLaneLight(pen, 0, LEFT, colorOf(lamps, lightAt(arm, LEFT)));
    drawCrosswalk(pen, arm, colorOf(lamps, lightAt(arm, CROSSWALK)), countdown(arm), letters);
  });
}
