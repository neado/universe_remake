import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { URSULA, HAMLET } from '../src/scene/titania-oberon-natural-stage.js';

const scene = AtlasScene.prototype;
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
const targets = buildIntraSystemWarpTargets(null, SOLAR_BODIES);
const uranus = SOLAR_BODIES.find(p => p.id === 'uranus');
const open = (raw, state) => scene.createOrbitStage.call({ camera, state: { seed: 'ATLAS-7', scaleId: 9, ...state } }, raw, 0, 0);
const terrain = stage => stage.primary.userData.outerUranianTerrain;
const programs = new Set();

function checkView(stage, feature) {
  const flight = {
    camera, time: 0, angles: new THREE.Euler(), state: { player: { pitch: -.06, yaw: 0 } },
    data: { grandOrbit: stage, ship: new THREE.Object3D(), cabin: new THREE.Object3D(),
      stars: new THREE.Object3D(), originX: 0, originZ: 0 },
    direction: new THREE.Vector3(), offset: new THREE.Vector3(), goal: new THREE.Vector3(),
    target: new THREE.Vector3(), _orbitShipPos: new THREE.Vector3(),
    setFov(fov) { camera.fov = fov; camera.updateProjectionMatrix(); },
  };
  for (const mode of ['first', 'third']) for (const aspect of [1.6, 390/844]) {
    flight.state.player.camera = mode;
    camera.aspect = aspect;
    scene.updateOrbit.call(flight, 0);
    camera.position.copy(flight.goal);
    camera.lookAt(flight.target);
    camera.updateMatrixWorld();
    stage.group.updateMatrixWorld(true);
    const point = stage.primary.localToWorld(new THREE.Vector3(...feature.axis).normalize().multiplyScalar(stage.scale.radius));
    const normal = point.clone().sub(stage.primary.position).normalize();
    assert(normal.dot(stage.sunDir) > .45 && normal.dot(camera.position.clone().sub(point)) > 0);
    const screen = point.project(camera);
    assert(Math.abs(screen.x) < .75 && Math.abs(screen.y) < .85 && Math.abs(screen.z) < 1);
  }
  camera.aspect = 1.6;
  camera.updateProjectionMatrix();
}

for (const [id, feature, seed] of [['titania', URSULA, 'I-2'], ['oberon', HAMLET, 'I-3']]) {
  const target = targets.find(t => t.id === id);
  const moon = uranus.moons.find(m => m.id === id);
  assert.equal(target.body, moon);
  const stage = open(target);
  const { primary } = stage;
  assert.equal(terrain(stage), id);
  assert.equal(primary.children.length, 0, 'no biome-dependent atmosphere');
  assert(primary.isMesh && !primary.material.transparent && primary.material.depthWrite);
  assert.equal(primary.geometry.parameters.radius, stage.scale.radius);
  assert.equal(primary.geometry.index.count/3, 10384);
  assert(primary.material.uniforms.uLight.value.equals(stage.sunDir));
  assert(stage.group.getObjectByName('grand-orbit-parent:uranus'));
  const source = primary.material.fragmentShader;
  assert(source.includes((2*Math.sin(feature.diameter/(4*feature.radius))).toFixed(8)));
  programs.add(source);
  checkView(stage, feature);
  const spin = primary.rotation.y;
  stage.update(1, .033, camera.position, true);
  assert.notEqual(primary.rotation.y, spin);
  let disposed = 0;
  for (const obj of [primary.material, primary.geometry]) obj.addEventListener('dispose', () => disposed++);
  stage.dispose();
  assert.equal(disposed, 2);

  for (const [raw, state] of [
    [moon], [target, { seed }], [{ ...target, body: { ...moon } }],
    [{ ...moon, parentId: 'uranus', isMoon: true }, { selectedMoon: id, selectedPlanet: 'uranus' }],
  ]) {
    const direct = open(raw, state);
    assert.equal(terrain(direct), id);
    assert.equal(direct.primary.material.fragmentShader, source);
    assert.equal(direct.primary.children.length, 0);
    direct.dispose();
  }
  for (const [raw, state] of [
    ...[{ id: 'ariel' }, { parentId: 'saturn' }, { systemId: 'other' }, { isMoon: false }, { isStar: true },
        { procedural: true }].map(change => [{ ...target, ...change }]),
    ...[{ color: 0 }, { phase: 0 }, { radius: .4 }, { name: 'Copy' }, { isMoon: false }, { procedural: true },
        { parentId: 'neptune' }].map(change => [{ ...target, body: { ...moon, ...change } }]),
    [{ body: { ...moon }, isMoon: true }], [target, { scaleId: 7 }], [target, { procedural: true }],
    [target, { systemSpec: { id: 'sol', planets: [{ ...uranus }] } }],
  ]) {
    const other = open(raw, state);
    assert.equal(terrain(other), undefined);
    other.dispose();
  }
  const approach = scene.createApproachGlobe.call({ state: {} }, { ...target, visualBody: moon });
  assert.equal(approach.material.uniforms.uKind.value, 4);
  approach.geometry.dispose();
  approach.material.dispose();

  // A procedural namesake must not inherit a warmed real moon, or vice versa.
  const runtime = {
    state: { seed: 'ATLAS-7' }, camera, view: 'solar', envTargetCache: new Map(),
    createOrbitStage: scene.createOrbitStage,
    renderer: { extensions: { has: () => true }, getRenderTarget: () => null, setRenderTarget() {}, compile: () => [] },
    discardOrbitPreview() { this.orbitPreview?.stage.dispose(); this.orbitPreview = null; },
  };
  for (const procedural of [false, true]) {
    runtime.state.procedural = procedural;
    scene.prepareOrbitPreview.call(runtime, target);
    const prepared = runtime.orbitPreview.stage;
    assert.equal(terrain(prepared), procedural ? undefined : id);
    runtime.state.procedural = !procedural;
    const next = scene.takeOrbitStage.call(runtime, target, 0, 0);
    assert.notEqual(next, prepared);
    assert.equal(terrain(next), procedural ? id : undefined);
    next.dispose();
  }
}
assert.equal(programs.size, 2, 'different terrains, not differently tinted copies');
console.log('PASS: Titania and Oberon, Sol provenance, projected landmarks, stage isolation and disposal');
