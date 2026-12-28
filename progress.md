# Progress

Read this first, then `plan.md`. Update it at the end of each phase.

## Now

**Phase 1, prove the toolchain works.** It needs Docker and an Ubuntu 24.04 shell, which are being installed.

## Phases

| Phase                                   | State                   |
| --------------------------------------- | ----------------------- |
| 0. Setup                                | Done, December 27, 2026 |
| 1. Prove the toolchain works            | Next                    |
| 2. Set up the checks                    |                         |
| 3. The rules in JavaScript              |                         |
| 4. The controller in Rattle             |                         |
| 5. Prove A, B, C, then D                |                         |
| 6. `signal`, the download               |                         |
| Checkpoint: review the proofs           |                         |
| 7. The page                             |                         |
| 8. Check the page                       |                         |
| 9. The release folder                   |                         |
| Checkpoint: review the page and release |                         |

## Numbers to confirm

Worked out on paper from the rules. The JavaScript model has to confirm each one in Phase 3.

| What                                   | Expected  |
| -------------------------------------- | --------- |
| Conflicting pairs                      | 52 of 66  |
| Reachable states                       | 12,897    |
| Cases (states × 512 inputs)            | 6,603,264 |
| Longest wait for a car                 | 75 ticks  |
| Longest wait for a walker              | 77 ticks  |
| Longest wait for one siren held alone  | 11 ticks  |
| Shortest way to trigger the twin's bug | 11 ticks  |
