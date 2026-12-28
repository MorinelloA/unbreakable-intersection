#!/bin/sh
# Builds a program with no proofs, to run it in tests:
#
#   unproved.sh PROGRAM_FOLDER OUTPUT [CONTROLLER_FOLDER]
#
# Rattle ignores the contracts then, so this also builds a program whose contract is false.
set -eu

libraries=core,os,access,heap,global,alloc,std
folder=$1
output=$2
controller=${3:-/project/prover/controller}
name=$(basename "$folder")

set --
for library in $(echo "$libraries" | tr , ' '); do
    set -- "$@" "$library=/opt/rattle/lib/std/$library/$library.rti"
done
rattle build --unproved -O3 --crate-name "$name" --output "$output" --library-crates "$libraries" "$@" \
    "controller=$controller/src/lib.rt" "$name=$folder/src/main.rt,controller,core,std"
