# Progress

Read this first, then `plan.md`. Update it at the end of each phase.

## Now

**Published on December 28, 2026.** The page is at [tonyt908.com/intersection](https://tonyt908.com/intersection/), and the download is [signal 1.0.0](https://github.com/MorinelloA/unbreakable-intersection/releases/tag/v1.0.0). `docs/runbook.md` says how to publish a change and how to undo one.

The proofs were reviewed on December 28, 2026. The twin got a narrower bug in that review, because the ordinary tests caught its first one. `docs/twin.md` has the story.

## Phases

| Phase                                   | State                   |
| --------------------------------------- | ----------------------- |
| 0. Setup                                | Done, December 27, 2026 |
| 1. Prove the toolchain works            | Done, December 27, 2026 |
| 2. Set up the checks                    | Done, December 27, 2026 |
| 3. The rules in JavaScript              | Done, December 27, 2026 |
| 4. The controller in Rattle             | Done, December 27, 2026 |
| 5. Prove A, B, C, then D                | Done, December 27, 2026 |
| 6. `signal`, the download               | Done, December 27, 2026 |
| Checkpoint: review the proofs           | Done, December 28, 2026 |
| 7. The page                             | Done, December 28, 2026 |
| 8. Check the page                       | Done, December 28, 2026 |
| 9. The release folder                   | Done, December 28, 2026 |
| Checkpoint: review the page and release | Done, December 28, 2026 |
| Publish the repo, the release, the page | Done, December 28, 2026 |

## What's proved

| Claim                                                                                                                   | Where the contract is                 | State  |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------ |
| A. No conflicts                                                                                                         | `lamps`                               | Proved |
| B. No shortcuts                                                                                                         | `start`                               | Proved |
| C. Any input, any memory                                                                                                | `step`, `lamps`, `start`              | Proved |
| D. Nobody is forgotten                                                                                                  | `start`                               | Proved |
| Each line that `signal` prints is the right answer to the lines it has read, and it comes before `signal` asks for more | `main` in `prover/signal/src/main.rt` | Proved |

`prover/controller/specs/Rules.antt` is the file to read first. It says what must hold, in terms of the lights alone.

## Numbers

Each was worked out on paper first. The JavaScript model confirmed it by trying every case.

| What                                   | Number    |
| -------------------------------------- | --------- |
| Conflicting pairs                      | 52 of 66  |
| Reachable states                       | 12,897    |
| Cases (states × 512 inputs)            | 6,603,264 |
| Longest wait for a car                 | 75 ticks  |
| Longest wait for a walker              | 77 ticks  |
| Longest wait for one siren held alone  | 11 ticks  |
| Shortest way to trigger the twin's bug | 14 ticks  |

## Evidence

| Folder                   | What it holds                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `evidence/toolchain/`    | The first proof, the first refusal, two identical builds, and the image's copy of Rattle compared with the official one |
| `evidence/planted-bugs/` | What Rattle said about each of the 12 planted bugs                                                                      |
| `evidence/verify/`       | The download's one command, on a good copy and on eight bad ones, and how much memory it needs                          |
| `evidence/proved.json`   | Checksums of the proved source, its answers to every case, `signal`                                                     |
| `evidence/soak.json`     | 24 simulated hours of random abuse on each controller                                                                   |
| `evidence/release/`      | The packed download, tried in PowerShell and in Ubuntu by following its README                                          |
