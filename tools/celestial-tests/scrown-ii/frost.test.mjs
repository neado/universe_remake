import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {canonicalCrownFrostHost as identity,CROWN_FROST_LATS as LATS,CROWN_FROST_BOUNDARY as BOUNDARY,
 frostMargin,frostMask,modeledArea,crownFloorMap} from '../../../src/celestial-observers/scrown-ii/frost.js';
import {createCrownFrostGlobe,frameCrownFrost,crownFrostFov} from '../../../src/celestial-observers/scrown-ii/globe.js';

const system=getStarSystemPreset('elysian-sanctum'), host=system.planets.find(x=>x.id==='sanctum-crown');
const moon=host.moons.find(x=>x.id==='scrown-ii');
const raw={id:moon.id,body:moon,systemId:system.id,isMoon:true,parentId:host.id};
test('catalog and qualification isolate Sanctum II, never Sanctum I or an alias',()=>{
 assert.equal(identity(system,raw),host);
 assert.equal(identity(system,{...moon,isMoon:true,parentId:host.id}),host);
 for(const patch of [{id:'scrown-i'},{parentId:'sanctum-ember'},{systemId:'sol'},{isStar:true},
  {isMoon:false},{procedural:true},{route:'explore:scrown-ii'},{body:{...moon,id:'scrown-i'}},
  {body:{...moon,parentId:'sanctum-mirror'}},{body:{...moon,procedural:true}}]){
  assert.equal(identity(system,{...raw,...patch}),null);
 }
 assert.equal(identity({...system,isCatalogPreset:false},raw),null);
 assert.equal(identity({...system,planets:[]},raw),null);
 assert.match(BOUNDARY,/虚构冰卫星.*不预测季节/);
});
test('periodic regional margin, optical edge and correct whole-sphere symbolic comparison',()=>{
 for(const l of [-2.5,0,.7,3]){
  const b=frostMargin(LATS.balanced,l);
  assert.ok(Math.abs(b-frostMargin(LATS.balanced,l+2*Math.PI))<1e-8);
  assert.ok(frostMask(LATS.balanced,b+.7,l)>frostMask(LATS.balanced,b-.7,l));
  assert.equal(frostMask(LATS.balanced,90,l),1);
  assert.equal(frostMask(LATS.balanced,-90,l),0);
 }
 const areas=[LATS.broad,LATS.balanced,LATS.compact].map(modeledArea);
 assert.ok(areas[0]>.40&&areas[0]<.45);
 assert.ok(areas[1]>.23&&areas[1]<.27);
 assert.ok(areas[2]>.09&&areas[2]<.13);
 for(const invalid of [NaN,1.9,70.1])assert.throws(()=>modeledArea(invalid),RangeError);
});
test('coating comparisons never replace topography or camera pose',()=>{
 const r=580,globe=createCrownFrostGlobe(THREE,r);
 const parent=new THREE.Object3D();parent.name='grand-orbit-parent:sanctum-crown';
 const group=new THREE.Group();group.add(globe,parent);
 const scene={primary:globe,group,scale:{radius:r},update(){globe.rotation.y+=.01;}};
 frameCrownFrost(THREE,scene,{originX:0,originZ:0,aspect:1.6});
 const a=globe.material.uniforms,geom=globe.geometry,floor=a.uFloor.value;
 assert.equal(floor.image.data,crownFloorMap().data);
 const wideElevation=parent.position.y;
 scene.frameParent(.55);assert.ok(parent.position.y>wideElevation);
 const lens=scene.crownFrostLens;
 lens.set('fringe','balanced');const pose=globe.quaternion.clone();
 assert.equal(crownFrostFov(scene,true,1.6),42);
 assert.equal(a.uFrostLat.value,31);
 lens.set('fringe','compact');assert.equal(a.uFrostLat.value,52);
 lens.set('fringe','broad');assert.equal(a.uFrostLat.value,10);
 lens.set('fringe','bare');assert.equal(a.uBare.value,1);
 assert.equal(globe.geometry,geom);assert.equal(a.uFloor.value,floor);
 assert.ok(pose.angleTo(globe.quaternion)<1e-7);
 scene.update();assert.ok(pose.angleTo(globe.quaternion)<1e-7);
 lens.set('pole','balanced');assert.ok(pose.angleTo(globe.quaternion)>.2);
 assert.equal(a.uFrostLat.value,31);assert.equal(a.uBare.value,0);
 assert.equal(lens.set('not-a-mode','bare'),false);
 assert.equal(lens.set('wide','not-a-mode'),false);
 assert.equal(crownFrostFov({},true,1.6),null);
 let disposed=false;floor.addEventListener('dispose',()=>{disposed=true;});
 globe.material.dispose();assert.equal(disposed,true);globe.geometry.dispose();
});
