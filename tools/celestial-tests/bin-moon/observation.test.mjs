import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {buildMareBreach} from '../../../src/celestial-observers/bin-moon/globe.js';
import {sample} from '../../../src/celestial-observers/bin-moon/terrain.js';
import {ID,SYSTEM,PARENT,exact,axes,LAMP,VIEWS,pose,BOUNDARY,SOURCES} from '../../../src/celestial-observers/bin-moon/model.js';

const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=sys.wonders.find(s=>s.id===ID);
const planet=sys.wonders.find(s=>s.id===PARENT);
const center=new T.Vector3(...spec.pos),star=new T.Vector3(...sys.starPos);
const toward=star.clone().sub(center);
test('only the registered moon in the right system and on the right planet',()=>{
 assert.ok(exact(SYSTEM,spec));
 assert.equal(STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w))).length,1);
 for(const patch of [{id:'dys-moon'},{parentId:'dys-ice'},{planetType:'ice'},{procedural:true},{isComet:true},{radius:3.1},{color:0x555555}]){
  assert.ok(!exact(SYSTEM,{...spec,...patch}));
 }
 assert.ok(!exact('dyson-horizon',spec));
 assert.match(BOUNDARY,/虚构.*非天鹅座 X-1 实测.*不证明岩性/);
 assert.ok(SOURCES.some(s=>s[1].endsWith('/671')));
 const ctx={wonders:sys.wonders,systemId:SYSTEM,starPos:sys.starPos,THREE:T,aspect:1.55};
 assert.equal(sampleBodyShowcase(spec,.5,ctx).mareBreach,true);
 assert.notEqual(sampleBodyShowcase(planet,.5,ctx).mareBreach,true);
});
test('the buried crater and breach rise; wall and island remain exposed',()=>{
 const surface=(x,y)=>sample(x,y,Math.sqrt(1-x*x-y*y));
 for(const [x,y] of [[.068,-.079],[-.237,-.079],[-.30,-.125]]){
  const [bed,filled,cover]=surface(x,y);
  assert.ok(filled>bed+.012);assert.equal(cover,1);
 }
 for(const [x,y] of [[.234,0],[.069,.092],[-.024,.047]]){
  const [bed,filled,cover]=surface(x,y);
  assert.equal(filled,bed);assert.equal(cover,0);
 }
 assert.ok(surface(.068,-.079)[0]<surface(.013,-.079)[0]-.010);
 const [a,b]=sample(0,0,-1);assert.equal(a,b);
 // The breach must be traversable, not a dark bay abutting a thin wall.
 for(let i=0;i<=180;i++){
  const x=-.322+.223*i/180,y=.39*x-.012-.021*Math.cos(27*x);
  const [rock,covered]=surface(x,y);
  assert.ok(covered-rock>.004,'blocked breach at '+x);
 }
});
test('only the filled region changes mesh, normals and light; switching is reversible',()=>{
 const {group,body,update}=buildMareBreach(T,spec,star);
 const {position:p,oldAndNew:q,oldNormal:o,normal:n}=body.geometry.attributes;
 let raised=0,changed=0,direct=0,dark=0;
 for(let j=0;j<p.count;j++){
  const delta=Math.hypot(p.getX(j),p.getY(j),p.getZ(j))-q.getX(j);
  assert.ok(delta>=-1e-6&&delta<.16*spec.radius);
  if(delta>.001)raised++;
  if(Math.abs(o.getX(j)-n.getX(j))>.1)changed++;
  if(Math.abs(q.getZ(j)-q.getW(j))>.2)direct++;
  if(q.getY(j)>.5)dark++;
 }
 assert.ok(raised>1000&&changed>500&&direct>50&&dark>500);
 const state=group.userData.mareBreach;
 const [bed,newer]=state.profiles;
 assert.equal(bed.length,179);assert.ok(Math.max(...newer.map((h,i)=>h-bed[i]))>.05);
 for(const [key,value] of [['source',1],['bare',0],['mare',2]]){
  assert.ok(state.setMode(key));assert.equal(body.material.uniforms.uMareLayer.value,value);
 }
 assert.ok(!state.setMode('foo'));assert.equal(state.mode,'mare');
 const tmp=toward.clone();update(100,tmp);
 assert.ok(tmp.equals(toward));
 assert.ok(new T.Vector3(...LAMP).normalize().applyQuaternion(body.quaternion).distanceTo(toward.clone().normalize())<1e-6);
 let released=false;body.material.uniforms.uTexture.value.addEventListener('dispose',()=>{released=true;});
 body.material.dispose();body.geometry.dispose();assert.ok(released);
});
test('fly-through maintains radial clearance at sampled orbit phases and both aspect ratios',()=>{
 const right=axes(T,toward);
 assert.ok(right.x.clone().cross(right.y).dot(right.z)>.99999);
 for(const aspect of [.54,1.51])for(let k=0;k<24;k++){
  const phase=k*Math.PI/12,parent=new T.Vector3(63*Math.cos(phase),12*Math.sin(phase),63*Math.sin(phase));
  for(let j=0;j<=160;j++){
   const f=pose(T,center,toward,parent,spec.radius,j/160,aspect);
   for(const p of [f.camWorld,f.shipWorld]){
    assert.ok(p.distanceTo(center)>3.55);
    assert.ok(p.distanceTo(center.clone().add(parent))>planet.radius+3);
   }
   assert.ok(Math.abs(f.camUpWorld.dot(f.fwdWorld))<1e-6);
  }
  const v=pose(T,center,toward,parent,spec.radius,VIEWS.parent[0],aspect);
  assert.ok(center.clone().add(parent).sub(v.camWorld).angleTo(v.fwdWorld)<.39);
 }
});

