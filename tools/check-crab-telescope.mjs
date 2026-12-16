import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { addCrabTelescopeObservation, createCrabTelescopeDiagnostic, syncCrabTelescopeObservation } from '../src/explore/crab-telescope-observation.js';
import { remnantField } from '../src/scene/remnant-sky.js';

class Node {
  constructor(tag) { this.tag = tag; this.ownerDocument = doc; this.children = []; this.dataset = {}; this.events = {}; }
  appendChild(node) { node.parent = this; this.children.push(node); }
  remove() { this.parent.children = this.parent.children.filter(el => el !== this); }
  addEventListener(type, handler) { this.events[type] = handler; }
  setAttribute() {}
  event(type) { this.events[type]?.({}); }
}
const doc = { createElement: tag => new Node(tag) };
const original = new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  vertexShader: 'native vertex', fragmentShader: 'native fragment', uniforms: { uKind: { value: 7 } },
});
const target = { id: 'obs-m1', desc: 'original composite', mesh: { material: original } };
assert.equal(createCrabTelescopeDiagnostic({ ...target, id: 'obs-lmc' }), null);

const card = new Node('section'), desc = new Node('p');
addCrabTelescopeObservation(target, card, desc);
assert.equal(target.mesh.material, original);
assert.equal(card.children.length, 1);
const band = card.children[0].children[0];
assert.equal(band.value, '0');
assert.deepEqual(band.children.map(option => option.value), ['0', '1', '2', '3']);
band.value = '1';
band.event('change');
const material = target.mesh.material;
assert.notEqual(material, original);
assert.equal(material.blending, THREE.AdditiveBlending);
assert.equal(material.vertexShader, original.vertexShader);
assert.ok(material.fragmentShader.startsWith(remnantField));
assert.equal(material.uniforms.band.value, 1);
assert.match(desc.textContent, /示意/);
let materialDisposals = 0, noiseDisposals = 0;
material.addEventListener('dispose', () => materialDisposals++);
material.uniforms.field.value.addEventListener('dispose', () => noiseDisposals++);
for (const n of ['2', '3', '8', '0', '2']) {
  band.value = n;
  band.event('change');
  if (n === '8') {
    assert.equal(material.uniforms.band.value, 3);
  } else if (n === '0') {
    assert.equal(target.mesh.material, original);
    assert.equal(desc.textContent, target.desc);
  } else {
    assert.equal(target.mesh.material, material);
    assert.equal(material.uniforms.band.value, Number(n));
    assert.match(desc.textContent, /示意/);
  }
}
syncCrabTelescopeObservation('obs-m1');
assert.equal(target.mesh.material, material);
syncCrabTelescopeObservation(null);
assert.equal(target.mesh.material, original);
assert.equal(card.children.length, 0);
assert.deepEqual([materialDisposals, noiseDisposals], [1, 1]);
band.value = '1';
band.event('change');
assert.equal(target.mesh.material, original);
addCrabTelescopeObservation(target, card, desc);
assert.equal(card.children[0].children[0].value, '0');
assert.equal(original.fragmentShader, 'native fragment');
syncCrabTelescopeObservation('obs-m16');

const app = readFileSync(new URL('../src/explore/explore-app.js', import.meta.url), 'utf8');
assert.match(app, /addCrabTelescopeObservation\(ds, choicesEl, desc\)/);
assert.match(app, /syncCrabTelescopeObservation\(st.telescopeTargetId\)/);
console.log('PASS M1 telescope: native fallback, three remnant-field channels, safe transitions and disposal');
