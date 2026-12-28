import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { engineFile } from "../support/engines.mjs";
import { element, openPage, sendButton, textOf } from "../support/page.mjs";
import { FakePen, fakeCanvases } from "../support/pens.mjs";

/** @type {((now: number) => void)[]} */
let frames = [];
/** Which engine files the server has. */
let served = new Set(["proved", "twin"]);

/** @param {string | URL} url */
async function answer(url) {
  const name = String(url).includes("twin") ? "twin" : "proved";
  if (!served.has(name)) return new Response("", { status: 404 });
  return new Response(new Uint8Array(await engineFile(name)));
}

/** @param {{ isCalm?: boolean }} [options] */
async function openMain({ isCalm = false } = {}) {
  const lessMotion = Object.assign(new EventTarget(), { matches: isCalm });
  vi.stubGlobal("matchMedia", () => lessMotion);
  vi.resetModules();
  await import("../../site/app/main.mjs");
  return { lessMotion };
}

beforeEach(() => {
  frames = [];
  served = new Set(["proved", "twin"]);
  openPage();
  vi.stubGlobal("fetch", answer);
  vi.stubGlobal("requestAnimationFrame", (/** @type {(now: number) => void} */ draw) =>
    frames.push(draw),
  );
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: () => {} } });
  fakeCanvases();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Lets the browser draw the next frame. */
function drawFrame() {
  const waiting = frames;
  frames = [];
  for (const draw of waiting) draw(performance.now());
}

describe("the page", () => {
  it("opens the road when both controllers are there", async () => {
    await openMain();
    expect(element("cover").hidden).toBe(true);
    drawFrame();
    expect(element("scene").getAttribute("aria-label")).toMatch(/^The intersection from above\. /);
    sendButton("car", 0).click();
    expect(textOf("aside")).toBe("A car is coming from the north.");
  });

  it("keeps it closed if a controller doesn't load, and opens it on a second try", async () => {
    served.delete("twin");
    await openMain();
    expect(element("cover").hidden).toBe(false);
    expect(textOf("cover-text")).toBe(
      "The road is closed, because a controller isn't working. twin.wasm didn't load (404).",
    );
    expect(element("again").hidden).toBe(false);
    expect(frames).toEqual([]);
    served.add("twin");
    element("again").click();
    expect(textOf("cover-text")).toBe("Loading the two controllers");
    expect(element("again").hidden).toBe(true);
    await vi.waitFor(() => expect(element("cover").hidden).toBe(true));
  });

  it("closes it if a controller fails later, and ends the controls", async () => {
    await openMain();
    const failure = new Error("unreachable");
    vi.spyOn(FakePen.prototype, "clearRect").mockImplementation(() => {
      throw failure;
    });
    drawFrame();
    expect(element("cover").hidden).toBe(false);
    expect(textOf("cover-text")).toContain("unreachable");
    expect(frames).toEqual([]);
    sendButton("car", 0).click();
    expect(textOf("aside")).toBe("");
  });

  it("starts paused for less motion, and pauses when that's turned on later", async () => {
    const { lessMotion } = await openMain({ isCalm: true });
    expect(textOf("status")).toMatch(/^Paused/);
    drawFrame();
    expect(textOf("pause-text")).toBe("Play");
    element("pause").click();
    drawFrame();
    expect(textOf("pause-text")).toBe("Pause");
    lessMotion.dispatchEvent(Object.assign(new Event("change"), { matches: true }));
    drawFrame();
    expect(textOf("pause-text")).toBe("Play");
  });
});
