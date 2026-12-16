// Validate input lifecycle using a minimal DOM. See docs/STELLAR_TRIAD_OBSERVATIONS.md for visual comparison.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStellarTriadDiagnostic } from '../src/explore/stellar-triad-shader.js';
import { addStellarTriadObservation, syncStellarTriadObservation } from '../src/explore/stellar-triad-observation.js';

class Node {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.events = {}; this.children = []; this.dataset = {}; this.ownerDocument = doc; }
  appendChild(child) { this.children.push(child); child.parent = this; }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this);
    this.parent = null;
  }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener(name, handler) { this.events[name] = handler; }
  dispatch(name, event) { this.events[name]?.(event); }
}
const doc = { createElement: tag => new Node(tag) };
function target(id) {
  return {
    id: 'obs-' + id, desc: 'default ' + id,
    mesh: { material: {
      isShaderMaterial: true,
      vertexShader: 'original vertex',
      fragmentShader: 'original fragment',
      uniforms: { kind: { value: id } },
      clones: 0,
      clone() {
        ++this.clones;
        return { vertexShader: this.vertexShader, dispose() { this.disposals = (this.disposals ?? 0) + 1; } };
      },
    } },
  };
}

const choices = new Node('main');
const decr = new Node('p');
const m13 = target('m13'), m16 = target('m16'), m57 = target('m57');
const [a, b, c] = [m13, m16, m57].map(x => x.mesh.material);
const unrelated = target('m1');

addStellarTriadObservation(m13, choices, decr);
assert.equal(choices.children.length, 1);
assert.equal(m13.mesh.material, a);
assert.equal(a.clones, 0, 'no alternate compiles on entry');
const blur = choices.children[0];
blur.dispatch('click');
const blurred = m13.mesh.material;
assert.equal(a.clones, 1);
assert.equal(blur.attrs['aria-pressed'], 'true');
assert.equal(blurred.uniforms.uTriadMode.value, 0.017);
assert.equal(blurred.vertexShader, a.vertexShader);
assert.match(blurred.fragmentShader, /width \* width \/ area/);
assert.match(decr.textContent, /同一批星点/);
blur.dispatch('click');
assert.equal(m13.mesh.material, a);
assert.equal(decr.textContent, m13.desc);
assert.equal(blur.attrs['aria-pressed'], 'false');
blur.dispatch('click');
assert.equal(m13.mesh.material, blurred);
assert.equal(a.clones, 1, 'reuses the clone on the same open target');
syncStellarTriadObservation('obs-m13');
assert.equal(m13.mesh.material, blurred);

addStellarTriadObservation(m16, choices, decr);
assert.equal(blurred.disposals, 1);
assert.equal(m13.mesh.material, a);
blur.dispatch('click');
assert.equal(m13.mesh.material, a, 'a detached button cannot switch modes');
const [vis, nir] = choices.children;
vis.dispatch('click');
const split = m16.mesh.material;
assert.equal(split.uniforms.uTriadMode.value, 1);
assert.match(split.fragmentShader, /transmission = exp\(-dust \* mix\(1\.68, 0\.47, nir\)\)/);
nir.dispatch('click');
assert.equal(m16.mesh.material, split);
assert.equal(split.uniforms.uTriadMode.value, 2);
assert.equal(vis.attrs['aria-pressed'], 'false');
assert.equal(nir.attrs['aria-pressed'], 'true');
assert.match(decr.textContent, /近红外假色/);
syncStellarTriadObservation(null);
assert.equal(m16.mesh.material, b);
assert.equal(split.disposals, 1);
assert.equal(choices.children.length, 0);

addStellarTriadObservation(m57, choices, decr);
const [model, label] = choices.children;
assert.equal(label.hidden, true);
assert.equal(m57.mesh.material, c);
const slider = label.children[0];
model.dispatch('click');
const shell = m57.mesh.material;
assert.equal(label.hidden, false);
assert.match(shell.fragmentShader, /sheet.*triadBell/);
assert.match(shell.fragmentShader, /dwarf = exp\(-dot\(p,p\)/);
slider.value = '81';
slider.dispatch('input');
assert.equal(slider.attrs['aria-valuetext'], '偏离极轴 81 度');
assert.ok(Math.abs(shell.uniforms.uTriadAngle.value - (81 * Math.PI / 180)) < 1e-10);
assert.match(decr.textContent, /81°/);
let stopped = false;
slider.dispatch('keydown', { key: 'ArrowRight', stopPropagation() { stopped = true; } });
assert.equal(stopped, true);
stopped = false;
slider.dispatch('keydown', { key: 'Escape', stopPropagation() { stopped = true; } });
assert.equal(stopped, false);
model.dispatch('click');
assert.equal(label.hidden, true);
assert.equal(m57.mesh.material, c);
addStellarTriadObservation(unrelated, choices, decr);
assert.equal(shell.disposals, 1);
assert.equal(m57.mesh.material, c);
assert.equal(createStellarTriadDiagnostic(unrelated), null);
assert.equal(choices.children.length, 0);

addStellarTriadObservation(m57, choices, decr);
const restartSlider = choices.children[1].children[0];
assert.equal(restartSlider.value, '7');
choices.children[0].dispatch('click');
assert.ok(Math.abs(m57.mesh.material.uniforms.uTriadAngle.value - (7 * Math.PI / 180)) < 1e-10);
syncStellarTriadObservation('obs-3c273');
assert.equal(m57.mesh.material, c);
assert.equal(choices.children.length, 0);
assert.equal(c.fragmentShader, 'original fragment');
const app = readFileSync(new URL('../src/explore/explore-app.js', import.meta.url), 'utf8');
assert.match(app, /addStellarTriadObservation\(ds, choicesEl, (?:desc|document.getElementById\('scan-desc'\))\)/);
assert.match(app, /(?:const|let) desc = document.getElementById\('scan-desc'\)/);
assert.match(app, /syncStellarTriadObservation\(st.telescopeTargetId\)/);
console.log('PASS: M13/M16/M57 diagnostic attach, switch, reset, reentry, and main UI hooks');
