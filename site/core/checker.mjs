// Judges a controller by its lights alone, tick by tick. It imports nothing and never sees a state or a
// timer, so it can't share a mistake with a controller, and a wrong timer can't fool it.
//
// Lights are numbered arm by arm (North, East, South, West): straight, left arrow, crosswalk. Each takes
// two bits: 0 is red, 1 is yellow or the countdown, 2 is green or WALK.

const LIGHTS = 12;
const RED = 0;
const YELLOW = 1;
const GREEN = 2;

const YELLOW_TICKS = 3;
const COUNTDOWN_TICKS = 8;
const RED_TICKS_BEFORE_GREEN = 2;
const RESTART_TICKS = 10;

/**
 * What a checker remembers: how many ticks it has seen, up to ten, and for each light its color and how
 * many ticks it has shown it, up to as many as any rule asks about.
 * @typedef {{ seen: number, colors: readonly number[], ages: readonly number[] }} History
 */

/** @param {number} light */
const isCrosswalk = (light) => light % 3 === 2;

/** @param {number} light */
function nameOf(light) {
  const arm = ["North", "East", "South", "West"][Math.floor(light / 3)] ?? "";
  return `${arm} ${["straight", "left arrow", "crosswalk"][light % 3] ?? ""}`;
}

/**
 * Two car lights may be on together only if they're on the same arm, or if they face each other and are
 * both straight or both left. A crosswalk conflicts with every car light and with no crosswalk.
 * @param {number} a
 * @param {number} b
 */
export function conflict(a, b) {
  if (isCrosswalk(a) || isCrosswalk(b)) return isCrosswalk(a) !== isCrosswalk(b);
  const arms = Math.abs(Math.floor(a / 3) - Math.floor(b / 3));
  if (arms === 0) return false;
  return !(arms === 2 && a % 3 === b % 3);
}

const EVERY_LIGHT = Array.from({ length: LIGHTS }, (_, light) => light);
const CONFLICTS = EVERY_LIGHT.map((light) => EVERY_LIGHT.filter((other) => conflict(light, other)));

/** @param {number} light */
const conflictsOf = (light) => CONFLICTS.at(light) ?? [];

/**
 * The rule that a yellow light breaks by showing a color next, or null.
 * @param {number} light
 * @param {number} age How many ticks it has been yellow.
 * @param {number} color
 */
function wrongAfterYellow(light, age, color) {
  const lasts = isCrosswalk(light) ? COUNTDOWN_TICKS : YELLOW_TICKS;
  if (color === YELLOW && age < lasts) return null;
  if (color === RED && age === lasts) return null;
  if (color === YELLOW) return `${nameOf(light)} stayed yellow for more than ${lasts} ticks`;
  return `${nameOf(light)} was yellow for ${age} of its ${lasts} ticks`;
}

/**
 * The rule that a red light breaks by turning green, or null.
 * @param {History} before
 * @param {number} light
 */
function wrongGreen({ colors, ages }, light) {
  const tooSoon = conflictsOf(light).find(
    (other) => colors.at(other) !== RED || (ages.at(other) ?? 0) < RED_TICKS_BEFORE_GREEN,
  );
  if (tooSoon === undefined) return null;
  return `${nameOf(light)} turned green without 2 ticks of red on ${nameOf(tooSoon)}`;
}

/**
 * The first rule that a light breaks by showing a color next, or null.
 * @param {History} before
 * @param {number} light
 * @param {number} color
 */
function wrongChange(before, light, color) {
  const was = before.colors.at(light);
  if (was === YELLOW) return wrongAfterYellow(light, before.ages.at(light) ?? 0, color);
  if (was === GREEN) {
    return color === RED ? `${nameOf(light)} went from green to red with no yellow` : null;
  }
  if (color === YELLOW) return `${nameOf(light)} went from red to yellow`;
  return color === GREEN ? wrongGreen(before, light) : null;
}

/**
 * The first rule broken by the colors of one tick, given everything seen before it, or null.
 * @param {History | null} before
 * @param {number[]} colors
 */
function wrongTick(before, colors) {
  const unknown = colors.findIndex((color) => color > GREEN);
  if (unknown >= 0) return `${nameOf(unknown)} showed no color at all`;
  const on = EVERY_LIGHT.filter((light) => colors.at(light) !== RED);
  for (const light of on) {
    const other = conflictsOf(light).find((conflicting) => on.includes(conflicting));
    if (other !== undefined) return `${nameOf(light)} and ${nameOf(other)} were on together`;
  }
  const [first] = on;
  if (first !== undefined && (before?.seen ?? 0) < RESTART_TICKS) {
    return `${nameOf(first)} came on before the restart's 10 ticks of all red were over`;
  }
  if (!before) return null;
  for (const light of EVERY_LIGHT) {
    const wrong = wrongChange(before, light, colors.at(light) ?? RED);
    if (wrong) return wrong;
  }
  return null;
}

/**
 * Watches one more tick.
 * @param {History | null} before What the last call returned, or null for a controller's first tick.
 * @param {number} lamps What `lamps` gave for this tick.
 * @returns {{ after: History, broken: string | null }}
 */
export function watch(before, lamps) {
  const colors = EVERY_LIGHT.map((light) => (lamps >>> (2 * light)) & 3);
  const ages = colors.map((color, light) => {
    const age = before?.colors.at(light) === color ? (before.ages.at(light) ?? 0) + 1 : 1;
    if (color === YELLOW) return age;
    return Math.min(age, color === RED ? RED_TICKS_BEFORE_GREEN : 1);
  });
  const seen = Math.min((before?.seen ?? 0) + 1, RESTART_TICKS);
  const extra = lamps >>> (2 * LIGHTS) === 0 ? null : "a light that doesn't exist was on";
  return { after: { seen, colors, ages }, broken: extra ?? wrongTick(before, colors) };
}

/**
 * A short text that's the same for two histories only if the rules can't tell them apart.
 * @param {History} history
 */
export function keyOf({ seen, colors, ages }) {
  return `${seen}/${colors.join("")}/${ages.join("")}`;
}
