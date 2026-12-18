#!/bin/bash
# Rebuild from pinned development + one target, no edits to coordinator files.
set -euo pipefail
src=$(cd "$(dirname "$0")/../../.." && pwd); out=$(realpath -m "${1:?empty scratch directory}"); mode=${2:-new}
base=08f7e4d6abbb940791de9918ec9b167d4281fa9134572dcd223a593295a1f98f
[[ ! -e "$out/src" ]] || { echo "use empty build directory";exit 1; }
mkdir -p "$out"
git -C "$src" archive "$base" -- src tools/build-explore.mjs tools/bundle-observation-workers.mjs build-html.mjs assets index.html explore.html package.json|tar -x -C "$out"
ln -s "$src/node_modules" "$out/node_modules"
cp -r "$src/src/celestial-observers/arr-ice" "$out/src/celestial-observers/"
if [[ "$mode" = old ]];then
 # Identical host and original survey: source only from the reviewed V4.
 git -C "$src" archive e9e7955fd0a5c9c13ff9b3da93719eba955109d4499fed7b97678c2ce00b3fa0 src/celestial-observers/arr-ice | tar -x -C "$out"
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
