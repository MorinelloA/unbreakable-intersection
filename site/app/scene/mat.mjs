// The play mat under it all: grass, roads and their paint. It never changes, so it's drawn once.
import { BOARD, CROSSWALK, LANE, ROAD, STOP_LINE } from "../../core/sim/roads.mjs";
import { COLORS } from "./colors.mjs";
import { box, disc, onEachArm } from "./pen.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */

/** How round the curb is at the four corners of the crossing. */
const CORNER = 3;
const SIDEWALK = 3.2;

/**
 * The outline of the roads: a plus with round inner corners. `extra` makes it wider.
 * @param {Pen} pen
 * @param {number} extra
 */
function plus(pen, extra) {
  const edge = ROAD + extra;
  const radius = Math.max(CORNER - extra, 0.4);
  pen.beginPath();
  pen.moveTo(-edge, -BOARD - 1);
  for (let arm = 0; arm < 4; arm++) {
    pen.lineTo(edge, -BOARD - 1);
    pen.arcTo(edge, -edge, BOARD, -edge, radius);
    pen.lineTo(BOARD + 1, -edge);
    pen.rotate(Math.PI / 2);
  }
  pen.closePath();
}

/** @param {Pen} pen */
function grass(pen) {
  pen.fillStyle = COLORS.mat;
  pen.fillRect(-BOARD, -BOARD, 2 * BOARD, 2 * BOARD);
  onEachArm(pen, (arm) => {
    disc(pen, { x: 25.6, y: -25.2, radius: 2.3 }, COLORS.matDark);
    disc(pen, { x: 25.3, y: -25.6, radius: 1.7 }, COLORS.matLight);
    disc(pen, { x: 21.3, y: -26.8, radius: 1.5 }, COLORS.matDark);
    disc(pen, { x: 21.1, y: -27.1, radius: 1.1 }, COLORS.matLight);
    house(pen, 13.4 + 0.6 * arm, -23.6, arm % 2 === 0);
  });
}

/**
 * A toy house from above, in the colors of the grass so that it doesn't get in the way.
 * @param {Pen} pen
 * @param {number} x
 * @param {number} y
 * @param {boolean} isLong
 */
function house(pen, x, y, isLong) {
  const length = isLong ? 6.4 : 5;
  box(pen, { x: x + 0.35, y: y + 0.5, length, width: 5, radius: 0.5 }, COLORS.matDark);
  box(pen, { x, y, length, width: 5, radius: 0.4 }, COLORS.matLight);
  pen.fillStyle = COLORS.mat;
  pen.fillRect(x - length / 2 + 0.4, y - 0.15, length - 0.8, 0.3);
}

/** The seam that goes around the edge of a mat. @param {Pen} pen */
function stitches(pen) {
  pen.strokeStyle = COLORS.matLight;
  pen.lineWidth = 0.3;
  pen.setLineDash([1.1, 0.9]);
  pen.beginPath();
  pen.roundRect(-BOARD + 1, -BOARD + 1, 2 * BOARD - 2, 2 * BOARD - 2, 2.6);
  pen.stroke();
  pen.setLineDash([]);
}

/** @param {Pen} pen */
function roadPaint(pen) {
  onEachArm(pen, () => {
    pen.fillStyle = COLORS.lane;
    // Between the two directions, and between the two lanes that lead in.
    pen.fillRect(LANE / 2 - 0.12, -BOARD, 0.24, BOARD - STOP_LINE);
    for (let y = -STOP_LINE - 2.4; y > -BOARD; y -= 3) pen.fillRect(-LANE / 2 - 0.12, y, 0.24, 1.6);
    for (let x = -ROAD + 0.45; x < ROAD - 0.6; x += 1.4) {
      pen.fillRect(x, -CROSSWALK.outer, 0.75, CROSSWALK.outer - CROSSWALK.inner);
    }
  });
}

/** @param {Pen} pen */
export function drawMat(pen) {
  grass(pen);
  stitches(pen);
  plus(pen, SIDEWALK);
  pen.fillStyle = COLORS.matLight;
  pen.fill();
  plus(pen, 0.35);
  pen.fillStyle = COLORS.curb;
  pen.fill();
  plus(pen, 0);
  pen.fillStyle = COLORS.road;
  pen.fill();
  roadPaint(pen);
}
