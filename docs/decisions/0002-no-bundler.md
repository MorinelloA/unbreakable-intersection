# 2. Plain modules, with no framework or bundler

Date: 2026-12-27

## Decision

The page is plain HTML, CSS and JavaScript modules, served as they're written. The build only fills in the numbers and quotes in `index.html`. The test tools come from npm, and none of them ships.

The code is split into parts, and `npm run check` enforces the split:

| Part    | Where                   | Rule                                                                                              |
| ------- | ----------------------- | ------------------------------------------------------------------------------------------------- |
| Traffic | `site/core/sim/`        | Never touches the page, the clock or the network, and uses only basic arithmetic and square roots |
| Engine  | `site/core/engine.mjs`  | The only way to reach a controller: `start`, `step` and `lamps`                                   |
| Checker | `site/core/checker.mjs` | Imports nothing                                                                                   |
| Page    | `site/app/`             | The only part that touches the browser                                                            |
| Model   | `model/`                | Nothing under `site/` may import it, and it imports nothing from there                            |

## Why

- A skeptic can open the browser's developer tools and read the same scripts and styles that are in the repo.
- Traffic that never reads the clock, and never uses math that browsers round differently, gives the same run everywhere. That's what makes the crash replay repeatable.
- The checker and the model exist to catch mistakes in the rest, so they can't share code with it.

## What it costs

- No minifying. The page is small enough for that not to matter.
- Types come from comments that TypeScript checks, which are wordier than TypeScript itself.
