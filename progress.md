# Progress

Read this first, then `plan.md`. Update it at the end of each phase.

## Now

**Checkpoint: review the proofs.** Phases 0 to 6 are done. Nothing on the page starts before the review.

One decision is open. The ordinary tests, written from the rules alone, catch the twin: it fails 6 of 98. `docs/twin.md` has the two ways to go on.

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
| Checkpoint: review the proofs           | Waiting for the review  |
| 7. The page                             |                         |
| 8. Check the page                       |                         |
| 9. The release folder                   |                         |
| Checkpoint: review the page and release |                         |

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
| Shortest way to trigger the twin's bug | 11 ticks  |

## Evidence

| Folder                   | What it holds                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| `evidence/toolchain/`    | The first proof, the first refusal, and two identical builds                                   |
| `evidence/planted-bugs/` | What Rattle said about each of the 12 planted bugs                                             |
| `evidence/verify/`       | The download's one command, on a good copy and on eight bad ones, and how much memory it needs |
| `evidence/proved.json`   | Checksums of the proved source, its answers to every case, `signal`                            |
