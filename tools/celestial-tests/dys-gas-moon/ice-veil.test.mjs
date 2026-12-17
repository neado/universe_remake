import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { ID,SYSTEM,PARENT,axes,exact,pose,SOURCES,BOUNDARY,VIEWS } from '../../../src/celestial-observers/dys-gas-moon/model.js';
import { field,sources,fault,branch } from '../../../src/celestial-observers/dys-gas-moon/terrain.js';
import { buildCryoVeil } from '../../../src/celestial-observers/dys-gas-moon/globe.js';
const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const spec=system.wonders.find(w=>w.id===ID);
const star=new T.Vector3(...system.starPos);
const center=new T.Vector3(...spec.pos),r=spec.radius;
const light=star.clone().sub(center);
const parent=new T.Vector3(...system.wonders.find(w=>w.id===PARENT).pos).sub(center);
test('only one authored route: parent, free ice worlds and impostors excluded',()=>{
 const targets=STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w)).map(w=>w.id));
 assert.deepEqual(targets,[ID]);
 for(const delta of [{id:PARENT},{parentId:null},{procedural:true},{isComet:true},{radius:14.5},{planetType:'moon'}])assert.equal(exact(SYSTEM,{...spec,...delta}),false);
 assert.equal(exact('cygnus-binary',spec),false);
 assert.ok(BOUNDARY.includes('虚构')&&BOUNDARY.includes('不能据此')&&SOURCES[1][1].includes('pia19061'));
});
test('one folded line integral and one separate source, both registered to the mesh relief function',()=>{
 const vents=sources(),jet=vents.pop();
 assert.ok(jet.jet);assert.equal(jet.x,branch(jet.z));assert.ok(jet.x>fault(jet.z)+.1);
 let last=null;const steps=[];
 for(const v of vents){
  assert.equal(v.x,fault(v.z));assert.equal(v.jet,false);
  if(last)steps.push(Math.hypot(v.x-last.x,v.z-last.z));last=v;
 }
 assert.ok(Math.max(...steps)/Math.min(...steps)<1.08);
 for(const v of [...vents,jet]){
  const [x,y,z]=v.base,h=Math.hypot(x,y,z);
  assert.ok(Math.abs(h-field(x/h,y/h,z/h)[0])<1e-9);
 }
});
test('projection causes the brightening: no change in source powers',()=>{
 const projected=key=>{
  const p=pose(T,center,light,parent,r,VIEWS[key][0]),view=p.fwdWorld;
  const across=view.clone().cross(p.camUpWorld);
  const a=axes(T,light);
  const bins=new Float32Array(150);
  for(const vent of sources().filter(v=>!v.jet)){
   const loc=new T.Vector3(...vent.base).addScaledVector(new T.Vector3(...vent.dir).normalize(),.15);
   const q=center.clone().addScaledVector(a.x,r*loc.x).addScaledVector(a.y,r*loc.y).addScaledVector(a.z,r*loc.z).sub(p.camWorld);
   const x=150*q.dot(across)/q.dot(view)+75;
   for(let i=0;i<bins.length;i++)bins[i]+=vent.power*Math.exp(-((i-x)**2)/3.24);
  }
  return Math.max(...bins);
 };
 assert.ok(projected('fold')>1.5*projected('cross'));
});
test('camera and ship stay outside displaced shell; same frame and lighting after orbit motion',()=>{
 for(const aspect of [.5,1.49,2.2])for(const dir of [light,new T.Vector3(1,-.1,7),new T.Vector3(-.2,.3,-1)]){
  const a=axes(T,dir);assert.ok(a.x.clone().cross(a.y).dot(a.z)>.9999);
  assert.ok(Math.abs(a.y.dot(dir.clone().normalize())-.235)<1e-6);
  for(let i=0;i<=400;i++){
   const p=pose(T,center,dir,parent,r,i/400,aspect);
   assert.ok(p.camWorld.distanceTo(center)>1.07*r);
   assert.ok(p.shipWorld.distanceTo(center)>1.07*r);
   assert.ok(Math.abs(p.camUpWorld.dot(p.fwdWorld))<1e-6);
  }
 }
});
test('real GPU material uniform isolates the jet without changing terrain or camera',()=>{
 const {group,body,update}=buildCryoVeil(T,spec,star),optics=group.userData.cryoVeil;
 const relief=body.geometry.attributes.position.array.slice(),mesh=body.children[0];
 assert.ok(mesh.frustumCulled&&mesh.material.depthTest&&!mesh.material.depthWrite);
 for(const [k,v] of [['all',2],['veil',1],['off',0],['all',2]]){
  assert.equal(optics.setMode(k),true);assert.equal(mesh.material.uniforms.uVeilSource.value,v);
 }
 assert.equal(optics.setMode('other'),false);
 update(1,new T.Vector3(.22,-1,-.7));
 assert.deepEqual(relief,body.geometry.attributes.position.array);
});

