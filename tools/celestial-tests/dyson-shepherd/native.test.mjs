import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { AtlasScene } from '../../../src/scene.js';
import {
 exactShepherd, solarVector, planetBlocksRing, opticalDepth, verticalTransmission,
 GAP_POINT, RING_POINT, DIVISION, DEFAULT_SETTINGS, ROUTE, INNER, OUTER, OBLATE,
} from '../../../src/celestial-observers/dyson-shepherd/model.mjs';

const systemSpec=getStarSystemPreset('dyson-horizon');
const catalog=buildIntraSystemWarpTargets(systemSpec);
const byId=id=>catalog.find(x=>x.id===id);
const target=byId('dyson-shepherd');
test('exact target requires authored natural ringed giant in Dyson Horizon, not the star, facilities or moons',()=>{
 assert.equal(exactShepherd(systemSpec,target),true);
 assert.equal(exactShepherd(systemSpec,{...target,route:ROUTE}),true);
 const rejected=[byId('dshep-i'),byId('dshep-ii'),byId('dyson-horizon-star'),byId('dyson-garden'),
  {...target,isMoon:true},{...target,isStar:true},{...target,parentId:'elsewhere'},
  {...target,route:'atlas-orbit:dshep-i'},{...target,systemId:'sol'},{...target,procedural:true},
  {...target,body:{...target.body,parentId:'jupiter'}}];
 for(const x of rejected)assert.equal(exactShepherd(systemSpec,x),false);
 assert.equal(exactShepherd({...systemSpec,id:'sol'},target),false);
 assert.equal(exactShepherd({...systemSpec,procedural:true},target),false);
});
test('optical-depth division remains fixed; genuine oblate planet shadow switches side without sculpting rings',()=>{
 const tl=opticalDepth(GAP_POINT),th=opticalDepth(RING_POINT);
 assert(GAP_POINT>DIVISION[0]&&GAP_POINT<DIVISION[1]);
 assert(tl>.025&&tl<.13&&th>.65, [tl,th]);
 assert(verticalTransmission(GAP_POINT)>.85&&verticalTransmission(RING_POINT)<.53);
 assert.equal(opticalDepth(INNER-.001),0);assert.equal(opticalDepth(OUTER+.001),0);
 const A=solarVector(-65),B=solarVector(65);
 assert(Math.abs(Math.hypot(...A)-1)<1e-12 && Math.abs(Math.hypot(...B)-1)<1e-12);
 const x=GAP_POINT*Math.sin(65*Math.PI/180),z=-GAP_POINT*Math.cos(65*Math.PI/180);
 assert(planetBlocksRing(x,z,A));assert(!planetBlocksRing(x,z,B));
 assert(!planetBlocksRing(-x,z,A));assert(planetBlocksRing(-x,z,B));
 assert(Math.abs(opticalDepth(Math.hypot(x,z))-tl)<1e-12);
});
test('real scene creates one custom annulus only; resets shared light, stable geometry and retains stock parent on both moons',()=>{
 const make=(id,aspect=1.5)=>AtlasScene.prototype.createOrbitStage.call({state:{systemSpec,seed:1,scaleId:7},camera:{aspect}},byId(id),0,0);
 const p=make('dyson-shepherd'), first=make('dshep-i'), second=make('dshep-ii'), garden=make('dyson-garden');
 try {
  const globe=p.primary,ring=globe.getObjectByName('shepherd-physical-division'),s=p.shepherdDivision;
  assert(ring&&s&&globe.userData.shepherdGlobe);
  assert.equal(globe.getObjectByName('grand-orbit-saturn-rings'),undefined);
  assert.equal(globe.getObjectByName('grand-orbit-atmosphere'),undefined);
  assert.equal(globe.material.uniforms.ringField,ring.material.uniforms.ringField);
  assert.equal(globe.material.uniforms.localSun,ring.material.uniforms.localSun);
  const tail=globe.material.uniforms.localSun.value.clone(), geo=globe.geometry;
  geo.computeBoundingBox();
  assert(Math.abs(geo.boundingBox.max.y/p.scale.radius-OBLATE)<.001);
  assert.equal(p.scale.hasRing,true);
  const init=globe.quaternion.clone();
  s.set({view:'edge',az:65,density:true});
  assert.equal(ring.material.uniforms.densityOnly.value,1);
  assert(globe.material.uniforms.localSun.value.distanceTo(tail)>1);
  assert(globe.quaternion.angleTo(init)>.2);assert.equal(globe.geometry,geo);
  s.reset();
  assert.deepEqual(s.settings(),DEFAULT_SETTINGS);
  assert.equal(globe.material.uniforms.localSun.value.distanceTo(tail),0);
  for(const moon of [first,second]){
   assert(!moon.shepherdDivision&&!moon.primary.userData.shepherdGlobe);
   const parent=moon.group.getObjectByName('grand-orbit-parent:dyson-shepherd');
   assert(parent);
   assert(!parent.getObjectByName('shepherd-physical-division'));
  }
  assert(!garden.shepherdDivision);
  const before=globe.position.clone();p.frameParent(.46);
  assert(globe.position.z<before.z);
 } finally {for(const stage of [p,first,second,garden])stage.dispose?.();}
});
