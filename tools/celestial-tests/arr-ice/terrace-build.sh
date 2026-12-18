#!/bin/bash
# Rebuild from pinned development + one target, no edits to coordinator files.
set -euo pipefail
src=$(cd "$(dirname "$0")/../../.." && pwd); out=$(realpath -m "${1:?empty scratch directory}"); mode=${2:-new}
base=e9065c9acda9ead102578dfc1c5ddb10e1f5b28631ca6e7c38e62f4b41c6bc34
[[ ! -e "$out/src" ]] || { echo "use empty build directory";exit 1; }
mkdir -p "$out"
git -C "$src" archive "$base" -- src tools/build-explore.mjs tools/bundle-observation-workers.mjs build-html.mjs assets index.html explore.html package.json|tar -x -C "$out"
ln -s "$src/node_modules" "$out/node_modules"
cp -r "$src/src/celestial-observers/arr-ice" "$out/src/celestial-observers/"
if [[ "$mode" = old ]];then
 # Preserve the revised camera even when its terrain dependency is old.
 # Otherwise two different spine() paths shift the eye and mimic a visual change.
 f="$out/src/celestial-observers/arr-ice"; cp "$f/terrain.mjs" "$f/common-survey-shape.mjs"
 sed -i "s|./terrain.mjs|./common-survey-shape.mjs|" "$f/survey.mjs"
 for file in terrain.mjs native.mjs;do
   git -C "$src" show 45a680880ddd90010c150254ccafb925f5905fd2addd3b16dec4e087d0c4215a:src/celestial-observers/arr-ice/"$file" > "$out/src/celestial-observers/arr-ice/$file"
 done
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
