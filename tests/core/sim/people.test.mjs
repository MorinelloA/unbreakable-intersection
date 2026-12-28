import { describe, expect, it } from "vitest";
import { CROSSWALK, GREEN, INPUT, RED, YELLOW } from "../../../site/core/lights.mjs";
import { STEP, STEPS_PER_TICK } from "../../../site/core/sim/driving.mjs";
import { PEOPLE_PER_CROSSWALK, People } from "../../../site/core/sim/people.mjs";
import { CROSSWALK as EDGES, ROAD } from "../../../site/core/sim/roads.mjs";
import { everyLight } from "../../support/worlds.mjs";

const [DONT_WALK, COUNTDOWN, WALK] = [RED, YELLOW, GREEN].map(everyLight);

/**
 * @param {People} people
 * @param {number | undefined} lamps
 * @param {number} seconds
 */
function run(people, lamps, seconds) {
  for (let step = 0; step < seconds * STEPS_PER_TICK; step++) people.step(lamps ?? 0);
}

/** @param {People} people */
const onTheRoad = ({ walkers }) => walkers.filter(({ along }) => Math.abs(along) < ROAD);

describe("people at a crosswalk", () => {
  it("wait with the button pressed until it's WALK", () => {
    const people = new People();
    expect(people.inputs()).toBe(0);
    people.send(0, 1, 0);
    run(people, DONT_WALK, 5);
    run(people, COUNTDOWN, 5);
    expect(people.walkers.map(({ along }) => along)).toEqual([ROAD + 0.9]);
    expect(people.inputs()).toBe(INPUT.walk);
    run(people, WALK, 1);
    expect(people.inputs()).toBe(0);
    expect(onTheRoad(people)).toHaveLength(1);
  });

  it("stop at the curb if WALK ends before they get there", () => {
    const people = new People();
    people.send(0, 1, 0);
    run(people, WALK, 0.25);
    run(people, COUNTDOWN, 8);
    expect(onTheRoad(people)).toEqual([]);
    expect(people.inputs()).toBe(INPUT.walk);
  });

  it("are across before the countdown ends, even if they start as WALK does", () => {
    const people = new People();
    people.send(2, -1, 0);
    // They step off the curb in the very last step of WALK.
    while (!people.walkers.some(({ hasStarted }) => hasStarted)) people.step(WALK ?? 0);
    let seconds = 0;
    for (; onTheRoad(people).length > 0 || seconds < 1; seconds += STEP)
      people.step(COUNTDOWN ?? 0);
    expect(seconds).toBeGreaterThan(6);
    expect(seconds).toBeLessThan(7.5);
  });

  it("walk off and are gone", () => {
    const people = new People();
    people.send(1, 1, 0);
    run(people, WALK, 12);
    expect(people.walkers).toEqual([]);
  });

  it("stay between the lines, on the right, whichever way they go", () => {
    const people = new People();
    for (let place = 0; place < 4; place++) {
      people.send(0, 1, 0);
      people.send(0, -1, 0);
    }
    run(people, WALK, 4);
    expect(onTheRoad(people)).toHaveLength(8);
    const middle = -(EDGES.inner + EDGES.outer) / 2;
    for (const { side, dx, dy, y } of people.walkers) {
      // On the north arm, those who start in the east walk west, on the side away from the middle.
      expect([dx, dy + 0]).toEqual([-side, 0]);
      expect(Math.sign(y - middle)).toBe(-side);
      expect(Math.abs(y - middle)).toBeLessThan((EDGES.outer - EDGES.inner) / 2 - 0.3);
    }
  });

  it("fit four at each end, each in a place of their own", () => {
    const people = new People();
    const sent = Array.from({ length: 5 }, () => people.send(3, 1, 0));
    expect(sent).toEqual([true, true, true, true, false]);
    for (let place = 0; place < 4; place++) people.send(3, -1, 0);
    expect(people.walkers).toHaveLength(PEOPLE_PER_CROSSWALK);
    expect(new Set(people.walkers.map(({ x, y }) => `${x} ${y}`)).size).toBe(8);
    expect(people.send(CROSSWALK, 1, 0)).toBe(true);
  });

  it("leave room for others once they've started", () => {
    const people = new People();
    for (let place = 0; place < 4; place++) people.send(3, 1, 0);
    run(people, WALK, 2);
    expect(people.send(3, 1, 0)).toBe(true);
  });
});
