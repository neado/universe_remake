import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {exact,ID,SYSTEM,bodyFrame,pose,sampleTrack,regime,VIEWS,BOUNDARY} from '../../../src/celestial-observers/imp-desert/model.mjs';
import {buildRedSand} from '../../../src/celestial-observers/imp-desert/globe.mjs';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
const system=STAR_SYSTEMS.find(x=>x.id===SYSTEM);
const target=system.wonders.find(x=>x.id===ID);
test('exact Explore natural body scope excludes same-system neighbor and different id/system/type',()=>{
 assert.ok(exact(SYSTEM,target));
 for(const wrong of [{...target,id:'imp-moon'},{...target,parentId:'something'},{...target,procedural:true},{...target,isComet:true},{...target,planetType:'lava'}])assert.ok(!exact(SYSTEM,wrong));
 assert.ok(!exact('other',target));
 assert.ok(BOUNDARY.includes('非实测、非着陆'));
});
test('same cores, independent wind angle and lower retained relief',()=>{
 assert.deepEqual(regime('native'),{texture:0,relief:1});
 assert.deepEqual(regime('shifted'),{texture:1,relief:1});
 assert.deepEqual(regime('soft'),{texture:0,relief:.2});
 assert.equal(regime('foo'),null);
});
test('scope-local planet controller preserves actual world anchor, baseline and dispose contract',()=>{
 const out=buildRedSand(T,target,new T.Vector3(22,15,-93));
 assert.equal(out.group.userData.planetBody.geometry.parameters.radius,target.radius);
 assert.deepEqual(out.group.position.toArray(),target.pos);
 const o=out.group.userData.redSand,u=out.group.userData.planetBody.material.uniforms;
 assert.ok(o.setRegime('soft'));assert.equal(u.uReliefPower.value,.2);
 assert.ok(o.setRegime('native'));assert.equal(u.uReliefPower.value,1);
 out.update(0,new T.Vector3(0,0,1));assert.ok(u.uSun.value.equals(new T.Vector3(0,0,1)));
 for(const it of out.disposables)it.dispose();
 assert.equal(o.setRegime('shifted'),false);
});
test('continuous native approach and all parked lenses stay safely above sphere',()=>{
 const center=new T.Vector3(...target.pos),sun=new T.Vector3(22,15,-93).sub(center);
 const {x,y,z}=bodyFrame(T,sun);
 assert.ok(Math.abs(x.dot(y))+Math.abs(y.dot(z))+Math.abs(z.dot(x))<1e-12);
 const first=pose(T,center,sun,0);
 const second=pose(T,center,sun,.14);
 assert.ok(first.shipWorld.distanceTo(second.shipWorld)>12);
 for(const aspect of [.49,1.6]){
  for(let i=0;i<=200;i++){
   const p=pose(T,center,sun,i/200,aspect);
   assert.ok(p.camWorld.distanceTo(center)>target.radius*1.69);
   assert.ok(p.shipWorld.distanceTo(center)>target.radius*1.38);
   assert.ok([...p.camWorld.toArray(),p.fov].every(Number.isFinite));
  }
 }
 for(const [name,[u]] of Object.entries(VIEWS))assert.ok(sampleTrack(u).length===7,name);
});
