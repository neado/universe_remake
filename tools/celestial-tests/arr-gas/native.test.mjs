import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {target as id,system as systemId,route,createNativeEffect,driftDegrees,drawHeldArrGas} from '../../../src/celestial-observers/arr-gas/native.mjs';
function setup(){
 const body=new T.Group(),eq=new T.Group(), globe=new T.Mesh(new T.SphereGeometry(33),new T.MeshBasicMaterial());
 const clouds=new T.Group();clouds.name='PlanetaryDynamicCloudShell';eq.add(globe,clouds);body.add(eq);body.userData.planetBody=globe;body.userData.sunDir=new T.Vector3(.2,.4,-.8);
 return {body,id,systemId,route,radius:33,globe,clouds};
}
test('zonal transport is signed, latitude-dependent and periodic at dateline',()=>{
 assert.equal(driftDegrees(0,0),0);assert(Math.abs(driftDegrees(0,36)-45.72)<1e-10);
 assert(driftDegrees(30,36)<0);assert(Math.abs(driftDegrees(90,36))<1e-9);
});
test('owns actual globe shader, advects both directions, fully restores previous scene',()=>{
 const c=setup(),old=c.globe.material,m=createNativeEffect(c);assert(m);
 assert.equal(createNativeEffect(c),null);assert.equal(c.clouds.visible,false);assert.notEqual(c.globe.material,old);
 assert.equal(c.globe.material.uniforms.lead.value,0);m.toggle();assert.equal(c.globe.material.uniforms.lead.value,36);
 assert(m.getReadout().latitude30DriftDeg<0);m.toggle();assert.equal(m.getReadout().mode,0);
 m.dispose();m.dispose();assert.equal(c.globe.material,old);assert.equal(c.clouds.visible,true);assert.equal(m.getReadout(),null);
 assert(createNativeEffect(c));
});
test('reject wrong system, target, route and bad scene',()=>{for(const x of [{id:'arr-ice'},{systemId:'ancient-gate'},{route:'deep-approach:arr-lava'},{body:new T.Group()},{radius:-1}])assert.equal(createNativeEffect({...setup(),...x}),null)});
test('hold draws only after native route and phase settle, never neighbor',()=>{
 const d={active:true,paused:true,bodyId:id,systemId,u:.45},s={currentSystemId:systemId,wonderDive:d,nativeObservationHold:{dive:d},warpState:'idle',clock:{elapsedTime:3,getDelta(){this.elapsedTime++}},renderSnapshotFrame(){return true}};
 assert.equal(drawHeldArrGas(s),false);assert.equal(drawHeldArrGas(s),true);assert.equal(s.clock.elapsedTime,3);d.u=.5;assert.equal(drawHeldArrGas(s),false);d.bodyId='arr-ice';assert.equal(drawHeldArrGas(s),false);
});
import {stormSurvey} from '../../../src/celestial-observers/arr-gas/trajectory.mjs';
test('normal entry mounts real detached veil and preserves geometry, ring lighting uniforms, and independently scoped reset',()=>{
 const c=setup(),orig=c.globe.material,ringMat=new T.ShaderMaterial({uniforms:{uRingTint:{value:new T.Color('orange')}},fragmentShader:'#include <tonemapping_fragment>'});
 const ring=new T.Mesh(new T.RingGeometry(44,80),ringMat);c.body.add(ring);
 const m=createNativeEffect(c);assert.ok(m);const veil=c.globe.children.find(x=>x.name==='ArrakisUpperVeil');
 assert(veil?.isMesh && veil.scale.x>1 && veil.scale.x<1.02);assert.equal(veil.geometry,c.globe.geometry);
 assert.notEqual(ring.material,ringMat);assert.equal(ring.material.uniforms,ringMat.uniforms);
 m.toggle();assert.equal(m.resetDefault().forecastHours,0);assert.equal(c.globe.children[0],veil);
 m.dispose();assert.equal(c.globe.material,orig);assert.equal(c.globe.children.length,0);assert.equal(ring.material,ringMat);
});
test('continuous storm survey stays exterior, approaches and releases without turn discontinuities',()=>{
 const c=setup(),poses=Array.from({length:211},(_,i)=>stormSurvey(c.body,33,i/210));
 const distances=poses.map(p=>p.camWorld.length()/33);assert(distances[0]>4 && Math.min(...distances)>1.4 && distances.at(-1)<2.2);
 for(let i=1;i<poses.length;i++){const a=poses[i-1],b=poses[i];assert(a.camWorld.distanceTo(b.camWorld)/33<.065);assert(a.fwdWorld.angleTo(b.fwdWorld)<.03);assert(a.camUpWorld.angleTo(b.camUpWorld)<.03);assert.equal(b.fov,43);}
});
