import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AdditiveBlending, DoubleSide } from 'three';
import { createM104TelescopeMaterial } from '../src/explore/m104-telescope.js';
import { addM104Observation, resetM104Observation } from '../src/explore/m104-observation.js';

const vertex = 'void main(){}';
const material = createM104TelescopeMaterial(vertex);
assert.equal(material.vertexShader,vertex);
assert.equal(material.blending,AdditiveBlending);
assert.equal(material.side,DoubleSide);
assert(material.transparent && !material.depthWrite);
assert.deepEqual(Object.keys(material.uniforms), ['uM104Band']);
assert.equal(material.uniforms.uM104Band.value,0);

const scene = readFileSync(new URL('../src/explore/explore-scene.js',import.meta.url), 'utf8');
const entry = scene.slice(scene.indexOf("id: 'obs-m104'"),scene.indexOf("id: 'obs-m13'"));
assert.match(entry,/new THREE\.Vector3\(0\.58, 0\.32, -0\.75\)\.normalize\(\)/);
assert.match(entry,/size: 270,[\s\n]*shaderKind: 1,/);
assert.match(scene,/sp\.shaderKind === 1 \? createM104TelescopeMaterial\(vertexShader\)/);

const target = {desc:'可见光说明',mesh:{material}};
let panel = null;
const info = {textContent:target.desc};
const button = () => ({
  attrs: new Map(),
  setAttribute(key,value) { this.attrs.set(key,value); },
  addEventListener(type,fn) { assert.equal(type,'click'); this.click=fn; },
});
function makeChoices() {
  return { ownerDocument: { createElement(tag) { assert.equal(tag,'button'); return button(); } },
    appendChild(b){ panel=b; } };
}
const choices = makeChoices();
addM104Observation(target, choices, info);
assert.equal(panel.type,'button');
assert.equal(panel.attrs.get('aria-pressed'),'false');
panel.click();
assert.equal(material.uniforms.uM104Band.value,1);
assert.equal(panel.attrs.get('aria-pressed'),'true');
assert.match(info.textContent,/MIRI 中红外示意（假色）/);
panel.click();
assert.equal(material.uniforms.uM104Band.value,0);
assert.equal(info.textContent,target.desc);
panel.click();
const stale = panel;
resetM104Observation();
assert.equal(material.uniforms.uM104Band.value,0);
stale.click();
assert.equal(material.uniforms.uM104Band.value,0);
addM104Observation({desc:'unrelated',mesh:{material:{uniforms:{}}}}, choices, info);
assert.equal(panel,stale,'other materials do not add a comparison');
const otherMaterial=createM104TelescopeMaterial(vertex);
addM104Observation({...target,mesh:{material:otherMaterial}}, choices, info);
panel.click();
stale.click();
assert.equal(otherMaterial.uniforms.uM104Band.value,1);
assert.equal(material.uniforms.uM104Band.value,0);
resetM104Observation();
assert.equal(otherMaterial.uniforms.uM104Band.value,0);
material.dispose();
otherMaterial.dispose();
console.log('PASS M104: unchanged target, separate observation modes, accessible toggle and reset');
