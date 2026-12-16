import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import { createDestinations } from '../../../src/atlas-destinations.js';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { createGrandOrbitStage } from '../../../src/scene/grand-orbit.js';
import { makeVegaD2Globe, direction, target } from '../../../src/celestial-observers/vegad-ii/globe.js';
import { stations } from '../../../src/celestial-observers/vegad-ii/station.js';

const {targets} = JSON.parse(await readFile('coordination/targets.json','utf8'));
const rows=targets.filter(t=>t.id===target.id);
assert.equal(rows.length,1);
assert.deepEqual(rows[0].routes,[target.route]);
const system=STAR_SYSTEMS_CATALOG.find(s=>s.id===target.system);
const parent=system.planets.find(p=>p.id===target.parent);
const native=buildIntraSystemWarpTargets(system).filter(t=>t.id===target.id);
assert.equal(native.length,1);
assert.equal(native[0].isMoon,true);
assert.equal(native[0].parentId,parent.id);
assert.equal(native[0].name,target.alias);
const nav=createDestinations().filter(x=>x.moonId===target.id);
assert.equal(nav.length,1);
assert.equal(nav[0].key,'moon:vega:vegad-ii');
assert.equal(nav[0].bodyId,target.parent);
assert.equal(target.status,'fictional');
for (const k of ['realRadiusKm','temperatureK','gravityG']) assert.equal(target[k],null);
for (const bad of [0,-.28,Infinity,NaN]) assert.throws(()=>makeVegaD2Globe(bad),RangeError);
const dirs=stations.map(([,,lon,lat,distance,phase])=>{
  assert(distance>1 && phase>=0 && phase<180);
  const v=direction(lon,lat);
  assert(Math.abs(v.length()-1)<1e-12);
  return v.toArray().join(',');
});
assert.equal(new Set(dirs).size,8);
assert(direction(0,0).equals(new Vector3(0,0,1)));
const small=makeVegaD2Globe(native[0].body.radius);
assert.equal(small.geometry.parameters.radius,.28);
assert.equal(small.material.uniforms.uTint.value.getHex(),native[0].body.color);
assert.equal(small.material.uniforms.uRelief.value,0);
const stage=createGrandOrbitStage({
  body:native[0].body, isMoon:true, parentBody:parent, airless:true,
  createSatelliteMesh(body,radius) {
    assert.equal(body.id,target.id);
    return makeVegaD2Globe(radius);
  },
});
try {
  assert.equal(stage.primary.userData.target,target.id);
  assert.equal(stage.primary.geometry.parameters.radius,stage.scale.radius);
  assert(stage.group.getObjectByName('grand-orbit-parent:vega-d'));
  assert(!stage.group.getObjectByName('grand-orbit-atmosphere'));
  assert(stage.primary.material.uniforms.uLight.value.distanceTo(stage.sunDir)<1e-6);
  stage.primary.material.uniforms.uRelief.value=1;
  assert.equal(small.material.uniforms.uRelief.value,0);
  assert(stage.getSurfaceDistance(new Vector3())>0);
  stage.update(3,.016,new Vector3());
} finally {
  stage.dispose();
  small.geometry.dispose(); small.material.dispose();
}
console.log('PASS: route, parent, catalogue, eight directions, two scales, isolated uniforms and stage callback');
