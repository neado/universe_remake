// Apply only to a scratch copy of the recorded atlas/development baseline.
import fs from 'node:fs';import assert from 'node:assert/strict';
for(const [f,imp,needle,add] of [
 ['src/explore/native-six-flight.js',"import {createNativeEffect as arrakisFan} from '../celestial-observers/arr-comet/native.mjs';",'const targets = new Map([',"  ['arr-comet',['arrakis-dune',arrakisFan,'断弧尘锋时相',null,{defaultOnEntry:true}]],"],
 ['src/explore/cinematic-dives.js',"import {arrival as arrakisCometArrival} from '../celestial-observers/arr-comet/camera.mjs';",'export function sampleBodyShowcase(spec, uRaw, ctx = {}) {',"  if(spec?.id==='arr-comet' && ctx.systemId==='arrakis-dune')return arrakisCometArrival(spec,uRaw,ctx);"],
]){const txt=fs.readFileSync(f,'utf8');assert(!txt.includes(imp));assert.equal(txt.split(needle).length,2);fs.writeFileSync(f,imp+'\n'+txt.replace(needle,needle+'\n'+add));}
