# Unbreakable Intersection

A live four-way intersection whose signal controller is proved correct, beside a twin with one realistic bug. Throw cars, walkers and sirens at both and try to cause a crash.

- **The proved one.** No input can make it show conflicting lights or cut a safety interval short.
- **The twin.** The same code with one bug. It passes ordinary tests, you can crash it, and the proof refuses it.

The controller is written in [Rattle](https://github.com/anthropics/rattle), a language whose compiler checks proofs about the code. Rattle is Anthropic's unaudited research preview, and nothing here is for real roads.

This project is being built. [plan.md](plan.md) says what it will be, and [progress.md](progress.md) says how far it is.

## Where things are

| Path                               | What it holds                                                         |
| ---------------------------------- | --------------------------------------------------------------------- |
| [docs/rules.md](docs/rules.md)     | The signal rules, and what must hold                                  |
| [docs/twin.md](docs/twin.md)       | The twin's one bug                                                    |
| [docs/decisions/](docs/decisions/) | Why it's built this way                                               |
| [docs/runbook.md](docs/runbook.md) | How to check, publish and undo                                        |
| `site/core/`                       | The page's rules, with no page in them: lights, engine, checker, cars |
| `tools/`                           | Scripts that check, prove and build                                   |
| `evidence/`                        | Saved output of each check                                            |

## Work on it

You need Node 26 and Docker.

```sh
npm ci
npm run check       # Lint, types, tests, the split between parts, unused and copied code
npm run check:full  # All of that, plus known vulnerabilities, licenses, leaked secrets and security lint
```

## License

[MIT](LICENSE).
