import assert from 'node:assert/strict';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import {
  getCygnusDRingObservation, installCygnusDRingObservation, CYGNUS_D_SHADOW_MODES,
} from '../src/scene/cygnus-d-ring-observation.js';
import { syncCygnusDRingObservation } from '../src/ui/cygnus-d-ring-observation.js';

const system = STAR_SYSTEMS_CATALOG.find(s => s.id === 'cygnus-binary');
const body = system.planets.find(p => p.id === 'cygnus-d');
assert.equal(body.landable, false);
const build = (spec, isMoon = false) => AtlasScene.prototype.createOrbitStage.call(
  { state: { seed: 'ATLAS-7', systemSpec: system }, camera: { aspect: 1.6 } },
  { id: spec.id, body: spec, isMoon, systemId: system.id }, 0, 0,
);
const ringGroup = primary => primary.children.find(child => child.name === 'grand-orbit-saturn-rings');
const nameOf = 'uCygnusDPlanetShadow';
const stage = build(body);
const globe = stage.primary;
const group = ringGroup(globe);
const [disk, particles] = group.children.map(x => x.material);
const beforeGlobe = globe.material.fragmentShader;
const beforeRingDepth = globe.material.uniforms.uRingDepth.value;
const control = installCygnusDRingObservation(body, globe, group);
assert(control);
assert.equal(control, getCygnusDRingObservation(globe));
assert.equal(control, installCygnusDRingObservation(body, globe, group));
assert.equal(disk.uniforms[nameOf], particles.uniforms[nameOf]);
assert.match(disk.fragmentShader, /if \(uCygnusDPlanetShadow < 0.5\) shadowFactor = 1.0;\s+vec3 toCam/);
assert.match(particles.fragmentShader, /if \(uCygnusDPlanetShadow < 0.5\) shadow = 1.0;\s+vec3 col/);
assert.equal(globe.material.fragmentShader, beforeGlobe);
for (const [mode, [planet, rings]] of [[1, beforeRingDepth], [1, 0], [0, beforeRingDepth], [0, 0]].entries()) {
  assert(control.setMode(mode));
  assert.equal(disk.uniforms[nameOf].value, planet);
  assert.equal(globe.material.uniforms.uRingDepth.value, rings);
}
assert.equal(control.setMode(4), false);
assert.equal(control.setMode('0'), false);
assert.equal(globe.material.uniforms.uRingDepth.value, 0);
control.setMode(0);

const neighbor = build({ ...body, id: 'another-ringed-giant' });
const otherRings = ringGroup(neighbor.primary);
const originalNearbyShader = otherRings.children[0].material.fragmentShader;
assert.equal(installCygnusDRingObservation(body, neighbor.primary, otherRings), null);
assert.equal(installCygnusDRingObservation({ ...body, procedural: true }, globe, group), null);
assert.equal(installCygnusDRingObservation({ ...body, systemId: 'generated' }, globe, group), null);
assert.equal(installCygnusDRingObservation(body, globe, otherRings), null);
assert.equal(getCygnusDRingObservation(neighbor.primary), null);
assert.equal(otherRings.children[0].material.fragmentShader, originalNearbyShader);
assert(!otherRings.children[0].material.uniforms[nameOf]);

const moon = build(body.moons[0], true);
assert.equal(getCygnusDRingObservation(moon.primary), null);
const moonParentRingDisk = moon.group.getObjectByName('SaturnRingDisk');
assert(moonParentRingDisk, 'Cygnus d is still visible behind its selected moon');
assert.equal(moonParentRingDisk.material.uniforms[nameOf], undefined);
const saturn = SOLAR_BODIES.find(x => x.id === 'saturn');
const saturnStage = AtlasScene.prototype.createOrbitStage.call(
  { state: { seed: 'ATLAS-7' }, camera: { aspect: 1.6 } },
  { id: saturn.id, systemId: 'sol', body: saturn }, 0, 0,
);
const saturnRing = ringGroup(saturnStage.primary).getObjectByName('SaturnRingDisk').material;
assert.equal(saturnRing.defines.SATURN_MAIN_RINGS, 1);
assert.equal(saturnRing.uniforms[nameOf], undefined);

function element(tag) {
  return {
    tag, style: { setProperty() {} }, dataset: {}, attrs: new Map(), listeners: new Map(), children: [],
    setAttribute(key, value) { this.attrs.set(key, value); },
    getAttribute(key) { return this.attrs.get(key) ?? null; },
    addEventListener(key, callback) { this.listeners.set(key, callback); },
    append(...items) { for (const child of items) { child.parent = this; this.children.push(child); } },
    remove() { this.parent.children = this.parent.children.filter(child => child !== this); },
  };
}
const app = element('main');
app.ownerDocument = { createElement: element };
let redraws = 0;
const sync = primary => syncCygnusDRingObservation(app, primary, () => ++redraws);
sync(globe);
const [panel] = app.children;
assert.equal(panel.dataset.cygnusDRingObservation, 'cygnus-d');
const [row, note, boundary, sources] = panel.children;
assert.match(boundary.textContent, /虚构.*卡西尼.*几何类比.*单一光源.*游戏示意/);
assert.equal(sources.children.length, 2);
for (const [i, mode] of CYGNUS_D_SHADOW_MODES.entries()) {
  const button = row.children[i];
  assert.equal(button.textContent, mode.label);
  button.listeners.get('click')();
  assert.equal(note.textContent, mode.note);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
}
assert.equal(redraws, 3);
sync(globe);
assert.deepEqual(app.children, [panel]);
sync(neighbor.primary);
assert.equal(app.children.length, 0);
assert.equal(disk.uniforms[nameOf].value, 1);
assert.equal(globe.material.uniforms.uRingDepth.value, beforeRingDepth);
row.children[3].listeners.get('click')();
assert.equal(redraws, 3);
sync(globe);
assert.equal(app.children[0].children[0].children[0].getAttribute('aria-pressed'), 'true');
sync(null);
for (const instance of [stage, moon, neighbor, saturnStage]) instance.dispose();
console.log('PASS Cygnus d: actual ring disk and LOD particles, independent cloud shadow, scoped optics and clean reset');
