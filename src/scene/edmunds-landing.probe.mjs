import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { resolveWorldSurface } from './exoplanet-surfaces.js';
import { getExpeditionBiome, createExpeditionSky } from './surface-expedition.js';
import { approachMedium } from './planet-approach.js';
import { createExpeditionWeather } from './expedition-weather.js';
import { resolveStationArchetype } from './expedition-station.js';
import { resolveWildlifeRoster } from './surface-wildlife.js';
import { createGrandOrbitStage } from './grand-orbit.js';

const world = getStarSystemPreset('gargantua').planets.find(p => p.id === 'gargantua-edmunds');
assert.ok(world.landable && world.atmosphere);
assert.equal(resolveWorldSurface(world).type, 'desert');
const seed = 'ATLAS-7:' + world.id;
const desert = getExpeditionBiome(seed, false);
assert.equal(approachMedium(desert), 'air');
assert.equal(desert.floraStyle, 'barren');
assert.ok(!desert.martianAtmosphere && !desert.lavaVeins);
for (const prefix of ['ATLAS-7', 'ATLAS-8', 'custom:mars']) {
  // Orbit looks up the same air column without the explicit Mars argument.
  assert.equal(getExpeditionBiome(prefix + ':' + world.id), desert);
  assert.equal(getExpeditionBiome(prefix + ':' + world.id, false), desert);
}
for (const tint of [desert.groundLow, desert.groundMid, desert.groundHigh]) {
  const rgb = Number.parseInt(tint.slice(1), 16);
  assert.ok((rgb >> 16) > ((rgb >> 8) & 255) && ((rgb >> 8) & 255) > (rgb & 255), tint);
}
const sky = createExpeditionSky(desert);
assert.equal(sky.children.length, 1, 'No procedural ringed giant');
assert.equal(sky.userData.skyUniforms.uAirless.value, 0);
sky.children[0].geometry.dispose();
sky.children[0].material.dispose();

// The airless landing keeps its interferometer discovery without patrol craft.
assert.equal(resolveStationArchetype(desert), 'vacuum');
assert.deepEqual(resolveWildlifeRoster(desert, seed), []);
const weather = createExpeditionWeather(seed, desert);
assert.equal(weather.children[0].name, 'dust-volume-particles');
assert.equal(weather.userData.update({ time: 27.5, dt: .1 }).label, '沙尘暴');
assert.equal(weather.userData.update({ time: 55, dt: .1 }).label, '晴风');
weather.children[0].geometry.dispose();
weather.children[0].material.dispose();
weather.children[0].dispose();

// A generated lookalike must not inherit the outpost or weather.
const copy = { ...desert };
assert.equal(resolveStationArchetype(copy), 'biosphere');
assert.ok(resolveWildlifeRoster(copy, seed).every(unit => !unit.artificial));
const elsewhere = createExpeditionWeather(seed, copy);
assert.equal(elsewhere.children[0].name, 'rain-volume-particles');
elsewhere.children[0].geometry.dispose();
elsewhere.children[0].material.dispose();
elsewhere.children[0].dispose();

// The ID belongs only to the destination token, never a seed prefix or moon.
for (const suffix of ['gargantua-edmunds-copy', 'edmunds-i', 'gargantua-edmunds:generated-1']) {
  assert.notEqual(getExpeditionBiome('ATLAS-7:' + suffix, false), desert);
}
assert.equal(getExpeditionBiome(seed, true).name, 'rust-canyon');
assert.equal(getExpeditionBiome('ATLAS-7:gargantua-mann', false).name, 'cryo-basalt');
assert.equal(getExpeditionBiome('ATLAS-7:bh-ice', false).name, 'miller-ice-shelf');

// A generic thick rim can cover the little satellite on the native horizon.
function atmosphere(body, isMoon = false) {
  const stage = createGrandOrbitStage({ body, isMoon });
  try {
    const shell = stage.primary.getObjectByName('grand-orbit-atmosphere');
    // createRayleighAtmosphere now maps intensity into a feathered BackSide shell.
    const { uColor, uIntensity } = shell.material.uniforms;
    assert.equal(shell.userData.isAtmosphereLayer, true);
    return [shell.geometry.parameters.radius / stage.scale.radius, uColor.value.getHex(), uIntensity.value];
  } finally {
    stage.dispose();
  }
}
assert.deepEqual(atmosphere(world), [1.004, world.color, .20 * .76]);
for (const id of [world.id + '-copy', world.id.toUpperCase(), 'edmunds-i']) {
  assert.deepEqual(atmosphere({ ...world, id }), [1.028, world.color, .72 * .76]);
}
assert.deepEqual(atmosphere(world, true), [1.028, world.color, .72 * .76]);
console.log(JSON.stringify({ landing: world.id, medium: approachMedium(desert), weather: 'dust' }));
