// The colors that the canvas draws with. page.css has its own list for the rest of the page, and a test
// compares the ones they share.

export const COLORS = Object.freeze({
  outline: "#0b0b0e",
  paint: "#f3f1ec",
  road: "#383a4e",
  lane: "#6d7089",
  curb: "#8d8fa6",
  mat: "#1e5b4a",
  matLight: "#2a7460",
  matDark: "#174a3c",
  red: "#ff6166",
  yellow: "#ffc845",
  green: "#a5e05a",
  glass: "#1f2336",
  lamp: "#fff3c4",
  beaconBlue: "#5b8cff",
  beaconRed: "#ff4d57",
});

/** The toys: cars, and people's coats. */
export const TOYS = Object.freeze([
  "#e63946",
  "#ffc845",
  "#4361ee",
  "#9b5de5",
  "#00b4d8",
  "#80b918",
  "#f4a300",
  "#2a9d8f",
]);

/**
 * Picks one of a list by a number from 0 up to 1.
 * @template Thing
 * @param {readonly Thing[]} things
 * @param {number} look
 * @returns {Thing}
 */
export function pick(things, look) {
  return /** @type {Thing} */ (things.at(Math.floor(look * things.length)));
}
