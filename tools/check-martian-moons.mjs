import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { martianLandmarks } from '../src/scene/martian-moons.js';
import { applyIrregularMoonGeometry } from '../src/scene/satellite-phenomena.js';

const mars = SOLAR_BODIES.find(body => body.id === 'mars');
const camera = new THREE.PerspectiveCamera(74, 1.6, .22, 28000);
camera.rotation.x = -.06;
camera.updateMatrixWorld();
const open = raw => AtlasScene.prototype.createOrbitStage.call(
  { state: { seed: 'ATLAS-7' }, camera }, raw, 0, 0);

// Independent separations from IAU centre latitudes and west longitudes.
// The local models are rotated for presentation, not registered global maps.
function separation(latA, latB, deltaLon) {
  const [a, b, d] = [latA, latB, deltaLon].map(THREE.MathUtils.degToRad);
  return Math.acos(Math.sin(a)*Math.sin(b) + Math.cos(a)*Math.cos(b)*Math.cos(d));
}

function checkLandmark(stage, direction, name) {
  const globe = stage.primary;
  const r = new THREE.Raycaster(
    globe.localToWorld(direction.clone().multiplyScalar(stage.scale.radius * 3)),
    direction.clone().negate().applyQuaternion(globe.quaternion));
  const hit = r.intersectObject(globe, false)[0];
  const ndc = hit.point.clone().project(camera);
  assert(ndc.toArray().every(v => Math.abs(v) <= 1), name + ' outside arrival frame');
  r.setFromCamera(ndc, camera);
  const first = r.intersectObject(globe, false)[0];
  assert(first.point.distanceTo(hit.point) < .001, name + ' behind local horizon');
  assert(hit.normal.clone().applyQuaternion(globe.quaternion).dot(stage.sunDir) > 0, name + ' not sunlit');
}

for (const body of mars.moons) {
  const id = body.id;
  const raw = { body, id, systemId: 'sol', parentId: 'mars', isMoon: true };
  const stage = open(raw);
  const globe = stage.primary;
  const reference = new THREE.SphereGeometry(stage.scale.radius, 88, 60);
  let disposed = 0;
  for (const resource of [globe.geometry, globe.material]) {
    resource.addEventListener('dispose', () => disposed++);
  }
  try {
    stage.group.updateMatrixWorld(true);
    assert.equal(globe.userData.martianRelief, id);
    assert.equal(globe.geometry.index.count / 3, 10384);
    assert.equal(globe.children.length, 0);
    assert(stage.group.getObjectByName('grand-orbit-parent:mars'));
    assert(globe.material.uniforms.uLight.value.equals(stage.sunDir));
    assert.equal(globe.material.uniforms.uIceMode.value, 0);
    assert.match(globe.material.fragmentShader, /iceObservation\(gl_FragColor.rgb/);
    applyIrregularMoonGeometry(reference, id, stage.scale.radius);
    for (const key of ['position', 'normal']) {
      const actual = globe.geometry.attributes[key].array;
      assert(actual.every((v, i) => v === reference.attributes[key].array[i]), id + ' altered ' + key);
    }
    const data = martianLandmarks[id];
    const [a, b, expected] = id === 'phobos'
      ? ['stickney', 'limtoc', separation(1, -11, 5)]
      : ['voltaire', 'swift', separation(22, 12.5, 5.3)];
    const vec = key => new THREE.Vector3(...data[key]);
    assert(Math.abs(vec(a).angleTo(vec(b)) - expected) < 1e-6, id + ' centre separation');
    for (const key of [a, b]) {
      assert(globe.material.fragmentShader.includes(data[key].join(',')), key + ' missing from shader');
      checkLandmark(stage, vec(key).multiply(vec('axes')).normalize(), key);
    }
  } finally {
    reference.dispose();
    stage.dispose();
  }
  assert.equal(disposed, 2);
  for (const [overrides, active] of [
    [{ body: { ...body } }, true], [{ procedural: true }, false], [{ systemId: 'other' }, false],
    [{ parentId: 'earth' }, false], [{ body: { ...body, color: 0 } }, false],
  ]) {
    const alt = open({ ...raw, ...overrides });
    try { assert.equal(alt.primary.userData.martianRelief, active ? id : undefined); }
    finally { alt.dispose(); }
  }
  const approach = AtlasScene.prototype.createApproachGlobe.call(
    { state: { selectedPlanet: 'mars', selectedMoon: id }, camera }, { ...raw, visualBody: body });
  try { assert.equal(approach.userData.martianRelief, undefined); }
  finally { approach.geometry.dispose(); approach.material.dispose(); }
}
console.log('PASS: Phobos & Deimos direct orbit, landmark separation/visibility, mesh, scope and disposal.');
