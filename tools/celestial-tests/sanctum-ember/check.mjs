import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STAR_SYSTEMS_CATALOG} from '../../../src/data/star-systems-catalog.js';
import {ID,SYSTEM,SITES,emberTarget,setEmberLens} from '../../../src/celestial-observers/sanctum-ember/model.mjs';
import {createEmberGlobe,setEmberView,frameEmberOrbit} from '../../../src/celestial-observers/sanctum-ember/globe.mjs';
const system=STAR_SYSTEMS_CATALOG.find(d=>d.id===SYSTEM);
const target={id:ID,systemId:SYSTEM,body:system.planets.find(d=>d.id===ID)};
test('authoritative exact identity; rejects sibling, moon, star and wrong host',()=>{
  assert.equal(emberTarget(system,target),target.body);
  assert.equal(emberTarget(system,{id:ID}),target.body);
  for(const d of [{...target,id:'sanctum-crown'},{...target,isMoon:true},{...target,isStar:true},{...target,systemId:'sol'},{...target,body:{id:'sanctum-mirror'}}]){
    assert.equal(emberTarget(system,d),null);
  }
  assert.equal(emberTarget({...system,id:'sol'},target),null);
});
test('scope-specific lens works for normal perspective and restores exact baseline',()=>{
  const c=new THREE.PerspectiveCamera(57,1.5,.35,40000);
  c.zoom=.93;c.updateProjectionMatrix();
  const before=c.projectionMatrix.clone();
  assert.ok(setEmberLens(c,.93,'dunes'));
  assert.equal(c.zoom,.93*SITES.dunes.zoom);assert.ok(!c.projectionMatrix.equals(before));
  assert.ok(setEmberLens(c,.93,'global'));assert.ok(c.projectionMatrix.equals(before));
  assert.ok(!setEmberLens(c,.93,'nonesuch'));
});
test('system lighting follows the current orbit on both the ground and the dust, per globe',()=>{
  const globe=createEmberGlobe(THREE,2);
  const other=createEmberGlobe(THREE,50);
  const light=mesh=>mesh.material.uniforms.uLight.value;
  const dust=globe.userData.emberDust;
  const initial=light(other).clone();
  assert.ok(light(dust).equals(light(globe)));
  // The system view updates the primary directly, without calling setEmberView.
  for(const position of [new THREE.Vector3(10,2,-31),new THREE.Vector3(-27,-1,4)]){
    light(globe).copy(position).negate();
    assert.ok(light(dust).equals(light(globe)));
    assert.ok(light(other).equals(initial));
    assert.ok(light(other.userData.emberDust).equals(initial));
  }
});
test('effective native sunrise snaps back and diagnostic views really use opposite rays',()=>{
  const g=createEmberGlobe(THREE,50);
  const native=g.material.uniforms.uLight.value.set(-.614,.458,.68).normalize().clone();
  const stage={primary:g,scale:{radius:50},update:()=>{g.rotation.y+=.8;}};
  assert.ok(frameEmberOrbit(stage,{originX:2,originZ:-2}));
  assert.ok(setEmberView(g,'canyon','left'));
  assert.equal(g.userData.emberDust.visible,false);
  const q=g.quaternion.clone();
  const left=g.material.uniforms.uLight.value.clone();
  stage.update(.1);assert.ok(g.quaternion.angleTo(q)<.000001);
  assert.ok(setEmberView(g,'canyon','right'));
  assert.ok(g.material.uniforms.uLight.value.dot(left)<-.90);
  assert.ok(g.quaternion.angleTo(q)<.000001);
  assert.ok(setEmberView(g,'canyon','reflectance'));assert.equal(g.material.uniforms.uEmberLightMode.value,3);
  assert.ok(setEmberView(g,'canyon','natural'));
  assert.ok(g.material.uniforms.uLight.value.equals(native));assert.ok(g.userData.emberDust.visible);
  assert.ok(g.userData.emberDust.material.uniforms.uLight.value.equals(native));
});
test('site normals actually center the registered longitude/latitude on the face',()=>{
  const g=createEmberGlobe(THREE,50);
  frameEmberOrbit({primary:g,scale:{radius:50},update:()=>{}},{originX:0,originZ:0});
  for(const [key,k] of Object.entries(SITES)){
    setEmberView(g,key,'natural');
    const r=new THREE.Vector3(Math.cos(k.lat)*Math.cos(k.lon),Math.sin(k.lat),Math.cos(k.lat)*Math.sin(k.lon)).applyQuaternion(g.quaternion);
    assert.ok(r.z>.999999&&Math.abs(r.x)<1e-8&&Math.abs(r.y)<1e-8,key);
  }
});
