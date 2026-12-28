// Words painted on the road. Canvas can't squeeze a font in every browser, so page.css has the same font
// again under a second name, already condensed and black.
import { COLORS } from "./colors.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */

const FONT = '"Mona Sans Paint", "Arial Narrow", Arial, sans-serif';
/** Fonts lose their shape at a size of 2 or 3, so words are set at this size and then shrunk. */
const SET_AT = 100;

export class Letters {
  /** Loads the font, so that it's there before the first word is painted. */
  static async load() {
    await document.fonts.load(`${SET_AT}px "Mona Sans Paint"`);
  }

  /**
   * Paints a word with its middle where the pen is.
   * @param {Pen} pen
   * @param {string} text
   * @param {number} size
   */
  draw(pen, text, size) {
    pen.save();
    pen.scale(size / SET_AT, size / SET_AT);
    pen.font = `900 ${SET_AT}px ${FONT}`;
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    pen.fillStyle = COLORS.outline;
    // Capitals and digits are about 0.72 of the font's size, so this puts their middle on the point.
    pen.fillText(text, 0, 0.36 * SET_AT);
    pen.restore();
  }
}
