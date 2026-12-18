import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {terrain,epochs,provinces} from '../../../src/celestial-observers/ori-desert/windfield.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/ori-desert/native.mjs';
test('fixed windfield and bounded illustrative mantle at 2048 equal-area stations',()=>{
 for(let i=0;i<2048;i++){
 const y=(i+.5)/1024-1,r=Math.sqrt(1-y*y),lon=i*2.399963,x=r*Math.cos(lon),z=r*Math.sin(lon),f=terrain(x,y,z);
 assert.deepEqual(f,terrain(x,y,z));assert.ok(f.loose>=.00024&&f.loose<.07);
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

test('sand is a local deposit; the same permanent ridge train survives both epochs',()=>{
 let deep=0,ridge=0,basin=0,low=0,high=0;const n=8192;
 for(let i=0;i<n;i++){const y=(i+.5)*2/n-1,r=Math.sqrt(1-y*y),a=i*2.3999632297;
 const f=terrain(r*Math.cos(a),y,r*Math.sin(a));if(f.loose>.008)deep++;
 if(f.basin>.6)basin++;if(f.spindle>.45)ridge++;if(f.bed<-.055)low++;if(f.bed>.055)high++;}
 assert.ok(deep/n>.01&&deep/n<.32);assert.ok(ridge>40&&basin>400&&low>200&&high>80);
});
test('fixed flagship transect: precipitous windward head, long taper, and local mantle on same bed',()=>{
 const q=provinces[0],L=.94,cx=-.53,cy=.08,j=2;
 // Fixed crest stations on the flagship's third ridge, not a search for optimum slopes.
 function onAxis(t){
   const d=t*L,u=cx+d-.032*Math.sin(q.seed+j),k=Math.max(0,Math.min(1,(t+.2)/.41));
   const axis=cy+.025*d+.019*Math.sin(5*d+q.seed+j)*k*k*(3-2*k)+.008*Math.sin(20*d+j)+.004*Math.cos(39*d+q.seed);
   let v=axis;for(let i=0;i<6;i++)v=axis-.065*Math.sin(3.7*u+q.seed)+.035*Math.sin(7.9*u-2*v+q.seed);
   const au=u*q.w,bv=v*q.h,cc=Math.sqrt(1-au*au-bv*bv),p=q.c.map((n,i)=>cc*n+au*q.a[i]+bv*q.b[i]);
   return {p,...terrain(...p)};
 }
 const windward=onAxis(-.21),head=onAxis(.05),tail=onAxis(.90),lee=onAxis(.29);
 const dist=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.p.reduce((v,n,i)=>v+n*b.p[i],0))));
 const sUp=(head.bed-windward.bed)/dist(head,windward),sDown=(head.bed-tail.bed)/dist(head,tail);
 assert.ok(sUp>2*sDown && sDown>.1);assert.ok(lee.loose>head.loose*1.8);
 assert.ok(head.spindle>.9 && tail.spindle<.12);
});

test('comparison close resets without disposal; leaving releases stock geometry and material',()=>{
 const body=new T.Group(),stock=new T.SphereGeometry(2),stockMat=new T.MeshBasicMaterial(),mesh=new T.Mesh(stock,stockMat);
 body.add(mesh);Object.assign(body.userData,{planetBody:mesh,sunDir:new T.Vector3(1,0,0)});
 const fx=createNativeEffect({body,id:'ori-desert',systemId:'ancient-gate',route:'deep-approach:ori-desert',radius:2});
 const covered=mesh.geometry,material=mesh.material;assert.notEqual(covered,stock);assert.equal(fx.getReadout().mode,0);
 fx.toggle();assert.notEqual(mesh.geometry,covered);assert.equal(fx.resetDefault().mode,0);
 assert.equal(mesh.geometry,covered);assert.equal(mesh.material,material);assert.equal(material.uniforms.blend.value,1);
 fx.dispose();assert.equal(mesh.geometry,stock);assert.equal(mesh.material,stockMat);assert.equal(fx.resetDefault(),null);
});
