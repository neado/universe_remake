// Run the overview click and the orbit/dive sections of ExploreScene without WebGL.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { STAR_SYSTEMS, createCygnusBridgeCurve } from './explore-scene.js';

const source = readFileSync(new URL('./explore-scene.js', import.meta.url), 'utf8');
function section(start, stop) {
  const from = source.indexOf(start);
  const to = source.indexOf(stop, from + start.length);
  assert.ok(from >= 0 && to > from, start);
  return source.slice(from, to);
}
const methods = ['focusWonder', 'setImpulse', 'setTimeScale', '#getNextCruiseRig', '#getSystemViewPreset', '#syncSystemScaleVisuals']
  .map(name => section('  ' + name + '(', '\n  }') + '\n  }');
const Scene = new Function('THREE', `return class {
  ${methods.join('\n')}
  setCameraMode(mode) { this.cameraMode = mode; }
  seed(spec, starPos) {
    const { yaw, pitch, dist } = this.#getSystemViewPreset(spec.id);
    this.camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist).add(starPos);
    ${section('    this.orbitGuideGroup = new THREE.Group();', '    const meteorGeo = ')}
  }
  frame(rawDt) {
    const dt = Math.min(rawDt, .05), isMacroView = false;
    let desiredCamPos, desiredLook, snapDive;
    ${section('    if (this.systemGroup.visible && this.orbitBodies.length > 0', '\n    }')}
    }
    ${section("if (this.diveState?.active && this.warpState === 'idle') {", '\n    }')}
    }
    if (snapDive) {
      this.camera.position.copy(desiredCamPos);
      this._camLookTarget.copy(desiredLook);
    }
  }
}`)(THREE);

const system = STAR_SYSTEMS.find(s => s.id === 'cygnus-binary');
const star = new THREE.Vector3(...system.starPos);
const { bluePos, redPos } = createCygnusBridgeCurve(star);
const ids = ['bin-lava', 'bin-moon', 'bin-toxic', 'bin-desert', 'bin-icegiant', 'bin-comet'];
function makeScene(rig) {
  const scene = Object.assign(new Scene(), {
    currentSystemId: system.id, warpState: 'idle', cameraMode: 'system', cruiseRigIndex: rig,
    sysIntro: {}, undockState: {}, systemGroup: new THREE.Group(), baseFov: 40,
    camera: new THREE.PerspectiveCamera(46, 1.6, .35, 55000), _camLookTarget: star.clone(),
    shipPos: new THREE.Vector3(), shipGroup: new THREE.Group(),
    wonderMeshes: system.wonders.map(spec => {
      const mesh = new THREE.Group();
      mesh.position.set(...spec.pos);
      return { spec, mesh };
    }),
  });
  scene.seed(system, star);
  return scene;
}

// [orbital age in seconds, speed, initial rig, pause halfway]. The last
// four phases put the moon's approach near the path of its moving parent.
const passes = [
  [0, 0, 0], [0, 1, 0], [0, 10, 2], [0, 50, 0], [0, 1, 0, true],
  [12, 10, 3], [15, 1, 1], [34, 50, 1], [60, 10, 1],
];
for (const id of ids) for (const [age, speed, rig, pause] of passes) {
  const scene = makeScene(rig);
  scene.setTimeScale(speed);
  for (const ob of scene.orbitBodies) ob.M = ob.omega * age;
  scene.frame(0);
  const center = scene.wonderMeshes.find(w => w.spec.id === id).mesh.position;
  const eye = scene.camera.position.clone();
  assert.ok(scene.focusWonder(id));
  const dive = scene.diveState;
  const initial = scene.shipPos.clone();
  const offsets = [dive.endShipPos, dive.endCamPos, dive.endLook].map(v => v.clone().sub(center));
  for (let f = 0; f < 43; f++) {
    if (pause) scene.setTimeScale(f >= 8 && f < 20 ? 0 : speed);
    scene.frame(1 / 30);
    if (!f) assert.ok(scene.shipPos.distanceTo(initial) < .1, 'no first-frame jump');
    for (const point of [scene.shipPos, scene.camera.position]) {
      assert.ok(point.distanceTo(bluePos) > 268 && point.distanceTo(redPos) > 142);
      for (const { mesh, spec } of scene.wonderMeshes) {
        if (spec.radius) assert.ok(point.distanceTo(mesh.position) > spec.radius, id + ' hit ' + spec.id);
      }
    }
  }
  assert.ok(dive.startShipPos.equals(initial) && dive.startCamPos.equals(eye));
  assert.equal(scene.cameraMode, 'cruise');
  assert.equal(scene.lockedWonderId, id);
  [scene.shipPos, scene.camera.position, scene._camLookTarget].forEach((v, i) =>
    assert.ok(v.clone().sub(center).distanceTo(offsets[i]) < 1e-7, id + ' lost framing'));
}
for (const { id } of system.wonders) {
  const scene = makeScene(0);
  assert.ok(scene.focusWonder(id));
  assert.equal(Boolean(scene.diveState.followBody), ids.includes(id), id);
}
console.log('PASS: Cygnus moving overview targets, paired-body clearance and handoff framing');
