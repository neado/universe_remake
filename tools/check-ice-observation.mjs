// Deterministic material, input and teardown checks. Actual WebGL and browser
// verification are separate; see docs/ICE_OBSERVATION.md for the comparison.
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';

const document = {
  createElement(tag) {
    return {
      tag, children: [], dataset: {}, style: { setProperty() {} }, ownerDocument: document,
      setAttribute(key, value) { this[key] = value; },
      addEventListener(event, fn) { this[event] = fn; },
      append(...items) { for (const item of items) { this.children.push(item); item.parent = this; } },
      remove() { this.parent.children = this.parent.children.filter(item => item !== this); },
    };
  },
};
const app = document.createElement('main');
const camera = new PerspectiveCamera(74, 1.6, .22, 28000);
const makeStage = (id, procedural = false) => {
  const parent = SOLAR_BODIES.find(p => p.moons?.some(m => m.id === id));
  const body = parent.moons.find(m => m.id === id);
  const target = { id, body, isMoon: true, parentId: parent.id, systemId: 'sol', procedural };
  return AtlasScene.prototype.createOrbitStage.call({ camera, state: { seed: 'ATLAS-7' } }, target, 0, 0);
};

let redraws = 0;
const update = globe => syncIceObservation(app, globe, () => redraws++);
const targets = ['dione','rhea','miranda','ariel','umbriel','titania','oberon','nereid','phobos','deimos'];
for (const id of targets) {
  const stage = makeStage(id);
  const { primary } = stage;
  const { material } = primary;
  const version = material.version;
  const { uIceMode, uLight } = material.uniforms;
  const sun = uLight.value.clone();
  assert.equal(uIceMode.value, 0, id + ' starts in sunlight');
  update(primary);
  const [panel] = app.children;
  assert.equal(panel.dataset.iceObservation, id);
  const [row, note] = panel.children;
  assert.equal(row.children.length, 4);
  for (const mode of [0, 1, 2, 3]) {
    row.children[mode].click();
    update(primary);
    assert.equal(app.children.length, 1);
    assert.equal(app.children[0], panel, 'no DOM rebuild in the frame loop');
    assert.equal(uIceMode.value, mode);
    assert.equal(material.version, version, 'no recompile on input');
    assert(uLight.value.equals(sun), 'never steer the real sun');
    assert.equal(row.children.filter(btn => btn['aria-pressed'] === 'true').length, 1);
    assert.equal(row.children[mode]['aria-pressed'], 'true');
    assert(note.textContent.includes('示意'));
  }
  const namesake = makeStage(id, true);
  update(namesake.primary);
  assert.equal(app.children.length, 0, 'no instruments on a generated namesake');
  assert.equal(uIceMode.value, 0, 'return to sunlight on departure');
  row.children[2].click();
  assert.equal(uIceMode.value, 0, 'ignore stale input');
  namesake.dispose();
  stage.dispose();
}
assert.equal(redraws, targets.length * 3);
const first = makeStage('rhea'), second = makeStage('dione');
update(first.primary);
app.children[0].children[0].children[2].click();
update(second.primary);
assert.equal(first.primary.material.uniforms.uIceMode.value, 0);
assert.equal(second.primary.material.uniforms.uIceMode.value, 0);
assert.equal(app.children.length, 1);
update(null);
assert.equal(app.children.length, 0);
first.dispose();
second.dispose();
console.log('PASS: ' + targets.length + ' moon controls, light isolation, direct transfer and teardown');
