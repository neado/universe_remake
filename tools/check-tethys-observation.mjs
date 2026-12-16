import assert from 'node:assert/strict';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';
import {
  TETHYS_OBSERVATION_GLSL, tethysObservationUniforms,
  tethysObservationSource, tethysEvidenceNote,
} from '../src/scene/tethys-observation.js';

const saturn = SOLAR_BODIES.find(({ id }) => id === 'saturn');
const tethys = saturn.moons.find(({ id }) => id === 'tethys');
const target = { id: 'tethys', systemId: 'sol', body: tethys, parentId: 'saturn', isMoon: true };
const build = spec => AtlasScene.prototype.createOrbitStage.call({ state: { seed: 'ATLAS-7' }, camera: { aspect: 1.6 } }, spec, 0, 0);
const stage = build(target);
const star = build({ id: 'saturn', body: saturn, systemId: 'sol' });
const generated = build({ ...target, body: { ...tethys, procedural: true } });
assert.notEqual(tethysObservationUniforms().uIceMode, tethysObservationUniforms().uIceMode);
assert.match(tethysObservationSource, /pia10582-icy-crown-on-tethys/);
assert.match(tethysEvidenceNote, /卡西尼.*推演/);
const globe = stage.primary;
const material = globe.material;
const light = material.uniforms.uLight;
const geometry = globe.geometry;
assert(globe.userData.naturalTethysTerrain);
assert.equal(material.uniforms.uIceMode.value, 0);
assert.equal(globe.geometry.index.count / 3, 10384);
assert(material.fragmentShader.includes(TETHYS_OBSERVATION_GLSL));
assert.match(material.fragmentShader, /iceObservation\(daylight,\s*iceColor,\s*N,\s*face,\s*gaze\)/);
assert(!generated.primary.material.uniforms.uIceMode);
assert(!star.group.getObjectByName('grand-orbit-companion-moon:tethys').material.uniforms.uIceMode);

function elem(tag) {
  return { tag, dataset: {}, attrs: new Map(), children: [], listeners: new Map(),
    style: { setProperty() {} },
    setAttribute(key,value) { this.attrs.set(key,value); },
    addEventListener(event, fn) { this.listeners.set(event,fn); },
    append(...children) { for (const child of children) { child.parent=this; this.children.push(child); } },
    remove() { this.parent.children=this.parent.children.filter(child=>child!==this); },
  };
}
const app = elem('main');
app.ownerDocument = { createElement: elem };
let draws = 0;
const sync = primary => syncIceObservation(app, primary, () => draws++);
sync(globe);
const [panel] = app.children;
assert.equal(panel.dataset.iceObservation, 'tethys');
const [row,note] = panel.children;
assert.equal(row.children.length, 4);
for (const [i,label] of ['日照','左照','右照','反照率'].entries()) {
  const btn = row.children[i];
  assert.equal(btn.textContent, label);
  btn.listeners.get('click')();
  assert.equal(material.uniforms.uIceMode.value,i);
  assert.equal(btn.attrs.get('aria-pressed'),'true');
  assert.match(note.textContent,/卡西尼.*推演/);
  assert.equal(globe.material,material);
  assert.equal(globe.geometry,geometry);
  assert.equal(globe.material.uniforms.uLight,light);
}
assert.equal(draws,3);
sync(generated.primary);
assert.equal(material.uniforms.uIceMode.value,0);
assert.equal(app.children.length,0);
row.children[3].listeners.get('click')();
assert.equal(material.uniforms.uIceMode.value,0);
sync(globe);
assert.equal(app.children[0].children[0].children[0].attrs.get('aria-pressed'),'true');
stage.dispose();
star.dispose();
generated.dispose();
console.log('PASS Tethys: existing Odysseus stage, Cassini-vs-model copy, 4 scoped modes and exit reset');
