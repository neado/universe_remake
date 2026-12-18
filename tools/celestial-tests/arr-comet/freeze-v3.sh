#!/usr/bin/env bash
# Rebuild in a NEW, empty folder. Run from the candidate repo root with pinned dependencies installed.
set -eu
base=07e7a9cb1eaa8832cb37e6a942a28f68db2360afb0d38184bab283ea14be98c5
: "${1:?pass a new empty directory}"
repo="$(pwd)"; mkdir -p "$1"; out="$(cd "$1" && pwd)"
test -z "$(ls -A "$out")"
git archive "$base" src assets tools/build-explore.mjs tools/bundle-observation-workers.mjs build-html.mjs explore.html index.html package.json | tar -xf - -C "$out"
cp -R "$repo/node_modules" "$out/"
mkdir -p "$out/src/celestial-observers/arr-comet"
cp "$repo"/src/celestial-observers/arr-comet/*.mjs "$out/src/celestial-observers/arr-comet/"
cd "$out"
node "$repo/tools/celestial-tests/arr-comet/wire-v2.mjs"
if [[ "${2:-current}" == legacy-matched ]]; then
  git -C "$repo" show 1e894620fa3a58e521d92e04dba7a9023b0fc17d489aa213f654c99566f30a43:src/celestial-observers/arr-comet/native.mjs >src/celestial-observers/arr-comet/native.mjs
fi
node build-html.mjs && node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
