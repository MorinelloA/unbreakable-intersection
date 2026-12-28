# Unbreakable Intersection

A live four-way intersection whose signal controller is proved correct, beside a twin with one realistic bug. Throw cars, walkers and sirens at both and try to cause a crash.

- **The proved one.** No input can make it show conflicting lights or cut a safety interval short.
- **The twin.** The same code with one bug. It passes ordinary tests, you can crash it, and the proof refuses it.

The controller is written in [Rattle](https://github.com/anthropics/rattle), a language whose compiler checks proofs about the code. Rattle is Anthropic's unaudited research preview, and nothing here is for real roads.

This project is being built. [plan.md](plan.md) says what it will be, and [progress.md](progress.md) says how far it is.

## Where things are

| Path                                                                   | What it holds                                                                                                                     |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [docs/rules.md](docs/rules.md)                                         | The signal rules, and what must hold                                                                                              |
| [prover/controller/](prover/controller/)                               | The controller and its proofs. Start with [specs/Rules.antt](prover/controller/specs/Rules.antt), which says what must hold       |
| [prover/signal/](prover/signal/)                                       | The download, a Linux program that runs the controller. [specs/Lib.antt](prover/signal/specs/Lib.antt) says what its proof covers |
| `prover/every_case/`                                                   | A program that writes out the controller's answer to every case                                                                   |
| [docs/twin.md](docs/twin.md), `twin/`                                  | The twin's one bug                                                                                                                |
| [bugs/](bugs/), [evidence/planted-bugs/](evidence/planted-bugs/)       | Eleven more bugs, and how the proof refuses each one                                                                              |
| `model/`                                                               | The rules again in JavaScript, to compare the controller with. Only the tests use it                                              |
| `site/core/`                                                           | The page's rules, with no page in them: lights, engine, checker, cars                                                             |
| `tests/`                                                               | The tests. `tests/ordinary/` is the kind that any careful developer would write                                                   |
| `download/`                                                            | What comes with the download, such as the script that repeats its proof                                                           |
| `tools/`                                                               | Scripts that check, prove and build                                                                                               |
| `evidence/`                                                            | Saved output of each check                                                                                                        |
| [docs/decisions/](docs/decisions/), [docs/runbook.md](docs/runbook.md) | Why it's built this way, and how to check, publish and undo                                                                       |

## Work on it

You need Node 26 and Docker.

```sh
npm ci
npm run check       # Lint, types, tests, the split between parts, unused and copied code
npm run check:full  # All of that, plus known vulnerabilities, licenses, leaked secrets and security lint
npm run prove       # Every proof, in about a minute
npm run prove:bugs  # Plants 12 bugs one at a time. The proof has to refuse each one
```

The proofs run in a [community-made image](https://github.com/rattle-tools/rattle-toolchain), release 0.2.0-full, with the network off. It isn't Anthropic's own. It holds Rattle at commit `3237c1496bb7566637d2bacf51c67d8c984d4e56`, and [tools/lib/proof-image.mjs](tools/lib/proof-image.mjs) pins it by digest. It needs a processor with AVX2.

## License

[MIT](LICENSE).
