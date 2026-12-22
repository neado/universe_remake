import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {isSkylight,makeSkylightGlobe} from '../../../src/celestial-observers/kep-lava/freeflight.mjs';
import {createNativeEffect,levels} from '../../../src/celestial-observers/kep-lava/native.mjs';
import {at,pits,spine} from '../../../src/celestial-observers/kep-lava/terrain.mjs';
const system='kepler-oceanica', target='kep-lava', r=11.4;
const spec={id:target,pos:[-680,-8,-420],radius:r};
const star=new T.Vector3(16,3,0), fresh=()=>makeSkylightGlobe(system,spec,star);
const args=b=>({id:target,systemId:system,route:'deep-approach:'+target,radius:r,body:b});
const scene=readFileSync(new URL('../../../src/explore/explore-scene.js',import.meta.url),'utf8');
test('actual staged destination dispatch does not read the departing system or cross-route',()=>{
  const start=scene.indexOf('if (isSkylight(spec.id,w.id)) {'),end=scene.indexOf('this.systemGroup.add(mesh);',start);
  assert(start>0&&end>start);
  const full=scene.slice(start,end);
  const dispatch=Function('spec','w','pStarPos','isSkylight','makeSkylightGlobe','attachExploreCelestialPhenomena','THREE','generic','let mesh;'+full.replace('this.#buildPhysicalPlanet(w, pStarPos)','generic(w,pStarPos)')+';return mesh;');
  for(const [departure,destination,id,want] of [['arrakis-dune',system,target,true],[system,'arrakis-dune',target,false],[system,system,'kep-gas-moon',false],[system,system,target,true]]){
    let n=0;const fallback={};const s={currentSystemId:departure,planetAtmoDisposables:[],planetAtmoUpdaters:[]};
    const hook=(_T,mesh,host,w,sun)=>{n++;assert.equal(w.id,target);assert.equal(host,mesh.userData.planetBody);assert.equal(sun,mesh.userData.sunDir);return{updaters:[()=>{}],disposables:[]}};
    const mesh=dispatch.call(s,{id:destination},{...spec,id},star,isSkylight,makeSkylightGlobe,hook,T,()=>fallback);
    assert.equal(mesh!==fallback,want);assert.equal(n,+want);assert.equal(s.planetAtmoUpdaters.length,+want);
  }
});
test('wrong identity and invalid radii reject before geometry construction',()=>{
 for(const [sys,w] of [['arrakis-dune',spec],[system,{...spec,id:'kep-gas-moon'}],[system,{...spec,radius:NaN}],[system,{...spec,pos:[0,NaN,1]}]])assert.equal(makeSkylightGlobe(sys,w,star),null);
});
test('low globe and immutable high-level reservoir are live, orbit-linked meshes without a survey',()=>{
 const root=fresh(),shell=root.userData.planetBody,pool=shell.children[0];assert.deepEqual(root.position.toArray(),spec.pos);
 assert.equal(shell.geometry.index.count,31680);assert.equal(pool.scale.x,levels[0]);assert.equal(root.children.length,1);
 assert.equal(shell.material.uniforms.sun.value,root.userData.sunDir);root.userData.sunDir.set(0,1,0);assert.equal(shell.material.uniforms.sun.value.y,1);
 assert.equal(pool.visible&&shell.visible,true);
});
test('the same visible lake floors and dry rock bridges persist on CPU mesh raycasts',()=>{
 const root=fresh(),shell=root.userData.planetBody,pool=shell.children[0];root.position.set(0,0,0);root.updateMatrixWorld(true);
 const fine=createNativeEffect(args(root)),[nearShell,nearPool]=root.children[1].children;
 root.updateMatrixWorld(true);
 const ray=new T.Raycaster(),sample=(mesh,dir)=>{ray.set(dir.clone().multiplyScalar(2*r),dir.clone().negate());const hit=ray.intersectObject(mesh,false)[0];assert(hit);return hit.point.length()/r;};
 let wet=0,dry=0,disagreement=0,maxCenter=0;const diffs=[];
 for(const [a,,,,off] of pits){
   const dir=at(a,spine(a)+off),h=sample(shell,dir),f=sample(nearShell,dir),p=sample(pool,dir),q=sample(nearPool,dir);
   diffs.push(Math.abs(h-f));if(h<p)wet++;if((h<p)!==(f<q))disagreement++;
 }
 for(const a of [.22,.24,.26,.28]){const dir=at(a,spine(a));assert(sample(shell,dir)>sample(pool,dir));assert(sample(nearShell,dir)>sample(nearPool,dir));dry++;}
 maxCenter=Math.max(...diffs);
 console.log(JSON.stringify({pitCenters:pits.length,wet,dryBridgeRays:dry,classificationDisagreements:disagreement,maxFloorDifferenceR:maxCenter}));
 assert.equal(disagreement,0);assert(wet>=8);assert(maxCenter<.08);fine.dispose();
});
test('held low-state cannot affect the persistent reservoir: leave, dispose high objects once, reopen default',()=>{
 const root=fresh(),low=root.userData.planetBody,defaultPool=low.children[0],sun=root.userData.sunDir;
 const api=createNativeEffect(args(root)),fine=root.children[1],high=fine.children[0],pool=fine.children[1],rocks=fine.children[2];
 const ds={shell:0,pool:0,rockInstances:0,low:0},listen=(o,k)=>o.addEventListener('dispose',()=>ds[k]++);
 listen(high.geometry,'shell');listen(pool.geometry,'pool');listen(rocks,'rockInstances');listen(low.geometry,'low');
 assert.equal(high.geometry.index.count,644724);assert.equal(low.visible,false);assert.equal(high.material.fragmentShader,low.material.fragmentShader);
 assert.equal(pool.material.fragmentShader,defaultPool.material.fragmentShader);assert.equal(high.material.uniforms.sun.value,sun);
 api.toggle();assert.equal(pool.scale.x,levels[1]);assert.equal(defaultPool.scale.x,levels[0]);api.dispose();api.dispose();
 assert.deepEqual(ds,{shell:1,pool:1,rockInstances:1,low:0});
 assert.deepEqual(root.children,[low]);assert(low.visible);assert.equal(root.userData.planetBody,low);
 const again=createNativeEffect(args(root));assert.equal(again.getReadout().reservoirRadiusR,levels[0]);assert.notEqual(root.children[1],fine);again.dispose();
});
test('both entry labels, pose gates, immutable table and scoped native route are wired on f91',()=>{
 assert(scene.includes("if (pose.skylightSurvey || pose.arrGasSurvey || pose.velaCap"));assert(scene.includes("snapDive = pose.skylightSurvey === true || pose.arrGasSurvey === true"));
 assert(scene.includes("drawHeldLavaFrame(this) || drawHeldPackFrame(this)"));
 assert(scene.includes('phenomenonTag: isSkylight(this.currentSystemId,w.id) ? skylightTag : isHomeportRing'));
 assert(scene.includes('phenomenonTag: isSkylight(this.currentSystemId,spec.id) ? skylightTag : isIronBasin'));
 const table=readFileSync(new URL('../../../src/explore/native-six-flight.js',import.meta.url),'utf8');
 assert(table.includes("['kep-lava',['kepler-oceanica',skylightSurvey,'熔管天窗 · 岸阶水位',null,{defaultOnEntry:true}]]"));
 assert(table.includes("['kep-gas-moon', ['kepler-oceanica', oceanica"));
});
