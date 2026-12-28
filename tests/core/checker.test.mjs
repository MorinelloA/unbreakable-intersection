import { describe, expect, it } from "vitest";
import { conflict, keyOf, watch } from "../../site/core/checker.mjs";

const RED = 0;
const YELLOW = 1;
const GREEN = 2;

/**
 * What `lamps` gives when these lights show this color and the rest are red.
 * @param {number} color
 * @param {number[]} lights
 */
const show = (color, ...lights) => lights.reduce((lamps, light) => lamps + color * 4 ** light, 0);

/**
 * @param {number} count
 * @param {number} lamps
 */
const times = (count, lamps) => Array.from({ length: count }, () => lamps);

/**
 * The first broken rule in a list of ticks, and the tick it was broken on.
 * @param {number[]} ticks
 */
function judge(ticks) {
  /** @type {import("../../site/core/checker.mjs").History | null} */
  let history = null;
  for (const [index, lamps] of ticks.entries()) {
    const { after, broken } = watch(history, lamps);
    if (broken) return `${index + 1}: ${broken}`;
    history = after;
  }
  return "fine";
}

const RESTART = times(10, RED);
const N_S_STRAIGHT = [0, 6];
const E_W_STRAIGHT = [3, 9];
const CROSSWALKS = [2, 5, 8, 11];

/** @param {number[]} lights */
const carTurn = (lights, green = 4, yellow = 3, red = 2) => [
  ...times(green, show(GREEN, ...lights)),
  ...times(yellow, show(YELLOW, ...lights)),
  ...times(red, RED),
];

describe("conflicts", () => {
  it("are 52 of the 66 pairs, the same both ways round", () => {
    const lights = Array.from({ length: 12 }, (_, light) => light);
    const pairs = lights.flatMap((low) =>
      lights.filter((high) => high > low).map((high) => ({ low, high })),
    );
    expect(pairs).toHaveLength(66);
    expect(pairs.filter(({ low, high }) => conflict(low, high))).toHaveLength(52);
    expect(pairs.filter(({ low, high }) => conflict(high, low))).toHaveLength(52);
  });

  it.each([
    [0, 1, false, "North straight and North left"],
    [0, 6, false, "North straight and South straight"],
    [1, 7, false, "North left and South left"],
    [2, 5, false, "two crosswalks"],
    [0, 7, true, "North straight and South left"],
    [0, 3, true, "North straight and East straight"],
    [1, 9, true, "North left and West straight"],
    [0, 2, true, "North straight and its own crosswalk"],
    [4, 8, true, "East left and the South crosswalk"],
  ])("%i and %i: %s, %s", (a, b, expected) => {
    expect(conflict(a, b)).toBe(expected);
  });
});

describe("a run that keeps the rules", () => {
  it("passes for cars, walkers and a siren's arm", () => {
    const walk = [
      ...times(5, show(GREEN, ...CROSSWALKS)),
      ...times(8, show(YELLOW, ...CROSSWALKS)),
      ...times(2, RED),
    ];
    const run = [
      ...RESTART,
      ...carTurn(N_S_STRAIGHT),
      ...walk,
      ...carTurn([3, 4]),
      ...carTurn([9]),
    ];
    expect(judge(run)).toBe("fine");
  });

  it("may stay green or all red for as long as it likes", () => {
    const long = [...RESTART, ...times(500, RED), ...carTurn(N_S_STRAIGHT, 900), ...times(90, RED)];
    expect(judge([...long, ...carTurn(E_W_STRAIGHT)])).toBe("fine");
  });
});

describe("a run that breaks a rule", () => {
  it.each([
    [
      "conflicting greens",
      [...RESTART, show(GREEN, 0, 3)],
      "11: North straight and East straight were on together",
    ],
    [
      "a green beside another light's yellow",
      [...RESTART, show(GREEN, 0), show(YELLOW, 0) + show(GREEN, 5)],
      "12: North straight and East crosswalk were on together",
    ],
    [
      "no yellow",
      [...RESTART, ...carTurn(N_S_STRAIGHT, 4, 0)],
      "15: North straight went from green to red with no yellow",
    ],
    [
      "a short yellow",
      [...RESTART, ...carTurn(N_S_STRAIGHT, 4, 2)],
      "17: North straight was yellow for 2 of its 3 ticks",
    ],
    [
      "a long yellow",
      [...RESTART, ...carTurn(N_S_STRAIGHT, 4, 4)],
      "18: North straight stayed yellow for more than 3 ticks",
    ],
    [
      "a short countdown",
      [...RESTART, show(GREEN, 2), ...times(7, show(YELLOW, 2)), RED],
      "19: North crosswalk was yellow for 7 of its 8 ticks",
    ],
    [
      "one light's yellow cut short while another's goes on",
      [...RESTART, show(GREEN, 0, 6), show(YELLOW, 0, 6), show(YELLOW, 6)],
      "13: North straight was yellow for 1 of its 3 ticks",
    ],
    [
      "yellow back to green",
      [...RESTART, show(GREEN, 0), show(YELLOW, 0), show(GREEN, 0)],
      "13: North straight was yellow for 1 of its 3 ticks",
    ],
    [
      "yellow out of nowhere",
      [...RESTART, show(YELLOW, 0)],
      "11: North straight went from red to yellow",
    ],
    [
      "one tick of all red",
      [...RESTART, ...carTurn(N_S_STRAIGHT, 4, 3, 1), show(GREEN, 3)],
      "19: East straight turned green without 2 ticks of red on North straight",
    ],
    [
      "a green in the restart's tenth tick",
      [...times(9, RED), show(GREEN, 0)],
      "10: North straight came on before the restart's 10 ticks of all red were over",
    ],
    [
      "a green on the very first tick",
      [show(GREEN, 2)],
      "1: North crosswalk came on before the restart's 10 ticks of all red were over",
    ],
    [
      "a color that doesn't exist",
      [...RESTART, show(3, 4)],
      "11: East left arrow showed no color at all",
    ],
    ["a light that doesn't exist", [...RESTART, 2 ** 24], "11: a light that doesn't exist was on"],
  ])("%s", (_, ticks, expected) => {
    expect(judge(ticks)).toBe(expected);
  });
});

describe("what a checker remembers", () => {
  it("is the same for two histories that no rule can tell apart", () => {
    const after = (/** @type {number[]} */ ticks) => {
      /** @type {import("../../site/core/checker.mjs").History | null} */
      let history = null;
      for (const lamps of ticks) history = watch(history, lamps).after;
      return history ? keyOf(history) : "";
    };
    const short = [...RESTART, ...carTurn(N_S_STRAIGHT, 1)];
    const long = [...RESTART, ...carTurn(E_W_STRAIGHT, 30, 3, 40)];
    expect(after(short)).toBe(after(long));
    expect(after(short)).not.toBe(after(short.slice(0, -1)));
  });
});
