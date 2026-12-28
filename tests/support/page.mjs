// The real page, without a browser.
import { readFileSync } from "node:fs";

/** Puts the body of site/index.html into the test's document. */
export function openPage() {
  const html = readFileSync("site/index.html", "utf8");
  const body = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
  document.body.replaceChildren(document.createRange().createContextualFragment(body));
}

/** @param {string} id */
export function element(id) {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no ${id}`);
  return found;
}

/** @param {string} id */
export const textOf = (id) => element(id).textContent.trim().replaceAll(/\s+/g, " ");

/**
 * The button on the board that sends something.
 * @param {"car" | "siren" | "walker"} what
 * @param {number} side
 */
export function sendButton(what, side) {
  const button = document.querySelector(`[data-send="${what}"][data-side="${side}"]`);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`No button sends a ${what}`);
  return button;
}

/**
 * Picks one of a group of radio buttons, as a click on it does.
 * @param {HTMLElement} group
 * @param {string} value
 */
export function choose(group, value) {
  const radio = group.querySelector(`input[value="${value}"]`);
  if (!(radio instanceof HTMLInputElement)) throw new Error(`No ${value} to choose`);
  radio.checked = true;
  radio.dispatchEvent(new Event("change", { bubbles: true }));
}
