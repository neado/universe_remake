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
patch('native-six-flight.js','ba936e7807e7f0aa024730659e8da6a1029e6fb00fca2388a027f23b7a8f6577',"import {createNativeEffect as arrGasWind} from '"+dir+"native.mjs';\n",[['const targets = new Map([',"const targets = new Map([\n  ['arr-gas',['arrakis-dune',arrGasWind,'风暴细丝差速平流',null,{defaultOnEntry:true}]],"]]);
patch('cinematic-dives.js','927296ebb7c010dfa45725080673044c22a986ade2ca2ac0c69a4c3a61c6bc79',"import {stormSurvey} from '"+dir+"trajectory.mjs';\n",[["  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice')","  if(THREE && ctx.systemId==='arrakis-dune' && spec.id==='arr-gas'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return stormSurvey(m,spec.radius,u);}\n  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice')"]]);
patch('explore-scene.js','87e81b712b7d96bdd63e1acdefcc57cc9451d298eb9263976bdc31f27cf3896a',"import {drawHeldArrGas,replacesAutomaticSky as arrGasSurveyActive} from '"+dir+"native.mjs';\n",[['|| drawHeldArcFrame(this)','|| drawHeldArcFrame(this) || drawHeldArrGas(this)'],['!orionStormIsActive(this)','!orionStormIsActive(this) && !arrGasSurveyActive(this)'],['if (pose.packLead || pose.heliosSpokes)','if (pose.arrGasSurvey || pose.packLead || pose.heliosSpokes)'],['snapDive = pose.oceanica === true','snapDive = pose.arrGasSurvey === true || pose.oceanica === true']]);
