// Finding and changing elements.

/**
 * The element with an id. The page and its code ship together, so a missing one is a mistake in the page.
 * @template {Element} Kind
 * @param {string} id
 * @param {new () => Kind} kind
 * @returns {Kind}
 */
export function find(id, kind) {
  const element = document.getElementById(id);
  if (!(element instanceof kind)) throw new Error(`The page has no ${kind.name} called ${id}`);
  return element;
}

/**
 * Changes a text, but only if it's different. A screen reader may read out every change.
 * @param {Element} element
 * @param {string} text
 */
export function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

/**
 * Changes an attribute, but only if it's different. Otherwise the browser would do its work again.
 * @param {Element} element
 * @param {string} name
 * @param {string} value
 */
export function setAttribute(element, name, value) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/**
 * Turns a button off without taking it away from the keyboard, so that pressing it can still say why.
 * @param {Element} button
 * @param {boolean} isOff
 */
export const setOff = (button, isOff) => setAttribute(button, "aria-disabled", String(isOff));
