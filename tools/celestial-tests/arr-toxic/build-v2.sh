#!/usr/bin/env bash
# Build the same dual artifacts using only the pinned development tree, this
# target's source revision, and the listed coordinator wiring. Output must be empty.
set -eu
src=${1:?target source SHA}; out=${2:?empty build directory}; variant=${3:-new}
prior=2db28254de4e7532300e5eb2416b36289291858295b2bf67684ed4971d02fb20
base=f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47
test ! -e "$out/src"; mkdir -p "$out"; out=$(cd "$out" && pwd)
git archive "$base" src assets tools index.html explore.html build-html.mjs package.json package-lock.json | tar -x -C "$out"
git archive "$src" src/celestial-observers/arr-toxic docs/celestial/arr-toxic/integration-v2.patch | tar -x -C "$out"
(cd "$out" && git apply docs/celestial/arr-toxic/integration-v2.patch)
if [[ "$variant" == old-shader ]]; then
  p=src/celestial-observers/arr-toxic
  git show "$prior:$p/cloud.mjs" > "$out/$p/legacy-cloud.mjs"
  git show "$prior:$p/native.mjs" | sed "s|'./cloud.mjs'|'./legacy-cloud.mjs'|" > "$out/$p/legacy.mjs"
  sed -i '/import {createNativeEffect as arrCloudWall}/s|arr-toxic/native.mjs|arr-toxic/legacy.mjs|' "$out/src/explore/native-six-flight.js"
elif [[ "$variant" != new ]]; then exit 2; fi
cd "$out"
if [[ -n "${BUILD_NODE_MODULES:-}" ]];then ln -s "$BUILD_NODE_MODULES" node_modules;else npm ci;fi
node build-html.mjs; node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
