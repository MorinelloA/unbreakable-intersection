/**
 * Unit tests for the traffic signal controller, grouped by the rules in docs/rules.md. They use only
 * `start`, `step` and `lamps`, so they run on any build of it.
 */

import { describe, expect, test } from "vitest";

/**
 * One build of the controller. Its state words are private to it, so tests only hand them back.
 * @typedef {object} Controller
 * @property {() => number} start
 * @property {(state: number, input: number) => number} step
 * @property {(state: number) => number} lamps
 */

/**
 * @typedef {object} Stage
 * @property {string} name
 * @property {number} input The bit that asks for it.
 * @property {string} go Its lights in Go.
 * @property {string} clearing Its lights in Clearing.
 * @property {number} goTicks Its shortest Go with no siren on.
 * @property {number} clearingTicks
 */

/**
 * For this many ticks, this input comes in while these lights show.
 * @typedef {[ticks: number, input: number, lights: string]} Row
 */

const NOTHING = 0;
const CAR_NS_LEFT = 1 << 0;
const CAR_NS_STRAIGHT = 1 << 1;
const CAR_EW_LEFT = 1 << 2;
const CAR_EW_STRAIGHT = 1 << 3;
const BUTTON = 1 << 4;
const SIREN_N = 1 << 5;
const SIREN_E = 1 << 6;
const SIREN_S = 1 << 7;
const SIREN_W = 1 << 8;
const UNUSED_BITS = 0xfffffe00;
const ALL_REQUESTS = CAR_NS_LEFT | CAR_NS_STRAIGHT | CAR_EW_LEFT | CAR_EW_STRAIGHT | BUTTON;
const ALL_SIRENS = SIREN_N | SIREN_E | SIREN_S | SIREN_W;

/** Not a valid state in any build. */
const INVALID = 4294967295;

/** Long enough for a tick counter of up to ten bits to wrap round to its start. */
const LONG_TIME = 1024;

/** In the order of their bits in `lamps`. */
const LIGHTS = ["N", "E", "S", "W"].flatMap((arm) => [
  `${arm} straight`,
  `${arm} left`,
  `${arm} crosswalk`,
]);
const CAR_LIGHT = ["red", "yellow", "green", "unknown"];
const CROSSWALK = ["don't walk", "countdown", "WALK", "unknown"];
const ALL_RED = "all red";

/**
 * Names the lights that are on, such as "N left green, S left green".
 * @param {number} lamps
 */
function lightsOn(lamps) {
  const on = LIGHTS.flatMap((light, index) => {
    const value = (lamps >>> (2 * index)) & 3;
    const names = light.endsWith("crosswalk") ? CROSSWALK : CAR_LIGHT;
    return value === 0 ? [] : [`${light} ${names.at(value)}`];
  });
  return on.length === 0 ? ALL_RED : on.join(", ");
}

/**
 * @param {string} name
 * @param {number} input
 * @param {string[]} lights
 * @returns {Stage}
 */
function carStage(name, input, lights) {
  return {
    name,
    input,
    go: lights.map((light) => `${light} green`).join(", "),
    clearing: lights.map((light) => `${light} yellow`).join(", "),
    goTicks: 4,
    clearingTicks: 3,
  };
}

const NS_LEFT = carStage("N/S left", CAR_NS_LEFT, ["N left", "S left"]);
const NS_STRAIGHT = carStage("N/S straight", CAR_NS_STRAIGHT, ["N straight", "S straight"]);
const EW_LEFT = carStage("E/W left", CAR_EW_LEFT, ["E left", "W left"]);
const EW_STRAIGHT = carStage("E/W straight", CAR_EW_STRAIGHT, ["E straight", "W straight"]);
/** @type {Stage} */
const WALK = {
  name: "Walk",
  input: BUTTON,
  go: "N crosswalk WALK, E crosswalk WALK, S crosswalk WALK, W crosswalk WALK",
  clearing:
    "N crosswalk countdown, E crosswalk countdown, S crosswalk countdown, W crosswalk countdown",
  goTicks: 5,
  clearingTicks: 8,
};
const N_ARM = carStage("N's siren stage", SIREN_N, ["N straight", "N left"]);
const E_ARM = carStage("E's siren stage", SIREN_E, ["E straight", "E left"]);
const S_ARM = carStage("S's siren stage", SIREN_S, ["S straight", "S left"]);
const W_ARM = carStage("W's siren stage", SIREN_W, ["W straight", "W left"]);

const CAR_STAGES = [NS_LEFT, NS_STRAIGHT, EW_LEFT, EW_STRAIGHT];
const QUEUE = [...CAR_STAGES, WALK];
const SIREN_STAGES = [N_ARM, E_ARM, S_ARM, W_ARM];
const STAGES = [...QUEUE, ...SIREN_STAGES];

/**
 * A stage's whole turn, with the same input on every tick of it.
 * @param {Stage} stage
 * @param {number} goTicks
 * @param {number} input
 * @returns {Row[]}
 */
function turn(stage, goTicks, input) {
  return [
    [goTicks, input, stage.go],
    [stage.clearingTicks, input, stage.clearing],
    [2, input, ALL_RED],
  ];
}

/**
 * Runs one build tick by tick.
 * @param {Controller} controller
 */
function drive(controller) {
  const start = () => controller.start();

  /**
   * Checks the lights on every tick from `state`, and returns the state after the last row.
   * @param {number} state
   * @param {Row[]} rows
   */
  const expectLights = (state, rows) => {
    /** @type {string[]} */
    const actual = [];
    /** @type {string[]} */
    const expected = [];
    let current = state;
    for (const [ticks, input, lights] of rows) {
      for (let i = 0; i < ticks; i += 1) {
        const tick = `tick ${actual.length + 1}`;
        actual.push(`${tick}: ${lightsOn(controller.lamps(current))}`);
        expected.push(`${tick}: ${lights}`);
        // `step` takes unsigned words, and `|` makes one negative if its top bit is set.
        current = controller.step(current, input >>> 0);
      }
    }
    expect(actual).toEqual(expected);
    return current;
  };

  /**
   * Goes through restart to the first tick of a stage's Go, with nothing else waiting.
   * @param {Stage} stage
   */
  const atGo = (stage) => expectLights(start(), [[10, stage.input, ALL_RED]]);

  /**
   * Counts the ticks from `state` until these lights show, and gives up at 200.
   * @param {number} state
   * @param {number} input
   * @param {string} lights
   */
  const ticksUntil = (state, input, lights) => {
    let current = state;
    for (let ticks = 0; ticks < 200; ticks += 1) {
      if (lightsOn(controller.lamps(current)) === lights) return ticks;
      current = controller.step(current, input);
    }
    return Infinity;
  };

  return { start, expectLights, atGo, ticksUntil };
}

/** @typedef {ReturnType<typeof drive>} Driver */

/** @param {Driver} driver */
function stageTests({ expectLights, atGo }) {
  describe("stages", () => {
    test.each(STAGES)("$name goes through Go, Clearing and All red", (stage) => {
      expectLights(atGo(stage), turn(stage, stage.goTicks, BUTTON));
    });

    test.each(STAGES)("nothing shortens Clearing or All red after $name", (stage) => {
      expectLights(atGo(stage), [
        [stage.goTicks, BUTTON, stage.go],
        [stage.clearingTicks, ALL_REQUESTS | ALL_SIRENS, stage.clearing],
        [2, ALL_REQUESTS | ALL_SIRENS, ALL_RED],
        [1, NOTHING, N_ARM.go],
      ]);
    });

    test("All red lasts until something waits", () => {
      expectLights(atGo(WALK), [
        [5, NOTHING, WALK.go],
        [8, NOTHING, WALK.clearing],
        [LONG_TIME, NOTHING, ALL_RED],
        [1, SIREN_E, ALL_RED],
        [1, NOTHING, E_ARM.go],
      ]);
    });
  });
}

/** @param {Driver} driver */
function restartTests({ start, expectLights }) {
  describe("restart", () => {
    test.each(QUEUE)("lasts 10 ticks, even with $name waiting from the first", (stage) => {
      expectLights(start(), [
        [1, stage.input, ALL_RED],
        [9, NOTHING, ALL_RED],
        [1, NOTHING, stage.go],
      ]);
    });

    test.each([9, 10, LONG_TIME])("serves a request at once after %i quiet ticks", (quiet) => {
      expectLights(start(), [
        [quiet, NOTHING, ALL_RED],
        [1, BUTTON, ALL_RED],
        [1, NOTHING, WALK.go],
      ]);
    });

    test("lasts 10 ticks with a siren on, which then goes before any request", () => {
      expectLights(start(), [
        [10, ALL_REQUESTS | SIREN_W, ALL_RED],
        [1, NOTHING, W_ARM.go],
      ]);
    });

    test("forgets a siren that stops before the tenth tick", () => {
      expectLights(start(), [
        [9, SIREN_N, ALL_RED],
        [2, NOTHING, ALL_RED],
      ]);
    });
  });
}

/** @param {Driver} driver */
function anyInputTests({ start, expectLights, atGo }) {
  describe("any state and input", () => {
    test("an invalid state shows all red and becomes start", () => {
      for (const input of [NOTHING, ALL_REQUESTS | ALL_SIRENS | UNUSED_BITS]) {
        expect(expectLights(INVALID, [[1, input, ALL_RED]])).toBe(start());
      }
    });

    test("an invalid state leads to 10 ticks of all red", () => {
      expectLights(INVALID, [
        [1, ALL_REQUESTS, ALL_RED],
        [9, NOTHING, ALL_RED],
        [1, BUTTON, ALL_RED],
        [1, NOTHING, WALK.go],
      ]);
    });

    test("input bits above the sirens are ignored", () => {
      expectLights(start(), [
        [20, UNUSED_BITS, ALL_RED],
        [1, UNUSED_BITS | BUTTON, ALL_RED],
        ...turn(WALK, 5, UNUSED_BITS),
        [1, NOTHING, ALL_RED],
      ]);
    });

    test("nothing is kept between calls but the state", () => {
      const cars = atGo(NS_LEFT);
      const walkers = atGo(WALK);
      expectLights(cars, [[20, NOTHING, NS_LEFT.go]]);
      expectLights(walkers, turn(WALK, 5, NOTHING));
      expectLights(cars, turn(NS_LEFT, 4, BUTTON));
    });
  });
}

/** @param {Driver} driver */
function carStageTests({ expectLights, atGo }) {
  describe("a car stage in Go", () => {
    test.each(CAR_STAGES)("$name leaves after 4 ticks if its sensor is empty", (stage) => {
      expectLights(atGo(stage), [
        [4, ALL_REQUESTS & ~stage.input, stage.go],
        [1, NOTHING, stage.clearing],
      ]);
    });

    test.each(CAR_STAGES)("$name leaves after 12 ticks if its sensor stays on", (stage) => {
      expectLights(atGo(stage), [
        [12, stage.input | BUTTON, stage.go],
        [1, NOTHING, stage.clearing],
      ]);
    });

    test("leaves between 4 and 12 ticks as soon as its sensor is empty", () => {
      expectLights(atGo(NS_STRAIGHT), [
        [3, BUTTON, NS_STRAIGHT.go],
        [4, CAR_NS_STRAIGHT, NS_STRAIGHT.go],
        [1, NOTHING, NS_STRAIGHT.go],
        [1, NOTHING, NS_STRAIGHT.clearing],
      ]);
    });

    test.each(CAR_STAGES)("$name stays green while nothing else waits", (stage) => {
      for (const sensor of [NOTHING, stage.input]) {
        expectLights(atGo(stage), [
          [LONG_TIME, sensor, stage.go],
          [1, sensor | BUTTON, stage.go],
          [1, NOTHING, stage.clearing],
        ]);
      }
    });
  });
}

/** @param {Driver} driver */
function requestTests({ expectLights, atGo }) {
  describe("a request", () => {
    test.each(STAGES)("is remembered from the first tick of $name", (stage) => {
      for (const other of QUEUE.filter((each) => each !== stage)) {
        expectLights(atGo(stage), [
          [1, other.input, stage.go],
          [stage.goTicks - 1, NOTHING, stage.go],
          [stage.clearingTicks, NOTHING, stage.clearing],
          [2, NOTHING, ALL_RED],
          [1, NOTHING, other.go],
        ]);
      }
    });

    test("is remembered from any later tick of a turn", () => {
      expectLights(atGo(NS_LEFT), [
        [3, NOTHING, NS_LEFT.go],
        [1, CAR_NS_STRAIGHT, NS_LEFT.go],
        [1, CAR_EW_LEFT, NS_LEFT.clearing],
        [1, CAR_EW_STRAIGHT, NS_LEFT.clearing],
        [1, BUTTON, NS_LEFT.clearing],
        [1, CAR_NS_LEFT, ALL_RED],
        [1, NOTHING, ALL_RED],
        ...turn(NS_STRAIGHT, 4, NOTHING),
        ...turn(EW_LEFT, 4, NOTHING),
        ...turn(EW_STRAIGHT, 4, NOTHING),
        ...turn(WALK, 5, NOTHING),
        [1, NOTHING, NS_LEFT.go],
      ]);
    });

    test.each(CAR_STAGES)("for $name is ignored during its own Go", (stage) => {
      expectLights(atGo(stage), [
        [12, stage.input | BUTTON, stage.go],
        [3, NOTHING, stage.clearing],
        [2, NOTHING, ALL_RED],
        ...turn(WALK, 5, NOTHING),
        [1, NOTHING, ALL_RED],
      ]);
    });

    test.each(CAR_STAGES)("for $name counts again from its first yellow tick", (stage) => {
      expectLights(atGo(stage), [
        [12, stage.input | BUTTON, stage.go],
        [1, stage.input, stage.clearing],
        [2, NOTHING, stage.clearing],
        [2, NOTHING, ALL_RED],
        ...turn(WALK, 5, NOTHING),
        [1, NOTHING, stage.go],
      ]);
    });

    test("for Walk is ignored while WALK shows", () => {
      expectLights(atGo(WALK), [
        [5, BUTTON, WALK.go],
        [8, NOTHING, WALK.clearing],
        [3, NOTHING, ALL_RED],
      ]);
    });

    test("for Walk counts again from the first countdown tick", () => {
      expectLights(atGo(WALK), [
        [5, NOTHING, WALK.go],
        [1, BUTTON, WALK.clearing],
        [7, NOTHING, WALK.clearing],
        [2, NOTHING, ALL_RED],
        [1, NOTHING, WALK.go],
      ]);
    });
  });
}

/** @param {Driver} driver */
function orderTests({ start, expectLights, atGo }) {
  describe("the order", () => {
    test("gives everyone who asks together one turn each, N/S left first", () => {
      expectLights(start(), [
        [9, NOTHING, ALL_RED],
        [1, ALL_REQUESTS, ALL_RED],
        ...turn(NS_LEFT, 4, NOTHING),
        ...turn(NS_STRAIGHT, 4, NOTHING),
        ...turn(EW_LEFT, 4, NOTHING),
        ...turn(EW_STRAIGHT, 4, NOTHING),
        ...turn(WALK, 5, NOTHING),
        [1, NOTHING, ALL_RED],
      ]);
    });

    test("goes round again while everyone keeps asking", () => {
      expectLights(start(), [
        [10, ALL_REQUESTS, ALL_RED],
        ...turn(NS_LEFT, 12, ALL_REQUESTS),
        ...turn(NS_STRAIGHT, 12, ALL_REQUESTS),
        ...turn(EW_LEFT, 12, ALL_REQUESTS),
        ...turn(EW_STRAIGHT, 12, ALL_REQUESTS),
        ...turn(WALK, 5, ALL_REQUESTS),
        [1, ALL_REQUESTS, NS_LEFT.go],
      ]);
    });

    test("continues from the last one served, past any not waiting", () => {
      expectLights(atGo(NS_STRAIGHT), [
        ...turn(NS_STRAIGHT, 4, CAR_NS_LEFT | CAR_EW_STRAIGHT),
        ...turn(EW_STRAIGHT, 4, NOTHING),
        [1, NOTHING, NS_LEFT.go],
      ]);
    });

    test("counts a request that arrives on the deciding tick", () => {
      expectLights(atGo(NS_LEFT), [
        [4, CAR_EW_STRAIGHT, NS_LEFT.go],
        [3, NOTHING, NS_LEFT.clearing],
        [1, NOTHING, ALL_RED],
        [1, CAR_NS_STRAIGHT, ALL_RED],
        ...turn(NS_STRAIGHT, 4, NOTHING),
        [1, NOTHING, EW_STRAIGHT.go],
      ]);
    });

    test("keeps its place through siren stages and a quiet spell", () => {
      expectLights(atGo(NS_LEFT), [
        ...turn(NS_LEFT, 1, SIREN_E),
        ...turn(E_ARM, 1, SIREN_S),
        ...turn(S_ARM, 4, NOTHING),
        [1, ALL_REQUESTS, ALL_RED],
        [1, NOTHING, NS_STRAIGHT.go],
      ]);
    });
  });
}

/**
 * The sirens each stage holds for, and those that end its Go.
 * @type {{ stage: Stage, holds: Stage[], ends: Stage[] }[]}
 */
const SIRENS_IN_GO = [
  { stage: NS_LEFT, holds: [], ends: [N_ARM, E_ARM, S_ARM, W_ARM] },
  { stage: NS_STRAIGHT, holds: [N_ARM, S_ARM], ends: [E_ARM, W_ARM] },
  { stage: EW_LEFT, holds: [], ends: [N_ARM, E_ARM, S_ARM, W_ARM] },
  { stage: EW_STRAIGHT, holds: [E_ARM, W_ARM], ends: [N_ARM, S_ARM] },
  { stage: WALK, holds: [], ends: [N_ARM, E_ARM, S_ARM, W_ARM] },
  { stage: N_ARM, holds: [N_ARM], ends: [E_ARM, S_ARM, W_ARM] },
  { stage: E_ARM, holds: [E_ARM], ends: [N_ARM, S_ARM, W_ARM] },
  { stage: S_ARM, holds: [S_ARM], ends: [N_ARM, E_ARM, W_ARM] },
  { stage: W_ARM, holds: [W_ARM], ends: [N_ARM, E_ARM, S_ARM] },
];

/** @param {Driver} driver */
function sirenInGoTests({ expectLights, atGo }) {
  describe("a siren during Go", () => {
    test.each(SIRENS_IN_GO)("ends $stage.name at once if it gets no straight green", (row) => {
      for (const arm of row.ends) {
        expectLights(atGo(row.stage), [...turn(row.stage, 1, arm.input), [1, NOTHING, arm.go]]);
      }
    });

    const holding = SIRENS_IN_GO.filter(({ holds }) => holds.length > 0);
    test.each(holding)("holds $stage.name while it gets a straight green", ({ stage, holds }) => {
      for (const sirens of [...holds.map((arm) => arm.input), ALL_SIRENS]) {
        expectLights(atGo(stage), [
          [LONG_TIME, sirens | BUTTON, stage.go],
          [1, NOTHING, stage.go],
          [1, NOTHING, stage.clearing],
        ]);
      }
    });

    test("leaves the green on when it stops if nothing waits", () => {
      expectLights(atGo(EW_STRAIGHT), [
        [20, SIREN_W, EW_STRAIGHT.go],
        [20, NOTHING, EW_STRAIGHT.go],
      ]);
    });

    test("doesn't stop the count to 12 ticks", () => {
      expectLights(atGo(NS_STRAIGHT), [
        [11, SIREN_S | CAR_NS_STRAIGHT | BUTTON, NS_STRAIGHT.go],
        [1, CAR_NS_STRAIGHT, NS_STRAIGHT.go],
        [1, NOTHING, NS_STRAIGHT.clearing],
      ]);
    });

    test("is forgotten if it stops before All red ends", () => {
      expectLights(atGo(NS_LEFT), [
        [1, SIREN_N | BUTTON, NS_LEFT.go],
        [3, SIREN_N, NS_LEFT.clearing],
        [1, SIREN_N, ALL_RED],
        [1, NOTHING, ALL_RED],
        [1, NOTHING, WALK.go],
      ]);
    });
  });
}

/** @param {Driver} driver */
function sirenStageTests({ start, expectLights, atGo }) {
  describe("siren stages", () => {
    test("go in the order N, E, S, W", () => {
      expectLights(start(), [
        [10, ALL_SIRENS, ALL_RED],
        ...turn(N_ARM, 1, SIREN_E | SIREN_S | SIREN_W),
        ...turn(E_ARM, 1, SIREN_S | SIREN_W),
        ...turn(S_ARM, 1, SIREN_W),
        [1, NOTHING, W_ARM.go],
      ]);
    });

    test.each(SIREN_STAGES)("$name leaves after 4 ticks, whatever waits", (stage) => {
      expectLights(atGo(stage), turn(stage, 4, NOTHING));
      expectLights(atGo(stage), turn(stage, 4, ALL_REQUESTS));
    });

    test("leave their arm's requests waiting", () => {
      expectLights(start(), [
        [9, NOTHING, ALL_RED],
        [1, SIREN_N | CAR_NS_LEFT | CAR_NS_STRAIGHT, ALL_RED],
        ...turn(N_ARM, 4, NOTHING),
        ...turn(NS_LEFT, 4, NOTHING),
        [1, NOTHING, NS_STRAIGHT.go],
      ]);
    });
  });
}

/** @param {Driver} driver */
function longestWaitTests({ start, expectLights, atGo, ticksUntil }) {
  describe("the longest wait", () => {
    test("for WALK is 77 ticks", () => {
      // Pressed on restart's first tick, with all four car stages to come before it.
      const pressed = expectLights(start(), [[1, ALL_REQUESTS, ALL_RED]]);
      expect(ticksUntil(pressed, ALL_REQUESTS, WALK.go)).toBe(77);
    });

    test("for a car is 75 ticks", () => {
      // It just misses its own green, and then a siren stage goes before all the others.
      const waiting = expectLights(atGo(NS_LEFT), [
        [1, SIREN_E, NS_LEFT.go],
        [3, SIREN_E, NS_LEFT.clearing],
        [1, SIREN_E, ALL_RED],
        [1, SIREN_E | ALL_REQUESTS, ALL_RED],
      ]);
      expect(ticksUntil(waiting, ALL_REQUESTS, NS_LEFT.go)).toBe(75);
    });

    test("for a siren is 11 ticks", () => {
      // The countdown is the longest thing it can have to sit through.
      expect(ticksUntil(atGo(WALK), SIREN_N, N_ARM.go)).toBe(11);
    });
  });
}

/**
 * Registers the tests for one build of the controller.
 * @param {string} name
 * @param {Controller} controller
 */
export function signalTests(name, controller) {
  const driver = drive(controller);
  describe(`${name}`, () => {
    stageTests(driver);
    restartTests(driver);
    anyInputTests(driver);
    carStageTests(driver);
    requestTests(driver);
    orderTests(driver);
    sirenInGoTests(driver);
    sirenStageTests(driver);
    longestWaitTests(driver);
  });
}
