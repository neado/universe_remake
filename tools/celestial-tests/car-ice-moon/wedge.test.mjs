import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {getBodyShowcaseMeta,sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {skyFamily,skyLabel,createPass} from '../../../src/explore/sky-pass.js';
import {buildSkyEffects} from '../../../src/explore/sky-effects.js';
import {getCelestialPhenomenonTag} from '../../../src/explore/celestial-phenomena.js';
import {BOUNDARY,exact,wedgePose,halfWidth,seam,restoredX,widthReading,VIEWS} from '../../../src/celestial-observers/car-ice-moon/model.js';
import {buildCarinaWedge} from '../../../src/celestial-observers/car-ice-moon/globe.js';
import {bakeWedgeFloor} from '../../../src/celestial-observers/car-ice-moon/terrain.js';

const system=STAR_SYSTEMS.find(s=>s.id==='carina-pillars'),spec=system.wonders.find(s=>s.id==='car-ice-moon');
const mother=system.wonders.find(s=>s.id==='car-gas'),sibling=system.wonders.find(s=>s.id==='car-rock-moon');
const center=new T.Vector3(...spec.pos),star=new T.Vector3(...system.starPos);
test('precise natural identity, no inherited fiction presented as detection',()=>{
 assert.ok(exact(system.id,spec));
 for(const other of [mother,sibling,{...spec,parentId:'other'},{...spec,terrainSignature:undefined},{...spec,procedural:true},{...spec,isStar:true}]){
  assert.equal(exact(system.id,other),false);
 }
 assert.equal(exact('imperial-core',spec),false);
 assert.match(getBodyShowcaseMeta(spec).subtitle,/楔带/);
 assert.doesNotMatch(getCelestialPhenomenonTag(spec),/羽流/);
 assert.doesNotMatch(spec.encounter.prompt,/羽流喷发|雷达/);
 assert.match(BOUNDARY,/虚构天然天体.*不能由暗带判断成分、地下海洋、喷流/);
});
test('opening inserts wedge space; matching old coordinates converge under rejoining',()=>{
 for(const y of [-.48,-.14,.12,.32]){
  const z=.9,c=seam(y),w=halfWidth(y,z,1);
  assert.ok(w>.1);
  assert.ok(halfWidth(y,z,0)===0&&halfWidth(y,z,.46)<w);
  assert.ok(Math.abs(restoredX(c+w,y,z,1)-restoredX(c-w,y,z,1))<1e-8);
  assert.ok(Math.abs(restoredX(c+w,y,z,1)-c)<1e-8);
  const l=c-w, j=c+w;
  assert.equal(restoredX(l,y,z,0),l);assert.equal(restoredX(j,y,z,0),j);
 }
 assert.equal(halfWidth(.91,.27,1),0);
 assert.equal(widthReading(0),'0.0');
 assert.ok(+widthReading(1)>+widthReading(.46));
});
test('moving native approach stays outside the shell; pins are distinct',()=>{
 for(const aspect of [.52,1.6]){
  const light=star.clone().sub(center),toMother=new T.Vector3(...mother.pos).sub(center);
  for(let k=0;k<=80;k++){
   const p=wedgePose(T,center,light,toMother,spec.radius,k/80,aspect);
   assert.ok(p.camWorld.distanceTo(center)>spec.radius*1.9&&p.shipWorld.distanceTo(center)>spec.radius*1.21);
   assert.ok(Math.abs(p.fwdWorld.length()-1)<1e-7&&p.fov<=89&&p.fov>45);
  }
  const ctx={THREE:T,systemId:system.id,aspect,starPos:system.starPos,wonders:[
   {...spec,mesh:{position:center.clone()}},{...mother,mesh:{position:new T.Vector3(...mother.pos)}},
  ]};
  const a=sampleBodyShowcase(spec,0,ctx),b=sampleBodyShowcase(spec,VIEWS.near[0],ctx);
  assert.ok(a.camWorld.distanceTo(b.camWorld)>10);
 }
});
test('shader input changes on the same mesh and the exact sky guide has no vent layer',()=>{
 const o=buildCarinaWedge(T,spec,star),m=o.body.material,g=o.body.geometry,terrain=m.uniforms.uWedgeMap.value;
 assert.equal(terrain.image.data,bakeWedgeFloor().pixels);
 assert.ok(o.group.userData.carinaWedge.set(.46));assert.equal(m.uniforms.uGap.value,.46);
 assert.ok(o.group.userData.carinaWedge.set(0));assert.equal(m.uniforms.uGap.value,0);
 assert.equal(o.group.userData.carinaWedge.set(1.01),false);
 assert.equal(o.body.geometry,g);assert.equal(m.uniforms.uWedgeMap.value,terrain);
 const item={spec,mesh:o.group},layer=buildSkyEffects(item,system.starPos);
 assert.equal(layer.root.children.length,0);
 assert.equal(skyFamily(spec),'wedge-terrain');assert.equal(skyLabel(spec),'楔带辨形');
 assert.equal(skyFamily(mother),'ring');assert.equal(skyFamily(sibling),'debris');
 assert.equal(skyFamily({...spec,id:'a-new-ice-moon'}),'ice');
 const pass=createPass(item,system.starPos);
 assert.deepEqual(pass.names,['楔带外肩','展宽断口','收尖旧纹']);
 for(let i=0;i<3;i++)assert.ok(pass.at(i).distanceTo(center)>spec.radius*1.22);
 layer.dispose();assert.equal(o.group.children.length,1);
 let disposed=false;terrain.addEventListener('dispose',()=>{disposed=true;});m.dispose();g.dispose();
 assert.equal(disposed,true);
});
