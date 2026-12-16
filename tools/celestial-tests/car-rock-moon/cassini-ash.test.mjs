import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,PARENT,ROUTE,exact,pose,track,SOURCES} from '../../../src/celestial-observers/car-rock-moon/model.js';
import {buildCassiniAsh} from '../../../src/celestial-observers/car-rock-moon/globe.js';
import {sampleSurface} from '../../../src/celestial-observers/car-rock-moon/terrain.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const spec=sys.wonders.find(s=>s.id===ID),p=sys.wonders.find(s=>s.id===PARENT);
const center=new THREE.Vector3(...spec.pos),parent=new THREE.Vector3(...p.pos),s=new THREE.Vector3(...sys.starPos);
const direction=s.clone().sub(center),pm=parent.clone().sub(center);
test('exact authored natural moon, not a real catalog body or a sibling',()=>{
 assert.equal(ROUTE,'deep-approach:car-rock-moon');assert.ok(exact(SYSTEM,spec));assert.equal(SOURCES.length,3);
 for(const o of [{parentId:null},{parentId:'imp-gas'},{planetType:'ice'},{id:'car-ice-moon'},{color:1},{procedural:true},{isStation:true}])
  assert.equal(exact(SYSTEM,{...spec,...o}),false);
 assert.equal(exact('imperial-core',spec),false);
});
test('camera follows the real moving moon, safely frames the real parent and walks a continuous path',()=>{
 const ctx={THREE,systemId:SYSTEM,aspect:1.5,starPos:sys.starPos,wonders:[{...spec,mesh:{position:center}},{...p,mesh:{position:parent}}]};
 let last=null,dist=0;
 for(let i=0;i<=240;i++){
  const raw=i/240,M=sampleBodyShowcase(spec,raw,ctx);
  assert.equal(M.cassiniAsh,true);
  assert.ok(M.camWorld.distanceTo(center)>spec.radius*2.25);
  assert.ok(M.shipWorld.distanceTo(center)>spec.radius*1.56);
  assert.ok(M.shipWorld.distanceTo(parent)>p.radius*2.44);
  if(last){let step=M.camWorld.distanceTo(last.camWorld);assert.ok(step<3);dist+=step;}
  last=M;
 }
 assert.ok(dist>48);assert.deepEqual(track(NaN),track(0));
 const pair=pose(THREE,center,direction,pm,spec.radius,.14,1.5);
 const motherSight=parent.clone().sub(pair.camWorld).normalize(),moonSight=center.clone().sub(pair.camWorld).normalize();
 assert.ok(motherSight.angleTo(pair.fwdWorld)<.33 && moonSight.angleTo(pair.fwdWorld)<.28);
 assert.ok(motherSight.angleTo(moonSight)>.27);
});
test('distinct local true geometry, registered material, and a fixed 12-degree lamp comparison',()=>{
 const {body,group}=buildCassiniAsh(THREE,spec,s),optics=group.userData.cassiniAsh;
 const a=body.geometry.attributes;
 assert.ok(a.position.count>16000 && group.children.length===1);
 assert.ok(a.bowl.array.some(x=>x>.08));
 assert.ok(a.position.array.some((x,i)=>Math.abs(x-a.bulkPos.array[i])>.15));
 assert.equal(sampleSurface(0,0,1).bulk.length,3);
 const u=body.material.uniforms;
 assert.ok(optics.setMode('low'));assert.equal(u.uRelief.value,1);
 const lamp=u.uLamp.value.clone();
 assert.ok(Math.abs(Math.asin(lamp.z)*180/Math.PI-12)<.03);
 assert.ok(optics.setMode('smooth'));assert.equal(u.uRelief.value,0);assert.ok(lamp.equals(u.uLamp.value));
 assert.ok(optics.setMode('natural'));assert.equal(u.uRelief.value,1);assert.deepEqual(u.uLamp.value.toArray(),[0,0,1]);
 assert.equal(optics.setMode('invalid'),false);body.geometry.dispose();body.material.dispose();
});
