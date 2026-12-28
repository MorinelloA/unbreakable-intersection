import { defineConfig } from "vitest/config";

// Only there to end a test that hangs. Some tests go through every case, and that takes ten times as long on a slow
// or busy machine.
const testTimeout = 60_000;

// Coverage is enforced for each part, so well-tested page code can't hide untested rules.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "core",
          include: ["tests/{core,engines,model,ordinary,tools}/**/*.test.mjs"],
          environment: "node",
          testTimeout,
        },
      },
      {
        test: {
          name: "app",
          include: ["tests/app/**/*.test.mjs"],
          environment: "happy-dom",
          testTimeout,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["site/**/*.mjs", "model/**/*.mjs"],
      reporter: ["text-summary", "lcov"],
      thresholds: {
        "site/core/**": { lines: 85, branches: 70 },
        "model/**": { lines: 85, branches: 70 },
        "site/app/**": { lines: 75, branches: 68 },
      },
    },
  },
});
