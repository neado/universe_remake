#!/usr/bin/env bash
# Rebuild from two commits *without* touching a tracked worktree file, remote or ref.
# Pass an EMPTY private directory and a matching npm-ci-installed node_modules directory.
set -euo pipefail
DEV=4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303
CAND=d7ac4c0540340f97f271fe7dd0fa579cd5721d57a24c221c1cb8c9513fa4e3aa
D="$(realpath "${1:?supply an existing empty private directory}")"
DEPS="$(realpath "${2:?supply installed matching node_modules directory}")"
test -z "$(ls -A "$D")" && test -f "$DEPS/esbuild/package.json" && test -f "$DEPS/three/package.json" || { echo 'Empty build directory and complete dependencies required.' >&2; exit 1; }
mkdir "$D/source"
git archive "$DEV" -- src assets package.json package-lock.json index.html explore.html build-html.mjs tools/build-explore.mjs tools/bundle-observation-workers.mjs | tar -xf - -C "$D/source"
git archive "$CAND" -- src/celestial-observers/ori-comet tools/celestial-tests/ori-comet | tar -xf - -C "$D/source"
ln -s "$DEPS" "$D/source/node_modules"
node "$D/source/tools/celestial-tests/ori-comet/build-trial.mjs" "$D/frozen"
sha256sum "$D/frozen/atlas-drift.html" "$D/frozen/explore/atlas-explore.html"
