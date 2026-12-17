import assert from 'node:assert/strict';
import test from 'node:test';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { atlas6Identity, atlas6MoonHost, atlas6Orbit } from '../src/celestial-observers/_coordinatorAtlas6/identity.mjs';

const targets = [
  ['vega', 'vega-d', 'vegad-i'], ['vega', 'vega-d', 'vegad-ii'],
  ['carina', 'carina-c', 'carc-i'], ['carina', 'carina-d', 'card-i'],
  ['carina', 'carina-d', 'card-ii'], ['carina', 'carina-d', 'card-iii'],
];
for (const [systemId, parentId, id] of targets) {
  test(id + ': native orbit uses the real catalog moon and rejects stale selection', () => {
    const system = getStarSystemPreset(systemId);
    const parent = system.planets.find(p => p.id === parentId);
    const moon = parent.moons.find(m => m.id === id);
    assert(moon);
    const body = { id, parentId, systemId, isMoon: true, body: moon };
    const state = { view: 'orbit', systemSpec: system, orbitBody: body,
      selectedSystemId: systemId, selectedSystemPlanet: parentId, selectedMoon: id };
    const primary = { isMesh: true, name: 'grand-orbit-primary:' + id };
    assert.equal(atlas6MoonHost(system, body), parent);
    assert.equal(atlas6Orbit(state, primary)?.route, 'atlas-orbit:' + id);
    assert.equal(atlas6Orbit({ ...state, selectedMoon: 'other' }, primary), null);
    assert.equal(atlas6Orbit({ ...state, view: 'solar' }, primary), null);
    assert.equal(atlas6Orbit(state, { ...primary, name: 'grand-orbit-primary:' + parentId }), null);
    assert.equal(atlas6Identity(system, { ...body, parentId: 'other' }), null);
    assert.equal(atlas6Identity(system, { ...body, procedural: true }), null);
  });
}
