import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {getBodyShowcaseMeta,sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {skyFamily,skyLabel,createPass} from '../../../src/explore/sky-pass.js';
import {buildSkyEffects} from '../../../src/explore/sky-effects.js';
import {getCelestialPhenomenonTag} from '../../../src/explore/celestial-phenomena.js';
import {BOUNDARY,exact,olympusPose,VIEWS,track} from '../../../src/celestial-observers/imp-gas-moon/model.js';
import {buildOlympusMoon} from '../../../src/celestial-observers/imp-gas-moon/globe.js';
import {sampleOlympusFloor,terraceAxis,olympusMap} from '../../../src/celestial-observers/imp-gas-moon/terrain.js';

const system=STAR_SYSTEMS.find(s=>s.id==='imperial-core');
const body=system.wonders.find(x=>x.id==='imp-gas-moon'),parent=system.wonders.find(x=>x.id==='imp-gas');
const origin = new THREE.Vector3(...body.pos), parentDirection=new THREE.Vector3(...parent.pos).sub(origin);
const starDirection = new THREE.Vector3(...system.starPos).sub(origin);
test('exact imperial-core moon, not mother, twin ID, or generic ice/plume',()=>{
 assert.ok(exact(system.id,body));
 for(const x of [parent,{...body,parentId:'imp-desert'},{...body,terrainSignature:undefined},{...body,procedural:true},
  {...body,isComet:true},system.wonders.find(x=>x.id==='imp-moon')])assert.ok(!exact(system.id,x));
 assert.equal(exact('carina-pillars',body),false);
 assert.match(getBodyShowcaseMeta(body).subtitle,/阶/);
 assert.doesNotMatch(getCelestialPhenomenonTag(body),/羽流/);
 assert.match(getCelestialPhenomenonTag({...body,id:'other-ice-moon'}),/羽流/);
 assert.match(BOUNDARY,/虚构天然卫星.*米兰达.*不主张现役羽流/);
});
test('continuous separated choreography moves while preserving actual body/parent anchor',()=>{
 const all=Array.from({length:121},(_,i)=>i/120);
 for(const a of [1.56,.54])for(const t of all){
  const v=olympusPose(THREE,origin,starDirection,parentDirection,t,a);
  assert.ok(v.camWorld.distanceTo(origin)>7.9);assert.ok(v.shipWorld.distanceTo(origin)>5.1);
  assert.ok(v.fov>40&&v.fov<=88);assert.ok(Math.abs(v.fwdWorld.length()-1)<1e-7);
 }
 assert.ok(track(0)[2]-track(VIEWS.wide[0])[2]>13);
 const ctx={THREE,systemId:system.id,starPos:system.starPos,aspect:1.56,wonders:[
  {...body,mesh:{position:origin.clone()}},{...parent,mesh:{position:new THREE.Vector3(...parent.pos)}},
 ]};
 const good=sampleBodyShowcase(body,VIEWS.wide[0],ctx);
 assert.ok(good.camWorld.distanceTo(origin)<16);
 const offset=new THREE.Vector3(7,-3,2);
 ctx.wonders.forEach(o=>o.mesh.position.add(offset));
 ctx.starPos=new THREE.Vector3(...ctx.starPos).add(offset).toArray();
 const shift=sampleBodyShowcase(body,VIEWS.wide[0],ctx);
 assert.ok(shift.camWorld.clone().sub(good.camWorld).distanceTo(offset)<1e-8);
 assert.notEqual(good.camWorld.x,shift.camWorld.x);
});
test('chevron morphology has multiple crests; comparisons never replace geometry/texture',()=>{
 assert.ok(terraceAxis(-.14)<terraceAxis(-.68)&&terraceAxis(-.14)<terraceAxis(.65));
 const transect=[];
 for(let i=0;i<=100;i++){
  const a=-.11,b=-.49+.64*i/100;
  const x=.91*a-.415*b,y=.415*a+.91*b,z=Math.sqrt(1-x*x-y*y);
  transect.push(sampleOlympusFloor(x,y,z)[0]);
 }
 const tall=transect.filter((v,i)=>i>0&&i+1<transect.length&&v>transect[i-1]&&v>transect[i+1]&&v>.61);
 assert.ok(tall.length>=3);
 const {group,body:mesh,update}=buildOlympusMoon(THREE,body,new THREE.Vector3(...system.starPos));
 const filter=group.userData.olympusTerraces, m=mesh.material, texture=m.uniforms.uOlympus.value, g=mesh.geometry;
 assert.equal(texture.image.data,olympusMap().data);
 assert.ok(filter.setMode('relief'));assert.equal(m.uniforms.uInspect.value,1);
 assert.ok(filter.setMode('albedo'));assert.equal(m.uniforms.uInspect.value,2);
 assert.ok(filter.setMode('natural'));assert.equal(m.uniforms.uInspect.value,0);
 assert.equal(filter.setMode('not-a-mode'),false);
 update(3,new THREE.Vector3(.4,.1,.9).normalize());
 assert.equal(mesh.geometry,g);assert.equal(m.uniforms.uOlympus.value,texture);
 let disposed=false;texture.addEventListener('dispose',()=>{disposed=true;});
 m.dispose();g.dispose();assert.equal(disposed,true);
});

test('independent ambient sky-layer actually has zero vent emitters; native survey remains',()=>{
 const mesh=new THREE.Group();mesh.position.copy(origin);
 const item={mesh,spec:body};
 assert.equal(skyFamily(body),'terraces'); assert.match(skyLabel(body),/岩冰折湾/);
 assert.equal(skyFamily(parent),'ring');
 assert.equal(skyFamily({...body,id:'other-ice-moon'}),'ice');
 const layer=buildSkyEffects(item,system.starPos);
 assert.equal(layer.root.children.length,0);
 assert.equal(layer.root.parent,mesh);layer.dispose();assert.equal(mesh.children.length,0);
 const pass=createPass(item,system.starPos);
 assert.deepEqual(pass.names,['迎光阶肩','折湾转角','旧坑原']);
 assert.ok(pass.startedAt.distanceTo(origin)>body.radius*3);
 for(let k=0;k<3;k++)assert.ok(pass.at(k).distanceTo(origin)>body.radius*1.24);
});
