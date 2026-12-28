// Starts the page: loads both controllers, then runs a session with them until the visitor leaves.
import { Session } from "../core/session.mjs";
import { CheckAll } from "./check-all.mjs";
import { Controls } from "./controls.mjs";
import { find, setText } from "./dom.mjs";
import { loadEngines } from "./engines.mjs";
import { Player } from "./player.mjs";
import { Letters } from "./scene/letters.mjs";
import { Scene } from "./scene/scene.mjs";

/** @typedef {import("./engines.mjs").Engine} Engine */

const board = find("board", HTMLElement);
const cover = find("cover", HTMLElement);
const coverText = find("cover-text", HTMLElement);
const again = find("again", HTMLButtonElement);
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

const scene = new Scene(find("mat", HTMLCanvasElement), find("scene", HTMLCanvasElement));
const fit = () => scene.resize(board.clientWidth, devicePixelRatio);
fit();
new ResizeObserver(fit).observe(board);

/** @param {unknown} error */
function closeTheRoad(error) {
  const why = error instanceof Error ? error.message : String(error);
  cover.hidden = false;
  cover.dataset["state"] = "failed";
  setText(coverText, `The road is closed, because a controller isn't working. ${why}.`);
  again.hidden = false;
}

/** @param {{ proved: Engine, twin: Engine }} engines */
function open(engines) {
  const { proved, twin } = engines;
  const life = new AbortController();
  const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
  const session = new Session({ proved: proved.controller, twin: twin.controller }, seed);
  const player = new Player({
    session,
    scene,
    isCalm: lessMotion.matches,
    onFrame: () => controls.show(),
    onFailure: (error) => {
      life.abort();
      closeTheRoad(error);
    },
  });
  const controls = new Controls(session, player, life.signal);
  new CheckAll(engines).listen(life.signal);
  const calm = (/** @type {MediaQueryListEvent} */ { matches }) =>
    player.attempt(() => player.calm(matches));
  lessMotion.addEventListener("change", calm, { signal: life.signal });
  cover.hidden = true;
  player.start();
}

async function start() {
  cover.dataset["state"] = "loading";
  setText(coverText, "Loading the two controllers");
  again.hidden = true;
  try {
    const engines = await loadEngines();
    // Without its font the road still works, with other letters.
    await Letters.load().catch(() => {});
    open(engines);
  } catch (error) {
    closeTheRoad(error);
  }
}

again.addEventListener("click", () => void start());
await start();
