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
