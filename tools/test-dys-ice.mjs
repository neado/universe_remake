import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../src/explore/cinematic-dives.js';
import {planPass} from '../src/explore/sky-navigation.js';
import {ID, SYSTEM, VIEWS, exact} from '../src/celestial-observers/dys-ice/model.js';
import {buildDarkDeposit} from '../src/celestial-observers/dys-ice/globe.js';
import {sample} from '../src/celestial-observers/dys-ice/terrain.js';

const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const spec=system.wonders.find(s=>s.id===ID),center=new T.Vector3(...spec.pos);
const star=new T.Vector3(...system.starPos);

test('only the registered ice planet gets the route; hand-launched ice passage stays generic',()=>{
 assert.deepEqual(STAR_SYSTEMS.flatMap(s=>s.wonders?.filter(w=>exact(s.id,w)).map(w=>w.id)??[]),[ID]);
 for(const patch of [{parentId:'dys-gas'},{id:'dys-gas-moon'},{procedural:true},{planetVariant:0},{isComet:true},{isStation:true},{isStarAnchor:true}]){
  assert.equal(exact(SYSTEM,{...spec,...patch}),false);
 }
 assert.equal(exact('cygnus-binary',spec),false);
 const item={spec,mesh:new T.Group()};
 item.mesh.position.copy(center);
 assert.equal(planPass(item,system.starPos).title,'冰泉之森');
});

test('interpolated motion keeps camera and ship out of the ice for portrait and landscape',()=>{
 const ctx={THREE:T,systemId:SYSTEM,wonders:system.wonders,starPos:system.starPos};
 const sibling=system.wonders.find(w=>w.id==='dys-gas-moon');
 assert.equal(sampleBodyShowcase(sibling,.5,ctx).cryoVeil,true);
 for(const aspect of [.52,1.45,2.1]){
  let last;
  for(let i=0;i<=600;i++){
   const q=sampleBodyShowcase(spec,i/600,{...ctx,aspect});
   assert.equal(q.darkDeposit,true);
   assert.ok(q.camWorld.distanceTo(center)>1.18*spec.radius);
   assert.ok(q.shipWorld.distanceTo(center)>1.09*spec.radius);
   assert.ok(Math.abs(q.camUpWorld.dot(q.fwdWorld))<1e-6);
   if(last)assert.ok(last.distanceTo(q.camWorld)<3.6);
   last=q.camWorld;
  }
 }
 assert.ok(Object.keys(VIEWS).length>=5);
});

test('ridges re-emerge from real removed ice-pond cover; no movement far from dark patch',()=>{
 const {group,body}=buildDarkDeposit(T,spec,star),ui=group.userData.darkDeposit,attr=body.geometry.attributes;
 const [bare,thin,full]=ui.profiles,mid=(bare.length-1)/2;
 assert.ok(full[mid]-thin[mid]>.011 && thin[mid]-bare[mid]>.013);
 const far=sample(-.72,0,Math.sqrt(1-.72*.72)); assert.equal(far[0],far[1]); assert.equal(far[0],far[2]);
 assert.ok(attr.position.count>80000);
 let relief=0,shadow=0,normal=0,thickness=0;
 const p=new T.Vector3(),n=new T.Vector3(),old=new T.Vector3();
 for(let i=0;i<attr.position.count;i++){
  p.fromBufferAttribute(attr.position,i);n.fromBufferAttribute(attr.normal,i);old.fromBufferAttribute(attr.thinNormal,i);
  const full=p.length(),thin=attr.priorRadii.getY(i),bare=attr.priorRadii.getX(i);
  assert.ok(full+.00001>=thin && thin+.00001>=bare);
  if(full-thin>.004)relief++;
  if(Math.abs(attr.visibility.getY(i)-attr.visibility.getZ(i))>.25)shadow++;
  if(n.distanceTo(old)>.07)normal++;
  if(attr.coverMaterial.getY(i)-attr.coverMaterial.getX(i)>.22)thickness++;
 }
 assert.ok(relief>2000 && shadow>90 && normal>300 && thickness>100);
 for(const [key,n] of [['covered',2],['thin',1],['bare',0],['covered',2]]){
  assert.equal(ui.setMode(key),true);
  assert.equal(body.material.uniforms.uDepositStage.value,n);
 }
 assert.equal(ui.setMode('bogus'),false);assert.equal(ui.mode,'covered');
 body.geometry.dispose();body.material.dispose();
});
