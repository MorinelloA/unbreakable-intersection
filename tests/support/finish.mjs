/**
 * Runs a generator to its end and gives what it returns.
 * @template Step, Result
 * @param {Generator<Step, Result, void>} steps
 * @returns {Result}
 */
export function finish(steps) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
