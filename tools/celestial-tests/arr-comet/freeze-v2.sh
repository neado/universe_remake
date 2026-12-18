#!/usr/bin/env bash
# Rebuild in a NEW, empty folder. Run from the candidate repo root with pinned dependencies installed.
set -eu
base=f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47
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
  # Same new flight track and exactly the same preset/exposure/host; the actual OLD
  # renderer, with just a reset adapter required by the new default-entry host.
  git -C "$repo" show 7538aa130bdfd592903cc9ec917550f119643c01a3692e0f8a95c448e1c2265d:src/celestial-observers/arr-comet/native.mjs | sed 's/const api={toggle:/const api={resetDefault:()=>setMode(0),toggle:/' >src/celestial-observers/arr-comet/native.mjs
fi
node build-html.mjs && node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
