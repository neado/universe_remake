import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFutureBaseInterior } from '../src/scene/future-habitat.js';

const root = createFutureBaseInterior(() => 0, 0, 0);
const names = [];
let meshes = 0, lights = 0;
root.traverse((object) => {
  if (object.name) names.push(object.name);
  if (object.isMesh) meshes += 1;
  if (object.isLight) lights += 1;
});
const decor = root.userData.decor;
assert.ok(decor && decor.viewNames.length === 4, 'interior exposes four curated view presets');
assert.equal(decor.setView('mural'), 'mural');
assert.equal(decor.cycleView(), 'garden');
for (const name of ['Lounge armchair seat', 'Ceramic indoor plant pot', 'Crab-class nebula mural frame', 'Orbit sculpture']) {
  assert.ok(names.includes(name), `missing ${name}`);
}
assert.ok(names.filter((name) => name.startsWith('Nebula mural')).length === 3, 'nebula triptych is incomplete');
assert.ok(meshes > 170, `interior detail budget is too small: ${meshes}`);
assert.ok(lights >= 4, `interior practical lights are missing: ${lights}`);
root.traverse((object) => {
  object.geometry?.dispose?.();
  for (const material of (Array.isArray(object.material) ? object.material : [object.material])) material?.dispose?.();
});
console.log(JSON.stringify({ status: 'PASS', meshes, lights, muralPanels: names.filter((name) => name.startsWith('Nebula mural')).length, viewPresets: decor.viewNames }));
