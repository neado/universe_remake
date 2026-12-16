import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AdditiveBlending, DoubleSide } from 'three';
import { createCenaTelescopeMaterial } from '../src/explore/cena-telescope.js';
import { createQuintetTelescopeMaterial } from '../src/explore/quintet-telescope.js';
import {
  addQuintetCenaObservation, syncQuintetCenaObservation, QUINTET_LOCATORS,
} from '../src/explore/quintet-cena-observation.js';

const vertex = 'test vertex';
const quintet = createQuintetTelescopeMaterial(vertex);
const cena = createCenaTelescopeMaterial(vertex);
for (const material of [quintet, cena]) {
  assert.equal(material.vertexShader, vertex);
  assert.equal(material.blending, AdditiveBlending);
  assert.equal(material.side, DoubleSide);
  assert(material.transparent && !material.depthWrite);
}
const q = quintet.uniforms.uQuintetLocate;
const c = cena.uniforms.uCenaBand;
assert.equal(q.value, 0);
assert.equal(c.value, 0);
assert.deepEqual(QUINTET_LOCATORS.map(({ mode, x, y }) => [mode, x, y]), [
  [1, -.45, .19], [2, -.12, -.56], [3, .21, -.13], [4, .06, .015], [5, .30, .46], [6, .16, .21],
]);
for (const { mode, symbol, x, y } of QUINTET_LOCATORS) {
  const shader = quintet.fragmentShader;
  assert(shader.includes(`const vec2 ${symbol} = vec2(${x.toFixed(3)}, ${y.toFixed(3)});`));
  assert(shader.includes(`p - ${symbol}`));
  assert(shader.includes(`if (uQuintetLocate == ${mode}) focus = ${symbol};`));
}
assert.match(cena.fragmentShader, /if \(uCenaBand == 1\)/);
assert.match(cena.fragmentShader, /nearFold[\s\S]*farFold[\s\S]*skewEnds/);

function element(tag) {
  return {
    tag, dataset: {}, attrs: {}, events: new Map(), children: [], value: '',
    appendChild(el) { el.parent = this; this.children.push(el); },
    setAttribute(name, value) { this.attrs[name] = value; },
    addEventListener(name, fn) { this.events.set(name, fn); },
    removeEventListener(name, fn) {
      assert.equal(this.events.get(name), fn);
      this.events.delete(name);
    },
    remove() { this.parent.children = this.parent.children.filter(el => el !== this); },
  };
}
const choices = element('div');
choices.ownerDocument = { createElement: element };
const description = { textContent: '原始视图' };
const toQuintet = { id: 'obs-stephan', desc: '原始视图', mesh: { material: quintet } };
const toCena = { id: 'obs-cena', desc: '可见光说明', mesh: { material: cena } };
addQuintetCenaObservation(toQuintet, choices, description);
const select = choices.children[0];
assert.equal(select.tag, 'select');
assert.equal(select.children.length, 7);
assert.equal(select.value, '0');
for (const locator of QUINTET_LOCATORS) {
  select.value = String(locator.mode);
  select.events.get('change')();
  assert.equal(q.value, locator.mode);
  assert.equal(description.textContent, locator.detail);
}
select.value = '0';
select.events.get('change')();
assert.equal(description.textContent, toQuintet.desc);
assert.equal(q.value, 0);
select.value = '4';
const stale = select.events.get('change');
stale();
syncQuintetCenaObservation('obs-stephan');
assert.equal(q.value, 4);
assert.equal(choices.children.length, 1);
let stopped = 0;
const stopPropagation = () => stopped++;
select.events.get('keydown')({ code: 'ArrowDown', stopPropagation });
select.events.get('keydown')({ code: 'Escape', stopPropagation });
assert.equal(stopped, 1);

addQuintetCenaObservation(toCena, choices, description);
assert.equal(q.value, 0);
assert.equal(select.events.size, 0);
stale();
assert.equal(q.value, 0);
const [button] = choices.children;
assert.equal(button.tag, 'button');
assert.equal(button.attrs['aria-pressed'], 'false');
button.events.get('click')();
assert.equal(c.value, 1);
assert.equal(button.attrs['aria-pressed'], 'true');
assert.match(description.textContent, /假色.*平行四边形.*不是实测通量/);
button.events.get('click')();
assert.equal(c.value, 0);
assert.equal(description.textContent, toCena.desc);
button.events.get('click')();
syncQuintetCenaObservation(null);
assert.equal(c.value, 0);
assert.equal(choices.children.length, 0);
addQuintetCenaObservation({ id: 'obs-other', mesh: { material: cena } }, choices, description);
assert.equal(choices.children.length, 0);

const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
assert.match(scene, /sp\.shaderKind\s*===\s*9\s*\?\s*createQuintetTelescopeMaterial\(vertexShader\)/);
assert.match(scene, /sp\.shaderKind\s*===\s*12\s*\?\s*createCenaTelescopeMaterial\(vertexShader\)/);
quintet.dispose();
cena.dispose();
console.log('PASS: 6 render-space locators, MIRI toggle and press semantics, per-target materials, keyboard guard and reset paths');
