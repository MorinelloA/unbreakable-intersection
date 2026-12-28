// Every toy is drawn once, into a small picture of its own, and that's stamped onto the board from then on.
// Drawing them all anew on every frame would be too much for a slow phone.
import { penOf } from "./pen.mjs";

/** @typedef {import("./pen.mjs").Pen} Pen */

/** A stamp has this many of its own dots for each dot of the board, so that it stays sharp when it's turned. */
const SHARPER = 2;

export class Stamps {
  /** @type {Map<string, HTMLCanvasElement>} */
  #made = new Map();
  #dots = 1;

  /**
   * Forgets every stamp, since they're made for one size of the board.
   * @param {number} dots How many of the board's dots there are to a meter.
   */
  resize(dots) {
    this.#dots = SHARPER * dots;
    this.#made.clear();
  }

  /**
   * Stamps a toy with its middle where the pen is.
   * @param {Pen} pen
   * @param {string} name Toys that look the same share a name.
   * @param {{ length: number, width: number }} size The least that it fits in.
   * @param {(pen: Pen) => void} draw Draws it, the first time.
   */
  stamp(pen, name, { length, width }, draw) {
    let picture = this.#made.get(name);
    if (!picture) {
      picture = this.#make(length, width, draw);
      this.#made.set(name, picture);
    }
    pen.drawImage(picture, -length / 2, -width / 2, length, width);
  }

  /**
   * @param {number} length
   * @param {number} width
   * @param {(pen: Pen) => void} draw
   */
  #make(length, width, draw) {
    const picture = document.createElement("canvas");
    picture.width = Math.ceil(length * this.#dots);
    picture.height = Math.ceil(width * this.#dots);
    const pen = penOf(picture);
    const [across, down] = [picture.width / length, picture.height / width];
    pen.setTransform(across, 0, 0, down, picture.width / 2, picture.height / 2);
    draw(pen);
    return picture;
  }
}
