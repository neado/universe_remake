import assert from 'node:assert/strict';
import { decodeAtlasReturn, encodeAtlasReturn } from '../src/atlas-return.js';

const galaxyState = {
  view: 'galaxy', scaleId: 5, selectedSystemId: 'betelgeuse-supergiant',
  selectedPlanet: 'ignored', unrelated: 'ignored',
  observation: { zoom: 2.25, pan: [1, -2, 3], yaw: 0.4, pitch: -0.2, secret: 'drop' },
};
const galaxyPacked = encodeAtlasReturn(galaxyState);
assert.ok(galaxyPacked.length > 0 && galaxyPacked.length < 200);
const galaxy = decodeAtlasReturn(galaxyPacked);
assert.deepEqual(galaxy, {
  scaleId: 5, selectedSystemId: 'betelgeuse-supergiant', selectedPlanet: null,
  selectedSystemPlanet: null, selectedMoon: null,
  observation: { zoom: 2.25, pan: [1, -2, 3], yaw: 0.4, pitch: -0.2 },
  orbitMode: null, bodyScaleMode: null, timeScale: null, catalogOpen: false,
});
assert.deepEqual(Object.keys(galaxy).sort(), [
  'scaleId', 'selectedSystemId', 'selectedPlanet', 'selectedSystemPlanet', 'selectedMoon',
  'observation', 'orbitMode', 'bodyScaleMode', 'timeScale', 'catalogOpen',
].sort());

const solarPacked = encodeAtlasReturn({
  view: 'solar', scaleId: 7, selectedPlanet: 'mars', selectedSystemPlanet: 'procedural-world-2',
  selectedMoon: 'phobos', selectedSystemId: 'trappist-1', orbitMode: 'au',
  bodyScaleMode: 'realistic', timeScale: 8, catalogOpen: true, observation: {},
});
assert.deepEqual(decodeAtlasReturn(solarPacked), {
  scaleId: 7, selectedSystemId: 'trappist-1', selectedPlanet: null,
  selectedSystemPlanet: 'procedural-world-2', selectedMoon: 'phobos',
  observation: { zoom: 1 }, orbitMode: 'au', bodyScaleMode: 'realistic',
  timeScale: 8, catalogOpen: true,
});

for (const state of [null, {}, { view: 'galaxy', scaleId: 9 }, { view: 'explore', scaleId: 5 },
  { view: 'solar', scaleId: 9 }, { view: 'galaxy', scaleId: -1 }, { view: 'galaxy', scaleId: 10.1 }]) {
  assert.equal(encodeAtlasReturn(state), '');
}
assert.equal(decodeAtlasReturn(''), null);
assert.equal(decodeAtlasReturn('not-json'), null);
assert.equal(decodeAtlasReturn('x'.repeat(2049)), null);
assert.equal(decodeAtlasReturn('[2,5,null,null,null,null,{},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn('[1,9,null,null,null,null,{"zoom":1},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn('[1,7,"bad id",null,null,null,{"zoom":1},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn('[1,7,null,"bad id",null,null,{"zoom":1},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn('[1,7,null,null,null,null,{"zoom":null},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn('[1,7,null,null,null,null,{"zoom":1,"pan":[0,0]},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn('[1,7,null,null,null,null,{"zoom":1,"extra":1},null,null,null,false]'), null);

const filtered = decodeAtlasReturn(encodeAtlasReturn({
  view: 'solar', scaleId: 8, selectedPlanet: 'x'.repeat(81), selectedMoon: 'safe-id',
  orbitMode: 'unexpected', bodyScaleMode: 'unexpected', timeScale: Infinity,
  catalogOpen: 'yes', observation: { zoom: NaN, pan: [1, 2, Infinity], yaw: 'bad' },
}));
assert.deepEqual(filtered, {
  scaleId: 8, selectedSystemId: null, selectedPlanet: null, selectedSystemPlanet: null,
  selectedMoon: 'safe-id', observation: { zoom: 1 }, orbitMode: null,
  bodyScaleMode: null, timeScale: null, catalogOpen: false,
});

assert.equal(encodeAtlasReturn({view: 'solar', scaleId: 7}), '');
assert.equal(decodeAtlasReturn('[1,5,null,null,null,null,{"pan":[1e99,1,1]},null,null,null,false]'), null);
assert.equal(decodeAtlasReturn(encodeAtlasReturn({ view: 'solar', scaleId: 8, selectedPlanet: 'earth', selectedMoon: 'moon' })).selectedPlanet, 'earth');
console.log(JSON.stringify({ status: 'PASS', galaxyBytes: galaxyPacked.length, solarBytes: solarPacked.length }));
