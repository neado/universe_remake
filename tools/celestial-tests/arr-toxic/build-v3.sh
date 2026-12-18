#!/usr/bin/env bash
# Cold offline build, no mutation of the original checkout. Defaults are production.
set -euo pipefail
src=${1:?target source commit}; out=${2:?empty directory}; variant=${3:-new}
base=7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae
prior=ccb8ed2d2871063d15f035f53ede086252de2a319ee1a6795ed28bc63e0bf9d4
test ! -e "$out/src"; mkdir -p "$out"; out=$(cd "$out" && pwd)
git archive "$base" src assets tools index.html explore.html build-html.mjs package.json package-lock.json | tar -x -C "$out"
git archive "$src" src/celestial-observers/arr-toxic docs/celestial/arr-toxic/integration-v3.patch | tar -x -C "$out"
(cd "$out" && git apply docs/celestial/arr-toxic/integration-v3.patch)
p=src/celestial-observers/arr-toxic
case "$variant" in
  new) ;;
  old-material|old-native)
    git show "$prior:$p/native.mjs" > "$out/$p/native.mjs"
    git show "$prior:$p/cloud.mjs" > "$out/$p/cloud.mjs"
    if [[ $variant == old-native ]];then git show "$prior:$p/flight.mjs" > "$out/$p/flight.mjs";fi ;;
  *) exit 2;;
esac
cd "$out"
if [[ -n "${BUILD_NODE_MODULES:-}" ]];then ln -s "$BUILD_NODE_MODULES" node_modules;else npm ci;fi
node build-html.mjs; node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
