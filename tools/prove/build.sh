#!/bin/sh
# Builds the Linux programs with every proof on, in a fresh folder, and writes them to /out. Then it runs
# every_case and gives the checksum of all its answers. prove.mjs runs this in the proof image.
set -eu

work=/tmp/project
cp -R /project/prover "$work"
chmod -R u+w "$work"
# Without this file Bazel would look for its dependencies online.
cp /opt/rattle/cache/MODULE.bazel.lock "$work/"

for name in every_case signal; do
    started=$(date +%s)
    rattle-build --proved --target "//$name:$name" -o "/out/$name" "$work"
    echo "PROVED $name in $(($(date +%s) - started)) s"
done

echo "ANSWERS $(/out/every_case | sha256sum | cut -d ' ' -f 1)"
