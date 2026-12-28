import { describe, expect, it } from "vitest";
import { Session } from "../../site/core/session.mjs";
import { loadNamed } from "../support/engines.mjs";
import { run } from "../support/worlds.mjs";

const controllers = { proved: await loadNamed("proved"), twin: await loadNamed("twin") };
const fresh = () => new Session(controllers, 11);

/**
 * Plays the replay to its end and gives the news on the way.
 * @param {Session} session
 */
function playReplay(session) {
  session.startReplay();
  const news = session.takeNews();
  while (session.isReplaying) {
    session.step();
    news.push(...session.takeNews());
  }
  return news;
}

describe("a session", () => {
  it("starts on the proved controller, with traffic, and with nobody counted yet", () => {
    const { name, world, counts } = fresh();
    expect(name).toBe("proved");
    expect(world.traffic.vehicles.length).toBeGreaterThan(0);
    expect(counts.proved).toEqual({ crashes: 0, through: 0 });
  });

  it("clears the road when the other controller takes over", () => {
    const session = fresh();
    const { world } = session;
    session.use("proved");
    expect(session.world).toBe(world);
    session.use("twin");
    expect(session.name).toBe("twin");
    expect(session.world).not.toBe(world);
    expect(session.world.crashes).toEqual([]);
  });

  it("keeps a count for each controller", () => {
    const session = fresh();
    run(session, 60, (step) => step % 640 === 0 && session.world.sendEverything());
    const { through } = session.counts.proved;
    expect(session.counts.proved.crashes).toBe(0);
    expect(through).toBeGreaterThan(5);
    expect(session.takeNews()).toEqual([]);
    session.use("twin");
    run(session, 60, (step) => step % 640 === 0 && session.world.sendEverything());
    expect(session.counts.proved.through).toBe(through);
    expect(session.counts.twin.crashes).toBe(session.world.crashes.length);
    expect(session.counts.twin.crashes).toBeGreaterThan(0);
    const [crash] = session.takeNews();
    expect(crash).toMatchObject({ what: "crash", name: "twin" });
    expect(crash).toHaveProperty("brokenRule", session.world.brokenRule);
    expect(session.takeNews()).toEqual([]);
  });

  it.each(/** @type {const} */ (["proved", "twin"]))(
    "replays the crash on the twin and then on the proved controller, and goes back to %s",
    (name) => {
      const session = fresh();
      session.use(name);
      const news = playReplay(session);
      const { crashes } = session.counts.twin;
      expect(crashes).toBeGreaterThan(0);
      expect(news.at(0)).toEqual({ what: "replay-part", name: "twin" });
      expect(news.filter(({ what }) => what === "crash")).toHaveLength(crashes);
      expect(news.at(-2)).toEqual({ what: "replay-part", name: "proved" });
      expect(news.at(-1)).toEqual({ what: "replay-over", crashes: { proved: 0, twin: crashes } });
      expect(session.counts.proved).toEqual({ crashes: 0, through: 8 });
      expect(session.name).toBe(name);
      expect(session.world.crashes).toEqual([]);
    },
  );

  it("can't change controllers or start again during a replay, but can stop it", () => {
    const session = fresh();
    session.startReplay();
    const { world } = session;
    session.use("proved");
    session.startReplay();
    expect(session.name).toBe("twin");
    expect(session.world).toBe(world);
    session.stopReplay();
    expect(session.isReplaying).toBe(false);
    expect(session.name).toBe("proved");
    const live = session.world;
    session.stopReplay();
    expect(session.world).toBe(live);
  });
});
