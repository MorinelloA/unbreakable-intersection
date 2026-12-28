#!/bin/sh
# Proves the small project in proof/, checks what it builds, then breaks it and expects a refusal.
# Runs inside the proof image with the network off, from the repo's folder:
#
#   docker run --rm --network none -v "${PWD}:/project:ro" -v "${PWD}/out:/out" IMAGE \
#     sh /project/tools/toolchain-check/prove.sh NAME
#
# NAME is the folder to build in. Two runs with different names show whether clean builds are identical.
set -eu

name=${1:?give the build folder a name}
work=/tmp/$name
source=/project/tools/toolchain-check/proof

copy_project() {
    cp -R "$source" "$1"
    chmod -R u+w "$1"
    # Without this file Bazel would look for its dependencies online.
    cp /opt/rattle/cache/MODULE.bazel.lock "$1/MODULE.bazel.lock"
}

seconds() { date +%s; }

copy_project "$work"
started=$(seconds)
rattle-check --proved --target //larger "$work"
echo "PROVED: larger, in $(($(seconds) - started)) s"

started=$(seconds)
rattle-build --proved --target //hello:hello -o "/out/$name.hello" "$work"
echo "PROVED: hello, which uses larger, in $(($(seconds) - started)) s more"

status=0
"/out/$name.hello" || status=$?
[ "$status" = 42 ] || { echo "WRONG: hello ended with $status, and its contract says 42"; exit 1; }
echo "RAN: hello ended with 42"
sha256sum "/out/$name.hello"

broken=/tmp/$name-broken
copy_project "$broken"
sed -i 's/if x < y/if y < x/' "$broken/larger/src/lib.rt"
if cmp -s "$source/larger/src/lib.rt" "$broken/larger/src/lib.rt"; then
    echo "WRONG: the bug wasn't planted"
    exit 1
fi
status=0
rattle-check --proved --target //larger "$broken" > "/out/$name.refusal.txt" 2>&1 || status=$?
[ "$status" != 0 ] || { echo "WRONG: the broken function was proved"; exit 1; }
grep -q "goal" "/out/$name.refusal.txt" || { echo "WRONG: it failed, but not on a goal"; cat "/out/$name.refusal.txt"; exit 1; }
echo "REFUSED: the broken function, with exit code $status"

# The container's highest memory use, which counts cached files too, so it's an upper limit.
[ ! -r /sys/fs/cgroup/memory.peak ] || echo "MEMORY: at most $(($(cat /sys/fs/cgroup/memory.peak) / 1048576)) MiB"
