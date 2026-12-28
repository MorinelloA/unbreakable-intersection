#!/bin/sh
# Checks the program in this folder, `signal`. Rattle checks every proof about its source and builds it again,
# and the result has to be the same file, byte for byte. README.md has the command that runs this.
#
# The last line starts with PASS or FAIL. The exit code is
#
#   0   if it passed,
#   1   if Rattle refused the source, or the source builds a different program,
#   2   if the check couldn't run. That says nothing about the program.
set -u

project=$(dirname "$0")

# All that signal is built from, in prover/. Nothing else in that folder has any effect.
source="
controller/lemmas/Bits.antt
controller/lemmas/Lights.antt
controller/lemmas/Moves.antt
controller/lemmas/Served.antt
controller/lemmas/Shortcuts.antt
controller/lemmas/Turns.antt
controller/proofs/Invariants.antt
controller/proofs/Lib.antt
controller/specs/Lemmas.antt
controller/specs/Lib.antt
controller/specs/Rules.antt
controller/specs/Signal.antt
controller/specs/Waits.antt
controller/src/lib.rt
signal/proofs/Events.antt
signal/proofs/Guarantee.antt
signal/proofs/Invariants.antt
signal/proofs/Lib.antt
signal/proofs/Lines.antt
signal/proofs/OneReading.antt
signal/proofs/Steps.antt
signal/specs/Lib.antt
signal/src/main.rt
"

# In MB. The build has passed with this much, in two and a half minutes. With half of it, it crawls.
memory_needed=2000

fail() {
    code=$1
    shift
    echo "FAIL: $*"
    exit "$code"
}

checksum() {
    sha256sum < "$1" | cut -d ' ' -f 1
}

# What this container may use, in MB.
memory() {
    free=$(awk '/^MemAvailable:/ { print int($2 / 1024) }' /proc/meminfo)
    limit=$(cat /sys/fs/cgroup/memory.max 2> /dev/null)
    case $limit in
        '' | *[!0-9]*) echo "$free" ;;
        *) echo "$free $((limit / 1024 / 1024))" | awk '{ print $1 < $2 ? $1 : $2 }' ;;
    esac
}

command -v rattle-build > /dev/null || fail 2 "this isn't the Rattle image that README.md names"
grep -q -w avx2 /proc/cpuinfo || fail 2 "Rattle needs a processor with AVX2"
[ "$(memory)" -ge "$memory_needed" ] || fail 2 "Docker has $(memory) MB of memory free, and this takes $memory_needed"
[ -r "$project/signal" ] || fail 2 "there's no signal in this folder"

work=$(mktemp -d) || fail 2 "there's no folder to work in"
for file in $source; do
    mkdir -p "$work/project/$(dirname "$file")"
    cp "$project/prover/$file" "$work/project/$file" || fail 2 "prover/$file can't be copied"
done

# The build files are written here and not copied, since a build file can switch a proof off.
cat > "$work/project/MODULE.bazel" <<'END'
module(name = "unbreakable_intersection")

bazel_dep(name = "rattle")
END
cat > "$work/project/controller/BUILD.bazel" <<'END'
load("@rattle//bazel:rules.bzl", "rattle_library")

rattle_library(
    name = "controller",
    visibility = ["//visibility:public"],
)
END
cat > "$work/project/signal/BUILD.bazel" <<'END'
load("@rattle//bazel:rules.bzl", "rattle_binary")

rattle_binary(
    name = "signal",
    # A second try with fewer optimizations would give a different program.
    fallback = False,
    deps = [
        "//controller",
        "@rattle//library/std",
    ],
)
END
echo 9.3.1 > "$work/project/.bazelversion"
# Without this file Bazel would look for its dependencies online.
cp /opt/rattle/cache/MODULE.bazel.lock "$work/project/" || fail 2 "this isn't the Rattle image that README.md names"

echo "Rattle is checking every proof and building signal. This takes one to three minutes."
if ! rattle-build --proved --target //signal:signal -o "$work/signal" "$work/project" > "$work/log" 2>&1; then
    if grep -q '^found [0-9]* error' "$work/log"; then
        sed -n '/^error/,/^found [0-9]* error/p' "$work/log"
        fail 1 "Rattle refused this source"
    fi
    tail -n 20 "$work/log"
    fail 2 "the build stopped before Rattle could decide, perhaps for lack of memory"
fi

echo "SHA-256 of the program here:      $(checksum "$project/signal")"
echo "SHA-256 of the one it just built: $(checksum "$work/signal")"
cmp -s "$project/signal" "$work/signal" || fail 1 "every proof holds, but this source builds a different program"
echo "PASS: every proof holds, and this source builds exactly the signal in this folder"
