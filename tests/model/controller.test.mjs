import { describe, expect, it } from "vitest";
import {
  ALL_RED,
  Controller,
  RESTART,
  WALK,
  WORDS,
  pack,
  unpack,
} from "../../model/controller.mjs";
import { everyCase } from "../../site/core/every-case.mjs";
import { finish } from "../support/finish.mjs";
import { longestWait } from "../support/waits.mjs";

const model = new Controller();
const words = Array.from({ length: WORDS }, (_, word) => word);
const valid = words.filter((word) => model.isValid(word));
const invalid = [0, WORDS, 2 ** 31, 2 ** 32 - 1, words.find((word) => !model.isValid(word)) ?? 0];

describe("a state word", () => {
  it("holds five numbers, and gives them back", () => {
    expect(words.every((word) => pack(unpack(word)) === word)).toBe(true);
  });

  it("is first the restart's first tick, with nothing waiting and Walk served last", () => {
    const first = { stage: RESTART, phase: ALL_RED, ticks: 1, last: WALK, waiting: 0 };
    expect(unpack(model.start())).toEqual(first);
  });
});

describe("a state word that isn't valid", () => {
  it.each(invalid)("such as %i shows all red, and leads to ten ticks of all red", (word) => {
    expect(model.lamps(word)).toBe(0);
    let state = model.step(word, 511);
    for (let tick = 1; tick <= 10; tick++) {
      expect(model.lamps(state)).toBe(0);
      state = model.step(state, 511);
    }
    expect(model.lamps(state)).not.toBe(0);
  });
});

describe("an input", () => {
  it("only counts in its nine lowest bits", () => {
    const sample = valid.filter((_, index) => index % 97 === 0);
    const same = sample.every((word) =>
      [0, 5, 48, 511].every(
        (input) => model.step(word, input + 512 * 8_388_607) === model.step(word, input),
      ),
    );
    expect(same).toBe(true);
  });
});

// The rules were checked by brute force before this project began. These are the numbers that check gave.
describe("the numbers that came with the rules", () => {
  it("12,897 states can be reached, which are exactly the valid ones, in 6,603,264 cases", () => {
    const { states, cases, broken } = finish(everyCase(model));
    expect({ states, cases, broken }).toEqual({ states: 12_897, cases: 6_603_264, broken: null });
    expect(valid).toHaveLength(states);
  }, 60_000);

  // Each request's bit, a light that serves it, and the longest that it can wait once it's registered.
  it.each([
    ["N/S left", 0, 1, 75],
    ["N/S straight", 1, 0, 75],
    ["E/W left", 2, 4, 75],
    ["E/W straight", 3, 3, 75],
    ["Walk", 4, 2, 77],
  ])("%s waits at most %3$i ticks with no siren on", (_, request, light, most) => {
    const waiting = valid.filter((word) => Math.floor(word / 2 ** request) % 2 === 1);
    const quiet = Array.from({ length: 32 }, (__, input) => input);
    const isGreen = (/** @type {number} */ lamps) => Math.floor(lamps / 4 ** light) % 4 === 2;
    expect(longestWait(model, waiting, quiet, isGreen)).toBe(most);
  });

  it.each([0, 1, 2, 3])("one siren held on arm %i waits at most 11", (arm) => {
    const held = Array.from({ length: 32 }, (_, input) => input + 32 * 2 ** arm);
    const isGreen = (/** @type {number} */ lamps) => Math.floor(lamps / 64 ** arm) % 4 === 2;
    expect(longestWait(model, valid, held, isGreen)).toBe(11);
  });
});
