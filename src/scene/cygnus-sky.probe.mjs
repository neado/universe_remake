import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { createExpeditionSky, getExpeditionBiome } from './surface-expedition.js';

const system = getStarSystemPreset('cygnus-binary');
const observers = system.planets.filter(body => body.landable).map(body => body.id);
assert.deepEqual(observers, ['cygnus-b', 'cygnus-c']);

function sky(biome, observerId) {
  const group = createExpeditionSky(biome, { observerId });
  assert.deepEqual(Object.keys(group.userData), ['skyUniforms']);
  const fragment = group.children[0].material.fragmentShader;
  const geometry = [];
  group.traverse(node => {
    if (!node.isMesh) return;
    geometry.push([node.geometry.type, node.position.toArray(), node.geometry.parameters]);
    node.geometry.dispose();
    node.material.dispose();
  });
  return { fragment, geometry, uniforms: group.userData.skyUniforms };
}

const otherIds = ['cygnus-d', 'cygnus-binary-star', 'cygc-i', 'cygd-i', 'cygd-ii',
  'bin-lava', 'bin-stars', 'cygnus-b-copy', 'generated-1', null];
for (const id of observers) {
  const site = getExpeditionBiome('ATLAS-7:' + id, false);
  const before = structuredClone(site);
  const single = sky(site, null), binary = sky(site, id);
  assert.match(binary.fragment, /cygnusSecondary/);
  assert.deepEqual(single.geometry, binary.geometry);
  assert.ok(binary.geometry.some(([type]) => type === 'RingGeometry'));
  assert.deepEqual(single.uniforms, binary.uniforms);
  assert.deepEqual(getExpeditionBiome('ATLAS-7:' + id, false), before);
  for (const other of otherIds) assert.equal(sky(site, other).fragment, single.fragment);

  // A legacy nested seed can resolve to an authored Solar System preset.
  for (const key of ['moon', 'mercury', 'earth', 'io']) {
    const local = getExpeditionBiome('custom:' + key + ':' + id, false);
    assert.equal(local, getExpeditionBiome('ATLAS-7:' + key, false));
    assert.equal(sky(local, id).fragment, sky(local, null).fragment);
  }
}
console.log('PASS: two Cygnus landing skies; original uniforms, rings and unrelated observers preserved.');
