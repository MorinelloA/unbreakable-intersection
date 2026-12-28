# Does the toolchain work?

Checked on December 27, 2026, before any project code was written.

| Question                                                                | Answer                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Does a ten-line function with a contract prove, with the network off?    | Yes, in 33 seconds. See [proof.txt](proof.txt)                                                                                                                                                          |
| Does the build refuse it once it's broken?                               | Yes, with values that break it. See [refusal.txt](refusal.txt)                                                                                                                                          |
| Does a project with two crates prove offline?                            | Yes, 22 seconds more                                                                                                                                                                                    |
| Do two clean builds in differently named folders give the same program? | Yes, both have the checksum `6b22787b20e68c0de1afd1b07e782330d39f5b0c0e8385decf156a8a9660565b`. See [proof-again.txt](proof-again.txt)                                                                     |
| How much memory does it take?                                            | At most 11.8 GiB, counting cached files                                                                                                                                                                |
| Is the image's copy of Rattle the official one?                          | Yes. All 33,864 of its files are the same as in commit `3237c1496bb7566637d2bacf51c67d8c984d4e56`, and one is new, the compiled `rattle` program. It leaves out tests, examples and documentation. See [image.txt](image.txt)                       |
| Does the browser compiler work, unchanged?                               | Yes, in 3 minutes 23 seconds. The module is 45,056 bytes, imports nothing, and has the checksum `b0624cd2439497c220562664ca8807dd182a68af980f51287809a5d48cd6e965`                                         |
| Can a web page call it?                                                  | Yes. The page showed: "0 imports. fibonacci(0) = 0; fibonacci(1) = 1; fibonacci(10) = 55; fibonacci(90) = 2880067194370816120; fibonacci(186) = 332825110087067562321196029789634457848; fibonacci(187) = too large." |

The machine has 8 processor threads, 20 GB of memory for containers, and Docker 29.10.2.

To repeat the proofs, see the top of [prove.sh](../../tools/toolchain-check/prove.sh). To compare the image's files again, see the top of [compare-image.mjs](../../tools/toolchain-check/compare-image.mjs). To repeat the browser build, run `rattle/examples/axum_host/build-wasm.sh` in second-state's repository at commit `7c9fda7dd665934c6ed9636d4ce4ba3a4a00b990`.
