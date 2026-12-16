import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,exact,tailCenter,frame,pose,VIEWS,SOURCES,BOUNDARY} from '../../../src/celestial-observers/imp-comet/model.js';
import {buildComet} from '../../../src/celestial-observers/imp-comet/globe.js';
const group=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=group.wonders.find(w=>w.id===ID);
const realSun=new THREE.Vector3(...group.starPos);
test('only authored Explore comet; other generic and fiction disclosure',()=>{
 assert(exact(SYSTEM,spec));
 for(const probe of [[SYSTEM,{...spec,id:'car-comet'}],['carina-pillars',spec],[SYSTEM,{...spec,isComet:false}],[SYSTEM,{...spec,procedural:true}],[SYSTEM,{...spec,parentId:'imp-gas'}]])assert(!exact(...probe));
 assert.match(spec.kind,/虚构/);assert.match(BOUNDARY,/不是对该天体的测量/);assert(SOURCES.length>=3);
 const rivalSys=STAR_SYSTEMS.find(s=>s.id==='carina-pillars');
 const rival=rivalSys.wonders.find(w=>w.id==='car-comet');
 assert(!sampleBodyShowcase(rival,.23,{THREE,systemId:rivalSys.id,starPos:rivalSys.starPos}).pilgrimComet);
 const ctx={THREE,systemId:SYSTEM,starPos:group.starPos,wonders:[]};
 assert(sampleBodyShowcase(spec,.23,ctx).pilgrimComet);
});
test('dust centerline really curves away from zero transverse displacement; ion centerline never deviates',()=>{
 for (const t of [0,.1,.2,.5,.9,1]){
  assert.equal(tailCenter('ion',t)[1],0);
  assert.equal(tailCenter('ion',t)[2],0);
  assert(tailCenter('dust',t)[1]<=0);
 }
 const first=tailCenter('dust',.30),second=tailCenter('dust',.90);
 assert(Math.abs(second[1]/second[0])>1.75*Math.abs(first[1]/first[0]));
 const rightOfStar=frame(THREE,new THREE.Vector3(-1,0,0));
 assert(rightOfStar.y.dot(new THREE.Vector3(0,0,1))>.9999,'+X to +Z is forward motion');
 const [radial,trail]=tailCenter('dust',.90);
 const dust3d=rightOfStar.x.clone().multiplyScalar(radial).addScaledVector(rightOfStar.y,trail);
 assert(dust3d.z<0,'at +X, dust must lag behind the increasing +Z orbital anomaly');
 const star=new THREE.Vector3(1,2,-3);
 for(const vec of [star,new THREE.Vector3(0,1,0),new THREE.Vector3()]){
  const {x,y,z}=frame(THREE,vec);
  assert(Math.abs(x.length()-1)+Math.abs(y.length()-1)+Math.abs(z.length()-1)<1e-12);
  assert(Math.abs(x.dot(y))+Math.abs(x.dot(z))+Math.abs(y.dot(z))<1e-12);
  assert(z.dot(x.clone().cross(y))>.9999);
  if(vec.lengthSq())assert(x.dot(vec.clone().normalize())<-.99999);
 }
});
test('bookmarked native camera positions, body following and safe separation',()=>{
 const initial=new THREE.Vector3(...spec.pos);
 const toStar=realSun.clone().sub(initial);
 const finalPose=[];
 for(const [u] of Object.values(VIEWS)){
  const p=pose(THREE,initial,toStar,u,1.58);
  finalPose.push(p);
  assert(p.camWorld.distanceTo(initial)>12);
  assert(p.shipWorld.distanceTo(initial)>8);
  assert(p.fov>38&&p.fov<54);
  const phone=pose(THREE,initial,toStar,u,.46);
  assert(phone.camWorld.distanceTo(initial)>=p.camWorld.distanceTo(initial)*.95);
 }
 assert(finalPose[0].camWorld.distanceTo(finalPose[2].camWorld)>90);
 assert(finalPose[2].camWorld.distanceTo(finalPose[3].camWorld)>5);
 for(let j=0;j<=100;j++){
  const p=pose(THREE,initial,toStar,j/100);
  assert(p.shipWorld.distanceTo(initial)>8);
 }
 const moved=initial.clone().add(new THREE.Vector3(16,2,-8));
 const live={THREE,systemId:SYSTEM,starPos:group.starPos,wonders:[{id:ID,mesh:{position:moved}}]};
 const actual=sampleBodyShowcase(spec,.72,live);
 assert(actual.camWorld.distanceTo(pose(THREE,moved,realSun.clone().sub(moved),.72).camWorld)<1e-7);
});
test('layers are real tail mesh visibility; fixed nucleus and jets survive changing tail masks',()=>{
 const {group:mesh,update,halo}=buildComet(THREE,spec,realSun);
 const o=mesh.userData.pilgrimComet;
 assert(o.ion.children.length>=5&&o.dust.children.length>=3&&o.jets.children.length>=3);
 assert(o.core.geometry.attributes.position.count>12_000);
 assert(o.core.geometry.attributes.position.array.every(Number.isFinite));
 for(const [key,dust,ion] of [['both',true,true],['dust',true,false],['ion',false,true],['nucleus',false,false]]){
  assert(o.setLayer(key));assert.equal(o.layer,key);assert.equal(o.dust.visible,dust);assert.equal(o.ion.visible,ion);
  assert(o.core.visible&&o.jets.visible&&halo.visible);
 }
 assert(!o.setLayer('other'));
 const p=o.core.parent,past=p.quaternion.clone();
 const nextStar=new THREE.Vector3(.03,.97,.12).normalize();
 update(0,nextStar);
 assert(p.quaternion.angleTo(past)>.5);
 assert(o.core.material.uniforms.sun.value.distanceTo(nextStar)<1e-12);
 const away=new THREE.Vector3(1,0,0).applyQuaternion(p.quaternion);
 assert(away.dot(nextStar)<-.9999);
});
