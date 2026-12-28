# signal

A small Linux program that runs the signal controller of a four-way intersection. One command checks every proof about it and builds the same program again, so you don't have to take my word for it.

You can try to crash the same controller at [tonyt908.com/intersection](https://tonyt908.com/intersection/).

It's a toy, and not for real roads. It's written in [Rattle](https://github.com/anthropics/rattle), which is Anthropic's unaudited research preview.

## Check it

In this folder, in PowerShell or a Linux shell:

```sh
docker run --rm --network none -v "${PWD}:/project:ro" ghcr.io/rattle-tools/rattle@sha256:63a26ab8cb51849f2247d9e47f4b2af3a6fcb786e558e908f761bcdba9cdddc8 sh /project/verify.sh
```

You need Docker, an x86-64 processor with AVX2, 2 GB of free memory and 20 GB of free disk. The first time, Docker downloads 2.5 GB. The check itself takes one to three minutes and has no network.

Its last line starts with PASS or FAIL.

| Exit code | What it means                                                                            |
| --------- | ---------------------------------------------------------------------------------------- |
| 0         | Every proof holds, and the source here builds exactly the `signal` in this folder        |
| 1         | Rattle refused the source, or the source builds a different program                      |
| 2         | The check couldn't run, for lack of memory for example. That says nothing about `signal` |

### Try to get a bug past it

The page has a twin of this controller with one bug, which 98 ordinary tests don't catch. To plant it here, find this line in `prover/controller/src/lib.rt`:

```rattle
        GO => pack(stage, CLEARING, 1, last, waiting),
```

Put this in its place, and run the command again. Rattle refuses it.

```rattle
        // It had its green and everyone else is already stopped, so the next arm with a siren can go at once.
        GO => if stage >= SIREN_N && ticks >= 4 && sirens != 0 {
            pack(SIREN_N + first_siren(sirens), GO, 1, last, waiting)
        } else {
            pack(stage, CLEARING, 1, last, waiting)
        },
```

## Run it

```sh
docker run --rm --network none -v "${PWD}:/project:ro" ubuntu:24.04 sh -c "/project/signal < /project/crash-the-twin.txt"
```

On Linux, `./signal < crash-the-twin.txt` does the same.

The file is what the twin's sensors see in the page's crash replay, second by second. On its line 14, a siren in the north has stopped and one in the east is on. The twin turns north's lights from green to red right there, and gives east a green in the same second. `signal` answers lines 13 to 18 like this instead. North gets three seconds of yellow, and then everything is red for two:

```text
GGRRRRRRRRRR
YYRRRRRRRRRR
YYRRRRRRRRRR
YYRRRRRRRRRR
RRRRRRRRRRRR
RRRRRRRRRRRR
```

First it prints the lights at the start. Then it reads lines, one for each second, and answers each with a line of lights.

**What it reads.** A line is nine characters, each 0 or 1.

| Character | A 1 means                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------- |
| 1 to 4    | A car is waiting for north/south left, north/south straight, east/west left, east/west straight |
| 5         | The walk button is pressed                                                                      |
| 6 to 9    | A siren is on in the north, east, south, west                                                   |

**What it prints.** A line is twelve letters, three each for north, east, south and west: the straight light, the left arrow and the crosswalk. R is red, Y is yellow and G is green. For a crosswalk, Y is the countdown and G is WALK.

**How it ends.** Its exit code is 0 if the input ended after a complete line, or was empty. It's 1 if a read or a write failed, and 2 at a line that isn't nine 0s and 1s. The last line needs its line break too. PowerShell puts Windows line breaks in text that it pipes, and `signal` refuses those, so let the container read a file as above.

## What the proof says

This is about the finished program, down to its machine code, for any input of any length:

- What it has printed is at every moment the beginning of the right output: the lights at the start, then the lights after each line, as the controller's rules give them. No line is wrong, skipped, repeated or out of order.
- Whenever it asks for more input, it has already answered every line that it has read to its end.
- No line has two conflicting lights on. A yellow lasts exactly three lines and a countdown exactly eight, unless the output ends first. A light turns green only when every light that conflicts with it has been red for at least two lines.
- Its code makes no system calls but reads of its standard input and writes to its standard output. Rattle's runtime adds a few of its own, to size the stack, ignore SIGPIPE and exit.
- If it exits by itself, the exit code says why, as above.

**The proof doesn't say that it keeps going.** If it stalls or is killed, the output just stops. No Rattle program that reads and writes can promise more, so that part is only tested.

The same command checks two more claims, about the controller's code and not about this program. The code takes any two 32-bit numbers and always gives a valid state. And nobody is forgotten: with no siren on, a car gets its green within 75 seconds of its request registering, and someone on foot gets WALK within 77. A siren that stays on, with no other, gets its green within 11.

The controller is also small enough to check by trying every case, and the page does that. `signal` isn't, because its input can be as long as you like.

`docs/rules.md` has the rules in words. If you doubt any of this, read these three:

- `prover/signal/specs/Lib.antt` says what `signal` promises.
- `prover/controller/specs/Signal.antt` says what the right output is, step by step.
- `prover/controller/specs/Rules.antt` says what must hold of the lights.

## What you still have to trust

- **The rules.** No tool can check that they say the right thing.
- **Rattle's own trusted parts.** [Its threat model](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/THREAT_MODEL.md) lists them, along with the holes that it knows of.
- **The image.** It comes from [a community project](https://github.com/rattle-tools/rattle-toolchain) and not from Anthropic, and the proofs of Rattle's standard library in it were checked beforehand. The command names the image by its digest, so it can't change later, but whoever built it has to have built it right.

If that image is ever gone, Rattle's own source can do the job. Build its compiler at commit `3237c1496bb7566637d2bacf51c67d8c984d4e56`, which takes four to six hours and 32 GB of memory. Then set up the source here as a Bazel module of its own, the way Rattle's `tests/outside` does, with the build files that `verify.sh` writes. I haven't tried that.

## What's here

| File                 | What it is                                                             |
| -------------------- | ---------------------------------------------------------------------- |
| `signal`             | The program, for x86-64 Linux                                          |
| `verify.sh`          | What the one command runs                                              |
| `crash-the-twin.txt` | The sample input                                                       |
| `docs/rules.md`      | The rules that the controller follows, in words                        |
| `prover/controller`  | The controller and its proofs. The page's controller has the same code |
| `prover/signal`      | The program around it, and its proof                                   |
| `LICENSE`            | The MIT license, for everything but what comes from Rattle             |
| `third_party/rattle` | Rattle's license and notices                                           |

`signal` has parts of Rattle's library and runtime in it. Four of the files in `prover/signal` started as one of Rattle's examples, and each says so. All of that is under Rattle's license, Apache 2.0.
