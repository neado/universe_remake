import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SHOWCASE_WORLDS } from '../src/gallery/solar-worlds.js';
import { SATURN_EQUATORIAL_RADIUS_KM as R, SATURN_MAIN_BANDS_KM, SATURN_MAIN_GAPS_KM,
  saturnMainRingsGLSL, saturnOpticalDepth } from '../src/scene/saturn-main-rings.js';

// Source/geometry probe. The GPU capture is checked separately in the gallery.
const radius = 2.8;
const exhibit = await SHOWCASE_WORLDS.find(w => w.id === 'sol-saturn').load(THREE, radius);
const { group } = exhibit;
const disk = group.getObjectByName('SaturnRingDisk');
const ice = group.getObjectByName('SaturnRingParticlesLOD');
const body = disk.parent.parent.children.find(o => o.material?.uniforms?.uWeatherTime);
const { vertexShader, fragmentShader, uniforms } = body.material;
const diskUniforms = disk.material.uniforms;
assert.equal(ice.count, 520);
assert.equal(uniforms.uEquatorialRadius.value, radius);
assert.equal(disk.material.defines.SATURN_MAIN_RINGS, 1);
assert.ok(disk.material.fragmentShader.includes(saturnMainRingsGLSL));
assert.ok(fragmentShader.includes(saturnMainRingsGLSL));
assert.ok(disk.material.fragmentShader.includes('uPlanetCenter - vWorldPos'));

// Lock the mask equations to the actual shader, then compare the wave at
// opposite latitudes. The ordinary turbulent bands can still vary at both poles.
assert.ok(fragmentShader.includes('northHex = smoothstep(0.82, 0.95, p.y + 0.018 * cos(6.0 * lon))'));
assert.ok(fragmentShader.includes('southCap = smoothstep(0.82, 0.95, -p.y)'));
assert.ok(fragmentShader.includes('max(northHex, southCap) * 0.55'));
const ramp = y => THREE.MathUtils.smoothstep(y, .82, .95);
const polar = (y, lon) => Math.max(ramp(y + .018 * Math.cos(6 * lon)), ramp(-y));
for (let i = 0; i < 12; i++) {
  const lon = i * Math.PI / 6;
  assert.ok(Math.abs(polar(.885, lon) - polar(.885, lon + Math.PI / 3)) < 1e-12);
  assert.equal(polar(-.885, lon), ramp(.885));
  assert.equal(polar(0, lon), 0);
  for (const pole of [-1, 1]) assert.equal(polar(pole, lon), 1);
}
assert.ok(polar(.885, 0) > polar(.885, Math.PI / 6) + .3);

assert.ok(vertexShader.includes('worldRadius = uEquatorialRadius * length(modelMatrix[0].xyz)'));
assert.ok(vertexShader.includes('vRingOffset = mat3(modelMatrix) * position / worldRadius'));
assert.ok(fragmentShader.includes('t = -dot(vRingOffset, pole) / (mu < 0.0 ? -safeMu : safeMu)'));
assert.ok(fragmentShader.includes('ratio = length(vRingOffset + L * t)'));
assert.match(fragmentShader, /fwidth\(ratio\)[^;]+;\s*if \(abs\(mu\) > 0\.001 && t > 0\.0 && dot\(N, L\) > 0\.0\)/);
assert.ok(fragmentShader.includes('saturnOpticalDepth(ratio, width)'));

const samples = [
  ...SATURN_MAIN_BANDS_KM.map(([name, lo, hi]) => [name, (lo + hi) / 2]),
  ...SATURN_MAIN_GAPS_KM.map(([name, mid]) => [name, mid]),
];
const up = new THREE.Vector3(0, 1, 0);
let rays = 0, maxErrorKm = 0, oldMaxErrorKm = 0;
for (const scale of [.4, 1, 3]) {
  group.position.set(3, -5, 1);
  group.rotation.set(.2, -.3, scale * .25);
  group.scale.setScalar(scale);
  group.updateMatrixWorld(true);
  const pole = up.clone().transformDirection(body.matrixWorld);
  const worldRadius = uniforms.uEquatorialRadius.value * new THREE.Vector3().setFromMatrixColumn(body.matrixWorld, 0).length();
  const center = body.getWorldPosition(new THREE.Vector3());
  assert.ok(pole.distanceTo(up.clone().transformDirection(disk.matrixWorld)) < 1e-12);
  const { widthSegments, heightSegments } = body.geometry.parameters;
  assert.ok(Math.abs(body.geometry.attributes.position.getY(0) / radius - .902) < 1e-6);

  // Aim from two real mesh vertices (±22.5° before flattening) at known
  // disk-space radii. Recover each radius independently in shader coordinates.
  for (const side of [-1, 1]) {
    const index = (heightSegments / 2 - side * heightSegments / 8) * (widthSegments + 1);
    const point = new THREE.Vector3().fromBufferAttribute(body.geometry.attributes.position, index).applyMatrix4(body.matrixWorld);
    const normal = new THREE.Vector3().fromBufferAttribute(body.geometry.attributes.normal, index).transformDirection(body.matrixWorld);
    const offset = point.clone().sub(center).divideScalar(worldRadius);
    const project = light => {
      const mu = light.dot(pole);
      const t = -offset.dot(pole) / ((mu < 0 ? -1 : 1) * Math.max(Math.abs(mu), .001));
      const rho = offset.clone().addScaledVector(light, t).length();
      assert.ok(Number.isFinite(rho));
      return Math.abs(mu) > .001 && t > 0 && normal.dot(light) > 0 ? rho : null;
    };
    assert.equal(project(new THREE.Vector3(-1, 0, 0).transformDirection(disk.matrixWorld)), null, 'equinox');
    assert.equal(project(pole.clone().multiplyScalar(side)), null, 'sun on receiver side');
    for (const [name, km] of samples) {
      const hit = new THREE.Vector3(-km / R * radius, 0, 0).applyMatrix4(disk.matrixWorld);
      const sun = hit.sub(point).normalize();
      exhibit.update(1, sun);
      assert.ok(Math.abs(diskUniforms.uPlanetRadius.value - worldRadius) < 1e-12);
      assert.ok(diskUniforms.uPlanetCenter.value.distanceTo(center) < 1e-12);
      for (const u of [uniforms.uLight, diskUniforms.uSunDir, ice.material.uniforms.uSunDir]) {
        assert.ok(u.value.distanceTo(sun) < 1e-12);
      }
      const rho = project(uniforms.uLight.value);
      assert.ok(rho !== null && Math.abs(rho * R - km) < 1e-7, name);
      assert.ok(Math.abs(saturnOpticalDepth(rho) - saturnOpticalDepth(km / R)) < 1e-9, name);
      assert.equal(project(sun.clone().negate()), null, 'reverse illumination');
      maxErrorKm = Math.max(maxErrorKm, Math.abs(rho * R - km));
      oldMaxErrorKm = Math.max(oldMaxErrorKm, Math.abs(rho * R / offset.length() - km));
      rays++;
    }
  }
}
assert.ok(oldMaxErrorKm > 1000, 'samples distinguish the old local-radius mapping');
exhibit.dispose();
console.log(JSON.stringify({ status: 'PASS', probe: 'gallery Saturn source and CPU geometry',
  northHex: true, southCircularMask: true, samples: samples.map(([name]) => name), rays,
  scales: [.4, 1, 3], equinox: true, reverseSun: true, particles: ice.count, maxErrorKm, oldMaxErrorKm }));
