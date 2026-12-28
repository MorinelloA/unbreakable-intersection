import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUMP_LASTS } from "../../../site/app/scene/bumps.mjs";
import { COLORS } from "../../../site/app/scene/colors.mjs";
import { Scene } from "../../../site/app/scene/scene.mjs";
import { STEPS_PER_TICK } from "../../../site/core/sim/driving.mjs";
import { CARS, SIRENS } from "../../../site/core/sim/traffic.mjs";
import { World } from "../../../site/core/sim/world.mjs";
import { loadNamed } from "../../support/engines.mjs";
import { fakeCanvases } from "../../support/pens.mjs";
import { busyWorld, run } from "../../support/worlds.mjs";

const proved = await loadNamed("proved");
const twin = await loadNamed("twin");

/** The color of a cartoon bump's star. */
const STAR = "#ff8a1f";
const DARK = { left: false, right: false };
const NOW = { later: 0, pace: 1, beacon: { left: true, right: false } };

/** @type {import("../../support/pens.mjs").FakePen[]} */
let pens = [];

function sceneWithPens() {
  const scene = new Scene(document.createElement("canvas"), document.createElement("canvas"));
  const [mat, top] = pens;
  if (!mat || !top) throw new Error("The scene didn't ask for its pens");
  return { scene, mat, top };
}

beforeEach(() => {
  pens = fakeCanvases();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("the scene", () => {
  it("says so if the browser can't draw", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(sceneWithPens).toThrow("This browser can't draw on a canvas");
  });

  it("draws sharply, but with no more dots than anyone can see", () => {
    const { scene, mat, top } = sceneWithPens();
    scene.resize(343, 2);
    expect([mat.canvas.width, top.canvas.height]).toEqual([686, 686]);
    scene.resize(343, 5);
    expect(top.canvas.width).toBe(3 * 343);
    scene.resize(0, 1);
    expect(top.canvas.width).toBe(1);
  });

  it("draws the mat only when the size changes", () => {
    const { scene, mat, top } = sceneWithPens();
    scene.resize(343, 2);
    const drawn = mat.fills.length;
    expect(drawn).toBeGreaterThan(50);
    expect(mat.open).toBe(0);
    scene.draw(new World(proved, { seed: 1, hasArrivals: false }), NOW);
    expect(mat.fills).toHaveLength(drawn);
    expect(top.fills.length).toBeGreaterThan(0);
  });

  it("draws every vehicle where it is, or a little later along its way", () => {
    const { scene, top } = sceneWithPens();
    const world = new World(proved, { seed: 1, hasArrivals: false });
    world.sendCar(0, "straight");
    run(world, 1);
    const [car] = world.traffic.vehicles;
    if (!car) throw new Error("no car");
    scene.draw(world, { ...NOW, later: 0 });
    const isBody = ({ x = 0, y = 0 }) => Math.hypot(x - car.x, y - car.y) < 0.01;
    expect(top.fills.some(isBody)).toBe(true);
    top.fills = [];
    scene.draw(world, { ...NOW, later: 0.02 });
    const isAhead = ({ x = 0, y = 0 }) =>
      Math.hypot(x - car.x, y - car.y - 0.02 * car.speed) < 0.01;
    expect(top.fills.some(isAhead)).toBe(true);
  });

  it("draws every kind of vehicle, and everyone on foot", () => {
    const { scene, top } = sceneWithPens();
    const world = busyWorld(proved, 3);
    world.sendEverything();
    run(world, 20);
    const names = new Set(world.traffic.vehicles.map(({ model }) => model.name));
    for (const model of [...CARS, ...SIRENS]) {
      if (!names.has(model.name)) world.traffic.send(names.size % 4, "straight", model, 0.5);
    }
    scene.draw(world, NOW);
    expect(top.open).toBe(0);
    const { vehicles } = world.traffic;
    expect(top.fills.length).toBeGreaterThan(5 * vehicles.length + 2 * world.people.walkers.length);
  });

  it("draws toys that look the same only once, and once more after the size changes", () => {
    const { scene, top } = sceneWithPens();
    const world = new World(proved, { seed: 1, hasArrivals: false });
    const [mini] = CARS;
    if (!mini) throw new Error("no cars");
    for (const arm of [0, 1, 2]) world.traffic.send(arm, "straight", mini, 0.5);
    run(world, 1);
    scene.draw(world, NOW);
    scene.draw(world, NOW);
    // The mat, the board and one car.
    expect(pens).toHaveLength(3);
    expect(pens.at(2)?.open).toBe(0);
    const ofOneCar = pens.at(2)?.fills.length ?? 0;
    expect(ofOneCar).toBeGreaterThan(5);
    expect(top.fills.length).toBeGreaterThanOrEqual(6 * ofOneCar);
    scene.resize(343, 2);
    scene.draw(world, NOW);
    expect(pens).toHaveLength(4);
  });

  it("makes a toy's picture twice as sharp as the board", () => {
    const { scene } = sceneWithPens();
    scene.resize(600, 1);
    const world = new World(proved, { seed: 1, hasArrivals: false });
    world.sendCar(0, "straight");
    run(world, 1);
    scene.draw(world, NOW);
    const [car] = world.traffic.vehicles;
    // The board is 60 meters wide, so 10 dots to a meter, and the toy's outline takes up some more.
    expect(pens.at(2)?.canvas.width).toBeGreaterThan(20 * (car?.length ?? 0));
    expect(pens.at(2)?.canvas.width).toBeLessThan(24 * (car?.length ?? 0));
  });

  it("lights a siren's lamps by turns, and shows it without color too", () => {
    const { scene, top } = sceneWithPens();
    const world = new World(proved, { seed: 1, hasArrivals: false });
    world.sendSiren(0);
    run(world, 1);
    /** @param {{ left: boolean, right: boolean }} beacon */
    const colors = (beacon) => {
      top.fills = [];
      scene.draw(world, { ...NOW, beacon });
      return top.fills.map(({ color }) => color);
    };
    expect(colors({ left: true, right: false })).toContain(COLORS.beaconBlue);
    expect(colors({ left: false, right: true })).toContain(COLORS.beaconRed);
    const white = "rgb(255 255 255 / 0.95)";
    expect(colors(DARK)).not.toContain(white);
    expect(colors({ left: true, right: true }).filter((color) => color === white)).toHaveLength(2);
  });
});

describe("a bump", () => {
  /** A world in which two vehicles have just crashed. */
  function crashedWorld() {
    const world = busyWorld(twin, 1);
    world.sendEverything();
    while (world.crashes.length === 0 && world.ticks < 200) world.step();
    expect(world.crashes).toHaveLength(1);
    return world;
  }

  it("shows a star that is gone a little later", () => {
    const { scene, top } = sceneWithPens();
    const world = crashedWorld();
    const [crash] = world.crashes;
    scene.draw(world, { ...NOW, later: 0.2 });
    const [star] = top.fills.filter(({ color }) => color === STAR);
    expect(star).toBeDefined();
    const away = Math.hypot((star?.x ?? 0) - (crash?.x ?? 0), (star?.y ?? 0) - (crash?.y ?? 0));
    expect(away).toBeLessThan(6);
    top.fills = [];
    scene.draw(world, { ...NOW, later: BUMP_LASTS + 0.01 });
    expect(top.fills.filter(({ color }) => color === STAR)).toEqual([]);
  });

  it("lasts as long for the visitor when time runs faster", () => {
    const { scene, top } = sceneWithPens();
    const world = crashedWorld();
    // Two of the world's seconds ago. At 4×, that's half a second for the visitor.
    for (const crash of world.crashes) crash.step = world.steps - 1 - 2 * STEPS_PER_TICK;
    const hasBump = (/** @type {number} */ pace) => {
      top.fills = [];
      scene.draw(world, { ...NOW, pace });
      return top.fills.some(({ color }) => color === STAR);
    };
    expect(hasBump(1)).toBe(false);
    expect(hasBump(4)).toBe(true);
  });
});
