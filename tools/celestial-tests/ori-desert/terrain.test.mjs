import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {terrain,epochs} from '../../../src/celestial-observers/ori-desert/windfield.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/ori-desert/native.mjs';
test('fixed windfield and bounded illustrative mantle at 2048 equal-area stations',()=>{
 for(let i=0;i<2048;i++){
 const y=(i+.5)/1024-1,r=Math.sqrt(1-y*y),lon=i*2.399963,x=r*Math.cos(lon),z=r*Math.sin(lon),f=terrain(x,y,z);
 assert.deepEqual(f,terrain(x,y,z));assert.ok(f.loose>=.0079&&f.loose<.051);
 assert.ok(f.spindle>=0&&f.spindle<=1);assert.ok(f.bed+f.loose*epochs[1].fraction<f.bed+f.loose);
 }});
test('actual live meshes swap positions/normals/material, isolate scope and restore reusable host',()=>{
 const body=new T.Group(),g=new T.SphereGeometry(13.5),m=new T.MeshBasicMaterial(),mesh=new T.Mesh(g,m);
 body.add(mesh);Object.assign(body.userData,{planetBody:mesh,sunDir:new T.Vector3(1,3,2)});
 const conf={body,id:'ori-desert',radius:13.5,systemId:'ancient-gate',route:'deep-approach:ori-desert'};
 for(const key of ['id','route','systemId'])assert.equal(createNativeEffect({...conf,[key]:'neighbor'}),null);
 const fx=createNativeEffect(conf),first=fx.getReadout(),cover=mesh.geometry,positions=cover.attributes.position.array.slice();
 assert.equal(createNativeEffect(conf),null); assert.equal(mesh.material.isShaderMaterial,true);
 const exposed=fx.toggle(),rock=mesh.geometry;assert.ok(first.meanMantlePctR>exposed.meanMantlePctR*12.49);
 assert.notDeepEqual(positions,rock.attributes.position.array);assert.notDeepEqual(cover.attributes.normal.array,rock.attributes.normal.array);
 assert.equal(fx.toggle().mode,0);assert.equal(mesh.geometry,cover);assert.deepEqual(positions,mesh.geometry.attributes.position.array);
 fx.dispose();fx.dispose();assert.equal(mesh.material,m);assert.equal(mesh.geometry,g);
 const again=createNativeEffect(conf);assert.equal(again.getReadout().mode,0);again.dispose();
});
