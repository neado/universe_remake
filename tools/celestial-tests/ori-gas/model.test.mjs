import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {displacement} from '../../../src/celestial-observers/ori-gas/model.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/ori-gas/native.mjs';
test('zonal flow, polarity, poles and bad input',()=>{
 assert.equal(+displacement(18,12).toFixed(2),20.54);assert.equal(+displacement(-28,12).toFixed(2),-19.07);
 for(let lat=-90;lat<=90;lat++)assert.ok(Math.abs(displacement(lat,36)-3*displacement(lat,12))<1e-10);
 assert.ok(Math.abs(displacement(90,36))<1e-10);assert.throws(()=>displacement(99,12));
});
test('actual sphere replacement, target isolation, reversible epochs and disposal',()=>{
 const body=new T.Group(),eq=new T.Group();body.add(eq);const mesh=new T.Mesh(new T.SphereGeometry(2),new T.MeshStandardMaterial());eq.add(mesh);
 body.userData.planetBody=mesh;body.userData.sunDir=new T.Vector3(1,1,0).normalize();
 const shell=new T.Object3D();shell.name='PlanetaryDynamicCloudShell';eq.add(shell);
 const saved=mesh.material,args={body,id:'ori-gas',radius:2,systemId:'ancient-gate',route:'deep-approach:ori-gas'};
 assert.equal(createNativeEffect({...args,id:'ori-moon'}),null);assert.equal(createNativeEffect({...args,systemId:'other'}),null);
 const effect=createNativeEffect(args);assert.notEqual(mesh.material,saved);assert.equal(createNativeEffect(args),null);assert.equal(shell.visible,false);
 for(const h of [0,12,36,0]){assert.equal(effect.getReadout().elapsedModelHours,h);assert.equal(mesh.material.uniforms.epoch.value,h);effect.toggle();}
 const mat=mesh.material;let released=0;mat.addEventListener('dispose',()=>released++);mat.uniforms.noiseMap.value.addEventListener('dispose',()=>released++);
 effect.dispose();effect.dispose();assert.equal(released,2);assert.equal(mesh.material,saved);assert.equal(shell.visible,true);
 const again=createNativeEffect(args);assert.equal(again.getReadout().mode,0);again.dispose();
});

