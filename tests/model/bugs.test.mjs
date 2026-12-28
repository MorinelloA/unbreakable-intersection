import { describe, expect, it } from "vitest";
import { BUGS } from "../../model/bugs.mjs";
import { everyCase } from "../../site/core/every-case.mjs";
import { finish } from "../support/finish.mjs";

const NOTHING = Array.from({ length: 9 }, () => 0);

describe("the checker refuses every planted bug, with the shortest way to show it", () => {
  /** @type {[string, string, number[]][]} */
  const expected = [
    [
      "a siren shortens the yellow",
      "North left arrow was yellow for 1 of its 3 ticks",
      [...NOTHING, 1, 32, 32],
    ],
    [
      "a siren shortens the countdown",
      "North crosswalk was yellow for 4 of its 8 ticks",
      [...NOTHING, 16, 32, 0, 0, 0, 32],
    ],
    [
      "a siren ends WALK with no countdown",
      "North crosswalk went from green to red with no yellow",
      [...NOTHING, 16, 32],
    ],
    [
      "all red lasts 1 tick",
      "North straight turned green without 2 ticks of red on South left arrow",
      [...NOTHING, 1, 32, 0, 0, 0, 2],
    ],
    [
      "Restart lasts 9",
      "North left arrow came on before the restart's 10 ticks of all red were over",
      [0, 0, 0, 0, 0, 0, 0, 0, 1],
    ],
    [
      "E/W straight also lights during N/S straight",
      "North straight and East straight were on together",
      [...NOTHING, 2],
    ],
    // A siren on N that stops, and one on E three ticks later.
    [
      "the twin's bug",
      "North straight went from green to red with no yellow",
      [...NOTHING, 32, 0, 0, 0, 64],
    ],
  ];

  it("covers all of them", () => {
    expect(expected.map(([name]) => name)).toEqual(Object.keys(BUGS));
  });

  it.each(expected)("%s", (name, rule, inputs) => {
    const [, Bug] = Object.entries(BUGS).find(([bug]) => bug === name) ?? [];
    expect(Bug && finish(everyCase(new Bug())).broken).toEqual({ rule, inputs });
  });
});
