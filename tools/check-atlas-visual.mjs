import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { terrainHeight, seededGalaxy } from '../src/world-data.js';
import { buildGalaxyLayout } from '../src/galaxy-layout.js';
import { createGalacticDust } from '../src/scene/galactic-dust.js';

// Geometry and motion invariants only. Use the built page for WebGL and interaction checks.
const seed = 'ATLAS-7';
const earth = (x, z) => terrainHeight(x, z, seed + ':earth');
assert.equal(earth(0, 0), -1.5);
let maxRise = 0;
for (let degree = 0; degree < 360; degree += 5) {
  const angle = THREE.MathUtils.degToRad(degree);
  for (let r = 0; r <= 20; r++) {
    const y = earth(r * Math.cos(angle), r * Math.sin(angle));
    assert.ok(Number.isFinite(y));
    if (r <= 5) assert.equal(y, -1.5);
    maxRise = Math.max(maxRise, y - earth(0, 0));
  }
}
assert.ok(maxRise < 3, 'Earth starting area is enclosed by a steep slope');
const layout = buildGalaxyLayout(seededGalaxy(seed, 6200), seed);
const dust = createGalacticDust(layout, ({ x, y, z }) => ({ x: x * 113, y: y * 72, z: z * 113 }), seed);
assert.ok(dust.children.length > 0);
for (const mesh of dust.children) {
  assert.ok(mesh.geometry.index.count > 0);
  for (const attribute of Object.values(mesh.geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite));
}
dust.userData.update(0, 'high');
assert.equal(dust.visible, false);
dust.userData.update(1, 'low');
assert.equal(dust.children.filter(m => m.visible).length, layout.arms.length);
dust.userData.update(1, 'balanced');
assert.ok(dust.visible && dust.children.every(m => m.visible));

const anchor = new THREE.Vector3(14, 0, 15);
const galaxyStructure = new THREE.Group();
galaxyStructure.rotation.x = -.16;
const scene = Object.assign(Object.create(AtlasScene.prototype), {
  view: 'galaxy', scale: 5, frameReady: true, camera: new THREE.PerspectiveCamera(),
  aim: new THREE.Vector3(), target: new THREE.Vector3(), goal: new THREE.Vector3(4, 2, 3),
  data: { galaxyStructure, solarOrbitSystem: { currentSunPos: anchor }, galaxyIndexById: new Map() },
  diagnostics: { renderCount: 0, galaxyRenderCount: 0 }, renderer: { render() {} },
});
scene.camera.position.set(8, 12, 55);
const destination = { view: 'solar', selectedSystemId: 'sol', observation: { zoom: 1 } };
const previousWindow = globalThis.window;
try {
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  assert.equal(scene.deferSystemEntry({ ...destination, userReducedMotion: true }), false);
  assert.equal(scene.deferSystemEntry({ ...destination, selectedSystemId: 'unknown' }), false);
  assert.ok(scene.deferSystemEntry(destination));
  assert.ok(scene.transfer.anchor.distanceTo(anchor) > 1, 'anchor needs the galaxy transform');
  assert.equal(scene.deferSystemEntry({ ...destination, interactionActive: true }), false);
  assert.equal(scene.transfer, null);
  assert.ok(scene.deferSystemEntry(destination));
  assert.equal(scene.deferSystemEntry({ ...destination, observation: { zoom: 2 } }), false);
  assert.ok(scene.deferSystemEntry(destination));
  for (let i = 0; i < 5 && scene.transfer.progress < 1; i++) {
    const previous = scene.camera.position.distanceTo(scene.transfer.anchor);
    scene.transfer.last -= 400;
    scene.advanceTransfer();
    assert.ok(scene.camera.position.distanceTo(scene.transfer.anchor) < previous);
  }
  assert.equal(scene.deferSystemEntry(destination), false);
  assert.equal(scene.transfer.phase, 'arrive');
  scene.view = 'solar';
  for (let i = 0; i < 5 && scene.transfer; i++) {
    scene.transfer.last = performance.now() - 400;
    scene.advanceTransfer();
  }
  assert.equal(scene.transfer, null);
  assert.ok(scene.camera.position.equals(scene.goal));
  assert.deepEqual(anchor.toArray(), [14, 0, 15]);
  for (const [scale, key, id] of [[6, 'sol', 'sol'], [10, 'local-bubble', 'sol'], [6, 'sirius', 'sirius']]) {
    const item = new THREE.Object3D();
    item.userData.hit = { id: key };
    item.position.copy(anchor);
    scene.scale = scale;
    scene.picks = [item];
    assert.ok(scene.systemAnchor(id).equals(anchor));
  }
} finally {
  if (previousWindow === undefined) delete globalThis.window;
  else globalThis.window = previousWindow;
}

// At the initial readable-orbit phase a tall viewport places Venus in front
// of Earth. A closer desktop camera sits between them and needs no adjustment.
const active = { body: { radius: 1.78 }, object: new THREE.Object3D() };
const near = { body: { radius: 1.65 }, object: new THREE.Object3D() };
const defaultPitch = .24;
near.object.position.set(0, Math.sin(defaultPitch) * 18, Math.cos(defaultPitch) * 18);
scene.offset = new THREE.Vector3();
const mobilePitch = scene.clearFocusPitch(active, [active, near], 30, 0, defaultPitch);
assert.ok(18 * Math.sin(mobilePitch - defaultPitch) > 1.65 * 1.1 + 1.78 * 1.1 * (1 - 18 / 30));
assert.equal(scene.clearFocusPitch(active, [active, near], 13, 0, defaultPitch), defaultPitch);
assert.equal(scene.clearFocusPitch(active, [active, near], 30, Math.PI, defaultPitch), defaultPitch);
console.log(JSON.stringify({ mobilePitch, status: 'PASS', maxRise, dust: dust.userData.stats, departureFrames: scene.diagnostics.galaxyRenderCount }));
