import { afterEach, describe, expect, it, vi } from "vitest";
import { checkEveryCase } from "../../site/app/check-worker.mjs";
import { engineFile } from "../support/engines.mjs";

/** @typedef {import("../../site/app/check-worker.mjs").Report} Report */

/** @param {"proved" | "twin"} name */
async function reportsOn(name) {
  /** @type {Report[]} */
  const reports = [];
  const { buffer, byteOffset, byteLength } = await engineFile(name);
  const bytes = /** @type {ArrayBuffer} */ (buffer.slice(byteOffset, byteOffset + byteLength));
  await checkEveryCase(bytes, (report) => reports.push(report));
  const last = reports.at(-1);
  if (!last) throw new Error("no report");
  return { reports, last };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the check of every case", () => {
  it("passes the proved controller in all 6,603,264, and says how far it is on the way", async () => {
    const { reports, last } = await reportsOn("proved");
    expect(last).toMatchObject({ done: true, broken: null, states: 12_897, cases: 6_603_264 });
    expect(reports.length).toBeGreaterThan(5);
    expect(reports.slice(0, -1).every(({ done }) => !done)).toBe(true);
    const cases = reports.map((report) => report.cases);
    expect(cases).toEqual(cases.toSorted((a, b) => a - b));
    expect(last.seconds).toBeGreaterThan(0);
  }, 60_000);

  it("stops at the first broken rule, with the shortest way there", async () => {
    const { last } = await reportsOn("twin");
    expect(last.done).toBe(true);
    expect(last.cases).toBeLessThan(6_603_264);
    expect(last.broken?.rule).toBe("North straight went from green to red with no yellow");
    expect(last.broken?.inputs).toHaveLength(14);
  }, 60_000);
});

describe("the worker's messages", () => {
  it("say so if the file isn't an engine", async () => {
    const post = vi.spyOn(globalThis, "postMessage").mockImplementation(() => {});
    dispatchEvent(new MessageEvent("message", { data: { bytes: new ArrayBuffer(8) } }));
    await vi.waitFor(() => expect(post).toHaveBeenCalled());
    const [[answer] = []] = post.mock.calls;
    expect(answer).toHaveProperty("error");
  });
});
