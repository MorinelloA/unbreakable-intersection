// The toy cars, seen from above: bright bodies with dark outlines. Ahead is to the right.
import { COLORS, TOYS, pick } from "./colors.mjs";
import { OUTLINE, at, box, disc, shape } from "./pen.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */
/** @typedef {import("./pen.mjs").Pose} Pose */
/** @typedef {import("./stamps.mjs").Stamps} Stamps */
/** @typedef {import("../../core/sim/traffic.mjs").Vehicle} Vehicle */

/**
 * Which of a siren's two lamps are lit.
 * @typedef {{ left: boolean, right: boolean }} Beacon
 */

/**
 * A see-through white, or black, that lightens or darkens whatever color a toy has.
 * @param {number} strength
 */
const light = (strength) => `rgb(255 255 255 / ${strength})`;
/** @param {number} strength */
const dark = (strength) => `rgb(11 11 14 / ${strength})`;

/**
 * @param {Pen} pen
 * @param {{ length: number, width: number }} size
 * @param {string} color
 */
function body(pen, { length, width }, color) {
  const radius = 0.32 * width;
  box(pen, { length: length - OUTLINE, width: width - OUTLINE, radius }, color, OUTLINE);
  for (const side of [-1, 1]) {
    const y = side * (width / 2 - 0.5);
    box(pen, { x: length / 2 - 0.42, y, length: 0.34, width: 0.5, radius: 0.14 }, COLORS.lamp);
  }
}

/**
 * A cabin: glass all around, and a roof in the car's own color.
 * @param {Pen} pen
 * @param {{ from: number, to: number, width: number }} cabin
 * @param {string} color
 */
function cabin(pen, { from, to, width }, color) {
  const x = (from + to) / 2;
  const length = to - from;
  box(pen, { x, length, width, radius: 0.42 }, COLORS.glass);
  const roof = { x: x - 0.12, length: length - 1, width: width - 0.3, radius: 0.3 };
  box(pen, roof, color);
  box(pen, roof, light(0.28));
}

/** @type {Record<string, (pen: Pen, color: string) => void>} */
const CARS = {
  mini(pen, color) {
    cabin(pen, { from: -1.35, to: 0.85, width: 1.6 }, color);
    for (const y of [-0.27, 0.27]) {
      box(pen, { x: 1.2, y, length: 0.62, width: 0.24, radius: 0.05 }, light(0.85));
      box(pen, { x: -0.35, y, length: 1.1, width: 0.24, radius: 0.05 }, light(0.85));
    }
  },
  sedan(pen, color) {
    cabin(pen, { from: -1.5, to: 0.9, width: 1.62 }, color);
    box(pen, { x: 1.35, length: 0.12, width: 1.1, radius: 0.06 }, dark(0.35));
  },
  pickup(pen, color) {
    cabin(pen, { from: -0.35, to: 1.35, width: 1.7 }, color);
    box(pen, { x: -1.4, length: 1.75, width: 1.5, radius: 0.2 }, dark(0.55));
    for (const y of [-0.4, 0, 0.4]) {
      box(pen, { x: -1.4, y, length: 1.5, width: 0.1, radius: 0.05 }, light(0.3));
    }
  },
  van(pen, color) {
    cabin(pen, { from: 0.5, to: 1.75, width: 1.85 }, color);
    box(pen, { x: -0.6, length: 3, width: 1.85, radius: 0.3 }, light(0.28));
    for (const x of [-1.5, -0.6, 0.3]) {
      box(pen, { x, length: 0.12, width: 1.45, radius: 0.06 }, dark(0.3));
    }
  },
};

/**
 * @param {Pen} pen
 * @param {number} x
 * @param {Beacon} beacon
 */
function beacons(pen, x, { left, right }) {
  box(pen, { x, length: 0.74, width: 1.7, radius: 0.2 }, COLORS.outline);
  box(
    pen,
    { x, y: -0.4, length: 0.5, width: 0.66, radius: 0.14 },
    left ? COLORS.beaconBlue : dark(1),
  );
  box(
    pen,
    { x, y: 0.4, length: 0.5, width: 0.66, radius: 0.14 },
    right ? COLORS.beaconRed : dark(1),
  );
  // A flash of white in the lit one, so it shows without color too.
  if (left) disc(pen, { x, y: -0.4, radius: 0.15 }, light(0.95));
  if (right) disc(pen, { x, y: 0.4, radius: 0.15 }, light(0.95));
}

/** @type {Record<string, (pen: Pen, beacon: Beacon) => void>} */
const SIRENS = {
  police(pen, beacon) {
    body(pen, { length: 4.7, width: 2.1 }, "#2f3a63");
    box(pen, { x: -0.3, length: 2.5, width: 2.1 - OUTLINE, radius: 0.2 }, COLORS.paint);
    cabin(pen, { from: -1.55, to: 0.95, width: 1.62 }, COLORS.paint);
    beacons(pen, -0.4, beacon);
  },
  ambulance(pen, beacon) {
    body(pen, { length: 5.6, width: 2.3 }, COLORS.paint);
    cabin(pen, { from: 0.85, to: 2.05, width: 1.8 }, COLORS.paint);
    for (const side of [-1, 1]) {
      box(pen, { x: -0.95, y: 0.78 * side, length: 3.2, width: 0.32, radius: 0.1 }, "#e63946");
    }
    beacons(pen, 0.35, beacon);
  },
  fire(pen, beacon) {
    body(pen, { length: 7.2, width: 2.4 }, "#e63946");
    cabin(pen, { from: 1.75, to: 3, width: 1.95 }, "#e63946");
    box(pen, { x: -1, length: 4.4, width: 1.1, radius: 0.2 }, dark(0.35));
    for (const y of [-0.42, 0.42]) {
      box(pen, { x: -1, y, length: 4.4, width: 0.2, radius: 0.08 }, COLORS.paint);
    }
    for (let x = -2.9; x < 1; x += 0.62) {
      box(pen, { x, length: 0.18, width: 0.8, radius: 0.05 }, COLORS.paint);
    }
    beacons(pen, 1.45, beacon);
  },
};

/**
 * Its shadow, which falls the same way whichever way it faces. All shadows go under all vehicles.
 * @param {Pen} pen
 * @param {Pose} pose
 * @param {{ length: number, width: number }} size
 */
export function drawShadow(pen, pose, { length, width }) {
  at(pen, { ...pose, x: pose.x + 0.28, y: pose.y + 0.5 }, () =>
    box(pen, { length, width, radius: 0.32 * width }, dark(0.38)),
  );
}

/**
 * @param {Pen} pen
 * @param {Pose} pose
 * @param {Vehicle} vehicle
 * @param {Beacon} beacon
 * @param {Stamps} stamps
 */
export function drawVehicle(pen, pose, { model, look, hasSiren }, beacon, stamps) {
  const color = pick(TOYS, look);
  const paint = hasSiren ? `${beacon.left} ${beacon.right}` : color;
  // The outline lies on the edge, so half of it sticks out.
  const size = { length: model.length + 2 * OUTLINE, width: model.width + 2 * OUTLINE };
  at(pen, pose, () => {
    stamps.stamp(pen, `${model.name} ${paint}`, size, (blank) => {
      if (hasSiren) {
        SIRENS[model.name]?.(blank, beacon);
      } else {
        body(blank, model, color);
        CARS[model.name]?.(blank, color);
      }
    });
  });
}

/**
 * The star of a cartoon bump, with its points out to `radius`.
 * @param {Pen} pen
 * @param {number} radius
 * @param {string} color
 * @param {number} outline
 */
export function star(pen, radius, color, outline) {
  const points = Array.from({ length: 20 }, (_, index) => {
    const angle = (index * Math.PI) / 10;
    // Every other point lies further in, and the outer ones aren't all as long.
    const reach = index % 2 === 1 ? 0.56 : 0.86 + 0.14 * ((index / 2) % 2);
    return /** @type {const} */ ([
      radius * reach * Math.cos(angle),
      radius * reach * Math.sin(angle),
    ]);
  });
  shape(pen, points, color, outline);
}
