import assert from 'node:assert/strict';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { syncEnceladusObservation } from '../src/ui/enceladus-observation.js';

const saturn = SOLAR_BODIES.find(p => p.id === 'saturn');
const moon = saturn.moons.find(m => m.id === 'enceladus');
const target = { id: 'enceladus', body: moon, isMoon: true, parentId: 'saturn', systemId: 'sol' };
const create = target => AtlasScene.prototype.createOrbitStage.call({ state: { seed: 'ATLAS-7' }, camera: { aspect: 1.60 } }, target, 0, 0);
const stage = create(target);
const primary = stage.primary;
const ice = primary.geometry;
const light = primary.material.uniforms.uLight;
const plume = primary.children.find(x => x.name === 'enceladus-south-polar-ice-filaments');
const plumeMaterial = plume.material;
const vertices = plume.geometry;
assert.equal(plume.visible, true);

function element(tag) {
  return {
    tag, dataset: {}, attrs: new Map(), children: [], listeners: new Map(),
    style: { setProperty() {} },
    setAttribute(name, value) { this.attrs.set(name, value); },
    addEventListener(name, listener) { this.listeners.set(name, listener); },
    append(...kids) { for (const kid of kids) { kid.parent = this; this.children.push(kid); } },
    remove() { this.parent.children = this.parent.children.filter(kid => kid !== this); },
  };
}

const app = element('main');
app.ownerDocument = { createElement: element };
let drawn = 0;
const redraw = () => drawn++;
const attach = primary => syncEnceladusObservation(app, primary, redraw);
attach(primary);
const [panel] = app.children;
assert.equal(panel.dataset.enceladusObservation, 'enceladus');
const [row, statement, source] = panel.children;
const [withIce, without] = row.children;
const switchIce = withIce.listeners.get('click');
const hide = without.listeners.get('click');
assert.equal(withIce.textContent, '冰羽＋冰面');
assert.equal(without.attrs.get('aria-pressed'), 'false');
assert.match(statement.textContent, /卡西尼.*推演/);
assert.match(source.href, /^https:\/\/science\.nasa\.gov\//);
assert.equal(plume.visible, true, 'mount does not change natural image');
hide();
assert.equal(plume.visible, false);
assert.match(statement.textContent, /不代表停喷.*卡西尼.*推演/);
assert.equal(without.attrs.get('aria-pressed'), 'true');
assert.equal(withIce.attrs.get('aria-pressed'), 'false');
attach(primary);
assert.equal(app.children[0], panel, 'frame sync preserves selected omission');
assert.equal(plume.material, plumeMaterial);
assert.equal(plume.geometry, vertices);
assert.equal(primary.geometry, ice);
assert.equal(primary.material.uniforms.uLight, light);
assert.equal(plume.material.uniforms.uLight, light, 'unchanged shared light');
switchIce();
assert.equal(plume.visible, true);
hide();
assert.equal(drawn, 3);
attach(null);
assert.equal(plume.visible, true);
assert.equal(app.children.length, 0);
hide();
assert.equal(drawn, 3, 'stale clicks do not affect a different observation');
assert.equal(plume.visible, true);

const saturnOrbits = create({ id: 'saturn', body: saturn, systemId: 'sol' });
const sameLook = saturnOrbits.group.getObjectByName('grand-orbit-companion-moon:enceladus');
assert(sameLook.userData.naturalEnceladus);
attach(sameLook);
assert.equal(app.children.length, 0);
const generated = create({ ...target, body: { ...moon, procedural: true } });
attach(generated.primary);
assert.equal(app.children.length, 0);
attach(primary);
assert.equal(app.children[0].children[0].children[0].attrs.get('aria-pressed'), 'true');
attach(null);
generated.dispose();
saturnOrbits.dispose();
stage.dispose();
console.log('PASS Enceladus: native single-layer inspection, isolated direct scope, unchanged illumination and safe reset');
