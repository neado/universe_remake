// Structural checks only. Native acceptance still requires playing Explore.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createNativeEffect} from '../../../src/celestial-observers/bin-icegiant/native.mjs';

function fixture(){
  const radius=31, body=new T.Group(), eq=new T.Group();
  const tilt=new T.Euler(-Math.PI*.41,.20,.24,'ZXY');
  eq.rotation.copy(tilt); eq.rotateX(Math.PI/2);
  const globe=new T.Mesh(new T.SphereGeometry(radius,80,52),new T.ShaderMaterial({uniforms:{uRingDepth:{value:.26}}}));
  const ring=new T.Mesh(new T.RingGeometry(radius*1.32,radius*2.42,160),new T.ShaderMaterial());
  ring.rotation.copy(tilt);
  const cloud=new T.Group(), oldAurora=new T.Group(), limb=new T.Group();
  cloud.name='PlanetaryDynamicCloudShell';
  oldAurora.name='PlanetaryPolarAuroraShell'; oldAurora.visible=false;
  limb.name='PlanetaryAtmosphereLimbShell';
  eq.add(globe,cloud,oldAurora,limb);
  body.userData.planetBody=globe;
  body.userData.sunDir=new T.Vector3(1380,46,-2840).normalize();
  body.add(eq,ring);
  const options={id:'bin-icegiant',body,radius,systemId:'cygnus-binary',route:'deep-approach:bin-icegiant'};
  return {options,globe,ring,eq,cloud,oldAurora,limb};
}

test('strict route, body and system; malformed hosts and duplicate mounts do not attach',()=>{
  const {options,globe,ring,eq}=fixture();
  const old=[globe.material,ring.material,eq.children.length];
  for(const patch of [{id:'bin-moon'},{systemId:'imperial-core'},{route:'deep-approach:bin-desert'},
    {route:'atlas-orbit:bin-icegiant'},{radius:Infinity},{radius:0},{body:globe},{body:new T.Group()}])
    assert.equal(createNativeEffect({...options,...patch}),null);
  assert.deepEqual([globe.material,ring.material,eq.children.length],old);
  const ctrl=createNativeEffect(options);
  assert.equal(createNativeEffect(options),null);
  ctrl.dispose();
});

test('switch red/blue illumination in real sphere, native ring and folded polar geometry',()=>{
  const {options,globe,ring,eq,cloud,limb}=fixture();
  const oldGeo=[globe.geometry,ring.geometry], oldMat=[globe.material,ring.material];
  const ctrl=createNativeEffect(options);
  assert.notEqual(globe.material,oldMat[0]); assert.notEqual(ring.material,oldMat[1]);
  assert.deepEqual([globe.geometry,ring.geometry],oldGeo);
  const veil=eq.getObjectByName('CygnusPolarCurtains');
  assert.ok(veil.isMesh && veil.geometry.index.count===9216*3);
  assert.ok(veil.geometry.boundingSphere.radius>options.radius*1.07);
  assert.equal(cloud.visible,false); assert.equal(limb.visible,true);
  const gpu=[globe,ring,veil].map(mesh=>mesh.material.uniforms);
  const u=gpu[0]; assert.equal(u.shadowDepth.value,.26);
  const p=new T.Vector3(0,0,1).applyQuaternion(ring.quaternion).applyMatrix3(u.toEquator.value);
  assert.ok(p.distanceTo(new T.Vector3(0,1,0))<1e-6);
  const normal0=globe.quaternion.clone(), table0=u.lattice.value;
  assert.ok(Math.abs(u.coldStar.value.length()-1)<1e-6 && u.coldStar.value.y<0);
  assert.ok(Math.abs(u.warmStar.value.length()-1)<1e-6 && u.warmStar.value.y>0);
  for(const [mode,cold,warm] of [[0,1,1],[1,0,1],[2,1,0],[0,1,1]]) {
    const data=ctrl.getReadout();
    assert.deepEqual([data.mode,data.blue,data.red],[mode,cold,warm]);
    for(const uniforms of gpu)assert.deepEqual(uniforms.flux.value.toArray(),[cold,warm]);
    assert.equal(u.phase.value,0); assert.equal(u.lattice.value,table0);
    assert.ok(globe.quaternion.equals(normal0));
    ctrl.toggle();
  }
  ctrl.update(.125);ctrl.update(NaN);ctrl.update(-1);
  assert.equal(u.phase.value,.125);
  ctrl.dispose();
});

test('clean exit, untouched neighbour, no stale mutation, default on reopening',()=>{
  const {options,globe,ring,eq,cloud,oldAurora}=fixture();
  const neighbour=fixture();
  const before=[globe.material,ring.material], other=neighbour.globe.material;
  const ctrl=createNativeEffect(options);ctrl.toggle();ctrl.update(.51);
  const veil=eq.getObjectByName('CygnusPolarCurtains');
  let disposed=0;
  for(const resource of [globe.material,ring.material,veil.material,veil.geometry,globe.material.uniforms.lattice.value])
    resource.addEventListener('dispose',()=>disposed++);
  ctrl.dispose();ctrl.dispose();
  assert.equal(disposed,5); assert.equal(veil.parent,null);
  assert.equal(cloud.visible,true);assert.equal(oldAurora.visible,false);
  assert.deepEqual([globe.material,ring.material],before); assert.equal(neighbour.globe.material,other);
  assert.equal(ctrl.getReadout(),null);assert.equal(ctrl.toggle(),null);
  const another=createNativeEffect(options);
  assert.equal(another.getReadout().mode,0);
  assert.equal(globe.material.uniforms.phase.value,0);
  assert.equal(another.setMode(-1),null);
  another.dispose();
});
