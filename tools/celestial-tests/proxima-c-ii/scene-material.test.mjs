import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {createGrandOrbitStage} from '../../../src/scene/grand-orbit.js';
import {coordinatorMoon} from '../../../src/celestial-observers/_coordinator73/identity.js';
import {createNotusGlobe} from '../../../src/celestial-observers/proxima-c-ii/globe.mjs';
import fragment from '../../../src/celestial-observers/proxima-c-ii/shader.mjs';
import {NOTUS_TERRAIN} from '../../../src/celestial-observers/proxima-c-ii/terrain.mjs';

test('flight and observer share one matte height map and keep parent geometry',()=>{
  const system=getStarSystemPreset('alpha-centauri');
  const parent=system.planets.find(x=>x.id==='proxima-c'), moon=parent.moons.find(x=>x.id==='proxima-c-ii');
  const match=coordinatorMoon(system,{id:moon.id,body:moon,parentId:parent.id,systemId:system.id,isMoon:true});
  assert.equal(match?.id,moon.id);
  assert.notEqual(coordinatorMoon(system,{id:'proxima-c-i',body:moon,parentId:parent.id,systemId:system.id,isMoon:true})?.id,moon.id);
  const stage=createGrandOrbitStage({body:moon,isMoon:true,parentBody:parent,airless:true,
    createSatelliteMesh:(_,r)=>createNotusGlobe(THREE,r),
    createPlanetMesh:(_,r)=>new THREE.Mesh(new THREE.SphereGeometry(r),new THREE.MeshBasicMaterial())});
  assert.equal(stage.primary.userData.notusBandedTerrain,true);
  assert.equal(stage.primary.name,'grand-orbit-primary:proxima-c-ii');
  assert.equal(stage.primary.material.uniforms.uLight.value.distanceTo(stage.sunDir),0);
  assert.equal(stage.primary.geometry.parameters.radius,stage.scale.radius);
  assert.ok(stage.group.getObjectByName('grand-orbit-parent:proxima-c'));
  assert.ok(!stage.primary.getObjectByName('grand-orbit-atmosphere'));
  assert.ok(stage.primary.material.fragmentShader.includes(NOTUS_TERRAIN));
  assert.ok(fragment.includes(NOTUS_TERRAIN));
  assert.match(fragment,/uMode==4\.\s*&&\s*nearRing/);
  let disposed=0;stage.primary.material.addEventListener('dispose',()=>disposed++);
  stage.dispose();assert.equal(disposed,1);
});

test('offline observer embedded CSS mirrors authored bytes',async()=>{
  const p='../../../src/celestial-observers/proxima-c-ii/';
  const css=await readFile(new URL(p+'observer.css',import.meta.url));
  const entry=await readFile(new URL(p+'observer.atlas.mjs',import.meta.url),'utf8');
  const payload=entry.match(/data:text\/css;base64,([^"]+)"/)[1];
  assert.deepEqual(Buffer.from(payload,'base64'),css);
});
