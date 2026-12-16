import assert from 'node:assert/strict';
import { SOLAR_BODIES } from '../src/world-data.js';
import { AtlasScene } from '../src/scene.js';
import { orbitOnly } from '../src/orbit-instrument.js';
import { giantObservationId, syncGiantObservation } from '../src/ui/giant-observation.js';

const ctx = { state: { seed: 'ATLAS-7' }, camera: { aspect: 1.6 } };
const stages = [];
const app = { children: [] };
app.ownerDocument = { createElement: (tag) => ({
  tag, dataset: {}, children: [], attributes: new Map(),
  setAttribute(key, value) { this.attributes.set(key, value); },
  append(...items) { this.children.push(...items); },
  remove() { app.children = app.children.filter(child => child !== this); },
}) };
app.append = panel => app.children.push(panel);
const named = (id) => ({ name: 'grand-orbit-primary:' + id });
for (const id of ['saturn', 'uranus', 'neptune']) {
  const body = SOLAR_BODIES.find(body => body.id === id);
  const target = { id, body, systemId: 'sol', isMoon: false, isStar: false };
  assert.equal(orbitOnly(target), true);
  const stage = AtlasScene.prototype.createOrbitStage.call(ctx, target, 0, 0);
  stages.push(stage);
  const { primary } = stage;
  assert.equal(giantObservationId(primary, target, 'sol'), id);
  assert.equal(giantObservationId(named(id), body), id);
  for (const [fakePrimary, fakeTarget, system] of [
    [primary, { ...target, systemId: 'other' }, null],
    [primary, target, 'other'],
    [primary, { ...target, body: { ...body, procedural: true } }, 'sol'],
    [primary, { ...target, isMoon: true }, 'sol'],
    [primary, { ...target, isStar: true }, 'sol'],
    [named('titan'), target, 'sol'],
    [null, target, 'sol'],
    [primary, null, 'sol'],
  ]) assert.equal(giantObservationId(fakePrimary, fakeTarget, system), null);

  syncGiantObservation(app, primary, target, 'sol');
  assert.equal(app.children.length, 1);
  const [panel] = app.children;
  assert.equal(panel.tag, 'details');
  assert.equal(panel.dataset.giantObservation, id);
  assert.match(panel.children[0].textContent, /示意/);
  assert.match(panel.children[1].textContent, /无可登陆地表/);
  assert.match(panel.children[2].href, /^https:\/\//);
  syncGiantObservation(app, primary, target, 'sol');
  assert.equal(app.children[0], panel, 'repeated stage sync must preserve an open observation card');
  if (id === 'saturn') assert(primary.getObjectByName('grand-orbit-saturn-rings'));
  if (id === 'uranus') assert(primary.getObjectByName('grand-orbit-uranus-rings'));
  if (id === 'neptune') {
    assert.match(primary.material.fragmentShader, /vec3 deepAqua = vec3\(0.275, 0.503, 0.617\)/);
    assert.match(primary.material.fragmentShader, /gdsMask[\s\S]*highCirrus/);
  }
}
syncGiantObservation(app, null, null, null);
assert.equal(app.children.length, 0);
for (const stage of stages) stage.dispose();
console.log('PASS: official three giants, real stage materials and rings, model/source card, no landing and reset');
