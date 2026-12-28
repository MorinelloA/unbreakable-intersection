// The crash test. A vehicle is a rectangle, and two of them crash when those overlap.

/**
 * @typedef {object} Outline
 * @property {number} x Its middle.
 * @property {number} y
 * @property {number} dx The direction that it points in, one meter long.
 * @property {number} dy
 * @property {number} length
 * @property {number} width
 */

/**
 * Two rectangles are apart exactly when there's a gap between them along the length or the width of one of
 * them, so four looks are enough. Rectangles that only touch don't overlap.
 * @param {Outline} a
 * @param {Outline} b
 */
export function overlap(a, b) {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const cos = Math.abs(a.dx * b.dx + a.dy * b.dy);
  const sin = Math.abs(a.dx * b.dy - a.dy * b.dx);
  return (
    2 * Math.abs(x * a.dx + y * a.dy) < a.length + b.length * cos + b.width * sin &&
    2 * Math.abs(x * a.dy - y * a.dx) < a.width + b.length * sin + b.width * cos &&
    2 * Math.abs(x * b.dx + y * b.dy) < b.length + a.length * cos + a.width * sin &&
    2 * Math.abs(x * b.dy - y * b.dx) < b.width + a.length * sin + a.width * cos
  );
}
