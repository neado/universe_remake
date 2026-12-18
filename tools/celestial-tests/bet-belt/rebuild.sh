#!/usr/bin/env bash
# Two frozen products from a reachable target source commit, no shared-tree mutation.
set -eu
repo=$(git rev-parse --show-toplevel); source=fa5984dbf84733c90bbb64bd45df6d0d600111449361effe6cf59840fd1173e1
trial=$(realpath -m "${1:?empty private trial directory}"); deps=$(realpath "${2:?installed project dependencies}")
mkdir -p "$trial"; test -z "$(ls -A "$trial")" || { echo 'Trial directory must be empty' >&2; exit 2; }
git -C "$repo" archive "$source" -- src assets index.html explore.html package.json build-html.mjs tools/bundle-observation-workers.mjs tools/build-explore.mjs docs/celestial/bet-belt/integration.patch | tar -x -C "$trial"
cd "$trial"; ln -s "$deps" node_modules; git apply docs/celestial/bet-belt/integration.patch; node build-html.mjs; node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
