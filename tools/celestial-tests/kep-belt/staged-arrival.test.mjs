import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {attachFamily,createNativeEffect,flightPose} from '../../../src/celestial-observers/kep-belt/native.mjs';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
const SYSTEM='kepler-oceanica',ID='kep-belt';
const source=readFileSync(new URL('../../../src/explore/explore-scene.js',import.meta.url),'utf8');
// Execute the exact construction branch from the integrated runtime against
// a real Three hierarchy. This checks the branch contract, not the complete warp.
const left='} else if (w.isAsteroidBelt) {',right='} else if (w.isComet) {';
const load=source.slice(source.indexOf('  loadSystem(systemId,'));
assert.ok(load.includes('if (!stage) {\n      this.currentSystemId = spec.id;'));
const body=load.slice(load.indexOf(left)+left.length,load.indexOf(right,load.indexOf(left)));
assert.ok(body.includes('attachKeplerFragments(spec.id, w, mesh)'), 'Apply scoped integration.patch first; system identity must come from the build target');
const branch=new Function('w','spec','attachKeplerFragments', 'let mesh;'+body.replace('this.#buildAsteroidBelt','this.buildAsteroidBelt')+'\nreturn mesh;');
const target=STAR_SYSTEMS.find(x=>x.id===SYSTEM),belt=target.wonders.find(x=>x.id===ID);
const make=(w, from, scope)=>{
 const group=new T.Group(),scene={currentSystemId:from,stagedSystem:from===scope.id?null:{spec:scope},
   systemGroup:group,planetAtmoDisposables:[],buildAsteroidBelt(spec){
     const g=new T.Group(),base=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial(),spec.count);
     g.add(base);g.userData.rockInst=base;return g;
   }};
 return {scene,body:branch.call(scene,w,scope,attachFamily)};
};
for(const from of ['gargantua-bh',SYSTEM])test('registers the real native route for '+from+' → '+SYSTEM,()=>{
 const {scene,body}=make(belt,from,target);
 assert.equal(scene.currentSystemId,from,'do not mutate departure system while staging');
 assert.equal(scene.planetAtmoDisposables.length,1);
 assert.ok(body.getObjectByName('kep-belt:collision-family'));
 assert.equal(createNativeEffect({body,id:ID,systemId:SYSTEM,route:'deep-approach:'+ID})?.getReadout().selectedFragments,30);
 assert.ok(flightPose(belt,.2,{THREE:T,systemId:SYSTEM,wonders:[{id:ID,mesh:body}]}).kepCollisionFamily);
 scene.planetAtmoDisposables[0].dispose();
});
test('never attaches to departure system or neighbor',()=>{
 const neighbor=STAR_SYSTEMS.find(x=>x.id==='ancient-gate'),other=neighbor.wonders.find(x=>x.isAsteroidBelt);
 for(const [w,spec] of [[belt,neighbor],[other,target]]){
  const {scene,body}=make(w,SYSTEM,spec);
  assert.deepEqual(scene.planetAtmoDisposables,[]);assert.equal(body.children.length,1);
 }
});
