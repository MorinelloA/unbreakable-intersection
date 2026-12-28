The signal controller of the toy intersection at [tonyt908.com/intersection](https://tonyt908.com/intersection/), as a small Linux program. It comes with its source, its proofs and one command that checks them all.

Download `signal-1.0.0.tar.gz` and unpack it. This works in PowerShell and in a Linux shell:

```sh
tar -xzf signal-1.0.0.tar.gz
cd signal-1.0.0
```

Then run the one command:

```sh
docker run --rm --network none -v "${PWD}:/project:ro" ghcr.io/rattle-tools/rattle@sha256:63a26ab8cb51849f2247d9e47f4b2af3a6fcb786e558e908f761bcdba9cdddc8 sh /project/verify.sh
```

It checks every proof in there, builds the program again from the source beside it, and compares the two byte for byte. The last line starts with PASS or FAIL.

You need Docker, an x86-64 processor with AVX2, 2 GB of free memory and 20 GB of free disk. The first run downloads 2.5 GB. After that it takes one to three minutes.

The README inside says how to run the program, and what the proof covers. It doesn't cover everything: no proof here says that the program keeps going, for one. The README also shows how to plant a bug, so you can watch Rattle refuse it.

The controller is small enough to check by trying every case too, and the page does that.

`signal-1.0.0.tar.gz.sha256` has the archive's SHA-256.

It's a toy, and not for real roads. Rattle is Anthropic's unaudited research preview. The image that the command uses comes from a community project and not from Anthropic.
