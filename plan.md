# Plan

`progress.md` says how far this has got. The signal rules are in `docs/rules.md`.

## What gets built

A live four-way intersection whose signal controller is written in [Rattle](https://github.com/anthropics/rattle) and proved correct. Visitors throw cars, walkers and sirens at it and try to cause a crash. The page runs two controllers:

- **The proved one.** No input can make it show conflicting lights or cut a safety interval short.
- **The twin.** The same code with one realistic bug (`docs/twin.md`). It passes ordinary tests, visitors can crash it, and the proof refuses it.

That contrast is the point of the project. If a choice weakens it, choose differently.

The results are a static page at `tonyt908.com/intersection/`, and `signal`, a small Linux program that anyone can download and re-prove with one command.

## Decisions

- **Look:** toybox. Bright toy cars with dark outlines on a dark background, in Mona Sans.
- **Page code:** plain HTML, CSS and JavaScript modules, with no framework or bundler. The test tools come from npm, and none of them ships.
- **License:** MIT, with Rattle's Apache-2.0 license and notice beside it.
- **`signal` is strict:** a line is exactly nine characters and a newline, the last line included. It exits with 0 when the input ends cleanly, 1 if reading or writing fails, and 2 at a malformed line.
- **Switching controllers clears the road,** so a crash always belongs to the controller on screen. Each keeps its own count.
- **A crash counts once.** The two vehicles bump, disappear and can't be hit again.
- **Traffic has limits:** up to eight cars and one siren vehicle per arm, and eight people per crosswalk. A full button says so.
- **A few cars drive themselves,** so the scene is never empty.

## Pinned versions

| What                      | Version                                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Rattle, official source   | `3237c1496bb7566637d2bacf51c67d8c984d4e56`                                                                          |
| Proofs and Linux programs | `ghcr.io/rattle-tools/rattle:0.2.0-full`, `sha256:63a26ab8cb51849f2247d9e47f4b2af3a6fcb786e558e908f761bcdba9cdddc8` |
| Browser build             | `second-state/rattle` at `7c9fda7dd665934c6ed9636d4ce4ba3a4a00b990`                                                 |

The image and the browser compiler are unofficial, so they stay pinned and inside Docker. Proofs run with the network off.

## Facts that shape the design

- **Both compilers take the same source.** The browser compiler skips the proofs but accepts the contracts, so the page's engine is built from the proved controller with nothing edited.
- **Rattle's build can retry with fewer optimizations,** which would change the program's bytes. That's turned off for `signal`, so a stranger's build either matches or fails.
- **Build files can switch proofs off.** `verify.sh` has to refuse a project that does, or its pass means nothing.
- **The image comes with the standard library's proofs already checked.** That's one more thing to trust, so it goes on the page's Assumed list.
- **PowerShell adds Windows line endings to text it pipes.** `signal` would reject every line, so the README's sample command reads the file inside the container.
- **Cloudflare can add an analytics script to a page.** `Cache-Control: no-transform` stops that, and a content security policy blocks the script even if the header fails.

## How it fits together

```
the rules ──► JavaScript model (tests only) ─────────┐
                                                     ├─ must agree on all 6,603,264 cases
controller ─┬─► Rattle image, ─┬─► every-case ───────┤
(one crate) │   proofs on      └─► signal ─► release/│
            ├─► browser compiler ─► proved.wasm ─────┘──► page
            └─► + twin.patch ─────► twin.wasm ──────────► page
```

The JavaScript is split into parts, and the checks enforce the split:

| Part    | Where                   | Rule                                                                                                                                 |
| ------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Traffic | `site/core/sim/`        | Never touches the page, the clock or the network. Uses only basic arithmetic and square roots, so a run is the same in every browser |
| Engine  | `site/core/engine.mjs`  | The only route to a controller: `start`, `step` and `lamps`                                                                          |
| Checker | `site/core/checker.mjs` | Imports nothing                                                                                                                      |
| Page    | `site/app/`             | The only part that touches the browser                                                                                               |
| Model   | `model/`                | Nothing under `site/` may import it                                                                                                  |

- **One home for the lights' order and names:** `site/core/lights.mjs`. The checker and the model keep their own copies on purpose, and comparing them with `every-case` catches a mix-up.
- **Size limits are errors, not advice:** 600 lines per file, 80 per function, and a cognitive complexity of 15. The page starts out split into `scene/`, `controls`, `replay`, `check-all` and `panels`.

## The proof

**What gets proved.** `specs/Rules.antt` is the one file a skeptic has to read. It says which lights conflict and what a list of lights must look like, and it never mentions stages or timers. How long a light has shown its color is counted from the list itself.

| Claim | The contract in words                                                                                                                                                                         | On      | Planted bugs it must refuse                                                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| A     | For any 32-bit state, no two conflicting lights are on                                                                                                                                        | `lamps` | E/W straight lights during N/S straight                                                                                 |
| B     | For any inputs from `start`: green leads to exactly 3 yellow ticks, WALK to exactly 8 countdown ticks, and a light turns green only if every conflicting light was red for the 2 ticks before | `start` | Siren shortens the yellow, shortens the countdown, or ends WALK with no countdown. All red lasts 1 tick. The twin's bug |
| C     | Any two 32-bit numbers give a valid state, with no panic and always an answer. An invalid state leads to 10 ticks of all red                                                                  | `step`  | Restart lasts 9                                                                                                         |
| D     | With no siren on, a car's green comes within 75 ticks of its request and WALK within 77. One siren held alone gets a straight green within 11                                                 | `start` | One extra: the 12-tick limit removed                                                                                    |

**How it's built**

- **Two layers.** `specs/Signal.antt` writes the rules as a mathematical function. One set of proofs shows that the code computes that function. The other shows that the function obeys A to D, and it lives in `lemmas/`, where `signal` can use it too.
- **One shape for every stage.** A stage is a set of lights that go green, then yellow, then red. `lamps` is the stage's pattern times 2, 1 or 0, so B doesn't need a case for each pair of lights.
- **The state word** is `waiting + 32 × (last + 5 × (tick + 13 × (phase + 3 × stage)))`. The valid words are meant to be exactly the 12,897 reachable ones, and `every-case` checks that. It's packed with `*`, `/` and `%` by constants, which the `omega` tactic handles directly.
- **D's number** is the time left in the current stage plus the longest turn of each stage still ahead. It drops every tick.
- **No `requires`** on the three public functions, because JavaScript can pass anything. Private helpers may have them, because every call has to prove them.

**Planted bugs go in twice.** In the code alone, the build refuses a bug because the code no longer matches the function. In the code and the function together, only the claim in the table can refuse it. That second run is what shows the rules are strong enough.

**A refusal has to be a real one.** It counts only if the untouched copy builds in the same run and the error names the claim in the table. A typo or a lack of memory doesn't count.

**`signal`'s contract.** There is a list of inputs whose text is exactly what `signal` has read. What it printed is exactly the lights for that list, by the same function, and those lights obey A and B. The exit code says how it ended. The proof starts from `rattle/tests/programs/cat`, whose contract has the same shape: the output follows the input.

**If a goal won't close**

- Never weaken a contract, add a `requires`, or use `proved = False`, `unproved` or an axiom to get a pass.
- A, B or C: stop, and say which goal and why.
- D: ship it as tested, and say so on the page.
- `signal`: show what closed and what didn't. Then ship a plain `main`, and say that the rules are proved for the controller's code, while the program around it is only proved free of undefined behavior.

## The checks

| Command              | When                                         | What it runs                                                                                                                                                                    |
| -------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`      | After every step. Should take about a minute | Lint with zero warnings, formatting, strict types on the JavaScript, the split above, unused code, copied code under 3%, page markup, and the unit tests with coverage limits   |
| `npm run check:full` | Before each checkpoint                       | All of that, plus the page build, browser tests with accessibility scans, known vulnerabilities, licenses, leaked secrets, security lint, shell scripts and the GitHub workflow |
| `npm run prove`      | After a change under `prover/`               | Every proof, in the pinned image with the network off. `npm run prove:bugs` adds the planted bugs                                                                               |

- **Coverage limits:** 85% of lines and 70% of branches in `site/core` and `model`, and 75% and 68% in `site/app`.
- **Honest proofs:** a check fails if anything under `prover/` says `proved = False`, `unproved` or `axioms`, or if a public function gains a `requires`. Test builds skip proofs with a compiler switch instead.
- **Private details:** a check fails if a file in git holds a Windows user path, an email address or the local user name. It also catches Windows line endings.
- **On GitHub:** the same commands run on every push as blocking jobs. One more job rebuilds `signal` with proofs on and compares its checksum. Versions are exact, and Dependabot suggests updates weekly.
- **Scanners:** gitleaks, shellcheck, actionlint and semgrep run from small Docker images, pinned like the main one.
- **Left out on purpose:** sign-in, secrets, a database, backups, server logs, health checks and error reporting. The page is static files, with no backend and no tracking.

## Phases

Commits are small and on `main`, and each phase ends with an updated `progress.md`. Publishing and deploying are always done by hand.

### Phase 0: Setup

The repo, this plan, the rules and `progress.md`.

### Phase 1: Prove the toolchain works

1. Recheck both unofficial projects for news. Pull the image by digest, and compare its Rattle files with the official commit.
2. Prove a ten-line function with a contract, network off. Break it, and save the refusal.
3. Test the download's biggest risks early: a project with two crates proves offline, and two clean builds in differently named folders are identical. Measure time and memory.
4. Run second-state's `build-wasm.sh` unchanged. Call `fibonacci` from a web page with no imports.

**Done when** the broken function is refused, both clean builds match, and the page shows `fibonacci`'s answer. The output goes in `evidence/toolchain/`.

If step 2 can't work, or the two builds differ, stop. If only step 4 fails after two serious tries, the page looks answers up in a file from `every-case`.

### Phase 2: Set up the checks

1. Settings, scripts and the GitHub workflow for everything in the table above.
2. Start the README, a three-line `SECURITY.md`, a one-page `docs/runbook.md`, and two short decision records: one source for two compilers, and a page with no bundler.

**Done when** `npm run check` passes on the empty project from a fresh clone, and each check has failed once on a planted mistake.

### Phase 3: The rules in JavaScript

1. Write the plain model from the rules. Confirm 52 of 66 pairs, 12,897 states, the bounds 75, 77 and 11, and the twin's shortest trigger. If a number differs, find out why before going on.
2. Write the independent checker. It sees only lists of lights.
3. The ordinary test suite is written separately, from `docs/rules.md` alone, without knowing about the twin. Both controllers should pass it. If a fair test catches the twin, stop and talk about it.

**Done when** the numbers match, the checker passes the right model and refuses all seven broken ones, and both controllers pass the ordinary suite.

### Phase 4: The controller in Rattle

1. Write `start`, `step` and `lamps` in one crate that uses only 32-bit numbers and no library, so both compilers take the same folder. Write `every-case`, which walks every reachable state and writes out each answer.
2. Before proving anything, compare the code with the model on every case and on a million random pairs of 32-bit numbers.
3. Build `proved.wasm` and `twin.wasm`. The twin is the same source plus `twin.patch`, and a test holds that patch to one change in one place.
4. Record the checksums of the source, both engines and `every-case`'s output. A test fails if the source changes and the engines aren't rebuilt. The output itself is 26 MB and stays out of git.

**Done when** the model, `every-case` and `proved.wasm` agree on exactly 6,603,264 cases, so a cut-off file can't pass. Both engines pass the ordinary suite, and the checker refuses only the twin.

### Phase 5: Prove A, B, C, then D

1. Start with a thin slice: `lamps` and A, all the way through a verified program.
2. Prove that `step` computes the function. Then C, B and D, with one lemma file per claim.
3. Plant the bugs and save each refusal.
4. A separate read of only the contracts and `specs/` looks for a controller that meets them and still breaks the rules. Close any loophole it finds.

**Done when** the proofs pass in a fresh container with the network off, and every planted bug is refused by the claim in the table.

### Phase 6: `signal`, the download

1. Write it, and test it against the model before proving it. The tests cover empty input, no newline at the end, Windows line endings, a stray character, a line that's too long, and a long input that mustn't use more memory as it grows. It answers each line as it arrives, and it ends rather than hangs if its reader goes away.
2. Prove `main`'s contract, starting from `cat`. Files adapted from Rattle keep their copyright line and say they were changed.
3. Plant three bugs of its own: a stale line, a skipped malformed line, a wrong exit code.
4. Write `verify.sh`.
   - It copies a fixed list of files into a fresh folder, so a stray build setting can't change the result.
   - It says PASS only if the proofs build and the program is identical. Anything else is FAIL, with the part that failed.
   - Exit code 1 means a refused proof or a different program. Exit code 2 means the check couldn't run (too little memory, no AVX2, a missing file), so running out of memory never looks like a refused proof.

**Done when** `verify.sh` passes the untouched download, fails a changed program and the twin's bug for the right reasons, and gives exit code 2 when it's starved of memory.

**Checkpoint: stop for review** before any page work.

### Phase 7: The page

1. **Traffic,** with no drawing yet: cars, walkers, sirens and a real overlap test between vehicle outlines.
   - It counts fixed steps from a seed and never reads the clock, so a run repeats exactly.
   - A car that can't stop in time goes through, and every other car stops. Tests record the closest call: every legal crossing has to be clear before all red ends.
   - Tests cover a near miss, a touch, a pile-up, full arms, and a crash counted once.
   - **Done when** one long run gives the same positions in Node and all three test browsers.
2. **The scene** on a canvas, with real buttons over each arm, corner and siren.
   - Lights use shape and position as well as color. Buttons are at least 44 pixels and named for screen readers, which also announce crashes.
   - Something moves while the engines load. If one doesn't load or a call fails, the scene stops, says so and offers "Try again". It never swaps in another engine.
   - The clock stops while the tab is hidden, and nothing catches up in a burst.
   - With reduced motion on, the page starts paused and moves one tick at a time, with no shaking or flashing.
3. **The controls:** send everything, pause, step one tick, speed, the proved/twin switch, and Replay the crash.
   - The replay is one saved list of actions, each with its tick. The signal inputs it gives the twin are the sample in the download, so the page and `signal` run the same case.
   - During a replay, the traffic buttons and the switch are off and say why. Pressing Replay again stops it.
4. **"Check every case"** in a background worker, using the live engine and the independent checker.
   - It shows progress, can be stopped, and names the controller it ran on. On the twin it stops at the first broken rule and shows the shortest list of inputs that breaks it.
   - The loader refuses an engine file that asks for any import or lacks one of the three functions.
5. **The text:** the Proved, Tested and Assumed lists, and a short quote of the proof refusing the twin.
   - It says that Rattle is an unaudited research preview, that this isn't for real roads, and that this controller is small enough to check by brute force.
   - The build takes the quote and the measured numbers from `evidence/`, so the page can't drift from them.
   - "Verify it yourself" stays out of the page until `site/release.json` has the release's address and a checksum that matches `release/`.
6. **Hosting,** from its own Worker, which answers only `/intersection` and `/intersection/*`.
   - `npm run build` copies a fixed list of files into a fresh folder and swaps it in at the end, so a failed build never leaves half a page.
   - It fails if any part of the model gets in, if an engine isn't the recorded one, or if the text says "bug-free", "guaranteed safe" or "certified". A test swaps the model in to prove that.
   - The header that stops analytics goes on the HTML only, because it also turns off compression.

**Done when** browser tests pass for each main flow: crash the twin by hand, replay, check every case, a missing engine file, keyboard only, and reduced motion. No request may leave the site.

### Phase 8: Check the page

- **Soak:** 24 simulated hours of random abuse on each controller, split over several seeds at once. The proved one never crashes, the twin does, and nobody on foot is ever hit. Every crash found on the twin is replayed on the proved controller, where it must not happen.
- **The contrast works by hand:** on the twin, "send everything" leads to a crash within a minute in at least 9 of 10 runs.
- **Browsers:** all 6,603,264 cases, the replay and the controls in Chromium, Firefox and WebKit, at phone and desktop size.
- **Speed:** with every arm full, a frame's work takes under 8 ms on a processor slowed four times.
- **Test quality:** a tool makes small changes to the checker and the overlap test for up to 30 minutes. The tests have to catch at least 60% of them.

### Phase 9: The release folder

1. Pack the archive inside a Linux container, because Windows drops the run permission on `signal`. Packing twice has to give the same checksum. Beside it go the checksum and draft release notes.
2. Act as a stranger: unpack it in an empty folder, run `signal` in a plain `ubuntu` container, and compare it with the model on long random input. Follow the README word for word.
3. Run the one command from PowerShell and from Ubuntu, three ways: untouched, with one byte of `signal` changed, and with the twin's bug in the source.
4. Finish the runbook: publishing in order, checking the live page, and undoing a deploy.

**Checkpoint: stop for review** with the page running locally and `release/` ready.

## Files

| Path                                       | What it holds                                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `prover/controller/`                       | The controller: `src/lib.rt`, `specs/Rules.antt`, `specs/Signal.antt`, `lemmas/`, `proofs/` |
| `prover/signal/`, `prover/every_case/`     | The two Linux programs                                                                      |
| `twin/twin.patch`, `bugs/`                 | The twin's one change, and the other planted bugs                                           |
| `model/`                                   | The JavaScript model. Tests only                                                            |
| `site/core/`, `site/app/`, `site/engines/` | Traffic, engine and checker. The page. The two `.wasm` files and their checksums            |
| `tests/`, `e2e/`                           | Unit tests and browser tests                                                                |
| `tools/`                                   | Scripts that prove, build, plant bugs, check and pack                                       |
| `download/`                                | `verify.sh`, the download's README and the sample input                                     |
| `evidence/`                                | Saved output of every check                                                                 |
| `release/`                                 | The archive (not in git), its checksum and the release notes                                |
| `docs/`                                    | The rules, the runbook and decision records                                                 |

## Finished means

- [ ] A, B and C build with proofs on, no axioms and nothing marked unproved
- [ ] Every planted bug was refused, with the output saved in the repo
- [ ] The browser engine matches `every-case` on every case
- [ ] The one command passes on the untouched download, and fails on a changed program and on the twin's bug
- [ ] `release/` is ready to publish, and the page says exactly what `signal`'s proof covers
- [ ] The crash replay breaks the twin and not the proved controller
- [ ] The page works on a phone, by keyboard and with reduced motion
- [ ] The README gives the pinned versions, the exact commands to repeat the proof, and Rattle's license and notice

## Not in this version

Real road timing standards, several intersections, letting visitors build their own intersection, proving the cars' movement, sound, saved scores, and a "scramble its memory" button.
