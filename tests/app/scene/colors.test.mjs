import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLORS, TOYS, pick } from "../../../site/app/scene/colors.mjs";

const css = readFileSync("site/page.css", "utf8");

/**
 * What page.css gives one of its colors.
 * @param {string} name
 */
const inCss = (name) => css.split(`--${name}: `)[1]?.split(";")[0];

/** @param {string} color */
function brightness(color) {
  const parts = [1, 3, 5].map((from) => Number.parseInt(color.slice(from, from + 2), 16) / 255);
  const [red = 0, green = 0, blue = 0] = parts.map((part) =>
    part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * @param {string} one
 * @param {string} other
 */
function contrast(one, other) {
  const [low = 0, high = 0] = [brightness(one), brightness(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

describe("the colors", () => {
  it("are the same on the canvas and on the page", () => {
    expect(inCss("stage")).toBe(COLORS.outline);
    expect(inCss("ink")).toBe(COLORS.paint);
    expect(inCss("yellow")).toBe(COLORS.yellow);
  });

  it.each([COLORS.red, COLORS.yellow, COLORS.green])(
    "make the light %s stand out from the road",
    (color) => {
      expect(contrast(color, COLORS.road)).toBeGreaterThan(3);
    },
  );

  it("can be picked by any number from 0 up to 1", () => {
    expect(pick(TOYS, 0)).toBe(TOYS.at(0));
    expect(pick(TOYS, 0.9999)).toBe(TOYS.at(-1));
  });
});
