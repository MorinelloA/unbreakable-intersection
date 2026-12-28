// The signal rules as plain JavaScript, written from docs/rules.md alone.
//
// Only tests use it. It's the yardstick for the controller that's proved: the two are written separately
// and compared on every case. Each rule that a planted bug breaks is a method of its own, so that
// bugs.mjs can replace just that one.

export const NORTH_SOUTH_LEFT = 0;
export const NORTH_SOUTH_STRAIGHT = 1;
export const EAST_WEST_LEFT = 2;
export const EAST_WEST_STRAIGHT = 3;
export const WALK = 4;
export const FIRST_SIREN = 5; // Then one more for each arm: 5 to 8.
export const RESTART = 9;

export const GO = 0;
export const CLEARING = 1;
export const ALL_RED = 2;

/**
 * @typedef {object} State
 * @property {number} stage
 * @property {number} phase `GO`, `CLEARING` or `ALL_RED`.
 * @property {number} ticks How many ticks this phase has shown, this one included. It stops at 12.
 * @property {number} last The last of the five requests to be served.
 * @property {number} waiting One bit for each remembered request.
 */

// How many values each part of a state word has.
const WAITING = 32;
const LAST = 5;
const TICKS = 13;
const PHASES = 3;
const STAGES = 10;
export const WORDS = WAITING * LAST * TICKS * PHASES * STAGES;

/** @param {State} state */
export function pack({ stage, phase, ticks, last, waiting }) {
  return waiting + WAITING * (last + LAST * (ticks + TICKS * (phase + PHASES * stage)));
}

/**
 * @param {number} word Less than `WORDS`.
 * @returns {State}
 */
export function unpack(word) {
  let rest = word;
  /** @param {number} size */
  const take = (size) => {
    const part = rest % size;
    rest = (rest - part) / size;
    return part;
  };
  return {
    waiting: take(WAITING),
    last: take(LAST),
    ticks: take(TICKS),
    phase: take(PHASES),
    stage: take(STAGES),
  };
}

/**
 * Whether a bit is set.
 * @param {number} bits
 * @param {number} index
 */
const has = (bits, index) => Math.floor(bits / 2 ** index) % 2 === 1;

/** @param {number} stage */
const isSiren = (stage) => stage >= FIRST_SIREN && stage < RESTART;

export class Controller {
  start() {
    return pack({ stage: RESTART, phase: ALL_RED, ticks: 1, last: WALK, waiting: 0 });
  }

  /**
   * @param {number} word
   * @param {number} input
   */
  step(word, input) {
    if (!this.isValid(word)) return this.start();
    return pack(this.next(unpack(word), input % 32, Math.floor(input / 32) % 16));
  }

  /** @param {number} word */
  lamps(word) {
    if (!this.isValid(word)) return 0;
    const { stage, phase } = unpack(word);
    if (phase === ALL_RED) return 0;
    const color = phase === GO ? 2 : 1;
    return this.lights(stage).reduce((lamps, light) => lamps + color * 4 ** light, 0);
  }

  /**
   * The lights that a stage turns on: straight is 3 × arm, left is one more, the crosswalk two more.
   * @param {number} stage
   */
  lights(stage) {
    if (stage === NORTH_SOUTH_LEFT) return [1, 7];
    if (stage === NORTH_SOUTH_STRAIGHT) return [0, 6];
    if (stage === EAST_WEST_LEFT) return [4, 10];
    if (stage === EAST_WEST_STRAIGHT) return [3, 9];
    if (stage === WALK) return [2, 5, 8, 11];
    const arm = stage - FIRST_SIREN;
    return [3 * arm, 3 * arm + 1];
  }

  /**
   * How long the yellow or the countdown lasts.
   * @param {number} stage
   * @param {number} _sirens
   * @returns {number}
   */
  clearingTicks(stage, _sirens) {
    return stage === WALK ? 8 : 3;
  }

  /** @returns {number} */
  allRedTicks() {
    return 2;
  }

  /** @returns {number} */
  restartTicks() {
    return 10;
  }

  /**
   * @param {State} state
   * @param {number} asked The requests that arrive on this tick.
   * @param {number} sirens One bit for each arm whose siren is on.
   * @returns {State}
   */
  next(state, asked, sirens) {
    const { stage, phase, ticks } = state;
    const waiting = remember(state, asked);
    if (phase === GO) {
      if (this.leavesGo(state, asked, sirens)) return this.afterGo({ ...state, waiting }, sirens);
      return { ...state, waiting, ticks: Math.min(ticks + 1, 12) };
    }
    if (phase === CLEARING) {
      if (ticks < this.clearingTicks(stage, sirens)) return { ...state, waiting, ticks: ticks + 1 };
      return { ...state, waiting, phase: ALL_RED, ticks: 1 };
    }
    const least = stage === RESTART ? this.restartTicks() : this.allRedTicks();
    if (ticks < least) return { ...state, waiting, ticks: ticks + 1 };
    return this.chooseStage({ ...state, waiting }, sirens);
  }

  /**
   * @param {State} state
   * @param {number} asked
   * @param {number} sirens
   */
  leavesGo({ stage, ticks, waiting }, asked, sirens) {
    if (sirens !== 0) {
      const straights = this.lights(stage).filter((light) => light % 3 === 0);
      return !straights.some((light) => has(sirens, light / 3));
    }
    if (stage === WALK) return ticks >= 5;
    if (isSiren(stage)) return ticks >= 4;
    const someoneElse = remember({ stage, phase: GO, ticks, last: stage, waiting }, asked) !== 0;
    return ticks >= 4 && someoneElse && (!has(asked, stage) || ticks >= 12);
  }

  /**
   * @param {State} state
   * @param {number} _sirens
   * @returns {State}
   */
  afterGo(state, _sirens) {
    return { ...state, phase: CLEARING, ticks: 1 };
  }

  /**
   * What follows once all red has lasted long enough.
   * @param {State} state
   * @param {number} sirens
   * @returns {State}
   */
  chooseStage(state, sirens) {
    const siren = [0, 1, 2, 3].find((arm) => has(sirens, arm));
    if (siren !== undefined) return { ...state, stage: FIRST_SIREN + siren, phase: GO, ticks: 1 };
    const inOrder = [1, 2, 3, 4, 5].map((offset) => (state.last + offset) % 5);
    const next = inOrder.find((request) => has(state.waiting, request));
    if (next === undefined) return state;
    const waiting = state.waiting - 2 ** next;
    return { stage: next, phase: GO, ticks: 1, last: next, waiting };
  }

  /**
   * Whether a word is one of the states that these rules can reach.
   * @param {number} word
   */
  isValid(word) {
    if (word >= WORDS) return false;
    const { stage, phase, ticks, last, waiting } = unpack(word);
    if (ticks < 1) return false;
    if (stage === RESTART) {
      return phase === ALL_RED && ticks <= 10 && last === WALK && (ticks > 1 || waiting === 0);
    }
    if (ticks > this.longest(stage, phase)) return false;
    if (isSiren(stage)) return true;
    const isServed = phase === GO || (phase === CLEARING && ticks === 1);
    return last === stage && !(isServed && has(waiting, stage));
  }

  /**
   * The most ticks a phase can have.
   * @param {number} stage
   * @param {number} phase
   */
  longest(stage, phase) {
    if (phase === ALL_RED) return 2;
    if (phase === CLEARING) return stage === WALK ? 8 : 3;
    return stage === WALK ? 5 : 12;
  }
}

/**
 * The requests that are waiting once this tick's have been added. While a stage is in Go, its own request
 * is ignored.
 * @param {State} state
 * @param {number} asked
 */
function remember({ stage, phase, waiting }, asked) {
  let all = waiting;
  for (let request = 0; request < 5; request++) {
    const isOwn = phase === GO && request === stage;
    if (has(asked, request) && !has(all, request) && !isOwn) all += 2 ** request;
  }
  return all;
}
