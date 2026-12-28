/**
 * @typedef {object} PlantedBug
 * @property {string} name Its folder in `bugs/`.
 * @property {string} bug
 * @property {string} rule Which of A to D it breaks.
 * @property {string} claim The definition in specs/Rules.antt that says so.
 * @property {string} place The function in src/lib.rt that has it.
 */

/** @type {readonly PlantedBug[]} */
export const PLANTED_BUGS = [
  {
    name: "siren-shortens-yellow",
    bug: "A siren shortens the yellow",
    rule: "B",
    claim: "NoShortcuts",
    place: "is_over",
  },
  {
    name: "siren-shortens-countdown",
    bug: "A siren shortens the countdown",
    rule: "B",
    claim: "NoShortcuts",
    place: "is_over",
  },
  {
    name: "siren-skips-countdown",
    bug: "A siren ends WALK with no countdown",
    rule: "B",
    claim: "NoShortcuts",
    place: "step",
  },
  {
    name: "all-red-lasts-1",
    bug: "All red lasts 1 tick",
    rule: "B",
    claim: "NoShortcuts",
    place: "all_red_ticks",
  },
  {
    name: "restart-lasts-9",
    bug: "Restart lasts 9 ticks",
    rule: "C",
    claim: "StartsRed",
    place: "all_red_ticks",
  },
  {
    name: "cross-traffic",
    bug: "E/W straight also lights during N/S straight",
    rule: "A",
    claim: "NoConflicts",
    place: "lights",
  },
  { name: "twin", bug: "The twin's bug", rule: "B", claim: "NoShortcuts", place: "step" },
  {
    name: "green-has-no-limit",
    bug: "A green has no limit while cars keep coming",
    rule: "D",
    claim: "ServesRequests",
    place: "is_go_over",
  },
];

/**
 * @typedef {object} SignalBug
 * @property {string} name Its folder in `bugs/`.
 * @property {string} bug
 * @property {number} lines How many lines it prints when it's run. Every light in them is red.
 * @property {number} code How that run ends. 124 means that it was still waiting when its time was up.
 */

/** @type {readonly SignalBug[]} */
export const SIGNAL_BUGS = [
  {
    name: "signal-prints-stale-lights",
    bug: "It prints the lights from before the tick",
    lines: 11,
    code: 0,
  },
  { name: "signal-skips-malformed-lines", bug: "It skips a malformed line", lines: 1, code: 0 },
  {
    name: "signal-hides-a-cut-off-line",
    bug: "It exits with 0 after half a line",
    lines: 1,
    code: 0,
  },
  {
    name: "signal-starts-late",
    bug: "It prints nothing until something comes in",
    lines: 0,
    code: 124,
  },
];

/** What a build says when Rattle accepts it. */
export const ACCEPTED = "rattle-check: OK: every proof obligation was discharged.";

/**
 * Whether a build ended as it should, and for the right reason: a typo or a lack of memory also stops one.
 * @param {PlantedBug} bug
 * @param {{ code: string, both: string, refuted: string }} outputs What the three builds of plant.sh said.
 * @param {string} counterexample The text of its Refuted.antt.
 * @returns {string[]} What's wrong.
 */
export function problemsWith({ claim, place }, { code, both, refuted }, counterexample) {
  const expected = [
    {
      ok: !code.includes(ACCEPTED) && code.includes(`error: \`${place}\` has goals`),
      problem: `code: the build didn't refuse \`${place}\``,
    },
    {
      ok: !both.includes(ACCEPTED) && both.includes("--> controller/lemmas/"),
      problem: "both: the build didn't refuse a lemma",
    },
    { ok: refuted.includes(ACCEPTED), problem: "refuted: the counterexample didn't pass" },
    {
      ok: counterexample.includes(`\nrefuted : ${claim} (`),
      problem: `refuted: the counterexample isn't about ${claim}`,
    },
  ];
  return expected.filter(({ ok }) => !ok).map(({ problem }) => problem);
}

/**
 * The same for a bug in signal.
 * @param {SignalBug} bug
 * @param {{ code: string, refuted: string, run: string }} outputs
 * @returns {string[]} What's wrong.
 */
export function problemsWithSignal(bug, { code, refuted, run }) {
  const expected = [
    {
      ok: !code.includes(ACCEPTED) && code.includes("--> signal/proofs/Lib.antt:"),
      problem: "code: the build didn't refuse a proof about signal",
    },
    { ok: refuted.includes(ACCEPTED), problem: "refuted: the counterexample didn't pass" },
    {
      ok: run === `${"RRRRRRRRRRRR\n".repeat(bug.lines)}exit ${bug.code}\n`,
      problem: "run: the program did something else than the counterexample says",
    },
  ];
  return expected.filter(({ ok }) => !ok).map(({ problem }) => problem);
}
