// Where everything is, in meters from the middle of the intersection. x grows to the east and y to the
// south, like on a screen.
//
// Each arm has three lanes. Seen from a car that comes in, they are one for straight on and right turns, one
// for left turns, and one for the cars that leave.

/** @typedef {{ x: number, y: number }} Point */
/** @typedef {"left" | "straight" | "right"} Turn */

/** The board reaches this far from the middle, on all four sides. */
export const BOARD = 30;
export const LANE = 3.5;
/** From the middle of a road to its edge. */
export const ROAD = 1.5 * LANE;
/** The two edges of every crosswalk. */
export const CROSSWALK = Object.freeze({ inner: 6.75, outer: 9.75 });
export const STOP_LINE = 10.75;
/** What's nearer to the middle than this is the box, crosswalks included. */
export const BOX = 10;

/**
 * A quarter turn of a circle in small equal steps, as cosines and sines. Halving the angle again and again
 * takes nothing but square roots, which every browser rounds in the same way.
 */
const QUARTER = (() => {
  const parts = 64;
  let [cos, sin] = [0, 1];
  for (let left = parts; left > 1; left /= 2) {
    [cos, sin] = [Math.sqrt((1 + cos) / 2), Math.sqrt((1 - cos) / 2)];
  }
  const points = [{ cos: 1, sin: 0 }];
  for (let part = 1; part <= parts; part++) {
    const last = /** @type {{ cos: number, sin: number }} */ (points.at(-1));
    points.push({ cos: last.cos * cos - last.sin * sin, sin: last.sin * cos + last.cos * sin });
  }
  return points;
})();

/**
 * Turns a point around the middle by quarter turns, so that what's true for the north arm is true for `arm`.
 * @param {Point} point
 * @param {number} arm
 * @returns {Point}
 */
export function turned({ x, y }, arm) {
  if (arm === 0) return { x, y };
  if (arm === 1) return { x: -y, y: x };
  if (arm === 2) return { x: -x, y: -y };
  return { x: y, y: -x };
}

/**
 * The way of a vehicle over the board. All distances are along it, from where it comes onto the board.
 * @typedef {object} Way
 * @property {number} arm Where it comes from.
 * @property {number} exit The arm that it leaves by.
 * @property {Turn} turn
 * @property {number} curveFrom Where it starts to turn.
 * @property {number} curveTo
 * @property {number} out Where it leaves the box.
 * @property {number} end The board's edge.
 */

/**
 * How each turn goes. `side` is 1 for a curve to the driver's right and -1 for one to the left. `rest` is what's
 * left of the box after the curve.
 */
const TURNS = Object.freeze({
  left: { lane: 0, radius: 10, side: -1, arms: 1, rest: 0 },
  straight: { lane: -LANE, radius: 0, side: 0, arms: 2, rest: BOX },
  right: { lane: -LANE, radius: 5.5, side: 1, arms: 3, rest: BOX - LANE - 5.5 },
});

/** @param {Turn} turn */
function shapeOf(turn) {
  if (turn === "left") return TURNS.left;
  return turn === "right" ? TURNS.right : TURNS.straight;
}

/**
 * @param {number} arm
 * @param {Turn} turn
 * @returns {Way}
 */
function makeWay(arm, turn) {
  const { radius, side, arms, rest } = shapeOf(turn);
  // A curve ends in the lane for leaving, one lane to the right of the road's middle.
  const curveFrom = BOARD - radius - side * LANE;
  const curveTo = curveFrom + (radius * Math.PI) / 2;
  const out = curveTo + rest;
  return { arm, exit: (arm + arms) % 4, turn, curveFrom, curveTo, out, end: out + BOARD - BOX };
}

/** @type {readonly Turn[]} */
export const ALL_TURNS = Object.freeze(["left", "straight", "right"]);

const WAYS = [0, 1, 2, 3].map((arm) => ALL_TURNS.map((turn) => makeWay(arm, turn)));

/**
 * @param {number} arm
 * @param {Turn} turn
 */
export function wayOf(arm, turn) {
  return /** @type {Way} */ (WAYS.at(arm)?.at(ALL_TURNS.indexOf(turn)));
}

/**
 * The same for a car from the north.
 * @param {Way} way
 * @param {number} at
 * @returns {Point}
 */
function pointFromNorth({ turn, curveFrom, curveTo }, at) {
  const { lane, radius, side } = shapeOf(turn);
  if (at <= curveFrom || radius === 0) return { x: lane, y: at - BOARD };
  const past = at - curveTo;
  if (past >= 0) return { x: lane - side * (radius + past), y: curveFrom - BOARD + radius };
  const part = ((at - curveFrom) / (curveTo - curveFrom)) * (QUARTER.length - 1);
  const index = Math.floor(part);
  const from = /** @type {{ cos: number, sin: number }} */ (QUARTER.at(index));
  const to = QUARTER.at(index + 1) ?? from;
  const cos = from.cos + (to.cos - from.cos) * (part - index);
  const sin = from.sin + (to.sin - from.sin) * (part - index);
  return { x: lane - side * radius * (1 - cos), y: curveFrom - BOARD + radius * sin };
}

/**
 * The point that's `at` meters along a way. It may lie before the board's edge, or after the other one.
 * @param {Way} way
 * @param {number} at
 */
export function pointOn(way, at) {
  return turned(pointFromNorth(way, at), way.arm);
}

/**
 * Where something is and which way it faces. `dx` and `dy` make an arrow that's 1 long.
 * @typedef {{ x: number, y: number, dx: number, dy: number }} Pose
 */

/**
 * The pose of a vehicle whose front is `at` meters along a way. Its front and rear axles are both on it.
 * @param {Way} way
 * @param {number} at
 * @param {number} length
 * @returns {Pose}
 */
export function poseOn(way, at, length) {
  const front = pointOn(way, at - 0.2 * length);
  const rear = pointOn(way, at - 0.8 * length);
  const x = front.x - rear.x;
  const y = front.y - rear.y;
  const between = Math.sqrt(x * x + y * y);
  return {
    x: (front.x + rear.x) / 2,
    y: (front.y + rear.y) / 2,
    dx: x / between,
    dy: y / between,
  };
}
