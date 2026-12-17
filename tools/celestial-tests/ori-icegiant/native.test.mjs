import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {id,systemId,route,createNativeEffect,jetPhases,replacesAutomaticSky} from '../../../src/celestial-observers/ori-icegiant/native.mjs';
import {drawHeldCloudFrame} from '../../../src/celestial-observers/ori-icegiant/hold.mjs';
function fixture(){
 const body=new T.Group(),mesh=new T.Mesh(new T.SphereGeometry(30,16,8),new T.MeshBasicMaterial());
 body.userData.planetBody=mesh;body.add(mesh);body.rotation.z=.45;body.userData.sunDir=new T.Vector3(1,2,-3);
 return {ctx:{body,id,systemId,route,radius:30},mesh};
}
test('two angular velocities yield opposite 16-hour drifts and 33.6 degree shear',()=>{
 const [a,b]=jetPhases(16);assert.ok(Math.abs((a-b)*180/Math.PI-33.6)<1e-9);
 assert.ok(a>0&&b<0);assert.throws(()=>jetPhases(NaN));
});
test('wrong target and duplicate mounts do not touch neighboring materials',()=>{
 const {ctx,mesh}=fixture(),original=mesh.material;
 for(const key of ['id','systemId','route'])assert.equal(createNativeEffect({...ctx,[key]:'other'}),null);
 assert.equal(mesh.material,original);const api=createNativeEffect(ctx);assert.equal(createNativeEffect(ctx),null);api.dispose();
});
test('GPU inputs, readout, reset and release on the native mesh',()=>{
 const {ctx,mesh}=fixture(),orig=mesh.material,geo=mesh.geometry,fx=createNativeEffect(ctx),mat=mesh.material;
 assert.equal(mat.isShaderMaterial,true);assert.equal(mesh.geometry,geo);assert.equal(fx.toggle().southEastDeg,-13.6);
 assert.deepEqual(mat.uniforms.shifts.value.toArray(),jetPhases(16));
 assert.ok(Math.abs(mat.uniforms.localStar.value.length()-1)<1e-10);assert.equal(fx.setMode(8),null);
 assert.equal(fx.toggle().northEastDeg,0);let n=0;mat.addEventListener('dispose',()=>n++);fx.dispose();fx.dispose();
 assert.equal(mesh.material,orig);assert.equal(n,1);assert.equal(fx.getReadout(),null);
 const other=createNativeEffect(ctx);assert.equal(other.getReadout().shearDeg,0);other.dispose();
});
test('exposure hold draws actual frames only on the owned paused route',()=>{
 const d={active:true,paused:true,u:.43,bodyId:id,systemId};
 const s={nativeObservationHold:{dive:d},wonderDive:d,currentSystemId:systemId,warpState:'idle',
 clock:{elapsedTime:4,getDelta(){this.elapsedTime+=1;}},renderSnapshotFrame(){return true;}};
 assert.equal(drawHeldCloudFrame(s),false);assert.equal(drawHeldCloudFrame(s),true);
 assert.equal(s.clock.elapsedTime,4);d.u=.68;assert.equal(drawHeldCloudFrame(s),false);d.bodyId='ori-belt';assert.equal(drawHeldCloudFrame(s),false);
});
test('sparse upper atmosphere replaces generic shell, not planet or ring geometry',()=>{
 const {ctx,mesh}=fixture(); const cloud=new T.Mesh(new T.SphereGeometry(31,8,6),new T.MeshBasicMaterial());cloud.name='PlanetaryDynamicCloudShell';ctx.body.add(cloud);
 const ku={uPlanetR:{value:30},uRingTint:{value:new T.Color(0x509aca)},uSunDir:{value:new T.Vector3(1,0,0)}};
 const ringMat=new T.ShaderMaterial({uniforms:ku,fragmentShader:'void main(){gl_FragColor=vec4(1.);\n#include <tonemapping_fragment>\n}'});
 const ring=new T.Mesh(new T.RingGeometry(39.6,72.6),ringMat);ring.rotation.x=.76;ctx.body.add(ring);
 const aurora=new T.Mesh(new T.SphereGeometry(31,8,6),new T.ShaderMaterial({uniforms:{uPrimaryColor:{value:new T.Color(.5,.8,1)},uSecondaryColor:{value:new T.Color(.2,.9,.4)},uTime:{value:3}}}));aurora.name='PlanetaryPolarAuroraShell';ctx.body.add(aurora);
 const auraMat=aurora.material,geo=ring.geometry,pose=ring.quaternion.clone(),s=ringMat.fragmentShader;
 const effect=createNativeEffect(ctx);assert.equal(cloud.visible,false);assert.notEqual(ring.material,ringMat);assert.notEqual(aurora.material,auraMat);
 assert.equal(aurora.material.uniforms.uTime,auraMat.uniforms.uTime);assert(aurora.material.uniforms.uPrimaryColor.value.g<.25*auraMat.uniforms.uPrimaryColor.value.g);
 const cirrus=mesh.getObjectByName('OrionGateUpperCirrus');assert(cirrus.isMesh && cirrus.scale.x>1);assert.equal(cirrus.geometry,mesh.geometry);assert.equal(cirrus.material.uniforms.shifts,mesh.material.uniforms.shifts);
 const before=Array.from(ring.geometry.attributes.position.array);effect.toggle();effect.update();
 assert.equal(ring.material.uniforms.uSunDir,ku.uSunDir);assert.equal(ring.geometry,geo);assert.deepEqual(Array.from(geo.attributes.position.array),before);assert(ring.quaternion.equals(pose));assert.equal(ringMat.fragmentShader,s);
 effect.dispose();assert.equal(mesh.getObjectByName('OrionGateUpperCirrus'),undefined);assert.equal(ring.material,ringMat);assert.equal(aurora.material,auraMat);assert.equal(cloud.visible,true);
});

test('remove stock near-body volume only during a mounted native observation; manual sky passes retain it',()=>{
 const {ctx}=fixture(),s={wonderDive:{active:true,bodyId:id,systemId},warpState:'idle',currentSystemId:systemId,wonderMeshes:[{spec:{id},mesh:ctx.body}]};
 assert.equal(replacesAutomaticSky(s),false);const fx=createNativeEffect(ctx);assert.equal(replacesAutomaticSky(s),true);
 s.skyPass={};assert.equal(replacesAutomaticSky(s),false);s.skyPass=null;
 s.wonderDive.bodyId='ori-ice';assert.equal(replacesAutomaticSky(s),false);s.wonderDive.bodyId=id;fx.dispose();assert.equal(replacesAutomaticSky(s),false);
});

test('default-entry owner starts at 0 h, panel close resets uniforms without removing the sphere, and leaving restores the stock mesh',()=>{
 const {ctx,mesh}=fixture(), stock=mesh.material;
 const fx=createNativeEffect(ctx), installed=mesh.material, cirrus=mesh.getObjectByName('OrionGateUpperCirrus');
 assert.equal(fx.getReadout().hours,0); assert.ok(cirrus.parent===mesh);
 assert.equal(fx.toggle().hours,16);fx.resetDefault();
 assert.equal(mesh.material,installed);assert.equal(mesh.getObjectByName('OrionGateUpperCirrus'),cirrus);
 assert.deepEqual(fx.getReadout().highCloudShiftRadians,jetPhases(0));
 assert.equal(fx.getReadout().cirrusRadiusRatio,1.017);fx.dispose();
 assert.equal(mesh.material,stock);assert.equal(mesh.getObjectByName('OrionGateUpperCirrus'),undefined);
});
