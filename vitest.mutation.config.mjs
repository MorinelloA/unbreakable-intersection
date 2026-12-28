import { defineConfig } from "vitest/config";

// For `npm run mutation`, which changes the checker and the crash test in small ways and runs these tests on
// each change. Tests that take a second would make that take an hour.
export default defineConfig({
  test: {
    include: ["tests/core/checker.test.mjs", "tests/core/sim/overlap.test.mjs"],
    environment: "node",
  },
});
