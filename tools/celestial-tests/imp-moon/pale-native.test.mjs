import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,PARENT,ROUTE,exact,track,pose,SOURCES} from '../../../src/celestial-observers/imp-moon/model.js';
import {buildPaleMoon} from '../../../src/celestial-observers/imp-moon/globe.js';
const system=STAR_SYSTEMS.find(x=>x.id===SYSTEM),spec=system.wonders.find(x=>x.id===ID);
const center=new THREE.Vector3(...spec.pos),star=new THREE.Vector3(...system.starPos),sun=star.clone().sub(center);
test('identity and only the native Explore route, not similarly named or procedural',()=>{
 assert.equal(PARENT,'imp-desert');assert.equal(ROUTE,'deep-approach:imp-moon');
 assert.ok(exact(SYSTEM,spec));
 for(const o of [{planetType:'desert'},{parentId:'imp-gas'},{id:'imp-gas-moon'},{isStation:true},{procedural:true},{radius:4}])
  assert.equal(exact(SYSTEM,{...spec,...o}),false);
 assert.equal(exact('carina-pillars',spec),false);
 assert.equal(SOURCES.length,3);
});
test('native path is continuous, live anchored and remains outside the nominal moon',()=>{
 const goal=center.clone().add(new THREE.Vector3(16,-7,8));
 const ctx={THREE,systemId:SYSTEM,aspect:1.49,starPos:system.starPos,wonders:[{...spec,mesh:{position:goal}}]};
 let moved=0;
 for(let i=0;i<=100;i++){
  const u=i/100,d=sampleBodyShowcase(spec,u,ctx);
  assert.equal(d.paleMoon,true);
  assert.ok(d.fwdWorld.length()>0.999);
  assert.ok(d.camWorld.distanceTo(goal)>spec.radius*1.65);
  assert.ok(d.shipWorld.distanceTo(goal)>spec.radius*1.18);
  if(i)moved+=d.camWorld.distanceTo(pose(THREE,goal,star.clone().sub(goal),spec.radius,(i-1)/100,1.49).camWorld);
 }
 assert.ok(moved>27);
 assert.deepEqual(track(NaN),track(0));
 assert.ok(pose(THREE,center,sun,spec.radius,.49,.48).camWorld.distanceTo(center)>pose(THREE,center,sun,spec.radius,.49,1.60).camWorld.distanceTo(center));
});
test('actual airless mesh uses a fixed terrain map and reversible staged lamps',()=>{
 const {group,body,update}=buildPaleMoon(THREE,spec,star);
 assert.equal(group.children.length,1);
 assert.equal(body.geometry.parameters.radius,spec.radius);
 assert.ok(body.material.vertexShader.includes('paleTerrain(pLocal).x'));
 assert.ok(body.material.fragmentShader.includes('albedo=mix(albedo'));
 const o=group.userData.paleMoon, u=body.material.uniforms, q=body.quaternion.clone();
 assert.equal(o.mode,'natural');assert.ok(o.setMode('west'));assert.ok(u.uLamp.value.x<0);
 assert.ok(o.setMode('east'));assert.ok(u.uLamp.value.x>0);
 assert.ok(o.setMode('reflectance'));assert.equal(u.uOptics.value,3);
 assert.ok(q.equals(body.quaternion));
 assert.ok(o.setMode('natural'));assert.deepEqual(u.uLamp.value.toArray(),[0,0,1]);
 assert.equal(o.setMode('invented'),false);
 update(1,new THREE.Vector3(.6,.04,.2));assert.ok(!q.equals(body.quaternion));
 body.geometry.dispose();body.material.dispose();
});
