import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createNativeEffect,route,system as systemId,target as id} from '../../../src/celestial-observers/ori-moon/native.mjs';
import {LIGHTS,HERO,terrain,dot,GRAZE_DEG} from '../../../src/celestial-observers/ori-moon/terrain.mjs';
test('opposed azimuths at the same elevation; impact center lies below datum',()=>{for(const l of LIGHTS)assert.ok(Math.abs(Math.asin(dot(l,HERO))*180/Math.PI-GRAZE_DEG)<1e-8);assert.ok(dot(...LIGHTS)<-.75);assert.ok(terrain(HERO)[0]<-.025)});
test('native mesh changes; lamp changes the actual lighting and restores stock without leaking into neighbor',()=>{const body=new T.Group(),stockG=new T.SphereGeometry(3.2),stockM=new T.MeshBasicMaterial(),moon=new T.Mesh(stockG,stockM);body.userData.planetBody=moon;body.add(moon);const a={id,systemId,route,radius:3.2,body};
 for(const bad of [{id:'ori-ice'},{route:'deep-approach:ori-ice'},{systemId:'other'},{radius:0}])assert.equal(createNativeEffect({...a,...bad}),null);
 const e=createNativeEffect(a);assert.ok(e);assert.equal(createNativeEffect(a),null);assert.notEqual(moon.geometry,stockG);assert.ok(moon.geometry.getAttribute('exposed').array.every(Number.isFinite));const x=e.getReadout(),y=e.toggle();
 assert.ok(Math.abs(y.westWallDirect-x.westWallDirect)>.1);assert.deepEqual(moon.material.uniforms.lamp.value.toArray(),y.lamp);assert.equal(moon.material.uniforms.mode.value,1);assert.equal(e.setMode(2),null);e.dispose();e.dispose();assert.equal(moon.material,stockM);assert.equal(moon.geometry,stockG);const reopen=createNativeEffect(a);assert.equal(reopen.getReadout().mode,0);assert.equal(reopen.getReadout().westWallDirect,x.westWallDirect);reopen.dispose()});
import {surveyOptics} from '../../../src/celestial-observers/ori-moon/camera.mjs';
test('in-render optics tracks the moon and restores the exact host camera and hull state',()=>{
 const moon=new T.Mesh(),camera=new T.PerspectiveCamera(53,1.6,.1,3000);camera.position.set(90,3,81);camera.lookAt(1,2,3);camera.updateMatrixWorld();const original=camera.matrixWorld.clone(),h={camera,wonderDive:{u:.39,active:true,systemId,bodyId:id},currentSystemId:systemId,shipGroup:new T.Group()};
 const a=surveyOptics(h,moon,3.2);assert.equal(h.nativeFlightView(),null);h.nativeObservationHold={dive:h.wonderDive};h.wonderDive.paused=true;const restore=h.nativeFlightView();assert.equal(camera.fov,39);assert.ok(camera.position.length()<12);assert.equal(h.shipGroup.visible,false);assert.ok(a.read().pose.every(Number.isFinite));restore();assert.ok(camera.matrixWorld.equals(original));assert.equal(camera.fov,53);assert.equal(h.shipGroup.visible,true);
 h.wonderDive.bodyId='ori-ice';assert.equal(h.nativeFlightView(),null);a.dispose();assert.equal(h.nativeFlightView,undefined);
});
import {basin,local} from '../../../src/celestial-observers/ori-moon/terrain.mjs';
test('faceted multi-summit massif, relief, terraced walls and exposed vs frosted substrate',()=>{
 const apex=basin(-.055,.032),floor=basin(.139,-.087);
 assert.ok(apex.h-floor.h>.088);
 const samples=Array.from({length:180},(_,i)=>{const t=i/179*.59;return basin(t,0)});
 const risers=samples.map((v,i)=>i?Math.max(0,v.h-samples[i-1].h):0);let bands=0,prev=false;
 for(let i=50;i<165;i++){const steep=risers[i]>.004;if(steep&&!prev)bands++;prev=steep}assert.ok(bands>=3);
 assert.ok(samples.some(p=>p.frost>.50));assert.ok(samples.some(p=>p.strata>.7&&p.frost<.15));
 const geo=terrain(local(-.055,.032));assert.ok(geo.every(Number.isFinite));
});
test('light toggle preserves every coordinate, both permanent horizon masks and terrain finish',()=>{
 const host=new T.Group(),rock=new T.Mesh();host.userData.planetBody=rock;host.add(rock);
 const fx=createNativeEffect({body:host,id,systemId,radius:1,route}),g=rock.geometry;
 const baseline=Object.fromEntries(['position','stone','frost','exposed'].map(k=>[k,g.attributes[k].array.slice()]));
 const initial=fx.getReadout(),reversed=fx.toggle();assert.ok(initial.westWallDirect-reversed.westWallDirect>.34);
 for(const k in baseline)assert.deepEqual(g.attributes[k].array,baseline[k]);assert.deepEqual(fx.toggle(),initial);fx.dispose();
});

import {basinPass} from '../../../src/celestial-observers/ori-moon/navigation.mjs';
test('cold route pass moves the actual ship past the central basin independently of the comparison',()=>{
 const mesh=new T.Group(),rock=new T.Mesh();mesh.add(rock);mesh.userData.planetBody=rock;mesh.position.set(12,22,35);
 const spec={id,radius:3.2,mesh},ctx={systemId},p=u=>basinPass(spec,u,ctx);
 assert.equal(basinPass({...spec,id:'ori-ice'},0,ctx),null);assert.equal(basinPass(spec,0,{systemId:'other'}),null);
 const c=rock.getWorldPosition(new T.Vector3());assert.ok(p(.5).camWorld.distanceTo(c)<p(0).camWorld.distanceTo(c));
 assert.ok(p(0).shipWorld.distanceTo(p(.8).shipWorld)>15);assert.ok(p(.5).shipWorld.distanceTo(c)>3.2);
 const e=createNativeEffect({body:mesh,radius:3.2,id,route,systemId});const g=rock.geometry,m=rock.material;
 assert.equal(e.getReadout().mesh,true);e.toggle();e.resetDefault();assert.equal(e.getReadout().mode,0);assert.equal(rock.geometry,g);assert.equal(rock.material,m);e.dispose();
});
