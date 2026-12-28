# The twin

The twin is the proved controller's code with one realistic bug.

When a siren stage is in Go, its own siren has stopped and another arm has one, the twin goes straight to that arm's siren stage, with no yellow and no all red.

The reasoning sounds fine: everyone else is already stopped. The twin never has two conflicting lights on at once, and a test with sirens on only one arm never shows the bug.

The shortest way to trigger it from `start` is nine ticks of no input, a siren on N, then a siren on E instead.

It's the only controller here that's built without proofs.
