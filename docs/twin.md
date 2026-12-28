# The twin

The twin is the proved controller's code with one realistic bug.

When a siren stage has been in Go for 4 ticks or more, its own siren has stopped and another arm has one, the twin goes straight to that arm's siren stage, with no yellow and no all red.

The reasoning sounds fine: the first siren had its green, and everyone else is already stopped. The twin never has two conflicting lights on at once, and a test with sirens on only one arm never shows the bug.

The shortest way to trigger it from `start` is nine ticks of no input, a siren on N, three ticks of nothing, then a siren on E.

Rattle refuses to build it. It only runs on the page because the compiler for browsers checks no proofs.

## Ordinary tests don't catch it

`tests/ordinary/` has 98 tests. They were written from `docs/rules.md` alone, with no knowledge of a twin. The twin passes all of them.

Its first version didn't. It skipped the yellow however short the siren's green had been, and 6 of the 98 tests caught that, because they change from one siren to another right away. The tests stayed as they were, and the bug got narrower: now the twin gets that case right, and only fails after a longer green.

What does catch it:

- **The proof.** Rattle refuses it in the code alone and in the code and its specification together, and accepts a proof that rule B is false of it (`evidence/planted-bugs/twin/`).
- **Trying every case,** which this controller is small enough for. The checker in `site/core/checker.mjs` does that on the page.
