// Apply only in an isolated dcb5dcc1 replay copy. Matched-old mode adds
// navigation ONLY; it does not change the previous effect, lifetime or shading.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const dir='src/explore/',matched=process.argv.includes('--matched-old'),edits=[
 ['cinematic-dives.js','927296ebb7c010dfa45725080673044c22a986ade2ca2ac0c69a4c3a61c6bc79',"  if (ctx.systemId === 'ancient-gate' && spec?.id === 'ori-comet') return orionCometFlight(spec,uRaw,ctx);",s=>"import {cometPass} from '../celestial-observers/bin-comet/camera.mjs';\n"+s.replace("  if (ctx.systemId === 'ancient-gate' && spec?.id === 'ori-comet')","  if (ctx.systemId==='cygnus-binary' && spec?.id==='bin-comet') return cometPass(spec,uRaw,ctx);\n  if (ctx.systemId === 'ancient-gate' && spec?.id === 'ori-comet')")],
 ...matched?[]:[['native-six-flight.js','ba936e7807e7f0aa024730659e8da6a1029e6fb00fca2388a027f23b7a8f6577',"'双星尘帘分光',null]",s=>s.replace("'双星尘帘分光',null]","'活动核颈 · 双星尘丝',null,{defaultOnEntry:true}]")]]];
const maps=edits.map(([name,hash,needle,fn])=>{const s=read(dir+name,'utf8');assert.equal(createHash('sha256').update(s).digest('hex'),hash);assert.equal(s.split(needle).length,2);return [dir+name,fn(s)]});for(const [f,s] of maps)write(f,s);
