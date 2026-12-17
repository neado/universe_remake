import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createNativeEffect,route,system as systemId,target as id} from '../../../src/celestial-observers/ori-moon/native.mjs';
import {LIGHTS,HERO,terrain,dot,GRAZE_DEG} from '../../../src/celestial-observers/ori-moon/terrain.mjs';
test('opposed azimuths at the same elevation; impact center lies below datum',()=>{for(const l of LIGHTS)assert.ok(Math.abs(Math.asin(dot(l,HERO))*180/Math.PI-GRAZE_DEG)<1e-8);assert.ok(dot(...LIGHTS)<-.75);assert.ok(terrain(HERO)[0]<-.025)});
test('native mesh changes; lamp changes the actual lighting and restores stock without leaking into neighbor',()=>{const body=new T.Group(),stockG=new T.SphereGeometry(3.2),stockM=new T.MeshBasicMaterial(),moon=new T.Mesh(stockG,stockM);body.userData.planetBody=moon;body.add(moon);const a={id,systemId,route,radius:3.2,body};
 for(const bad of [{id:'ori-ice'},{route:'deep-approach:ori-ice'},{systemId:'other'},{radius:0}])assert.equal(createNativeEffect({...a,...bad}),null);
 const e=createNativeEffect(a);assert.ok(e);assert.equal(createNativeEffect(a),null);assert.notEqual(moon.geometry,stockG);assert.ok(moon.geometry.getAttribute('exposed').array.every(Number.isFinite));const x=e.getReadout(),y=e.toggle();
 assert.ok(Math.abs(y.westWallDirect-x.westWallDirect)>.1);assert.deepEqual(moon.material.uniforms.lamp.value.toArray(),y.lamp);assert.equal(moon.material.uniforms.mode.value,1);assert.equal(e.setMode(2),null);e.dispose();e.dispose();assert.equal(moon.material,stockM);assert.equal(moon.geometry,stockG);const reopen=createNativeEffect(a);assert.deepEqual(reopen.getReadout(),x);reopen.dispose()});
import {surveyOptics} from '../../../src/celestial-observers/ori-moon/camera.mjs';
test('in-render optics tracks the moon and restores the exact host camera and hull state',()=>{
 const moon=new T.Mesh(),camera=new T.PerspectiveCamera(53,1.6,.1,3000);camera.position.set(90,3,81);camera.lookAt(1,2,3);camera.updateMatrixWorld();const original=camera.matrixWorld.clone(),h={camera,wonderDive:{u:.39,active:true,systemId,bodyId:id},currentSystemId:systemId,shipGroup:new T.Group()};
 const a=surveyOptics(h,moon,3.2);const restore=h.nativeFlightView();assert.equal(camera.fov,39);assert.ok(camera.position.length()<12);assert.equal(h.shipGroup.visible,false);assert.ok(a.read().pose.every(Number.isFinite));restore();assert.ok(camera.matrixWorld.equals(original));assert.equal(camera.fov,53);assert.equal(h.shipGroup.visible,true);
 h.wonderDive.bodyId='ori-ice';assert.equal(h.nativeFlightView(),null);a.dispose();assert.equal(h.nativeFlightView,undefined);
});
