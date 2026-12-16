import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { bands, bandIndex, bandRho, sceneRho, sources, surfaceReflectance } from '../../../src/celestial-observers/dyson-garden/index.js';
const sys=getStarSystemPreset('dyson-horizon');
const target=buildIntraSystemWarpTargets(sys).find(p=>p.id==='dyson-garden');
assert.equal(target?.body.material,'ocean');
assert.equal(target?.body.realRadiusKm,7500);
assert.equal(target?.isStar,false);
const scene=['leaf','inorganic'];
for(const c of [0,.15,.5,.85,1]){
  for(const band of ['red','nir']) {
    assert(bands[band].lo<bands[band].hi);
    assert.equal(bandRho('leaf',band,c),bandRho('inorganic',band,c));
  }
  assert.equal(bandIndex('leaf',c),bandIndex('inorganic',c));
}
const gap = c=>bandRho('inorganic','edge',c)-bandRho('leaf','edge',c);
assert(gap(0)>.11 && gap(1)===0);
assert(Math.abs(gap(.5)-gap(0)*.5)<1e-14);
assert(bandIndex('leaf',0)>bandIndex('leaf',.5));
for(const h of scene)for(let nm=540;nm<=900;nm++){
  const rho=surfaceReflectance(h,nm);assert(rho>=0&&rho<=1);
  assert.equal(sceneRho(h,nm,1),.63);
}
assert(Object.values(sources).every(x=>x.startsWith('https://')));
console.log('PASS exact Garden catalog, matched two windows and index, narrow separation, cloud dilution and disclosure sources');
