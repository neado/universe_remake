import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { KACHINA, WUNDA } from '../src/scene/ariel-umbriel-natural-stage.js';

const scene = AtlasScene.prototype;
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const uranus = SOLAR_BODIES.find(b => b.id === 'uranus');
const enter = (target, patch) => scene.createOrbitStage.call({ state: { seed: 'ATLAS-7', ...patch }, camera }, target, 0, 0);
const terrain = stage => stage.primary.userData.uranianTerrain;
const parent = enter({ id: uranus.id, body: uranus, systemId: 'sol' });
const report = [];
assert.deepEqual([KACHINA.span, KACHINA.radius, WUNDA.span, WUNDA.radius], [622, 578.9, 131, 584.7]);
for (const [id, feature] of [['ariel', KACHINA], ['umbriel', WUNDA]]) {
  const moon = uranus.moons.find(m => m.id === id);
  const target = { body: moon, id, isMoon: true, systemId: 'sol', parentId: uranus.id };
  const stage = enter(target);
  const globe = stage.primary;
  assert.equal(terrain(stage), id);
  assert(stage.group.getObjectByName('grand-orbit-parent:uranus'));
  assert.equal(globe.children.length, 0, 'no generic atmosphere or secondary geometry');
  assert.equal(globe.geometry.index.count / 3, 10384);
  assert.equal(globe.geometry.parameters.radius, stage.scale.radius);
  assert(!globe.material.transparent && globe.material.depthWrite);
  assert.deepEqual(Object.keys(globe.material.uniforms), ['uLight', 'uIceMode']);
  assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));

  stage.group.updateMatrixWorld(true);
  function project(direction, pitch) {
    camera.rotation.x = pitch;
    camera.updateMatrixWorld();
    assert(Math.abs(direction.length()-1) < 1e-6);
    const point = globe.localToWorld(direction.clone().multiplyScalar(stage.scale.radius));
    const normal = point.clone().sub(globe.position).normalize();
    assert(normal.dot(stage.sunDir) > 0 && normal.dot(point) < 0, 'lit near side');
    const ndc = point.project(camera).toArray();
    assert(ndc.every(c => Math.abs(c) <= 1), 'inside view');
    return ndc.slice(0, 2).map(x => +x.toFixed(3));
  }
  const axis = new THREE.Vector3(...feature.axis);
  const arrival = project(axis, -.06);
  const downward = project(axis, -.70);
  if (id === 'umbriel') {
    const tangent = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(.8, 0, 1)).normalize();
    for (let i=0; i<16; i++) {
      const around = tangent.clone().applyAxisAngle(axis, i*Math.PI/8);
      project(axis.clone().applyAxisAngle(around, WUNDA.span/(2*WUNDA.radius)), -.06);
    }
  }
  // Neither the terrain nor the atmosphere may come from the procedurally
  // selected ground biome. These seeds switch that biome to vacuum.
  const otherSeed = enter(target, { seed: id === 'ariel' ? 'I-3' : 'I-8' });
  assert.equal(terrain(otherSeed), id);
  assert.equal(otherSeed.primary.children.length, 0);
  assert.equal(otherSeed.primary.material.fragmentShader, globe.material.fragmentShader);
  otherSeed.dispose();

  const start = globe.rotation.y;
  stage.update(1, .033, camera.position, true);
  assert.notEqual(globe.rotation.y, start);
  let disposed = 0;
  for (const part of [globe.geometry, globe.material]) part.addEventListener('dispose', () => disposed++);
  stage.dispose();
  assert.equal(disposed, 2);

  for (const candidate of [moon, { ...target, body: { ...moon } }]) {
    const native = enter(candidate);
    assert.equal(terrain(native), id);
    native.dispose();
  }
  const invalid = [
    ...[{ id: 'miranda' }, { isMoon: false }, { parentId: 'saturn' }, { isStar: true },
      { procedural: true }, { systemId: 'other' }].map(change => [{ ...target, ...change }]),
    ...[{ phase: 0 }, { color: 0 }, { parentId: 'neptune' }, { isMoon: false }, { procedural: true }]
      .map(change => [{ ...target, body: { ...moon, ...change } }]),
    [{ body: { ...moon }, isMoon: true }], [target, { procedural: true }], [target, { scaleId: 7 }],
    [target, { systemSpec: { id: 'sol', planets: [{ ...uranus }] } }],
  ];
  for (const [raw, state] of invalid) {
    const other = enter(raw, state);
    assert.equal(terrain(other), undefined);
    other.dispose();
  }
  const companion = parent.group.getObjectByName('grand-orbit-companion-moon:'+id);
  assert(companion && !companion.userData.uranianTerrain);
  const approach = scene.createApproachGlobe.call({ state: {} }, { ...target, visualBody: moon });
  assert(!approach.userData.uranianTerrain);
  approach.traverse(part => { part.geometry?.dispose(); part.material?.dispose(); });

  // A namesake may not consume the real moon's already-prepared stage.
  const preview = {
    state: { seed: 'ATLAS-7' }, view: 'solar', camera, envTargetCache: new Map(),
    createOrbitStage: scene.createOrbitStage,
    renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
    discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
  };
  scene.prepareOrbitPreview.call(preview, target);
  const warm = preview.orbitPreview.stage;
  assert.equal(terrain(warm), id);
  preview.state.procedural = true;
  const fresh = scene.takeOrbitStage.call(preview, target, 0, 0);
  assert.notEqual(warm, fresh);
  assert.equal(terrain(fresh), undefined);
  fresh.dispose();
  report.push({ id, arrival, downward, disposed, rejected: invalid.length });
}
parent.dispose();
console.log(JSON.stringify({ status: 'PASS', report }));
