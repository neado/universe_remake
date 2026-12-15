// Verify the actual Phobos orbit mesh and the lower-resolution chart mesh.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { applyIrregularMoonGeometry } from '../src/scene/satellite-phenomena.js';
import { SOLAR_BODIES } from '../src/world-data.js';

const mars = SOLAR_BODIES.find(body => body.id === 'mars');
const phobos = mars.moons.find(moon => moon.id === 'phobos');
const stage = AtlasScene.prototype.createOrbitStage.call({
  state: { selectedPlanet: mars.id, selectedMoon: phobos.id, seed: 'phobos-seam-check' },
  camera: { aspect: 1.6 },
}, { body: phobos, isMoon: true, parentId: mars.id }, 0, 0);

function checkClosedSurface(geometry) {
  const { widthSegments: w, heightSegments: h, radius } = geometry.parameters;
  const { position, normal, uv } = geometry.attributes;
  const source = new THREE.SphereGeometry(radius, w, h);
  assert.deepEqual(geometry.index.array, source.index.array);
  assert.deepEqual(uv.array, source.attributes.uv.array);
  assert.notDeepEqual(position.array, source.attributes.position.array);
  source.attributes.position.copy(position);
  source.computeVertexNormals();
  const read = (attr, i) => new THREE.Vector3().fromBufferAttribute(attr, i);
  for (let y = 0; y <= h; y++) {
    const first = y * (w + 1);
    for (let x = 0; x <= w; x++) {
      const i = first + x;
      const n = read(normal, i);
      assert.ok(Math.abs(n.length() - 1) < 1e-6 && n.dot(read(position, i)) > 0, 'unit outward normal');
      if (y === 0 || y === h || x === w) {
        assert.ok(read(position, i).distanceTo(read(position, first)) < radius * 1e-6);
        assert.deepEqual(n, read(normal, first), 'UV duplicates must share their lighting normal');
      } else if (x !== 0) {
        assert.deepEqual(n, read(source.attributes.normal, i), 'do not blur the interior or the crater');
      }
    }
  }
  source.dispose();
}

try {
  checkClosedSurface(stage.primary.geometry);
  const chart = new THREE.SphereGeometry(phobos.radius, 36, 26);
  applyIrregularMoonGeometry(chart, phobos.id, phobos.radius);
  checkClosedSurface(chart);
  chart.dispose();
} finally {
  stage.dispose();
}

// The other Martian moon and open-edged geometry must retain their face normals.
for (const [id, arc] of [['deimos', 2 * Math.PI], ['phobos', Math.PI]]) {
  const geometry = new THREE.SphereGeometry(1, 36, 26, 0, arc);
  applyIrregularMoonGeometry(geometry, id, 1);
  const reference = geometry.clone();
  reference.computeVertexNormals();
  assert.deepEqual(geometry.attributes.normal.array, reference.attributes.normal.array, id);
  geometry.dispose();
  reference.dispose();
}
console.log('PASS: Phobos seam and pole lighting, orbit/chart topology, interior, Deimos, partial arc');
