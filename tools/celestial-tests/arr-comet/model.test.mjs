import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {createNativeEffect,target,ages} from '../../../src/celestial-observers/arr-comet/native.mjs';
function fixture(){const b=new T.Group();for (const g of [new T.IcosahedronGeometry(),new T.PlaneGeometry(),new T.CylinderGeometry(),new T.CylinderGeometry()])b.add(new T.Mesh(g));return {id:target.id,route:target.route,systemId:target.system,radius:5.5,body:b};}
test('same comet ejecta expand on the native mesh; mass column scales inversely with area',()=>{
 const f=fixture(), stock=f.body.children.slice(),effect=createNativeEffect(f);const group=f.body.children[4],a=effect.getReadout(),b=effect.toggle();
 assert.equal(a.outerFront,5.5*2.15);assert.equal(b.outerFront,a.outerFront*ages[1]);
 assert.ok(Math.abs(b.outerColumn*b.outerFront**2-a.outerColumn*a.outerFront**2)<1e-10);
 assert.equal(group.children[1].scale.x,b.outerFront);assert.equal(group.children[1].material.uniforms.column.value,b.outerColumn);
 assert.equal(group.children[2].geometry.attributes.position.count,7200);assert(!stock[1].visible&&stock[0].visible&&!stock[2].visible&&!stock[3].visible);
 assert.deepEqual(effect.toggle(),a);assert.equal(effect.setMode(9),null);assert.equal(createNativeEffect(f),null);effect.dispose();effect.dispose();assert.deepEqual(f.body.children,stock);assert(stock[1].visible);assert.equal(effect.getReadout(),null);const again=createNativeEffect(f);assert.deepEqual(again.getReadout(),a);again.dispose();});
test('no neighbor or wrong route, system, or replacement mesh',()=>{const f=fixture();for(const diff of [{id:'ori-comet'},{id:'arr-ice'},{systemId:'ancient-gate'},{route:'atlas-orbit:arr-comet'},{radius:0},{body:new T.Group()}])assert.equal(createNativeEffect({...f,...diff}),null);assert.equal(f.body.children.length,4);});
