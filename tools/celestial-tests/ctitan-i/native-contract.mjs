import assert from 'node:assert/strict';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {buildIntraSystemWarpTargets} from '../../../src/scene/atlas-warp-drive.js';
import {AtlasScene} from '../../../src/scene.js';
import {
 canonicalNebulaIHost, matchNebulaI, evaluateTerrain, illumination, normalizeNebulaISettings, DEFAULT_NEBULA_I,
 RADIUS_RANGE, NEBULA_I_ROUTE,
} from '../../../src/celestial-observers/ctitan-i/model.js';

const spec=getStarSystemPreset('crab-nebula');
const host=spec.planets.find(p=>p.id==='crab-titan');
const targets=buildIntraSystemWarpTargets(spec);
const target=targets.find(d=>d.id==='ctitan-i'), sibling=targets.find(d=>d.id==='ctitan-ii');
assert(matchNebulaI(spec,target,host));
assert.equal(canonicalNebulaIHost(spec,target),host);
assert.equal(canonicalNebulaIHost(spec,sibling),null);
assert(matchNebulaI(spec,{...target,route:NEBULA_I_ROUTE},host));
for(const invalid of [
 sibling,{...target,parentId:'crab-anvil'},{...target,procedural:true},
 {...target,systemId:'sol'},{...target,isMoon:false},{...target,isStar:true},
 {...target,route:'atlas-orbit:m1'},{...target,body:{...target.body,id:'ctitan-ii'}},
])assert(!matchNebulaI(spec,invalid,host));
assert(!matchNebulaI({...spec,id:'sol'},target,host));
assert(!matchNebulaI(spec,target,spec.planets[0]));
assert(!matchNebulaI({...spec,procedural:true},target,host));
function sample(lon,lat){
 const c=Math.cos(lat);
 return evaluateTerrain(Math.sin(lon)*c,Math.sin(lat),Math.cos(lon)*c);
}
const stats={min:Infinity,max:-Infinity,largeDistinct:0};
for(let j=0;j<=64;j++)for(let i=0;i<128;i++){
 const q=sample(i/128*Math.PI*2,j/64*Math.PI-Math.PI/2);
 stats.min=Math.min(stats.min,q.radius);stats.max=Math.max(stats.max,q.radius);
 assert(q.mantle<=1&&q.mantle>=0&&q.tone>=0&&q.tone<=1);
}
for(let i=0;i<128;i+=3){
 const a=sample(i*Math.PI/64,0), b=sample(i*Math.PI/64,.31);
 if(a.radius-b.radius>.12&&a.mantle-b.mantle>.4)++stats.largeDistinct;
}
assert(stats.min>RADIUS_RANGE[0]&&stats.max<RADIUS_RANGE[1],stats);
assert(stats.largeDistinct>=27,stats);
const sMinus=sample(-Math.PI+1e-7,.039),sPlus=sample(Math.PI-1e-7,.039);
assert(Math.abs(sMinus.radius-sPlus.radius)<1e-6);
assert(illumination(49)[1]>illumination(7)[1]);
assert(Math.abs(Math.hypot(...illumination(7))-1)<1e-12);
assert.equal(normalizeNebulaISettings({sun:140}).sun,54);
const make=o=>AtlasScene.prototype.createOrbitStage.call({state:{systemSpec:spec,seed:1,scaleId:7},camera:{aspect:1.54}},o,0,0);
const a=make(target), b=make(sibling);
try {
 assert(a.primary.userData.nebulaIRidge&&a.nebulaIRidge);
 assert(!b.primary.userData.nebulaIRidge&&!b.nebulaIRidge);
 assert.equal(a.primary.getObjectByName('grand-orbit-atmosphere'),undefined);
 const r=a.primary.rotation.toArray(), l=a.primary.material.uniforms.moonLight.value.toArray(), geometry=a.primary.geometry;
 a.nebulaIRidge.set({view:'edge',sun:7});
 assert.notDeepEqual(a.primary.rotation.toArray(),r);
 assert.notDeepEqual(a.primary.material.uniforms.moonLight.value.toArray(),l);
 assert.equal(a.primary.geometry,geometry);
 a.nebulaIRidge.set({albedo:true});
 assert.equal(a.primary.material.uniforms.flatView.value,1);
 a.nebulaIRidge.reset();
 assert.deepEqual(a.primary.rotation.toArray(),r);
 assert.deepEqual(a.primary.material.uniforms.moonLight.value.toArray(),l);
 assert.deepEqual(a.nebulaIRidge.settings(),DEFAULT_NEBULA_I);
 const stop={};
 function fov(grandOrbit,aspect,boosting=false){
  let value;
  assert.throws(()=>AtlasScene.prototype.updateOrbit.call({state:{player:{camera:'first',boosting}},
   data:{grandOrbit,originX:0,originZ:0},camera:{aspect},setFov(v){value=v;throw stop;}}),e=>e===stop);
  return value;
 }
 assert.equal(fov(b,1.55),74);
 assert.equal(fov(a,1.55),70);
 assert.equal(fov(a,.47,true),99);
 a.nebulaIRidge.set({view:'ridge'});
 assert.equal(fov(a,1.55),51);
 assert.equal(fov(b,1.55),74);
 console.log('PASS exact scoped body, a continuous non-spherical limb and mantle, albedo/light/FOV separation, reset and unaffected sibling',stats);
} finally {a.dispose?.();b.dispose?.();}
