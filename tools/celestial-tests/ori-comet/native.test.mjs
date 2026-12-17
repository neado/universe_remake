import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNativeEffect} from '../../../src/celestial-observers/ori-comet/native.mjs';
import {pitchKm,unroll,turns} from '../../../src/celestial-observers/ori-comet/shell-model.mjs';
const body=new THREE.Group(),opts={body,id:'ori-comet',route:'deep-approach:ori-comet',systemId:'ancient-gate',radius:5.6};
test('fictional expansion distance is v times one rotation, not radius or comet observations',()=>{assert.equal(+pitchKm(24).toFixed(1),518.4);assert.equal(+pitchKm(42).toFixed(1),907.2);assert.deepEqual(unroll(0,24),unroll(0,42));for(let i=1;i<=32;i++){const a=unroll(i*turns/32,24),b=unroll(i*turns/32,42);assert(b.every(Number.isFinite));assert(Math.hypot(...b)>Math.hypot(...a));}});
test('system, id, native route and positive size all isolate the target',()=>{for(const wrong of [{id:'car-comet'},{systemId:'other'},{route:'atlas-orbit:ori-comet'},{radius:0},{radius:NaN},{body:{}}])assert.equal(createNativeEffect({...opts,...wrong}),null);assert.equal(body.children.length,0);});
test('real native vertex buffer expands and restores exactly; time hold, double dispose and reopen',()=>{const effect=createNativeEffect(opts);assert.equal(effect,createNativeEffect(opts));const mesh=body.getObjectByName('ori-comet/fold-0');assert(mesh?.isMesh);const copy=Array.from(mesh.geometry.attributes.position.array),a=effect.getReadout();effect.toggle();const b=effect.getReadout();assert.equal(a.mode,0);assert.equal(b.mode,1);assert.equal(a.sampleVertex,b.sampleVertex);assert(b.vertexRadius>a.vertexRadius);assert.notDeepEqual(copy,Array.from(mesh.geometry.attributes.position.array));effect.toggle();assert.deepEqual(copy,Array.from(mesh.geometry.attributes.position.array));const spin=mesh.parent;effect.update(1);const phase=spin.rotation.y;assert(phase>0);effect.update(0);assert.equal(spin.rotation.y,phase);let n=0;mesh.geometry.addEventListener('dispose',()=>n++);effect.dispose();effect.dispose();assert.equal(n,1);assert.equal(body.children.length,0);assert.equal(effect.getReadout(),null);const fresh=createNativeEffect(opts);assert.deepEqual(fresh.getReadout(),a);fresh.dispose();});
test('mount preserves native tails and dispose restores prior core/coma visibility',()=>{const b=new THREE.Group();for(const g of [new THREE.IcosahedronGeometry(),new THREE.PlaneGeometry(),new THREE.CylinderGeometry(),new THREE.CylinderGeometry()])b.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial()));b.children[1].visible=false;const e=createNativeEffect({...opts,body:b});assert.deepEqual(b.children.slice(0,4).map(x=>x.visible),[false,false,true,true]);e.dispose();assert.deepEqual(b.children.map(x=>x.visible),[true,false,true,true]);for(const x of b.children){x.geometry.dispose();x.material.dispose();}});

import {cometFlight} from '../../../src/celestial-observers/ori-comet/camera.mjs';
test('player flyby looks at translated, live nucleus and moves around it, not the catalog origin',()=>{const mesh=new THREE.Group(),spec={id:'ori-comet',radius:5.6,pos:[0,0,0]},ctx={THREE,systemId:'ancient-gate',starPos:[0,16,-260],wonders:[{...spec,mesh}]};mesh.position.set(170,30,-170);const a=cometFlight(spec,0,ctx),b=cometFlight(spec,.5,ctx);assert(a.camWorld.distanceTo(b.camWorld)>20);assert(b.lookWorld.distanceTo(mesh.position)<5.6);assert(Math.abs(b.fwdWorld.length()-1)<1e-10);assert.equal(cometFlight({...spec,id:'ori-belt'},0,ctx),null);});
import {vents,jetPoint} from '../../../src/celestial-observers/ori-comet/outflow.mjs';
test('three disjoint asymmetric vent footprints: rooted near the nucleus with genuine lateral and depth expansion',()=>{
 assert.equal(vents.length,3);
 for(let k=0;k<3;k++){
 const d=(u,a,b,v=24)=>new THREE.Vector3(...jetPoint(k,u,a,b,v));
 const w=u=>d(u,-1,0).distanceTo(d(u,1,0)),z=u=>d(u,0,-1).distanceTo(d(u,0,1));
 assert(w(.8)>12*w(0));assert(z(.8)>8*z(0));assert(d(0,0,0).length()<1.4);
 assert.deepEqual(d(0,0,0,42),d(0,0,0));assert(d(.8,0,0,42).distanceTo(d(0,0,0))>1.4*d(.8,0,0).distanceTo(d(0,0,0)));
 }
});

test('closing comparison retains live nucleus, jets and base tails, restores 24 m/s on the identical attached buffers',()=>{
 const b=new THREE.Group();for(const g of [new THREE.IcosahedronGeometry(),new THREE.PlaneGeometry(),new THREE.CylinderGeometry(),new THREE.CylinderGeometry()])b.add(new THREE.Mesh(g));
 const old=b.children.slice(),e=createNativeEffect({...opts,body:b}),root=b.getObjectByName('ori-comet/native-dust-shells'),ribbon=b.getObjectByName('ori-comet/fold-0');
 const pos=ribbon.geometry.getAttribute('position'),initial=Array.from(pos.array),r=e.getReadout();assert(r.geometryMounted&&r.stockCoreHidden&&r.nucleusVertices>1000);
 e.toggle();assert.notDeepEqual(Array.from(pos.array),initial);e.resetDefault();e.resetDefault();assert.equal(root.parent,b);assert.equal(e.getReadout().mode,0);assert.equal(pos,ribbon.geometry.attributes.position);assert.deepEqual(Array.from(pos.array),initial);
 assert.deepEqual(old.map(o=>o.visible),[false,false,true,true]);e.dispose();assert.deepEqual(b.children,old);assert(old.every(o=>o.visible));e.resetDefault();assert.equal(e.getReadout(),null);for(const o of old){o.geometry.dispose();o.material.dispose();}
});
