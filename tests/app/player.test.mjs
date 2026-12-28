import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Player } from "../../site/app/player.mjs";

/** @typedef {import("../../site/core/session.mjs").Session} Session */
/** @typedef {import("../../site/app/scene/scene.mjs").Scene} Scene */
/** @typedef {Parameters<Scene["draw"]>[1]} Moment */

/** @type {Map<number, (now: number) => void>} */
let frames = new Map();
let now = 0;

/**
 * Lets the browser draw some frames.
 * @param {number} count
 * @param {number} [apart] How many milliseconds lie between two.
 */
function drawFrames(count, apart = 1000 / 64) {
  for (let frame = 0; frame < count; frame++) {
    now += apart;
    const waiting = [...frames.values()];
    frames.clear();
    for (const draw of waiting) draw(now);
  }
}

beforeEach(() => {
  frames = new Map();
  now = 0;
  let count = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (/** @type {(now: number) => void} */ draw) => {
    frames.set(++count, draw);
    return count;
  });
  vi.stubGlobal("cancelAnimationFrame", (/** @type {number} */ id) => frames.delete(id));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** @param {{ isCalm?: boolean }} [options] */
function playerWithParts({ isCalm = false } = {}) {
  const world = { steps: 0 };
  const step = vi.fn(() => {
    world.steps++;
  });
  const session = { world, step };
  const scene = { draw: vi.fn((/** @type {unknown} */ _, /** @type {Moment} */ _moment) => {}) };
  const [onFrame, onFailure] = [vi.fn(), vi.fn()];
  const player = new Player({
    session: /** @type {Session} */ (/** @type {unknown} */ (session)),
    scene: /** @type {Scene} */ (/** @type {unknown} */ (scene)),
    ...{ isCalm, onFrame, onFailure },
  });
  player.start();
  return { player, world, session, scene, onFrame, onFailure };
}

describe("the player", () => {
  it("takes 32 steps a second, and draws once for each frame", () => {
    const { world, scene, onFrame } = playerWithParts();
    drawFrames(64);
    expect(world.steps).toBe(32);
    expect(scene.draw).toHaveBeenCalledTimes(64);
    expect(onFrame).toHaveBeenCalledTimes(64);
  });

  it("goes faster and slower", () => {
    const { player, world } = playerWithParts();
    player.pace = 4;
    drawFrames(64);
    expect(world.steps).toBe(128);
    player.pace = 0.5;
    drawFrames(64);
    expect(world.steps).toBe(144);
  });

  it("goes on drawing while it's paused, but nothing moves", () => {
    const { player, world, scene } = playerWithParts();
    player.isPaused = true;
    drawFrames(64);
    expect(world.steps).toBe(0);
    expect(scene.draw).toHaveBeenCalledTimes(64);
  });

  it("steps to the end of the tick, and pauses there", () => {
    const { player, world } = playerWithParts();
    drawFrames(10);
    expect(world.steps).toBe(5);
    player.stepOneTick();
    expect(world.steps).toBe(32);
    player.stepOneTick();
    expect(world.steps).toBe(64);
    drawFrames(10);
    expect(world.steps).toBe(64);
  });

  it("lets a siren's lamps take turns, with no more than three flashes a second", () => {
    const { scene } = playerWithParts();
    drawFrames(64);
    const lit = scene.draw.mock.calls.map(([, { beacon }]) => beacon.left);
    const changes = lit.filter((isLit, index) => index > 0 && isLit !== lit.at(index - 1));
    expect(changes.length).toBeGreaterThan(2);
    // Two changes make one flash.
    expect(changes.length / 2).toBeLessThanOrEqual(3);
  });
});

describe("the player, for someone who asked for less motion,", () => {
  it("starts paused, and then moves one whole tick at a time with nothing flashing", () => {
    const { player, world, scene } = playerWithParts({ isCalm: true });
    drawFrames(64);
    expect(world.steps).toBe(0);
    player.isPaused = false;
    const seen = new Set();
    for (let frame = 0; frame < 130; frame++) {
      drawFrames(1);
      seen.add(world.steps);
    }
    expect([...seen]).toEqual([0, 32, 64]);
    const moments = scene.draw.mock.calls.map(([, moment]) => moment);
    expect(moments.every(({ later }) => later === 0)).toBe(true);
    expect(new Set(moments.map(({ beacon }) => JSON.stringify(beacon))).size).toBe(1);
  });

  it("stops at the end of a tick when they ask for it in the middle of a run", () => {
    const { player, world } = playerWithParts();
    drawFrames(10);
    player.calm(true);
    expect(player.isPaused).toBe(true);
    expect(world.steps).toBe(32);
    player.calm(false);
    expect(player.isPaused).toBe(true);
  });
});

describe("a controller that fails", () => {
  const failure = new Error("unreachable");

  it("stops everything if it happens during a frame", () => {
    const { session, scene, onFailure } = playerWithParts();
    drawFrames(4);
    session.step.mockImplementation(() => {
      throw failure;
    });
    drawFrames(4);
    const drawn = scene.draw.mock.calls.length;
    drawFrames(4);
    expect(onFailure).toHaveBeenCalledExactlyOnceWith(failure);
    expect(scene.draw).toHaveBeenCalledTimes(drawn);
    expect(frames.size).toBe(0);
  });

  it("stops everything if it happens on a press", () => {
    const { player, scene, onFailure } = playerWithParts();
    player.attempt(() => {
      throw failure;
    });
    drawFrames(4);
    expect(onFailure).toHaveBeenCalledExactlyOnceWith(failure);
    expect(scene.draw).not.toHaveBeenCalled();
  });
});
