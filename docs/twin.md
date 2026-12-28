# The twin

The twin is the proved controller's code with one realistic bug.

When a siren stage is in Go, its own siren has stopped and another arm has one, the twin goes straight to that arm's siren stage, with no yellow and no all red.

The reasoning sounds fine: everyone else is already stopped. The twin never has two conflicting lights on at once, and a test with sirens on only one arm never shows the bug.

The shortest way to trigger it from `start` is nine ticks of no input, a siren on N, then a siren on E instead.

It's the only controller here that's built without proofs.

## The ordinary tests catch it

`tests/ordinary/` has 98 tests. They were written from `docs/rules.md` alone, with no knowledge of a twin. The twin fails 6 of them:

- one for each arm's siren stage, which says that it ends at once if another siren needs the road;
- one that sirens take turns in the order N, E, S, W;
- one that the normal order picks up where it left off after several siren stages.

So as it stands, the twin doesn't pass ordinary tests. There are two honest ways to go on:

1. **A narrower bug.** The twin skips the yellow only if its siren stage has already had 4 ticks of green, the time that it gets when its siren stops early. That twin passes all 98 tests. The checker still refuses it, on nine ticks of no input, a siren on N, three ticks of nothing, then a siren on E.
2. **The bug as it is.** The page then says that a thorough set of tests does catch it.
