// Everything that the page says while it runs.
import { ARMS, GREEN, LIGHT_COUNT, YELLOW, colorOf, sirenBit } from "../core/lights.mjs";

/** @typedef {import("../core/session.mjs").Name} Name */
/** @typedef {import("../core/session.mjs").News} News */
/** @typedef {import("../core/sim/world.mjs").World} World */

export const CORNERS = Object.freeze(["north-east", "south-east", "south-west", "north-west"]);

const NUMBERS = new Intl.NumberFormat("en-US");

/** @param {number} number */
export const grouped = (number) => NUMBERS.format(number);

/**
 * @param {number} count
 * @param {string} one
 * @param {string} many
 */
export const counted = (count, one, many) => `${grouped(count)} ${count === 1 ? one : many}`;

/** @param {number} arm */
const side = (arm) => (ARMS.at(arm) ?? "").toLowerCase();

/** @param {Name} name */
export const called = (name) => (name === "twin" ? "the twin" : "the proved controller");

/**
 * What a press on one of the board's buttons did.
 * @param {string} what
 * @param {number} at The arm or the corner.
 * @param {boolean} isSent
 */
export function sayPress(what, at, isSent) {
  if (what === "walker") {
    const corner = CORNERS.at(at) ?? "";
    return isSent
      ? `Someone pressed the walk button on the ${corner} corner.`
      : `The ${corner} corner is full. People there are waiting for WALK.`;
  }
  if (what === "siren") {
    return isSent
      ? `A siren is coming from the ${side(at)}.`
      : `The siren in the ${side(at)} has to get through first.`;
  }
  return isSent
    ? `A car is coming from the ${side(at)}.`
    : `The ${side(at)} road is full. Some cars have to leave first.`;
}

/** @param {Name} name */
export function saySwitch(name) {
  return name === "twin"
    ? "The twin runs the lights now. Send everything and watch the sirens."
    : "The proved controller runs the lights now. Send everything.";
}

/** @param {Record<Name, number>} crashes */
function sayReplayOver({ twin, proved }) {
  const ours = proved === 0 ? "none" : String(proved);
  return `Same cars, same sirens: ${counted(twin, "crash", "crashes")} on the twin, ${ours} on the proved controller.`;
}

/** @param {News} news */
export function sayNews(news) {
  if (news.what === "crash") {
    const why = news.brokenRule ?? "No light broke a rule, so the drivers got it wrong";
    return `Crash on ${called(news.name)}! ${why}.`;
  }
  if (news.what === "replay-over") return sayReplayOver(news.crashes);
  return news.name === "twin"
    ? "First the twin. A fire truck comes from the north, and then an ambulance from the east."
    : "Now the proved controller, with the same cars and the same sirens.";
}

/**
 * What the drawing shows, for those who can't see it.
 * @param {World} world
 */
export function describe({ lamps, traffic, people }) {
  const lights = Array.from({ length: LIGHT_COUNT }, (_, light) => ({
    name: `${side(Math.floor(light / 3))} ${["straight", "left", "crosswalk"][light % 3] ?? ""}`,
    color: colorOf(lamps, light),
  }));
  const named = (/** @type {number} */ color) =>
    lights.filter((light) => light.color === color).map(({ name }) => name);
  const [green, yellow] = [named(GREEN), named(YELLOW)];
  const shown = [
    green.length > 0 ? `Green: ${green.join(", ")}.` : "",
    yellow.length > 0 ? `Yellow: ${yellow.join(", ")}.` : "",
    green.length + yellow.length === 0 ? "Every light is red." : "",
  ];
  const vehicles = counted(traffic.vehicles.length, "vehicle", "vehicles");
  const walkers = counted(people.walkers.length, "person", "people");
  const text = ["The intersection from above.", ...shown, `${vehicles} and ${walkers} on it.`];
  return text.filter(Boolean).join(" ");
}

/** @param {number} input The nine bits of a tick, which is a second long. */
function sayInput(input) {
  const sirens = [0, 1, 2, 3].filter((arm) => (input & sirenBit(arm)) !== 0).map(side);
  if (input === 0) return "nothing";
  if (sirens.length === 0) return `input ${input}`;
  return `a siren in the ${sirens.join(" and the ")}`;
}

/**
 * A list of inputs in words, with equal ones in a row taken together.
 * @param {number[]} inputs
 */
export function sayInputs(inputs) {
  /** @type {{ input: number, ticks: number }[]} */
  const runs = [];
  for (const input of inputs) {
    const last = runs.at(-1);
    if (last?.input === input) last.ticks++;
    else runs.push({ input, ticks: 1 });
  }
  return runs
    .map(({ input, ticks }) => `${sayInput(input)} for ${counted(ticks, "second", "seconds")}`)
    .join(", then ");
}
