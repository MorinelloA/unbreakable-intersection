import js from "@eslint/js";
import vitest from "@vitest/eslint-plugin";
import { defineConfig } from "eslint/config";
import security from "eslint-plugin-security";
import sonarjs from "eslint-plugin-sonarjs";
import tseslint from "typescript-eslint";

// site/core is pure: the page, the clock, the network and storage are handed to it or left out.
const impureGlobals = [
  "window",
  "document",
  "navigator",
  "location",
  "localStorage",
  "sessionStorage",
  "performance",
  "requestAnimationFrame",
  "setTimeout",
  "setInterval",
  "fetch",
  "Worker",
  "Date",
  "crypto",
].map((name) => ({ name, message: "site/core is pure: pass this in from site/app." }));

// Browsers may round these differently, so a run would no longer be the same everywhere.
const inexactMath = [
  ...["sin", "cos", "tan", "asin", "acos", "atan", "atan2", "sinh", "cosh", "tanh"],
  ...["asinh", "acosh", "atanh", "exp", "expm1", "log", "log2", "log10", "log1p"],
  ...["pow", "cbrt", "hypot"],
].map((property) => ({
  object: "Math",
  property,
  message: "Browsers may round this differently. Use + - * / and Math.sqrt.",
}));

const noRawHtml = [
  {
    selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]",
    message: "Build elements with DOM calls; never assign HTML strings.",
  },
  {
    selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
    message: "Build elements with DOM calls; never insert HTML strings.",
  },
];

const inexactPower = {
  selector: "BinaryExpression[operator='**'], AssignmentExpression[operator='**=']",
  message: "Browsers may round a power differently. Multiply instead.",
};

export default defineConfig(
  {
    ignores: [
      "node_modules",
      "coverage",
      "reports",
      "dist",
      "out",
      "evidence",
      "release",
      "portfolio",
      "playwright-report",
      "test-results",
      // Local settings of editors and other tools.
      "**/.*/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: [".dependency-cruiser.cjs", "eslint.config.mjs"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // Size budgets.
      "sonarjs/cognitive-complexity": ["error", 15],
      complexity: ["error", 15],
      "max-lines": ["error", { max: 600, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
      "no-restricted-syntax": ["error", ...noRawHtml],
      // The type checker already finds unknown names, and knows each file's globals.
      "no-undef": "off",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // The security plugin ships its rules as warnings; make each one fail the run.
      ...Object.fromEntries(
        Object.keys(security.configs.recommended.rules ?? {}).map((rule) => [rule, "error"]),
      ),
    },
  },
  {
    files: ["site/core/**/*.mjs"],
    rules: {
      "no-restricted-globals": ["error", ...impureGlobals],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "site/core is pure: use the seeded one." },
        ...inexactMath,
      ],
      "no-restricted-syntax": ["error", ...noRawHtml, inexactPower],
    },
  },
  {
    files: ["tests/**/*.mjs"],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      // The ordinary suite checks the lights through its own `expectLights`, which calls `expect`.
      "vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expectLights"] }],
      "vitest/no-disabled-tests": "error",
      "vitest/no-focused-tests": "error",
      // A describe block holds tests and isn't a function to keep short. Each test inside still is.
      "max-lines-per-function": "off",
    },
  },
  {
    // Its tests are in suite.mjs, because they run on more than one controller.
    files: ["tests/ordinary/ordinary.test.mjs"],
    rules: { "sonarjs/no-empty-test-file": "off" },
  },
  {
    // Both rules guard servers that take names from strangers. These run on a developer's computer,
    // on the files they're pointed at, with the git and docker that are installed there.
    files: ["tools/**/*.mjs", "tests/**/*.mjs", "e2e/**/*.mjs"],
    rules: {
      "security/detect-non-literal-fs-filename": "off",
      "sonarjs/no-os-command-from-path": "off",
    },
  },
  {
    // Settings for the tools, typed by the tools themselves.
    files: [".dependency-cruiser.cjs", "eslint.config.mjs"],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
