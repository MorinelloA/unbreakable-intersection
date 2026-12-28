# Unbreakable Intersection

A live four-way intersection whose signal controller is proved correct, beside a twin with one realistic bug. Throw cars, walkers and sirens at both and try to cause a crash: [tonyt908.com/intersection](https://tonyt908.com/intersection/).

- **The proved one.** No input can make it show conflicting lights or cut a safety interval short.
- **The twin.** The same code with one bug. It passes 98 ordinary tests, you can crash it, and the proof refuses it.

The controller is written in [Rattle](https://github.com/anthropics/rattle), a language whose compiler checks proofs about the code. Rattle is Anthropic's unaudited research preview, and nothing here is for real roads.

## What's behind each claim

**Proved,** for any input of any length:

| Claim                    | In words                                                                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. No conflicts          | Two lights that conflict are never on together, whatever 32-bit number the state is                                                                                                                      |
| B. No shortcuts          | On any run from the start, a green ends in three seconds of yellow, and WALK in an eight-second countdown. A light turns green only once every light that conflicts with it has been red for two seconds |
| C. Any input, any memory | Any two 32-bit numbers give a valid state. The code never panics, and it always answers                                                                                                                  |
| D. Nobody is forgotten   | With no siren on, a car gets its green within 75 seconds of its request registering, and someone on foot gets WALK within 77. A siren that stays on, with no other, gets its green within 11             |
| The download             | What `signal` has printed is always the start of the right output, down to its machine code. The proof doesn't say that it keeps going: if it stalls or is killed, the output just stops                 |

**Tested:** the controller in the page is the same code, but built by a second compiler that skips the proofs. It gives the proved build's answer in all 6,603,264 cases. The animation is only tested too.

**Assumed:** the controller gets called once a second, people obey the lights and clear in time, the rules say what was meant, and Rattle's own trusted parts are right.

The controller is small enough to check by trying every case, and the page does that for A and B. The proof is what turns the twin down before anyone runs it, and it would still work on a controller with far too many cases to try.

[specs/Rules.antt](prover/controller/specs/Rules.antt) is the file to read if you doubt the proof. It says what must hold, in terms of the lights alone. The contracts in [src/lib.rt](prover/controller/src/lib.rt) say it of the code, for any run from the start. `history`, at the end of [specs/Signal.antt](prover/controller/specs/Signal.antt), is what they mean by a run.

## Repeat the proof

The easy way is [the release](https://github.com/MorinelloA/unbreakable-intersection/releases): unpack it and run one command. It needs Docker and an x86-64 processor with AVX2.

From this repo it takes Node 26 as well:

```sh
npm ci
npm run prove       # Checks every proof and builds the programs, in about a minute
npm run prove:bugs  # Plants 12 bugs one at a time, and the proof has to refuse each one
```

Both run with the network off. The first run downloads 2.5 GB.

| Pinned                   | Version                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Image with the compiler  | `ghcr.io/rattle-tools/rattle@sha256:63a26ab8cb51849f2247d9e47f4b2af3a6fcb786e558e908f761bcdba9cdddc8`              |
| Rattle in that image     | Release 0.2.0-full, from Anthropic's commit `3237c1496bb7566637d2bacf51c67d8c984d4e56`                             |
| Compiler for the browser | [second-state's fork](https://github.com/second-state/rattle) at commit `7c9fda7dd665934c6ed9636d4ce4ba3a4a00b990` |
| Everything else          | [package-lock.json](package-lock.json) and [.nvmrc](.nvmrc)                                                        |

The image is [a community project](https://github.com/rattle-tools/rattle-toolchain), not Anthropic's own. Every source file of Rattle's in it is the same as in the official commit ([evidence/toolchain/](evidence/toolchain/)). It adds the compiled program, a few scripts, and Rattle's library with its proofs already checked.

## Work on it

```sh
npm run preview     # Builds the page and serves it at http://localhost:4173/intersection/
npm run check       # Lint, types, tests, the split between parts, unused and copied code
npm run check:full  # All of that, plus the scanners, 24 simulated hours of traffic and three browsers
```

[docs/runbook.md](docs/runbook.md) has the rest: every check, how to pack a release, and how to publish and undo.

## Where things are

| Path                                                             | What it holds                                                                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [docs/rules.md](docs/rules.md)                                   | The signal rules, and what must hold                                                                                              |
| [prover/controller/](prover/controller/)                         | The controller and its proofs                                                                                                     |
| [prover/signal/](prover/signal/)                                 | The download, a Linux program that runs the controller. [specs/Lib.antt](prover/signal/specs/Lib.antt) says what its proof covers |
| `prover/every_case/`                                             | A program that writes out the controller's answer to every case                                                                   |
| [docs/twin.md](docs/twin.md), `twin/`                            | The twin's one bug                                                                                                                |
| [bugs/](bugs/), [evidence/planted-bugs/](evidence/planted-bugs/) | Eleven more bugs, and how the proof refuses each one                                                                              |
| `model/`                                                         | The rules again in JavaScript, to compare the controller with. Only the tests use it                                              |
| `site/core/`                                                     | The lights, the engine, the checker and the traffic, with no page in them                                                         |
| `site/app/`                                                      | The page around them                                                                                                              |
| `tests/`, `e2e/`                                                 | Unit tests and browser tests. `tests/ordinary/` is the kind that any careful developer would write                                |
| `download/`, `release/`                                          | What goes in the download, and its checksum and release notes                                                                     |
| `tools/`                                                         | Scripts that check, prove, build and pack                                                                                         |
| `evidence/`                                                      | Saved output of each check                                                                                                        |
| [docs/decisions/](docs/decisions/)                               | Why it's built this way                                                                                                           |
| [plan.md](plan.md), [progress.md](progress.md)                   | The plan it was built from, and how far it is                                                                                     |

## License

[MIT](LICENSE), but for what comes from Rattle. That's under Apache 2.0: four files in `prover/signal`, which say so at the top, and the parts of Rattle's library that its compiler puts in `signal`. Rattle's [license](third_party/rattle/LICENSE) and [notices](third_party/rattle/NOTICE) are here, and come with the download.

The page's font is Mona Sans, under the [Open Font License](site/fonts/OFL.txt).
