import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets, createAtlasWarpDrive } from '../../../src/scene/atlas-warp-drive.js';
import { isTolimanIITarget } from '../../../src/celestial-observers/acen-ii/observer.mjs';

const targets = buildIntraSystemWarpTargets(getStarSystemPreset('alpha-centauri'));
assert.equal(targets.filter(isTolimanIITarget).length,1);
for (const name of ['acen-i','acen-iii','alpha-cen-ab','proxima-b-i','proxima-c-i','proxima-c-ii','alpha-centauri-star']) {
  const other=targets.find(x=>x.id===name);
  assert(other,name);
  assert.equal(isTolimanIITarget(other),false,name);
}
const moon=targets.find(isTolimanIITarget);
assert.equal(moon.id,'acen-ii');
assert.equal(moon.body.name,'Toliman II');
assert.equal(moon.parentId,'alpha-cen-ab');
assert.equal(isTolimanIITarget({...moon,systemId:'generated-123'}),false);
assert.equal(isTolimanIITarget({...moon,body:{...moon.body,procedural:true}}),false);
const calls=[];
const controller=createAtlasWarpDrive({onSwitchDestination:(dest,mode)=>calls.push([dest,mode])});
const warp=()=>controller.start(moon,{mode:'intra',reducedMotion:true});
assert(warp());
controller.step(.012);
controller.cancel();
for(let i=0;i<120;i++) controller.step(.016);
assert.equal(calls.length,0);
assert.equal(controller.isActive(),false);
for(let k=1;k<=2;k++){
  assert(warp());
  for(let i=0;i<120;i++) controller.step(.016);
  assert.equal(calls.length,k);
  assert.deepEqual(calls[k-1],[moon,'intra']);
  assert.equal(controller.isActive(),false);
}
console.log('Catalog + warp component route: target once per arrival, cancellation and re-entry, seven native neighbors and generated lookalikes PASS');
