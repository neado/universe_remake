#!/usr/bin/env bash
# Linux replay: invoke with bash and absolute/relative node script arguments.
# Requires the shared game Chromium locks and ATLAS_BROWSER_DEPS (the directory
# containing the independent Playwright Core / Chromium dependencies).
set -euo pipefail
: "${ATLAS_BROWSER_DEPS:?Specify Chromium and Playwright dependency directory}"
if [[ "${1:-}" == --exclusive ]]; then
 shift; exec 8>/tmp/atlas-native-gpu-1.lock; flock 8
 exec 9>/tmp/atlas-native-gpu-2.lock; flock 9
else
 exec 8>/tmp/atlas-native-gpu-1.lock; exec 9>/tmp/atlas-native-gpu-2.lock
 until flock -n 8 || flock -n 9; do sleep 1; done
fi
exec node "$@"
