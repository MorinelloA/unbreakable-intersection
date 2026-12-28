// What a crash looks like: a cartoon star, and two toys that bounce off each other and are gone.
import { COLORS } from "./colors.mjs";
import { at } from "./pen.mjs";
import { drawVehicle, star } from "./vehicles.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */
/** @typedef {import("../../core/sim/traffic.mjs").Crash} Crash */
/** @typedef {import("./vehicles.mjs").Beacon} Beacon */
/** @typedef {import("./stamps.mjs").Stamps} Stamps */

/** How long it shows, in seconds. */
export const BUMP_LASTS = 1.5;

/** Goes from 0 to 1, fast at first. @param {number} part */
const easeOut = (part) => 1 - (1 - part) * (1 - part) * (1 - part);

/** @param {number} number */
const clamp = (number) => Math.min(1, Math.max(0, number));

/**
 * @param {Pen} pen
 * @param {Crash} crash
 * @param {number} age In seconds, from 0 to `BUMP_LASTS`.
 * @param {Beacon} beacon
 * @param {Stamps} stamps
 */
export function drawBump(pen, { x, y, vehicles }, age, beacon, stamps) {
  const part = age / BUMP_LASTS;
  const pushed = 1.9 * easeOut(clamp(part * 2));
  const size = 1 - easeOut(clamp((part - 0.62) / 0.38));
  for (const [index, vehicle] of vehicles.entries()) {
    const away = Math.hypot(vehicle.x - x, vehicle.y - y) || 1;
    const spin = (index === 0 ? 0.5 : -0.7) * easeOut(clamp(part * 1.6));
    const pose = {
      x: vehicle.x + (pushed * (vehicle.x - x)) / away,
      y: vehicle.y + (pushed * (vehicle.y - y)) / away,
      dx: size * (vehicle.dx * Math.cos(spin) - vehicle.dy * Math.sin(spin)),
      dy: size * (vehicle.dy * Math.cos(spin) + vehicle.dx * Math.sin(spin)),
    };
    if (size > 0.02) drawVehicle(pen, pose, vehicle, beacon, stamps);
  }
  drawStar(pen, x, y, part);
}

/**
 * The star on top. It pops up, holds, and is gone before the toys are.
 * @param {Pen} pen
 * @param {number} x
 * @param {number} y
 * @param {number} part
 */
function drawStar(pen, x, y, part) {
  const size = easeOut(clamp(part / 0.12)) - easeOut(clamp((part - 0.5) / 0.25));
  if (size <= 0.02) return;
  at(pen, { x, y, dx: 0.98, dy: 0.2 }, () => {
    star(pen, 4.4 * size, "#ff8a1f", 0.3);
    star(pen, 2.9 * size, COLORS.yellow, 0);
    star(pen, 1.4 * size, "#ffffff", 0);
  });
}
