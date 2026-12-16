import assert from 'node:assert/strict';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';
import { milonRelief } from '../src/scene/iapetus-milon.js';
import {
  enableIapetusObservation, iapetusObservationSource, iapetusEvidenceNote,
  IAPETUS_OBSERVATION_BRANCH, IAPETUS_OBSERVATION_GLSL,
} from '../src/scene/iapetus-observation.js';

const saturn = SOLAR_BODIES.find(p => p.id === 'saturn');
const moon = saturn.moons.find(m => m.id === 'iapetus');
const target = { id: 'iapetus', body: moon, isMoon: true, parentId: 'saturn', systemId: 'sol' };
const build = spec => AtlasScene.prototype.createOrbitStage.call({ state: { seed: 'ATLAS-7' }, camera: { aspect: 1.6 } }, spec, 0, 0);
const exact = build(target);
const namesake = build({ ...target, systemId: 'procedural' });
const tethys = saturn.moons.find(m => m.id === 'tethys');
const nearby = build({ ...target, id: 'tethys', body: tethys });
const globe = exact.primary;
const material = globe.material;
const shader = material.fragmentShader;
const nominal = shader.replace(IAPETUS_OBSERVATION_GLSL, '').replace(IAPETUS_OBSERVATION_BRANCH, '');
assert.equal(nominal.replace(milonRelief, ''), namesake.primary.material.fragmentShader);
assert(shader.includes(milonRelief));
assert.match(nominal, /float darkSide = smoothstep/);
assert.equal(globe.geometry.index.count / 3, 10384);
assert.equal(globe.children.length, 0);
assert(globe.userData.iapetusOrbitGuide);
assert.equal(material.uniforms.uIceMode.value, 0);
assert.equal(enableIapetusObservation(globe), globe);
assert.equal(globe.material.fragmentShader, shader);
const isolate = namesake.primary.material.fragmentShader;
enableIapetusObservation(namesake.primary);
assert.equal(namesake.primary.material.fragmentShader, isolate);
assert(!namesake.primary.material.uniforms.uIceMode);
const another = nearby.primary.material.fragmentShader;
enableIapetusObservation(nearby.primary);
assert.equal(nearby.primary.material.fragmentShader, another);
assert.match(iapetusObservationSource, /global-view-of-iapetus-dichotomy/);
assert.match(iapetusEvidenceNote, /卡西尼.*推演/);

function el(tag) {
  return { tag, style: { setProperty() {} }, dataset: {}, attrs: new Map(), listeners: new Map(), children: [],
    setAttribute(k,v) { this.attrs.set(k,v); },
    addEventListener(k,v) { this.listeners.set(k,v); },
    append(...items) { for (const i of items) { i.parent = this; this.children.push(i); } },
    remove() { this.parent.children = this.parent.children.filter(i => i !== this); },
  };
}
const app = el('main');
app.ownerDocument = { createElement: el };
const sync = primary => syncIceObservation(app, primary);
sync(globe);
const [panel] = app.children;
assert.equal(panel.dataset.iceObservation, 'iapetus');
const [row, note] = panel.children;
for (const [i, label] of ['日照', '左照', '右照', '反照率'].entries()) {
  const button = row.children[i];
  assert.equal(button.textContent, label);
  button.listeners.get('click')();
  assert.equal(material.uniforms.uIceMode.value, i);
  assert.equal(button.attrs.get('aria-pressed'), 'true');
  assert.match(note.textContent, /卡西尼.*推演/);
}
assert.match(note.textContent, /热迁移可能加大反差.*不模拟迁移/);
sync(namesake.primary);
assert.equal(material.uniforms.uIceMode.value, 0);
assert.equal(app.children.length, 0);
row.children[3].listeners.get('click')();
assert.equal(material.uniforms.uIceMode.value, 0);
sync(globe);
assert.equal(app.children[0].children[0].children[0].attrs.get('aria-pressed'), 'true');
exact.dispose();
namesake.dispose();
nearby.dispose();
console.log('PASS Iapetus: scoped four-mode optics, unchanged Milon relief and base albedo, explicit source/model/reset');
