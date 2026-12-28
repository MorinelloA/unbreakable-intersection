#!/bin/bash
# Builds the page's two engines from prover/controller: site/engines/proved.wasm from the source as it is, and
# site/engines/twin.wasm from the source with twin/twin.patch. Run it again after any change to either.
#
#   tools/engines/build.sh [CHECKOUT]
#
# It needs Linux or WSL2, with Git and Docker. The compiler is a pinned, unofficial fork of
# Rattle that makes WebAssembly and checks no proofs. It only builds crates inside its own checkout, so ours
# is copied in. The first run downloads the fork and builds its compiler, which takes a few minutes.
set -euo pipefail

fork=https://github.com/second-state/rattle.git
commit=7c9fda7dd665934c6ed9636d4ce4ba3a4a00b990

project=$(cd "$(dirname "$0")/../.." && pwd)
checkout=${1:-$HOME/.cache/unbreakable-intersection/browser-compiler}

if [ ! -d "$checkout/.git" ]; then
    git init --quiet "$checkout"
    git -C "$checkout" remote add origin "$fork"
fi
if [ "$(git -C "$checkout" rev-parse --quiet --verify HEAD || true)" != "$commit" ]; then
    git -C "$checkout" fetch --quiet --depth 1 origin "$commit"
    git -C "$checkout" checkout --quiet --detach FETCH_HEAD
fi

cd "$checkout/rattle"
# The fork's own example builds the compiler, and shows that it works before ours is tried.
[ -f build/axum_host/wasm/libraries/.ready ] || examples/axum_host/build-wasm.sh

compiler() {
    docker run --rm --network none --platform linux/amd64 --user "$(id -u):$(id -g)" \
        --volume "$PWD:/src" --volume "$PWD/build/axum_host:/src/build" --entrypoint "$1" \
        rattle-wasm-sdk "${@:2}"
}

# build NAME: compiles the copy in the folder NAME to NAME.wasm.
build() {
    compiler ./wasm.sh "$1:controller" "$1/$1.wasm" --export start --export step --export lamps
    compiler wasmedge validate --wasm-2 "$1/$1.wasm" > /dev/null
    cp "$1/$1.wasm" "$project/site/engines/$1.wasm"
}

for name in proved twin; do
    rm -rf "$name"
    cp -R "$project/prover/controller" "$name"
done
patch --quiet --strip 3 --directory twin < "$project/twin/twin.patch"

mkdir -p "$project/site/engines"
build proved
build twin
rm -rf proved twin

# A test compares these, so that neither engine can fall behind the source.
checksum() { sha256sum "$project/$1" | cut -d ' ' -f 1; }
cat > "$project/site/engines/checksums.json" << END
{
  "controller": "$(checksum prover/controller/src/lib.rt)",
  "patch": "$(checksum twin/twin.patch)",
  "proved": "$(checksum site/engines/proved.wasm)",
  "twin": "$(checksum site/engines/twin.wasm)"
}
END
cat "$project/site/engines/checksums.json"
