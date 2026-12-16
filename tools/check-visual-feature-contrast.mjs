import assert from 'node:assert/strict';
import { createM31TelescopeMaterial } from '../src/explore/m31-telescope.js';
import { createM51TelescopeMaterial } from '../src/explore/m51-telescope.js';
import { create3C273TelescopeMaterial } from '../src/explore/3c273-telescope.js';
import { addGalaxyObservation, resetGalaxyObservation } from '../src/explore/galaxy-observation.js';

class TestButton {
  dataset = {};
  handlers = new Map();
  attributes = new Map();
  setAttribute(k,v) { this.attributes.set(k,v); }
  addEventListener(k,fn) { this.handlers.set(k,fn); }
  click() { this.handlers.get('click')?.(); }
}

globalThis.document = { createElement: name => { assert.equal(name,'button'); return new TestButton(); } };
let stale;
for (const [id,make,shape] of [
  ['obs-m31',createM31TelescopeMaterial,/ten \+ 0\.72 \* fifteen/],
  ['obs-m51',createM51TelescopeMaterial,/4\.5\*hii \+ stream\*0\.14/],
  ['obs-3c273',create3C273TelescopeMaterial,/uFeatureContrast \? 0\.0 : scope/],
]) {
  const material=make('void main(){ gl_Position=vec4(position, 1.0); }');
  assert.equal(material.uniforms.uFeatureContrast.value,false);
  assert.match(material.fragmentShader,shape);
  const item={id,mesh:{material},desc:'基础观测说明'};
  const description={textContent:item.desc};
  const list=[];
  addGalaxyObservation(item,{append:e=>list.push(e)},description);
  assert.equal(list.length,1);
  const [button]=list;
  if(stale){stale.button.click();assert.equal(stale.material.uniforms.uFeatureContrast.value,false);}
  assert.equal(button.attributes.get('aria-pressed'),'false');
  button.click();
  assert.equal(material.uniforms.uFeatureContrast.value,true);
  assert.equal(button.attributes.get('aria-pressed'),'true');
  assert.match(description.textContent,/示意/);
  button.click();
  assert.equal(description.textContent,item.desc);
  button.click();
  resetGalaxyObservation(id);
  assert.equal(material.uniforms.uFeatureContrast.value,true,'same active target must retain mode');
  resetGalaxyObservation();
  assert.equal(material.uniforms.uFeatureContrast.value,false,'leaving restores default mode');
  stale={button,material};
  material.dispose();
}
delete globalThis.document;
console.log('PASS M31/M51/3C 273: named contrast, visible model boundary, telescope lifecycle');
