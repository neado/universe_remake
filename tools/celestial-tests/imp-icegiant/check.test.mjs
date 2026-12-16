import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,BANDS,BOUNDARY,SOURCES,VIEWS,exact,basis,pose} from '../../../src/celestial-observers/imp-icegiant/model.js';
import {buildAzure} from '../../../src/celestial-observers/imp-icegiant/globe.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM),w=sys.wonders.find(w=>w.id===ID), star=new THREE.Vector3(...sys.starPos),c=new THREE.Vector3(...w.pos);
test('only the authored Outer Azure Explore target mounts',()=>{
 assert(exact(SYSTEM,w));
 for(const [s,b] of [['carina-pillars',w],[SYSTEM,{...w,id:'imp-gas'}],[SYSTEM,{...w,planetType:'gas'}],[SYSTEM,{...w,ring:false}],[SYSTEM,{...w,procedural:true}]]) assert(!exact(s,b));
 assert.match(w.kind,/虚构/);assert.match(BOUNDARY,/不是光谱测量/);assert.equal(SOURCES.length,4);
 const ctx={THREE,systemId:SYSTEM,starPos:sys.starPos,wonders:[]}; 
 assert(sampleBodyShowcase(w,.2,ctx).outerAzure);
 assert(!sampleBodyShowcase(sys.wonders.find(q=>q.id==='imp-gas'),.2,ctx).outerAzure);
 assert(sampleBodyShowcase(sys.wonders.find(q=>q.id==='imp-comet'),.2,ctx).pilgrimComet);
});
test('native separate high shell, fixed ring geometry, true same-camera band response',()=>{
 const {group,update}=buildAzure(THREE,w,star),a=group.userData.outerAzure;
 assert(a.planet.geometry.parameters.radius<a.high.geometry.parameters.radius);
 const pMesh=a.planet.geometry,hMesh=a.high.geometry,r=a.rings.material;
 assert(a.setBand('absorption'));
 assert(a.planet.material.uniforms.uGain.value < .20);
 assert(a.high.material.uniforms.uGain.value>.85);
 assert(a.planet.geometry===pMesh&&a.high.geometry===hMesh&&a.rings.material===r);
 assert(a.setBand('visible'));assert.equal(a.planet.material.uniforms.uGain.value,1);
 assert(!a.setBand('unrepresented band'));
 update(20,new THREE.Vector3(.5,.3,.1));assert(a.planet.parent.quaternion.length()>.9999);
 assert(BANDS.absorption.upper/BANDS.absorption.lower>5);
});
test('safe smooth native approach follows the live moving globe including portrait',()=>{
 const light=star.clone().sub(c);
 for(const src of [light,new THREE.Vector3(0,1,0),new THREE.Vector3()]){
  const {x,y,z}=basis(THREE,src);
  assert(Math.abs(x.dot(y))<1e-12&&x.clone().cross(y).dot(z)>.999999);
 }
 const saved=[];
 for(let i=0;i<=100;i++){
  const p=pose(THREE,c,light,w.radius,i/100);
  assert(p.camWorld.distanceTo(c)>w.radius*2);
  assert(p.shipWorld.distanceTo(c)>w.radius*1.8);
 }
 for(const [u] of Object.values(VIEWS)){
  const w0=pose(THREE,c,light,w.radius,u,1.51),p=pose(THREE,c,light,w.radius,u,.49);
  assert(p.camWorld.distanceTo(c)>w0.camWorld.distanceTo(c));
  saved.push(w0);
 }
 assert(saved[0].camWorld.distanceTo(saved[1].camWorld)>31);
 assert(saved[0].camWorld.distanceTo(saved[3].camWorld)>55);
 const moved=c.clone().add(new THREE.Vector3(19,5,-14));
 const live={THREE,systemId:SYSTEM,starPos:sys.starPos,wonders:[{id:ID,mesh:{position:moved}}]};
 assert(sampleBodyShowcase(w,.22,live).camWorld.distanceTo(pose(THREE,moved,star.clone().sub(moved),w.radius,.22).camWorld)<1e-8);
});
