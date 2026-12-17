#!/usr/bin/env bash
# Rebuild candidate inside an existing EMPTY directory, with pinned (npm ci) node_modules.
set -euo pipefail
D=4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303
S=87c7f26f11695a58682f99643cef5f3b75110c9bd537627ada244a082bc7fbad
T="$(realpath "${1:?empty directory}")"; deps="$(realpath "${2:?pinned node_modules}")"
test -z "$(ls -A "$T")"; test -f "$deps/esbuild/package.json"; test -f "$deps/three/package.json"
git archive "$D" -- assets src package.json package-lock.json build-html.mjs tools/build-explore.mjs tools/bundle-observation-workers.mjs index.html explore.html | tar -xf - -C "$T"
git archive "$S" -- src/celestial-observers/ori-comet docs/celestial/ori-comet/evidence/default-v3/coordination-entry.patch | tar -xf - -C "$T"
cd "$T"; patch -p1 --batch --forward < docs/celestial/ori-comet/evidence/default-v3/coordination-entry.patch; ln -s "$deps" node_modules
node build-html.mjs && node tools/build-explore.mjs
printf '%s  %s\n' 09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625 dist/atlas-drift.html 6fb39c3495cb796bc52d3fe07ea96a9b0a1700b5c8a12e3de33dcdc7566e328a dist/explore/atlas-explore.html | sha256sum -c -
