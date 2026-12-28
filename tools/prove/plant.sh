#!/bin/sh
# Plants each bug that's named in a copy of the project, and builds the copy with every proof on.
#
# A bug in the controller, three ways:
#
#   code      The bug is in the code alone, which then computes something else than its contracts say.
#   both      The function in specs/Signal.antt has the bug too, so the lemmas about it no longer hold.
#   refuted   The same, but the claims are taken out and bugs/NAME/Refuted.antt is put in. This one has to
#             pass. Then the code does compute that function, and a claim is false of it, so no proof of the
#             claim can exist.
#
# A bug in signal, two ways and a run:
#
#   code      The bug is in the code alone.
#   refuted   signal without the bug, but with bugs/NAME/Refuted.antt. This one has to pass. It says that a
#             program breaks signal's contract if it reads bugs/NAME/input.txt, prints certain lines and exits
#             with 0. With no input.txt, it says so of what the program does before anything comes in.
#   run       What the program with the bug prints for that input, and its exit code. With no input.txt, it
#             waits for 2 seconds, and 124 means that it was still waiting then.
#
# The name `untouched` builds signal, and the controller with it, as they are. prove-bugs.mjs runs this in the
# proof image and judges what it writes to /out/NAME.
set -eu

work=/tmp/planted
mkdir -p "$work"

# fresh: a copy of the project in $work, in place of the last one. Bazel's server is kept.
fresh() {
    rm -rf "${work:?}/controller" "${work:?}/signal"
    cp -R /project/prover/MODULE.bazel /project/prover/.bazelversion "$work/"
    cp -R /project/prover/controller /project/prover/signal "$work/"
    chmod -R u+w "$work"
    # Without this file Bazel would look for its dependencies online.
    cp /opt/rattle/cache/MODULE.bazel.lock "$work/"
}

change() {
    patch --quiet --strip 2 --directory "$work" < "$1"
}

# build NAME KIND TARGET: saves what the build says, whether it passes or not.
build() {
    status=0
    rattle-check --proved --target "$3" "$work" > "/out/$1/$2.txt" 2>&1 || status=$?
    echo "BUILT $1 $2 $status"
}

plant_in_controller() {
    bug=/project/bugs/$1
    code=$bug/code.patch
    [ "$1" != twin ] || code=/project/twin/twin.patch

    fresh
    change "$code"
    build "$1" code //controller

    fresh
    change "$code"
    change "$bug/function.patch"
    build "$1" both //controller

    fresh
    change "$code"
    change "$bug/function.patch"
    # Of the contracts, only what each function computes stays.
    sed -i '/^    ensures value /!{/^    ensures /d;}' "$work/controller/src/lib.rt"
    sed -i '/Lemmas\|Waits/d' "$work/controller/specs/Lib.antt"
    rm -r "$work/controller/lemmas" "$work/controller/specs/Lemmas.antt" "$work/controller/specs/Waits.antt"
    cp /project/bugs/Lib.antt "$bug/Refuted.antt" "$work/controller/proofs/"
    build "$1" refuted //controller
}

plant_in_signal() {
    bug=/project/bugs/$1

    fresh
    cp "$bug/Refuted.antt" "$work/signal/proofs/"
    sed -i 's/^mod OneReading$/pub mod OneReading\nmod Refuted/' "$work/signal/proofs/Lib.antt"
    build "$1" refuted //signal

    fresh
    change "$bug/code.patch"
    build "$1" code //signal

    sh /project/tools/prove/unproved.sh "$work/signal" "/tmp/$1"
    status=0
    if [ -f "$bug/input.txt" ]; then
        "/tmp/$1" < "$bug/input.txt" > "/out/$1/run.txt" || status=$?
    else
        sleep 3 | timeout 2 "/tmp/$1" > "/out/$1/run.txt" || status=$?
    fi
    echo "exit $status" >> "/out/$1/run.txt"
}

for name in "$@"; do
    mkdir -p "/out/$name"
    case $name in
        untouched)
            fresh
            build untouched untouched //signal
            ;;
        signal-*) plant_in_signal "$name" ;;
        *) plant_in_controller "$name" ;;
    esac
done
