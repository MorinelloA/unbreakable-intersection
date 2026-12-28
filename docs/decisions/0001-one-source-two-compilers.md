# 1. One source, two compilers

Date: 2026-12-27

## Decision

The controller is one Rattle crate, and nothing edits it on its way to either compiler.

- A community build of Anthropic's compiler, in a pinned image, checks the proofs and builds the Linux programs.
- second-state's compiler, at a pinned commit, builds the same files for the browser. It accepts the contracts and skips the proofs.

The crate uses only 32-bit numbers and no library, because that's what both compilers take in the same form.

## Why

The proofs only cover what they're about. If the page ran a translation, or a copy with small changes, a visitor would have to trust that the copy matches.

## What it costs

- The browser build isn't covered by the proof. Every reachable state and input goes through both builds, and every answer has to match.
- Both compilers are unofficial builds of a research preview that changes daily. Each is pinned to an exact version and runs inside Docker, and proofs run with the network off.
