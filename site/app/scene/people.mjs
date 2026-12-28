// Everyone on foot: wooden peg people, seen from above.
import { WALKING_SPEED, poseOfWalker } from "../../core/sim/people.mjs";
import { TOYS, pick } from "./colors.mjs";
import { at, disc } from "./pen.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */
/** @typedef {import("../../core/sim/people.mjs").Walker} Walker */
/** @typedef {import("./stamps.mjs").Stamps} Stamps */

const HEADS = Object.freeze(["#f6d7b0", "#e0ac7a", "#b97a4b", "#7c4a2d"]);
const RADIUS = 0.72;
/** Room for the shadow and the outline too. */
const SIZE = Object.freeze({ length: 2.4, width: 2.4 });

/**
 * @param {Pen} pen
 * @param {Walker} walker
 * @param {number} later How many seconds after the last step to draw them.
 * @param {Stamps} stamps
 */
export function drawWalker(pen, walker, later, stamps) {
  const { along, isWalking, look } = walker;
  const pose = poseOfWalker(walker, along - (isWalking ? WALKING_SPEED * later : 0));
  const [coat, head] = [pick(TOYS, look), pick(HEADS, (look * 7) % 1)];
  at(pen, pose, () => {
    stamps.stamp(pen, `${coat} ${head}`, SIZE, (blank) => {
      disc(blank, { x: 0.12, y: 0.3, radius: RADIUS }, "rgb(11 11 14 / 0.35)");
      disc(blank, { radius: RADIUS }, coat, 0.16);
      disc(blank, { x: 0.08, radius: 0.42 }, head, 0.1);
    });
  });
}
