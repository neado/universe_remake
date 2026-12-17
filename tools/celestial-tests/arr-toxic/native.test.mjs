import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Mesh,SphereGeometry,MeshBasicMaterial,Vector3} from 'three';
import {createNativeEffect} from '../../../src/celestial-observers/arr-toxic/native.mjs';
import {id,systemId,route,bake,transmission,sampleCloud} from '../../../src/celestial-observers/arr-toxic/cloud.mjs';
test('registered identity only; ownership, real depth-tested transfer, re-entry and cleanup',()=>{
  const body=new Group(), globe=new Mesh(new SphereGeometry(16),new MeshBasicMaterial());body.add(globe);body.userData={planetBody:globe,sunDir:new Vector3(1,0,0)};
  const input={body,id,systemId,route,radius:16};for(const patch of [{id:'arr-gas'},{route:'deep-approach:arr-ice'},{systemId:'ancient-gate'},{radius:0}])assert.equal(createNativeEffect({...input,...patch}),null);
  const e=createNativeEffect(input);assert.equal(createNativeEffect(input),null);const skin=globe.children[0];
  assert.equal(skin.geometry.parameters.radius,16*1.024);assert.ok(skin.material.depthTest&&skin.material.depthWrite);
  assert.ok(skin.material.uniforms.field.value.isDataTexture);assert.equal(skin.material.uniforms.sun.value,body.userData.sunDir);assert.equal(e.getReadout().mode,0);
  const before=skin.material.uniforms.coef.value;assert.equal(e.toggle().mode,1);assert.ok(skin.material.uniforms.coef.value>before);assert.equal(e.setMode(-1),null);
  e.dispose();assert.equal(e.getReadout(),null);assert.deepEqual(globe.children,[]);const second=createNativeEffect(input);assert.equal(second.getReadout().mode,0);second.dispose();
});
test('transfer and density: unit-column reference, longer paths, deterministic bounded heterogeneous sphere',()=>{
  assert.ok(Math.abs(transmission(1,0)-.83527)<.0001);assert.ok(Math.abs(transmission(1,1)-.17907)<.0001);
  assert.ok(transmission(1,1,.4)<transmission(1,1,1)); assert.equal(transmission(0,1),1);
  const field=bake(30,15); assert.deepEqual(field,bake(30,15));assert.ok(new Set(field.filter((_,i)=>i%4===0)).size>75);
  assert.deepEqual(sampleCloud(0,1,0),sampleCloud(0,1,0));
});
