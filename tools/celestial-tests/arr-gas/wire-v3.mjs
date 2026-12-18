// For a clean, isolated copy of the pinned integrated host, not a patch to the dev branch.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';import {resolve} from 'node:path';import assert from 'node:assert/strict';
const root=resolve(process.argv[2]);const src='src/explore/';
function patch(file,sha,prepend,replacements){
 const path=resolve(root,src+file),s=read(path,'utf8');assert.equal(createHash('sha256').update(s).digest('hex'),sha,file);
 let b=s;for(const [a,v] of replacements){assert.equal(b.split(a).length,2,file+': '+a);b=b.replace(a,v);}
 write(path,prepend+b);
}
const dir='../celestial-observers/arr-gas/';
patch('native-six-flight.js','06e5dcb4647a053fec173c46b978119bb928f382bb1113eb1e971112f304ce55',"import {createNativeEffect as arrGasWind} from '"+dir+"native.mjs';\n",[['const targets = new Map([',"const targets = new Map([\n  ['arr-gas',['arrakis-dune',arrGasWind,'风暴细丝差速平流',null,{defaultOnEntry:true}]],"]]);
patch('cinematic-dives.js','5fd0466e1919aaedccad88ae0dd7d5e058edd8fa18e0e4f73c9b1783f06ff1f3',"import {stormSurvey} from '"+dir+"trajectory.mjs';\n",[["  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice')","  if(THREE && ctx.systemId==='arrakis-dune' && spec.id==='arr-gas'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return stormSurvey(m,spec.radius,u);}\n  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice')"]]);
patch('explore-scene.js','f67123a1507798bae386286da258c0aeb2d47434339f41f7069d93f2829ea112',"import {drawHeldArrGas,replacesAutomaticSky as arrGasSurveyActive} from '"+dir+"native.mjs';\n",[['|| drawHeldArcFrame(this)','|| drawHeldArcFrame(this) || drawHeldArrGas(this)'],['!orionStormIsActive(this)','!orionStormIsActive(this) && !arrGasSurveyActive(this)'],['if (pose.velaCap || pose.velaLavaRift','if (pose.arrGasSurvey || pose.velaCap || pose.velaLavaRift'],['snapDive = pose.velaCap === true','snapDive = pose.arrGasSurvey === true || pose.velaCap === true']]);
