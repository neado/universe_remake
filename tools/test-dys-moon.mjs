import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../src/explore/cinematic-dives.js';
import {planPass} from '../src/explore/sky-navigation.js';
import {ID, PARENT, SYSTEM, VIEWS, exact} from '../src/celestial-observers/dys-moon/model.js';
import {buildFrostRebound} from '../src/celestial-observers/dys-moon/globe.js';

const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const spec=system.wonders.find(s=>s.id===ID);
const center=new T.Vector3(...spec.pos);
const star=new T.Vector3(...system.starPos);

test('only the registered frost moon and parent get the custom sequence',()=>{
 assert.equal(spec.parentId,PARENT);
 assert.deepEqual(STAR_SYSTEMS.flatMap(s=>s.wonders?.filter(w=>exact(s.id,w)).map(w=>w.id)??[]),[ID]);
 for(const patch of [{parentId:'dys-gas'},{id:'dys-gas-moon'},{procedural:true},{planetType:'ice'},{isComet:true},{isStation:true},{isStarAnchor:true}]){
  assert.equal(exact(SYSTEM,{...spec,...patch}),false);
 }
 assert.equal(exact('cygnus-binary',spec),false);
 const item={spec,mesh:new T.Group()};
 item.mesh.position.copy(center);
 assert.equal(planPass(item,system.starPos).title,'星尘回落');
});

test('the moving native track stays clear of the surface; sibling keeps its own camera',()=>{
 const ctx={THREE:T,systemId:SYSTEM,wonders:system.wonders,starPos:system.starPos};
 const sibling=system.wonders.find(w=>w.id==='dys-gas-moon');
 assert.equal(sampleBodyShowcase(sibling,.5,ctx).cryoVeil,true);
 for(const aspect of [.52,1.5,2.1]){
  let last;
  for(let i=0;i<=500;i++){
   const q=sampleBodyShowcase(spec,i/500,{...ctx,aspect});
   assert.equal(q.frostRebound,true);
   assert.ok(q.camWorld.distanceTo(center)>1.07*spec.radius);
   assert.ok(q.shipWorld.distanceTo(center)>1.02*spec.radius);
   assert.ok(Math.abs(q.camUpWorld.dot(q.fwdWorld))<1e-6);
   if(last)assert.ok(last.distanceTo(q.camWorld)<2.1);
   last=q.camWorld;
  }
 }
 assert.ok(Object.keys(VIEWS).length>=5);
});

test('three real height, normal and shadow states; removing the peak holds the wall fixed',()=>{
 const {group,body}=buildFrostRebound(T,spec,star);
 const ui=group.userData.frostRebound, attr=body.geometry.attributes;
 const [bowl,slump,peak]=ui.profiles;
 const centerIndex=(peak.length-1)/2;
 assert.ok(peak[centerIndex]-slump[centerIndex]>.028);
 assert.ok(peak.every((v,i)=>Math.abs(i-centerIndex)<38||v===slump[i]));
 assert.ok(slump.some((v,i)=>Math.abs(i-centerIndex)>42&&Math.abs(v-bowl[i])>.009));
 assert.ok(attr.position.count>80000);
 let relief=0,shadow=0,normal=0;
 for(let i=0;i<attr.position.count;i++){
  const p=new T.Vector3().fromBufferAttribute(attr.position,i);
  const n=new T.Vector3().fromBufferAttribute(attr.normal,i);
  if(Math.abs(p.length()-attr.priorRadii.getY(i))>.002)relief++;
  if(Math.abs(attr.visibility.getY(i)-attr.visibility.getZ(i))>.25)shadow++;
  if(n.distanceTo(new T.Vector3().fromBufferAttribute(attr.slumpNormal,i))>.1)normal++;
 }
 assert.ok(relief>500 && shadow>90 && normal>500);
 for(const [key,n] of [['uplift',2],['slump',1],['bowl',0],['uplift',2]]){
  assert.equal(ui.setMode(key),true);
  assert.equal(body.material.uniforms.uReboundStage.value,n);
 }
 assert.equal(ui.setMode('bogus'),false);assert.equal(ui.mode,'uplift');
 body.geometry.dispose();body.material.dispose();
});
