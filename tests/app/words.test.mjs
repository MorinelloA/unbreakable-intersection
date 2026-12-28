import { describe, expect, it } from "vitest";
import {
  called,
  counted,
  describe as describeWorld,
  grouped,
  sayInputs,
  sayNews,
  sayPress,
  saySwitch,
} from "../../site/app/words.mjs";
import { World } from "../../site/core/sim/world.mjs";
import { loadNamed } from "../support/engines.mjs";
import { everyLight, run } from "../support/worlds.mjs";

const proved = await loadNamed("proved");

describe("numbers", () => {
  it("are grouped, and take the right word", () => {
    expect(grouped(6603264)).toBe("6,603,264");
    expect(counted(1, "crash", "crashes")).toBe("1 crash");
    expect(counted(0, "crash", "crashes")).toBe("0 crashes");
  });
});

describe("a press", () => {
  it.each([
    ["car", 0, true, "A car is coming from the north."],
    ["car", 3, false, "The west road is full. Some cars have to leave first."],
    ["siren", 1, true, "A siren is coming from the east."],
    ["siren", 2, false, "The siren in the south has to get through first."],
    ["walker", 0, true, "Someone pressed the walk button on the north-east corner."],
    ["walker", 2, false, "The south-west corner is full. People there are waiting for WALK."],
  ])("on %s %i (sent: %s) says what it did", (what, at, isSent, text) => {
    expect(sayPress(what, at, isSent)).toBe(text);
  });
});

describe("the news", () => {
  it("names the controller that crashed, and the rule that its lights broke", () => {
    expect(sayNews({ what: "crash", name: "twin", brokenRule: "A light skipped its yellow" })).toBe(
      "Crash on the twin! A light skipped its yellow.",
    );
  });

  it("doesn't blame the lights for a crash that isn't theirs", () => {
    expect(sayNews({ what: "crash", name: "proved", brokenRule: null })).toBe(
      "Crash on the proved controller! No light broke a rule, so the drivers got it wrong.",
    );
  });

  it("tells the replay's story, with the crashes that there really were", () => {
    expect(sayNews({ what: "replay-part", name: "twin" })).toContain("First the twin.");
    expect(sayNews({ what: "replay-part", name: "proved" })).toContain(called("proved"));
    expect(sayNews({ what: "replay-over", crashes: { twin: 2, proved: 0 } })).toBe(
      "Same cars, same sirens: 2 crashes on the twin, none on the proved controller.",
    );
    expect(sayNews({ what: "replay-over", crashes: { twin: 1, proved: 3 } })).toBe(
      "Same cars, same sirens: 1 crash on the twin, 3 on the proved controller.",
    );
  });

  it("says who runs the lights after a switch", () => {
    expect(saySwitch("twin")).toMatch(/^The twin runs the lights now/);
    expect(saySwitch("proved")).toMatch(/^The proved controller runs the lights now/);
  });
});

describe("the description of the drawing", () => {
  it("says so if every light is red", () => {
    const world = new World(proved, { seed: 1, hasArrivals: false });
    expect(describeWorld(world)).toBe(
      "The intersection from above. Every light is red. 0 vehicles and 0 people on it.",
    );
  });

  it("names the lights that aren't red, and counts who's there", () => {
    const world = new World(proved, { seed: 1, hasArrivals: false });
    world.sendCar(0, "straight");
    run(world, 12);
    expect(describeWorld(world)).toBe(
      "The intersection from above. Green: north straight, south straight. 1 vehicle and 0 people on it.",
    );
    world.lamps = everyLight(1);
    expect(describeWorld(world)).toContain("Yellow: north straight, north left, north crosswalk,");
  });
});

describe("a list of inputs", () => {
  it("takes equal ones in a row together", () => {
    expect(sayInputs([0, 0, 32, 0, 64])).toBe(
      "nothing for 2 seconds, then a siren in the north for 1 second, then nothing for 1 second, then a siren in the east for 1 second",
    );
  });

  it("names every siren, and shows any other input as its number", () => {
    expect(sayInputs([32 + 128, 5])).toBe(
      "a siren in the north and the south for 1 second, then input 5 for 1 second",
    );
  });
});
