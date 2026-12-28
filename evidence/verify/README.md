# The download's one command

What the one command said on December 28, 2026, about a good copy of the download, twice, and about eight bad ones. `npm run try:verify` does all of it again.

| Copy                                                                          | Exit code | What it says                                          |
| ----------------------------------------------------------------------------- | --------- | ----------------------------------------------------- |
| [As it is](untouched.txt)                                                     | 0         | PASS                                                  |
| [As it is, with only 2 GB of memory](just-enough-memory.txt)                  | 0         | PASS                                                  |
| [One byte of `signal` changed](one-byte-changed.txt)                          | 1         | This source builds a different program                |
| [The twin's bug in the source](twins-bug.txt)                                 | 1         | Rattle refused this source                            |
| [The same, with proofs switched off](twins-bug-and-proofs-switched-off.txt)   | 1         | Rattle refused this source                            |
| [Too little memory to start](too-little-memory.txt)                           | 2         | How much memory it found, and how much it needs       |
| [Runs out of memory on the way](runs-out-of-memory.txt)                       | 2         | The build stopped before Rattle could decide          |
| [A processor with no AVX2](old-processor.txt)                                 | 2         | Rattle needs AVX2                                     |
| [A source file is missing](a-file-missing.txt)                                | 2         | Which file it is                                      |
| [In a plain Ubuntu image](another-image.txt)                                  | 2         | This isn't the Rattle image                           |

Exit code 1 is a verdict: the program or its source isn't what it claims to be. Exit code 2 says only that the check couldn't run.

"Proofs switched off" means `proved = False` in both build files, which Rattle's build would obey. `verify.sh` writes its own build files, so it makes no difference.

When memory runs out, the system kills the build. The test does that itself, 10 seconds in, because a build with little memory can also go on for a very long time instead. It must never look like a refused proof.

## How long it takes

On 8 processor threads:

| Memory for the container | Time |
| --- | --- |
| 19 GB | 41 to 96 seconds, depending on how busy the disk is |
| 3 GB | 99 seconds |
| 2 GB | 57 to 190 seconds |
| 1 GB | Not done after 4 minutes, when it was stopped by hand |

The image is a 2.5 GB download and takes 12 GB on the disk. The check writes another 8 GB while it runs, and Docker deletes that at the end.
