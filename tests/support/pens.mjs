// A pen for a canvas that isn't there. It writes down what it's asked to draw.
import { vi } from "vitest";

/** @typedef {{ what: string, args: unknown[] }} Call */
/** @typedef {[number, number, number, number, number, number]} Matrix */

/**
 * @param {Matrix} a
 * @param {Matrix} b
 * @returns {Matrix}
 */
function times([a, b, c, d, e, f], [g, h, i, j, k, l]) {
  const [xx, xy] = [a * g + c * h, b * g + d * h];
  const [yx, yy] = [a * i + c * j, b * i + d * j];
  return [xx, xy, yx, yy, a * k + c * l + e, b * k + d * l + f];
}

/** Records fills and words, each with its color and with where on the board it is. */
export class FakePen {
  canvas = { width: 0, height: 0 };
  fillStyle = "";
  strokeStyle = "";
  font = "";
  lineWidth = 0;
  /** @type {{ color: string, x: number, y: number }[]} The first point of every shape that's filled. */
  fills = [];
  /** @type {{ text: string, x: number, y: number, upright: number }[]} */
  words = [];
  /** @type {Matrix} */
  #matrix = [1, 0, 0, 1, 0, 0];
  /** @type {Matrix[]} */
  #saved = [];
  /** @type {{ x: number, y: number } | null} */
  #first = null;

  /**
   * @param {number} x
   * @param {number} y
   */
  #onBoard(x, y) {
    const [a, b, c, d, e, f] = this.#matrix;
    return { x: a * x + c * y + e, y: b * x + d * y + f };
  }

  save() {
    this.#saved.push([...this.#matrix]);
  }

  restore() {
    const matrix = this.#saved.pop();
    if (!matrix) throw new Error("restore() without save()");
    this.#matrix = matrix;
  }

  /** How many `save()` calls are still open. */
  get open() {
    return this.#saved.length;
  }

  /** @param {Matrix} matrix */
  transform(...matrix) {
    this.#matrix = times(this.#matrix, matrix);
  }

  /** The scale from meters to dots isn't kept, so that places stay in meters. */
  setTransform() {}

  /**
   * @param {number} x
   * @param {number} y
   */
  translate(x, y) {
    this.transform(1, 0, 0, 1, x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  scale(x, y) {
    this.transform(x, 0, 0, y, 0, 0);
  }

  /** @param {number} angle */
  rotate(angle) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    this.transform(cos, sin, -sin, cos, 0, 0);
  }

  beginPath() {
    this.#first = null;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  moveTo(x, y) {
    this.#first ??= this.#onBoard(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  lineTo(x, y) {
    this.moveTo(x, y);
  }

  arcTo() {}
  closePath() {}
  stroke() {}
  setLineDash() {}
  clearRect() {}

  /**
   * @param {number} x
   * @param {number} y
   */
  arc(x, y) {
    this.moveTo(x, y);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} width
   * @param {number} height
   */
  roundRect(x, y, width, height) {
    this.moveTo(x + width / 2, y + height / 2);
  }

  fill() {
    if (!this.#first) throw new Error("fill() without a path");
    this.fills.push({ color: this.fillStyle, ...this.#first });
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} width
   * @param {number} height
   */
  fillRect(x, y, width, height) {
    this.fills.push({ color: this.fillStyle, ...this.#onBoard(x + width / 2, y + height / 2) });
  }

  /**
   * @param {string} text
   * @param {number} x
   * @param {number} y
   */
  fillText(text, x, y) {
    const [, , , d] = this.#matrix;
    this.words.push({ text, ...this.#onBoard(x, y), upright: Math.sign(Math.round(d * 1000)) });
  }

  /**
   * Adds the fills of another fake canvas, whose pen had its 0 in the middle.
   * @param {HTMLCanvasElement} picture
   * @param {number} x
   * @param {number} y
   * @param {number} width
   * @param {number} height
   */
  drawImage(picture, x, y, width, height) {
    const pen = /** @type {unknown} */ (picture.getContext("2d"));
    if (!(pen instanceof FakePen)) throw new Error("drawImage() without a fake canvas");
    for (const fill of pen.fills) {
      const place = this.#onBoard(x + width / 2 + fill.x, y + height / 2 + fill.y);
      this.fills.push({ color: fill.color, ...place });
    }
  }

  /** This pen, for code that wants a real one. */
  get asPen() {
    return /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (this));
  }
}

/**
 * Gives each canvas a fake pen, the same one whenever it asks, until `vi.restoreAllMocks()`.
 * @returns {FakePen[]} The pens, in the order in which their canvases asked for them.
 */
export function fakeCanvases() {
  /** @type {Map<HTMLCanvasElement, FakePen>} */
  const known = new Map();
  /** @type {FakePen[]} */
  const pens = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    /** @this {HTMLCanvasElement} */
    function getContext() {
      let pen = known.get(this);
      if (!pen) {
        pen = new FakePen();
        pen.canvas = this;
        known.set(this, pen);
        pens.push(pen);
      }
      return pen.asPen;
    },
  );
  return pens;
}
