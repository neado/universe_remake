import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Mesh,SphereGeometry,MeshBasicMaterial,Vector3} from 'three';
import {createNativeEffect} from '../../../src/celestial-observers/arr-toxic/native.mjs';
import {id,systemId,route,bake,transmission,sampleCloud} from '../../../src/celestial-observers/arr-toxic/cloud.mjs';
test('registered identity only; ownership, real depth-tested transfer, re-entry and cleanup',()=>{
  const body=new Group(), globe=new Mesh(new SphereGeometry(16),new MeshBasicMaterial());body.add(globe);body.userData={planetBody:globe,sunDir:new Vector3(1,0,0)};
  const input={body,id,systemId,route,radius:16};for(const patch of [{id:'arr-gas'},{route:'deep-approach:arr-ice'},{systemId:'ancient-gate'},{radius:0}])assert.equal(createNativeEffect({...input,...patch}),null);
  const e=createNativeEffect(input);assert.equal(createNativeEffect(input),null);const skin=body.children[1];
  assert.equal(skin.geometry.parameters.radius,16*1.024);assert.ok(skin.material.depthTest&&skin.material.depthWrite);
  assert.equal(body.children[2].geometry.parameters.radius,16*1.041);assert.equal(body.children[2].material.transparent,true);assert.ok(skin.material.uniforms.field.value.isDataTexture);assert.equal(skin.material.uniforms.sun.value,body.userData.sunDir);assert.equal(e.getReadout().mode,0);
  const before=skin.material.uniforms.coef.value;assert.equal(e.toggle().mode,1);assert.ok(skin.material.uniforms.coef.value>before);assert.equal(e.setMode(-1),null);
  e.dispose();assert.equal(e.getReadout(),null);assert.deepEqual(body.children,[globe]);const second=createNativeEffect(input);assert.equal(second.getReadout().mode,0);second.dispose();
});
test('transfer and density: unit-column reference, longer paths, deterministic bounded heterogeneous sphere',()=>{
  assert.ok(Math.abs(transmission(1,0)-.83527)<.0001);assert.ok(Math.abs(transmission(1,1)-.17907)<.0001);
  assert.ok(transmission(1,1,.4)<transmission(1,1,1)); assert.equal(transmission(0,1),1);
  const field=bake(30,15); assert.deepEqual(field,bake(30,15));assert.ok(new Set(field.filter((_,i)=>i%4===0)).size>75);
  assert.deepEqual(sampleCloud(0,1,0),sampleCloud(0,1,0));
});
import * as T from 'three';
import {cloudWallPass} from '../../../src/celestial-observers/arr-toxic/flight.mjs';
test('continuous eye-wall flyby, clear surface and 0 jumps across 101 phase marks',()=>{
 const ctx={THREE:T,systemId,wonders:[]},s={id,radius:16,pos:[-2160,22,-1380]},c=new T.Vector3(...s.pos);
 let prev=null;for(let i=0;i<=100;i++){const p=cloudWallPass(s,i/100,ctx);assert.ok(p.camWorld.distanceTo(c)>1.6*s.radius);assert.equal(p.fov,43);assert.ok(Math.abs(p.camUpWorld.dot(p.fwdWorld))<1e-6);if(prev)assert.ok(p.camWorld.distanceTo(prev.camWorld)<2);prev=p;}
 assert.equal(cloudWallPass({...s,id:'arr-gas'},.4,ctx),null);
});
