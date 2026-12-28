// The buttons. They tell the session and the player what to do, and show what those two are up to.
import { find, setAttribute, setOff, setText } from "./dom.mjs";
import { counted, describe, grouped, sayNews, sayPress, saySwitch } from "./words.mjs";

/** @typedef {import("../core/session.mjs").Session} Session */
/** @typedef {import("../core/session.mjs").Name} Name */
/** @typedef {import("./player.mjs").Player} Player */
/** @typedef {"car" | "siren" | "walker"} Sent */

const WHILE_REPLAYING = "The replay sends its own cars and sirens. Stop it to send yours.";
const CALM =
  "Paused, because you asked for less motion. Press Play, or Step for one second at a time.";
/** After this many ticks of everything at once with no crash, it's time to point at the twin. */
const PATIENCE = 25;

/** The buttons on the board, with what each one sends and where. */
function sendButtons() {
  return [...document.querySelectorAll("button[data-send]")].map((button) => {
    const what = /** @type {Sent} */ (button.getAttribute("data-send"));
    return { button, what, side: Number(button.getAttribute("data-side")) };
  });
}

/** @param {Name} name */
const plateOf = (name) => ({
  radio: find(`plate-${name}`, HTMLInputElement),
  crashes: find(`${name}-crashes`, HTMLElement),
  unit: find(`${name}-unit`, HTMLElement),
  through: find(`${name}-through`, HTMLElement),
});

export class Controls {
  #session;
  #player;
  #sends = sendButtons();
  #plates = { proved: plateOf("proved"), twin: plateOf("twin") };
  #switches = find("plates", HTMLFieldSetElement);
  #everything = find("everything", HTMLButtonElement);
  #pauseIcon = find("pause-icon", SVGUseElement);
  #pauseText = find("pause-text", HTMLElement);
  #replayText = find("replay-text", HTMLElement);
  #scene = find("scene", HTMLCanvasElement);
  /** What everyone gets to read. */
  #status = find("status", HTMLElement);
  /** What only a screen reader says, because the board shows it. */
  #aside = find("aside", HTMLElement);
  #tick = -1;
  /** @type {number | null} How many ticks the proved controller has had since "Send everything". */
  #patience = null;

  /**
   * @param {Session} session
   * @param {Player} player
   * @param {AbortSignal} signal Ends when these controls no longer count.
   */
  constructor(session, player, signal) {
    this.#session = session;
    this.#player = player;
    /** @type {(element: Element, type: string, act: (event: Event) => void) => void} */
    const on = (element, type, act) =>
      element.addEventListener(type, (event) => player.attempt(() => act(event)), { signal });
    for (const { button, what, side } of this.#sends) {
      on(button, "click", () => this.#send(what, side));
    }
    on(this.#everything, "click", () => this.#sendEverything());
    on(this.#switches, "change", ({ target }) => this.#switch(target));
    on(find("replay", HTMLElement), "click", () => this.#toggleReplay());
    on(find("step", HTMLElement), "click", () => player.stepOneTick());
    on(find("pause", HTMLElement), "click", () => (player.isPaused = !player.isPaused));
    on(find("pace", HTMLElement), "change", ({ target }) => {
      if (target instanceof HTMLInputElement) player.pace = Number(target.value);
    });
    if (player.isPaused) setText(this.#status, CALM);
    this.show();
  }

  /**
   * @param {Sent} what
   * @param {number} side
   */
  #send(what, side) {
    const { world, isReplaying } = this.#session;
    if (isReplaying) this.#refuse(WHILE_REPLAYING);
    else if (world.send(what, side)) this.#confirm(sayPress(what, side, true));
    else this.#refuse(sayPress(what, side, false));
  }

  #sendEverything() {
    if (this.#session.isReplaying) {
      this.#refuse(WHILE_REPLAYING);
      return;
    }
    this.#session.world.sendEverything();
    this.#patience ??= 0;
    this.#confirm("Cars, sirens and walkers are coming from every side.");
  }

  /** @param {string} why Why a press did nothing. */
  #refuse(why) {
    setText(this.#status, why);
  }

  /** @param {string} what What a press did. The board shows it, unless it's paused. */
  #confirm(what) {
    if (this.#player.isPaused) setText(this.#status, `${what} Press Play or Step to see it.`);
    else setText(this.#aside, what);
  }

  #toggleReplay() {
    this.#patience = null;
    if (this.#session.isReplaying) {
      this.#session.stopReplay();
      setText(this.#status, "The replay has stopped. The road is yours again.");
    } else {
      this.#session.startReplay();
      this.#player.isPaused = false;
    }
  }

  /** @param {EventTarget | null} target */
  #switch(target) {
    if (!(target instanceof HTMLInputElement)) return;
    const name = target.value === "twin" ? "twin" : "proved";
    this.#session.use(name);
    this.#patience = null;
    setText(this.#status, saySwitch(name));
  }

  /** Brings the page in line with the session. It's called after every frame. */
  show() {
    const { world } = this.#session;
    for (const news of this.#session.takeNews()) setText(this.#status, sayNews(news));
    this.#showPlaying();
    this.#showCounts();
    this.#showRoom();
    if (world.ticks === this.#tick) return;
    this.#tick = world.ticks;
    this.#scene.setAttribute("aria-label", describe(world));
    if (this.#patience !== null && ++this.#patience === PATIENCE) this.#pointAtTheTwin();
  }

  #pointAtTheTwin() {
    if (this.#session.name === "twin" || this.#session.counts.proved.crashes > 0) return;
    setText(this.#status, "No crash. Now switch to the twin and do the same.");
  }

  #showPlaying() {
    const { isPaused } = this.#player;
    const { isReplaying, name } = this.#session;
    setText(this.#pauseText, isPaused ? "Play" : "Pause");
    setAttribute(this.#pauseIcon, "href", isPaused ? "#i-play" : "#i-pause");
    setText(this.#replayText, isReplaying ? "Stop the replay" : "Replay the crash");
    this.#switches.disabled = isReplaying;
    (name === "twin" ? this.#plates.twin : this.#plates.proved).radio.checked = true;
  }

  #showCounts() {
    const { counts } = this.#session;
    for (const [plate, { crashes, through }] of /** @type {const} */ ([
      [this.#plates.proved, counts.proved],
      [this.#plates.twin, counts.twin],
    ])) {
      setText(plate.crashes, grouped(crashes));
      setText(plate.unit, crashes === 1 ? "crash" : "crashes");
      setText(plate.through, counted(through, "car", "cars"));
    }
  }

  /** Marks the buttons that can't send anything for now. */
  #showRoom() {
    const { world, isReplaying } = this.#session;
    for (const { button, what, side } of this.#sends) {
      const hasRoom = world.hasRoomFor(what, side);
      setOff(button, isReplaying || !hasRoom);
      // A siren's button is lit for as long as its siren is on.
      if (what === "siren") button.toggleAttribute("data-lit", !hasRoom);
    }
    setOff(this.#everything, isReplaying);
  }
}
