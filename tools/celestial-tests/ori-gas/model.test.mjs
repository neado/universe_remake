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
 const mat=mesh.material;let released=0;mat.addEventListener('dispose',()=>released++);
 effect.dispose();effect.dispose();assert.equal(released,1);assert.equal(mesh.material,saved);assert.equal(shell.visible,true);
 const again=createNativeEffect(args);assert.equal(again.getReadout().mode,0);again.dispose();
});

import {frontPass,heldFront} from '../../../src/celestial-observers/ori-gas/flight.mjs';
test('survey path follows one front from entry to close; never enters globe',()=>{
 const group=new T.Group(),eq=new T.Group(),sphere=new T.Mesh(new T.SphereGeometry(34));group.add(eq);eq.add(sphere);group.userData.planetBody=sphere;group.userData.sunDir=new T.Vector3(.8,.1,.6).normalize();group.position.set(-2260,28,-1580);group.updateMatrixWorld(true);
 const spec={mesh:group,radius:34,id:'ori-gas'},ctx={systemId:'ancient-gate'};const ray=new T.Vector3(),q=new T.Quaternion(),camera=new T.PerspectiveCamera(43,1.6,.1,10000),axis=group.userData.sunDir.clone();axis.y=0;axis.normalize();const north=new T.Vector3(0,1,0),east=new T.Vector3().crossVectors(axis,north);const cloud=group.position.clone().addScaledVector(axis,.90*34).addScaledVector(east,-.28*34).addScaledVector(north,.32*34);let prev=null,near=1e6,far=0;
 for(let i=0;i<=100;i++){const p=frontPass(spec,i/100,ctx);camera.position.copy(p.camWorld);camera.up.copy(p.camUpWorld);camera.lookAt(p.lookWorld);camera.updateMatrixWorld();const screen=cloud.clone().project(camera);assert.ok(Math.abs(screen.x)<.9 && Math.abs(screen.y)<.9);const d=p.camWorld.distanceTo(group.position)/34;near=Math.min(near,d);far=Math.max(far,d);if(prev)assert.ok(prev.distanceTo(p.camWorld)<4);prev=p.camWorld;}
 assert.ok(near>1.6&&near<2&&far>4);assert.equal(frontPass({...spec,id:'ori-ice'},.4,ctx),null);
});
test('uniform-only epochs keep ring UV/geometry, host lighting and coefficients stable',()=>{
 const group=new T.Group(),eq=new T.Group(),globe=new T.Mesh(new T.SphereGeometry(34)),sun=new T.Vector3(1,.2,.5).normalize();group.add(eq);eq.add(globe);group.userData.planetBody=globe;group.userData.sunDir=sun;
 const ringGeo=new T.RingGeometry(46,83),ringMat=new T.ShaderMaterial({uniforms:{uRingTint:{value:new T.Color('white')},uPlanetR:{value:34}},fragmentShader:'#include <tonemapping_fragment>'}),ring=new T.Mesh(ringGeo,ringMat);eq.add(ring);
 const e=createNativeEffect({body:group,radius:34,id:'ori-gas',systemId:'ancient-gate',route:'deep-approach:ori-gas'}),m=globe.material,tex=m.uniforms.deck.value,ringM=ring.material,light=m.uniforms.star.value.clone();assert.notEqual(ringM,ringMat);
 for(const h of [12,36,0]){e.toggle();assert.equal(m.uniforms.epoch.value,h);assert.equal(globe.material,m);assert.equal(ring.material,ringM);assert.equal(ring.geometry,ringGeo);assert.equal(m.uniforms.deck.value,tex);assert.deepEqual(m.uniforms.star.value,light);assert.equal(ringM.uniforms,ringMat.uniforms)}
 e.toggle();e.resetDefault();assert.equal(e.getReadout().mode,0);e.dispose();assert.equal(ring.material,ringMat);
});
test('held renderer invalidates once per epoch/phase/resize and never fogs a neighboring route',()=>{
 const d={active:true,paused:true,bodyId:'ori-gas',systemId:'ancient-gate',u:.5},h={dive:d},mat={uniforms:{deck:{value:{version:2}},epoch:{value:0}}};let frames=0;
 const scene={nativeObservationHold:h,wonderDive:d,currentSystemId:d.systemId,warpState:'idle',wonderMeshes:[{spec:{id:d.bodyId},mesh:{userData:{planetBody:{material:mat}}}}],clock:{elapsedTime:100,getDelta(){}},renderer:{domElement:{width:1280,height:800},toneMappingExposure:1},camera:{fov:43,aspect:1.6,zoom:1},renderSnapshotFrame(){frames++;return true}};
 assert.equal(heldFront(scene),false);assert.equal(heldFront(scene),true);heldFront(scene);assert.equal(frames,1);
 mat.uniforms.epoch.value=12;heldFront(scene);assert.equal(frames,2);scene.renderer.domElement.width=1024;heldFront(scene);assert.equal(frames,3);d.u=.7;assert.equal(heldFront(scene),false);heldFront(scene);assert.equal(frames,4);d.bodyId='ori-icegiant';assert.equal(heldFront(scene),false);
});
