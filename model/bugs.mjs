// The planted bugs, each a small change to one rule of the model. The checker has to refuse every one here,
// and the proof has to refuse the same ones in the real controller.
import {
  ALL_RED,
  CLEARING,
  Controller,
  FIRST_SIREN,
  GO,
  NORTH_SOUTH_STRAIGHT,
  RESTART,
  WALK,
} from "./controller.mjs";

/** @typedef {import("./controller.mjs").State} State */

class SirenShortensYellow extends Controller {
  /**
   * @override
   * @param {number} stage
   * @param {number} sirens
   */
  clearingTicks(stage, sirens) {
    return stage !== WALK && sirens !== 0 ? 1 : super.clearingTicks(stage, sirens);
  }
}

class SirenShortensCountdown extends Controller {
  /**
   * @override
   * @param {number} stage
   * @param {number} sirens
   */
  clearingTicks(stage, sirens) {
    return stage === WALK && sirens !== 0 ? 4 : super.clearingTicks(stage, sirens);
  }
}

class SirenSkipsCountdown extends Controller {
  /**
   * @override
   * @param {State} state
   * @param {number} sirens
   * @returns {State}
   */
  afterGo(state, sirens) {
    if (state.stage === WALK && sirens !== 0) return { ...state, phase: ALL_RED, ticks: 1 };
    return super.afterGo(state, sirens);
  }
}

class ShortAllRed extends Controller {
  /** @override */
  allRedTicks() {
    return 1;
  }
}

class ShortRestart extends Controller {
  /** @override */
  restartTicks() {
    return 9;
  }
}

class CrossTraffic extends Controller {
  /**
   * @override
   * @param {number} stage
   */
  lights(stage) {
    return stage === NORTH_SOUTH_STRAIGHT ? [0, 3, 6, 9] : super.lights(stage);
  }
}

/** The twin on the page. docs/twin.md describes its bug. */
class Twin extends Controller {
  /**
   * @override
   * @param {State} state
   * @param {number} sirens
   * @returns {State}
   */
  afterGo(state, sirens) {
    const isSiren = state.stage >= FIRST_SIREN && state.stage < RESTART;
    if (!isSiren || sirens === 0) return { ...state, phase: CLEARING, ticks: 1 };
    const arm = [0, 1, 2, 3].findIndex((bit) => Math.floor(sirens / 2 ** bit) % 2 === 1);
    return { ...state, stage: FIRST_SIREN + arm, phase: GO, ticks: 1 };
  }
}

export const BUGS = Object.freeze({
  "a siren shortens the yellow": SirenShortensYellow,
  "a siren shortens the countdown": SirenShortensCountdown,
  "a siren ends WALK with no countdown": SirenSkipsCountdown,
  "all red lasts 1 tick": ShortAllRed,
  "Restart lasts 9": ShortRestart,
  "E/W straight also lights during N/S straight": CrossTraffic,
  "the twin's bug": Twin,
});
