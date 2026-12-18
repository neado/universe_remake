#!/bin/bash
# Rebuild from pinned development + one target, no edits to coordinator files.
set -euo pipefail
src=$(cd "$(dirname "$0")/../../.." && pwd); out=$(realpath -m "${1:?empty scratch directory}"); mode=${2:-new}
base=f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47
[[ ! -e "$out/src" ]] || { echo "use empty build directory";exit 1; }
mkdir -p "$out"
git -C "$src" archive "$base" -- src tools/build-explore.mjs tools/bundle-observation-workers.mjs build-html.mjs assets index.html explore.html package.json|tar -x -C "$out"
ln -s "$src/node_modules" "$out/node_modules"
cp -r "$src/src/celestial-observers/arr-ice" "$out/src/celestial-observers/"
if [[ "$mode" = old ]];then
 git -C "$src" show 4d76194e780638417d24f89450a3d2c64052af69cb68995ba34694a6ffd3caf4:src/celestial-observers/arr-ice/native.mjs > "$out/src/celestial-observers/arr-ice/native.mjs"
 # Compatibility only. Preserve original mode 0 renderer in a common survey/harness.
 sed -i 's/setMode,toggle:/resetDefault:()=>setMode(0),setMode,toggle:/' "$out/src/celestial-observers/arr-ice/native.mjs"
fi
python - "$out" <<'PY'
import sys
from pathlib import Path
e=Path(sys.argv[1])/'src/explore'
def put(file,imp,*pairs):
 p=e/file;s=imp+'\n'+p.read_text()
 for a,b in pairs:
  assert s.count(a)==1,(file,a);s=s.replace(a,b)
 p.write_text(s)
put('native-six-flight.js',"import {createNativeEffect as argent} from '../celestial-observers/arr-ice/native.mjs';",('const targets = new Map([',"const targets = new Map([\n  ['arr-ice',['arrakis-dune',argent,'冰原双脊霜盖对照',null,{defaultOnEntry:true}]],"))
put('cinematic-dives.js',"import {survey as argentSurvey} from '../celestial-observers/arr-ice/survey.mjs';",("  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice')","  if(THREE && ctx.systemId==='arrakis-dune' && spec.id==='arr-ice'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return argentSurvey(THREE,m,spec.radius,u);}\n  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice')"))
put('explore-scene.js',"import {drawHeldArgent} from '../celestial-observers/arr-ice/hold.mjs';",('|| drawHeldCloudFrame(this) ||','|| drawHeldArgent(this) || drawHeldCloudFrame(this) ||'),('if (pose.packLead || pose.heliosSpokes)','if (pose.argentSurvey || pose.packLead || pose.heliosSpokes)'),('snapDive = pose.oceanica === true','snapDive = pose.argentSurvey === true || pose.oceanica === true'))
PY
cd "$out"; node build-html.mjs;node tools/build-explore.mjs;sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
