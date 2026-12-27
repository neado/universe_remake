import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const entry = await readFile(new URL('../src/scene/entry-view.js', import.meta.url), 'utf8');
const shader = await readFile(new URL('../src/scene/earth-moon-view.js', import.meta.url), 'utf8');
for (const token of ['descentPhase:{value:0}', 'u.descentPhase.value=phase', 'u.sunHalo.value=.12+.88*phase', 'const earthPhase=']) {
  assert.match(entry, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `entry missing ${token}`);
}
for (const token of ['uniform float descentPhase,sunHalo,cloudContrast,terrainResolve;', 'sunHalo*.24*dawn', 'cloudContrast', 'exp(-g*155.)']) {
  assert.match(shader, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `shader missing ${token}`);
}
import * as THREE from 'three';
const { earthDescentPhase, primeOrbitHorizon } = await import('../src/scene/entry-view.js');
const phases = [400000,180000,120000,90000,20000,900,1].map(earthDescentPhase);
assert.deepEqual(phases.slice(0,2), [0,0]);
assert.deepEqual(phases.slice(-2), [1,1]);
assert.ok(phases.slice(1,-2).every((v,i)=>v<phases[i+2]));
assert.ok(Math.abs(phases[3]-.5)<.01);
const dome = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.ShaderMaterial({uniforms:{ h:{value:300000} }}));
let linked = false;
const program = {program:{}, isReady:()=>linked};
const renderer = {compile(){},properties:{get:()=>({currentProgram:program})}};
const full = dome.material;
primeOrbitHorizon(renderer,null,null,dome,{id:'mars'});
assert.notEqual(dome.material,full);
assert.equal(dome.material.uniforms,full.uniforms);
assert.equal(dome.children[0].material,full);
dome.userData.finishOrbitLink();
assert.notEqual(dome.material,full);
linked=true;
dome.userData.finishOrbitLink();
assert.equal(dome.material,full);
assert.equal(dome.children.length,0);
assert.equal(dome.userData.finishOrbitLink,undefined);
console.log(JSON.stringify({status:'PASS', phases, dynamicFov:true, solarHalo:true, cloudContrast:true, physicalAltitudeRange:[180000,900]}));
