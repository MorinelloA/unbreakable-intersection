// The one home of the lights' order and names, and of the bits that go in. docs/rules.md has the tables.
//
// The checker and the model keep their own copies on purpose. Comparing all three with the proved
// controller catches a mix-up in any of them.

export const ARMS = Object.freeze(["North", "East", "South", "West"]);
export const LIGHT_COUNT = 12;

export const STRAIGHT = 0;
export const LEFT = 1;
export const CROSSWALK = 2;

export const RED = 0;
export const YELLOW = 1;
export const GREEN = 2;

/** How many ticks a crosswalk counts down. */
export const COUNTDOWN = 8;

/**
 * The number of a light.
 * @param {number} arm 0 to 3, in the order of `ARMS`.
 * @param {number} kind `STRAIGHT`, `LEFT` or `CROSSWALK`.
 */
export function lightAt(arm, kind) {
  return 3 * arm + kind;
}

/**
 * The color of one light in what `lamps` gives.
 * @param {number} lamps
 * @param {number} light
 */
export function colorOf(lamps, light) {
  return (lamps >>> (2 * light)) & 3;
}

/** The nine bits of a tick's input, each named after what sets it. */
export const INPUT = Object.freeze({
  northSouthLeft: 1,
  northSouthStraight: 2,
  eastWestLeft: 4,
  eastWestStraight: 8,
  walk: 16,
});

/**
 * The bit that says a siren is on.
 * @param {number} arm
 */
export function sirenBit(arm) {
  return 32 << arm;
}

/**
 * The bit that says a car waits for a light.
 * @param {number} arm
 * @param {number} kind `STRAIGHT` or `LEFT`.
 */
export function carBit(arm, kind) {
  const isNorthSouth = arm % 2 === 0;
  if (kind === LEFT) return isNorthSouth ? INPUT.northSouthLeft : INPUT.eastWestLeft;
  return isNorthSouth ? INPUT.northSouthStraight : INPUT.eastWestStraight;
}
