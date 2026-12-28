import { beforeEach, describe, expect, it } from "vitest";
import { Controls } from "../../site/app/controls.mjs";
import { Player } from "../../site/app/player.mjs";
import { Session } from "../../site/core/session.mjs";
import { STEPS_PER_TICK } from "../../site/core/sim/driving.mjs";
import { CARS_PER_ARM } from "../../site/core/sim/traffic.mjs";
import { loadNamed } from "../support/engines.mjs";
import { choose, element, openPage, sendButton, textOf } from "../support/page.mjs";

/** @typedef {import("../../site/app/scene/scene.mjs").Scene} Scene */

const engines = { proved: await loadNamed("proved"), twin: await loadNamed("twin") };
const noScene = /** @type {Scene} */ (/** @type {unknown} */ ({}));

/** @param {{ isCalm?: boolean }} [options] */
function openControls({ isCalm = false } = {}) {
  const life = new AbortController();
  const session = new Session(engines, 21);
  /** @type {unknown[]} */
  const failures = [];
  const player = new Player({
    ...{ session, scene: noScene, isCalm, onFrame: () => {} },
    onFailure: (error) => failures.push(error),
  });
  const controls = new Controls(session, player, life.signal);
  /** @param {number} seconds */
  const play = (seconds) => {
    for (let step = 0; step < seconds * STEPS_PER_TICK; step++) {
      session.step();
      controls.show();
    }
  };
  return { session, player, controls, play, life, failures };
}

/** @param {Element} button */
const isOff = (button) => button.getAttribute("aria-disabled") === "true";

beforeEach(openPage);

describe("the board's buttons", () => {
  it("send a car, a siren and a walker to their own side", () => {
    const { session } = openControls();
    const { traffic, people } = session.world;
    const cars = traffic.carsOn(1);
    sendButton("car", 1).click();
    expect(traffic.carsOn(1)).toBe(cars + 1);
    expect(textOf("aside")).toBe("A car is coming from the east.");
    sendButton("siren", 2).click();
    expect(traffic.hasSiren(2)).toBe(true);
    const walkers = people.walkers.length;
    sendButton("walker", 3).click();
    expect(people.walkers).toHaveLength(walkers + 1);
  });

  it("say why if there's no room, and don't send anything", () => {
    const { session, controls } = openControls();
    const button = sendButton("car", 0);
    for (let press = 0; press < CARS_PER_ARM; press++) button.click();
    controls.show();
    expect(isOff(button)).toBe(true);
    const { length } = session.world.traffic.vehicles;
    button.click();
    expect(session.world.traffic.vehicles).toHaveLength(length);
    expect(textOf("status")).toBe("The north road is full. Some cars have to leave first.");
  });

  it("light a siren's button for as long as its siren is on", () => {
    const { session, controls, play } = openControls();
    const button = sendButton("siren", 0);
    button.click();
    controls.show();
    expect(button.hasAttribute("data-lit")).toBe(true);
    while (session.world.traffic.hasSiren(0)) play(1);
    expect(button.hasAttribute("data-lit")).toBe(false);
  });

  it("say that nothing moves yet if it's paused", () => {
    const { player } = openControls();
    player.isPaused = true;
    sendButton("car", 1).click();
    expect(textOf("status")).toBe("A car is coming from the east. Press Play or Step to see it.");
  });

  it("do nothing after these controls have ended", () => {
    const { session, life } = openControls();
    life.abort();
    const cars = session.world.traffic.carsOn(1);
    sendButton("car", 1).click();
    expect(session.world.traffic.carsOn(1)).toBe(cars);
  });
});

describe("pause, step and speed", () => {
  it("change the player, and their own names", () => {
    const { player, session, controls } = openControls();
    element("pause").click();
    controls.show();
    expect(player.isPaused).toBe(true);
    expect(textOf("pause-text")).toBe("Play");
    expect(element("pause-icon").getAttribute("href")).toBe("#i-play");
    const { ticks } = session.world;
    element("step").click();
    expect(session.world.ticks).toBe(ticks + 1);
    element("pause").click();
    controls.show();
    expect(textOf("pause-text")).toBe("Pause");
    choose(element("pace"), "4");
    expect(player.pace).toBe(4);
  });

  it("say why it's paused from the start, for someone who asked for less motion", () => {
    openControls({ isCalm: true });
    expect(textOf("status")).toMatch(/^Paused, because you asked for less motion/);
  });
});

describe("the two plates", () => {
  it("switch the controller, which clears the road", () => {
    const { session, controls } = openControls();
    const { world } = session;
    choose(element("plates"), "twin");
    controls.show();
    expect(session.name).toBe("twin");
    expect(session.world).not.toBe(world);
    expect(textOf("status")).toMatch(/^The twin runs the lights now/);
    choose(element("plates"), "proved");
    expect(session.name).toBe("proved");
  });

  it("count the crashes, and the page says which rule the lights broke", () => {
    const { session, play } = openControls();
    choose(element("plates"), "twin");
    while (session.counts.twin.crashes === 0) {
      element("everything").click();
      play(10);
    }
    expect(textOf("twin-crashes")).toBe(String(session.counts.twin.crashes));
    expect(textOf("proved-crashes")).toBe("0");
    expect(textOf("status")).toMatch(/^Crash on the twin! \w+ straight went from green to red/);
    session.counts.twin = { crashes: 1, through: 1 };
    play(0.1);
    expect(textOf("twin-unit")).toBe("crash");
    expect(textOf("twin-through")).toBe("1 car");
  });

  it("are what the page points at after a while of everything at once with no crash", () => {
    const { play } = openControls();
    element("everything").click();
    expect(textOf("aside")).toBe("Cars, sirens and walkers are coming from every side.");
    play(30);
    expect(textOf("status")).toBe("No crash. Now switch to the twin and do the same.");
  });
});

describe("the replay", () => {
  it("turns off what would disturb it, and says why", () => {
    const { session, controls, player } = openControls();
    player.isPaused = true;
    element("replay").click();
    controls.show();
    expect(player.isPaused).toBe(false);
    expect(session.isReplaying).toBe(true);
    expect(textOf("replay-text")).toBe("Stop the replay");
    expect(element("plates").hasAttribute("disabled")).toBe(true);
    const { length } = session.world.traffic.vehicles;
    for (const button of [sendButton("car", 0), element("everything")]) {
      expect(isOff(button)).toBe(true);
      button.click();
      expect(textOf("status")).toMatch(/^The replay sends its own cars and sirens/);
    }
    expect(session.world.traffic.vehicles).toHaveLength(length);
  });

  it("stops at a second press", () => {
    const { session, controls } = openControls();
    element("replay").click();
    element("replay").click();
    controls.show();
    expect(session.isReplaying).toBe(false);
    expect(textOf("replay-text")).toBe("Replay the crash");
    expect(isOff(element("everything"))).toBe(false);
  });

  it("ends with what happened on each of the two", () => {
    const { session, play } = openControls();
    element("replay").click();
    while (session.isReplaying) play(1);
    expect(textOf("status")).toMatch(
      /^Same cars, same sirens: \d crash(es)? on the twin, none on the proved controller\.$/,
    );
    expect(element("plate-proved")).toHaveProperty("checked", true);
  });
});

describe("the page's own words", () => {
  it("describe the drawing once a tick", () => {
    const { session, play } = openControls();
    play(1);
    const before = element("scene").getAttribute("aria-label");
    expect(before).toMatch(/^The intersection from above\. /);
    session.world.sendEverything();
    play(2);
    expect(element("scene").getAttribute("aria-label")).not.toBe(before);
  });

  it("reach the page's failure handler if a controller fails on a press", () => {
    const { session, failures } = openControls();
    const failure = new Error("unreachable");
    session.world.step = () => {
      throw failure;
    };
    element("step").click();
    expect(failures).toEqual([failure]);
  });
});
