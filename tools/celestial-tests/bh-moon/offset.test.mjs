import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {pose,axes,exact,ID,SYSTEM,PARENT,ROUTE,SOURCES,BOUNDARY} from '../../../src/celestial-observers/bh-moon/model.js';
import {sampleSurface,localRelief,faultAxis} from '../../../src/celestial-observers/bh-moon/terrain.js';
import {buildTidalOffset} from '../../../src/celestial-observers/bh-moon/globe.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const target=sys.wonders.find(w=>w.id===ID);
const center=new T.Vector3(...target.pos);
const sun=new T.Vector3(...sys.starPos).sub(center);
const host=new T.Vector3(...sys.wonders.find(w=>w.id===PARENT).pos).sub(center);
test('only the registered moon, never another black-hole-system member',()=>{
 assert.deepEqual(STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w))),[target]);
 for(const patch of [{parentId:null},{parentId:'bh-ice'},{id:'bh-moon-i'},{radius:2},{color:0},{planetType:'ice'},{isComet:true},{procedural:true},{isStarAnchor:true},{isStation:true}]){
  assert.equal(exact(SYSTEM,{...target,...patch}),false);
 }
 assert.equal(exact('carina-pillars',target),false);
 assert.equal(ROUTE,'deep-approach:bh-moon');
 assert.match(target.desc,/虚构/);assert.match(BOUNDARY,/不能测出年龄/);
 assert.equal(SOURCES[0][1],'https://lroc.im-ldi.com/images/612');
});
test('rim shifts to the right above the trace, left below; impact follows slip',()=>{
 const x=-.164;
 const peak=(y,stage)=>{
  let top=-1,point=0;
  for(let i=0;i<601;i++){
   const px=x-.34+i/2000;
   const h=localRelief(px,y,stage).height;
   if(h>top){top=h;point=px;}
  }
  return point;
 };
 const a=.068,b=-.078;
 assert.ok(Math.abs(peak(a,0)-peak(b,0))<.002);
 assert.ok(peak(a,1)-peak(b,1)>.133);
 assert.equal(peak(a,2),peak(a,1));assert.equal(peak(b,2),peak(b,1));
 const y=faultAxis(.204);
 assert.ok(localRelief(.204,y,1).height>localRelief(.204,y,2).height+.015);
 for(let i=0;i<360;i+=3){
  const r=.105,t=i*Math.PI/180;
  const rim=localRelief(.204+r*Math.cos(t),-.028+r*Math.sin(t),2);
  assert.ok(rim.cover===1 && rim.height>.012);
 }
});
test('spherical relief is deterministic; matched geometry unaffected elsewhere',()=>{
 for(let i=0;i<100;i++){
  const x=Math.sin(i),z=-Math.abs(Math.cos(i));
  const a=sampleSurface(x,0,z);
  assert.deepEqual(a,sampleSurface(x,0,z));assert.equal(a[0],a[1]);assert.equal(a[1],a[2]);
 }
});
test('orientation matches light and moving path never puts camera or ship in moon',()=>{
 const {x,y,z}=axes(T,sun);
 assert.ok(x.clone().cross(y).distanceTo(z)<1e-6);
 for(const aspect of [.48,1,1.52,2.5])for(let j=0;j<=400;j++){
  const p=pose(T,center,sun,host,target.radius,j/400,aspect);
  assert.ok(p.shipWorld.distanceTo(center)>1.2*target.radius);
  assert.ok(p.camWorld.distanceTo(center)>1.9*target.radius);
  assert.ok(Math.abs(p.fwdWorld.length()-1)<1e-6);
  assert.ok(p.fov>30&&p.fov<70);
 }
});
test('same shader switches between three actual radial meshes without moving light',()=>{
 const {group,body}=buildTidalOffset(T,target,new T.Vector3(...sys.starPos));
 const m=group.userData.tidalOffset,u=body.material.uniforms,lamp=u.uLamp.value.clone();
 assert.equal(m.mode,'today');assert.equal(m.setMode('constructor'),false);
 assert.equal(m.setMode('original'),true);assert.equal(u.uOffsetStage.value,0);
 assert.equal(m.setMode('fault'),true);assert.equal(u.uOffsetStage.value,1);
 assert.equal(m.setMode('today'),true);assert.equal(u.uOffsetStage.value,2);
 assert.deepEqual(lamp,u.uLamp.value);
 const a=body.geometry.attributes;
 let old=0,recent=0;
 for(let i=0;i<a.position.count;i++){
  const b=a.slipPos.getZ(i);
  if(Math.abs(b-a.beforePos.getZ(i))>.01)old++;
  if(Math.abs(b-a.position.getZ(i))>.01)recent++;
  assert.ok(Number.isFinite(a.normal.getX(i)));
 }
 assert.ok(old>500&&recent>50);
 for(let i=1;i<192;i++){
  const start=345*i,end=start+344;
  for(const field of ['normal','beforeNormal','slipNormal'])assert.equal(a[field].getX(start),a[field].getX(end));
 }
 body.material.dispose();body.geometry.dispose();
});
