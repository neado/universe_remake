import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';

const parent = SOLAR_BODIES.find(p => p.id === 'jupiter');
const camera = new PerspectiveCamera(74, 1.6, .22, 28000);
const document = {
  createElement() {
    return {
      children: [], dataset: {}, style: { setProperty() {} }, ownerDocument: document,
      setAttribute(key, value) { this[key] = value; },
      addEventListener(event, fn) { this[event] = fn; },
      append(...items) { for (const item of items) { this.children.push(item); item.parent = this; } },
      remove() { this.parent.children = this.parent.children.filter(item => item !== this); },
    };
  },
};
const app = document.createElement();
const makeTarget = id => ({
  id, body: parent.moons.find(m => m.id === id), parentId: parent.id, systemId: 'sol', isMoon: true,
});
const context = { camera, state: { seed: 'ATLAS-7' } };
const open = (raw, state = {}) => AtlasScene.prototype.createOrbitStage.call(
  { ...context, state: { ...context.state, ...state } }, raw, 0, 0);
let redraws = 0;
const update = globe => syncIceObservation(app, globe, () => redraws++);

for (const id of ['ganymede','callisto']) {
  const raw = makeTarget(id);
  const direct = open(raw);
  // Same scene input with the extra controls disqualified. Compare placement,
  // geometry, sunlight, atmosphere, and scene cost to the legacy path.
  const legacy = open({ ...raw, procedural: true });
  const { primary } = direct;
  const { material } = primary;
  const version = material.version;
  const { uIceMode, uLight } = material.uniforms;
  assert.equal(primary.userData.galileanGuide, id);
  assert.equal(legacy.primary.material.uniforms.uIceMode, undefined);
  assert(uLight.value.equals(legacy.primary.material.uniforms.uLight.value));
  assert(primary.position.equals(legacy.primary.position));
  assert(primary.quaternion.equals(legacy.primary.quaternion));
  assert.equal(primary.children.length, legacy.primary.children.length);
  assert.equal(direct.group.children.length, legacy.group.children.length);
  assert.equal(primary.geometry.index.count, legacy.primary.geometry.index.count);
  for (const key of ['position','normal','uv']) {
    assert.deepEqual(primary.geometry.attributes[key].array, legacy.primary.geometry.attributes[key].array);
  }
  assert.match(material.fragmentShader, /if \(uIceMode != 0\) color = galileanObservation/);
  assert.match(material.fragmentShader, id === 'callisto' ? /ringTrace/ : /float grooved/);
  assert.equal(uIceMode.value, 0);
  update(primary);
  const panel = app.children[0];
  const [row, note] = panel.children;
  assert.equal(panel.dataset.iceObservation, id);
  assert.deepEqual(row.children.map(el => el.textContent), ['日照','左照','右照','反照率','地貌']);
  for (const mode of [0,1,2,3,4,0,4]) {
    row.children[mode].click();
    update(primary);
    assert.equal(app.children[0], panel);
    assert.equal(uIceMode.value, mode);
    assert.equal(row.children[mode]['aria-pressed'], 'true');
    assert.equal(row.children.filter(item => item['aria-pressed'] === 'true').length, 1);
    assert.equal(material.version, version);
    assert(uLight.value.equals(legacy.primary.material.uniforms.uLight.value));
    if (mode === 4) assert.match(note.textContent, /地貌示意.*青：.*橙：/);
  }
  update(legacy.primary);
  assert.equal(uIceMode.value, 0);
  row.children[4].click();
  assert.equal(uIceMode.value, 0, 'ignore stale comparison input');
  assert.equal(app.children.length, 0);
  direct.dispose();
  legacy.dispose();

  const copy = open({ ...raw, body: { ...raw.body } });
  assert.equal(copy.primary.userData.galileanGuide,id);
  copy.dispose();
  for (const [overrides,state] of [
    [{ parentId: 'saturn' }], [{ systemId: 'fictional' }], [{ isMoon: false }],
    [{ body: { ...raw.body, color: 0 } }], [{}, { procedural: true }], [{}, { scaleId: 7 }],
  ]) {
    const other = open({ ...raw, ...overrides }, state);
    assert.equal(other.primary.userData.galileanGuide,undefined);
    other.dispose();
  }
  const approach = AtlasScene.prototype.createApproachGlobe.call(context, { ...raw, visualBody: raw.body });
  assert.equal(approach.material.uniforms.uIceMode, undefined);
  approach.geometry.dispose();
  approach.material.dispose();
}
assert.equal(redraws,12);
for (const id of ['io','europa']) {
  const stage = open(makeTarget(id));
  assert.equal(stage.primary.userData.galileanGuide,undefined);
  assert.equal(stage.primary.userData.innerGalileanGuide,id);
  stage.dispose();
}
const jupiter = open({ id: 'jupiter', body: parent, systemId: 'sol' });
jupiter.group.traverse(object => assert.equal(object.userData.galileanGuide, undefined));
jupiter.dispose();
console.log('PASS: Ganymede & Callisto optional guide, untouched orbit/light/mesh, scope, exit and mode labels.');
