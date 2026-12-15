import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';

const mars = SOLAR_BODIES.find(body => body.id === 'mars');
const context = { state: { selectedPlanet: 'mars', seed: 'ATLAS-7' }, camera: { aspect: 16 / 9 } };

// The Deimos height field is sampled on a radial unit sphere. Its tangent
// basis projected onto the displaced normal has inverse gain 1 / cos(angle).
// Check every rendered triangle, not the unused duplicate vertices at poles.
function checkSurface({ geometry, material }) {
  const shader = material.fragmentShader;
  assert.match(shader, /radial = normalize\(mat3\(modelMatrix\) \* vPoint\)/);
  assert.match(shader, /dFdx\(radial\), dy = dFdy\(radial\)/);
  assert.doesNotMatch(shader, /dFdx\(unitN\)/);
  const { position, normal } = geometry.attributes;
  const n = new Vector3(), radial = new Vector3(), v = new Vector3();
  for (let i = 0; i < geometry.index.count; i += 3) {
    n.set(0, 0, 0);
    radial.set(0, 0, 0);
    for (let j = i; j < i + 3; j++) {
      const k = geometry.index.getX(j);
      n.add(v.fromBufferAttribute(normal, k));
      radial.add(v.fromBufferAttribute(position, k).normalize());
    }
    assert.ok(n.normalize().dot(radial.normalize()) > .60, 'well-conditioned relief at triangle ' + i / 3);
  }
}

for (const body of mars.moons) {
  const stage = AtlasScene.prototype.createOrbitStage.call(
    context, { body, parentId: 'mars', systemId: 'sol', isMoon: true }, 0, 0);
  const approach = AtlasScene.prototype.createApproachGlobe.call(
    context, { visualBody: body, parentId: 'mars', isMoon: true });
  try {
    for (const mesh of [stage.primary, approach]) {
      if (body.id === 'deimos') checkSurface(mesh);
      else assert.match(mesh.material.fragmentShader, /dFdx\(unitN\)/, 'preserve Phobos shader');
    }
  } finally {
    stage.dispose();
    approach.geometry.dispose();
    approach.material.dispose();
  }
}
console.log('PASS Deimos: stable orbit and approach relief; Phobos unchanged.');
