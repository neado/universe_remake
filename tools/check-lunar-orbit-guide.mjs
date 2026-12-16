import assert from 'node:assert/strict';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { enableLunarOrbitGuide, lunarObservationNotes, lunarObservationSource } from '../src/scene/lunar-orbit-guide.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';

const earth = SOLAR_BODIES.find(b=>b.id==='earth');
const moon = earth.moons.find(b=>b.id==='moon');
const target = {id:'moon',systemId:'sol',parentId:'earth',body:moon,isMoon:true};
function stage(raw=target,state={}) {
  return AtlasScene.prototype.createOrbitStage.call({
    state:{seed:'ATLAS-7',...state},camera:{aspect:1.6},
  },raw,0,0);
}
assert.match(lunarObservationSource,/^https:\/\/science\.nasa\.gov\/moon\//);
assert.match(lunarObservationNotes[1],/玄武岩.*程序示意/);
const moonStage=stage();
const globe=moonStage.primary, material=globe.material, uniform=material.uniforms.uIceMode;
assert(globe.userData.lunarOrbitGuide);
assert.equal(uniform?.value,0);
assert.equal(globe.geometry.index.count/3,10384);
assert.equal(globe.children.length,0);
assert.match(material.fragmentShader,/if \(uIceMode != 0\) color = iceObservation/);
assert.equal(enableLunarOrbitGuide(globe),globe);
assert.equal(material.uniforms.uIceMode,uniform);

class El {
  constructor(tag){this.tag=tag;this.children=[];this.style={setProperty(){}};this.attributes={};this.handlers={};this.dataset={};}
  append(...nodes){nodes.forEach(n=>{this.children.push(n);n.parent=this;});}
  setAttribute(name,value){this.attributes[name]=value;}
  addEventListener(key,handler){this.handlers[key]=handler;}
  click(){this.handlers.click?.();}
  remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
}
const app=new El('div');
app.ownerDocument={createElement:tag=>new El(tag)};
let redraws=0;
syncIceObservation(app,globe,()=>redraws++);
assert.equal(app.children.length,1);
const panel=app.children[0];
assert.equal(panel.dataset.iceObservation,'moon');
const row=panel.children[0], note=panel.children[1];
assert.equal(row.children.length,4);
for (const index of [1,2,3,0]) {
  const btn=row.children[index];
  btn.click();
  assert.equal(btn.attributes['aria-pressed'],'true');
  assert.equal(uniform.value,index);
  assert.match(note.textContent,/示意/);
}
row.children[3].click();
assert.match(note.textContent,/反照率差异/);
assert.equal(redraws,5);
syncIceObservation(app,null);
assert.equal(uniform.value,0);
assert.equal(app.children.length,0);
row.children[3].click();
assert.equal(uniform.value,0);
assert.equal(redraws,5);
for (const [raw,state] of [
  [{...target,procedural:true},{}],[{...target,parentId:'saturn'},{}],[target,{scaleId:7}],
  [{id:'earth',body:earth,isMoon:false,systemId:'sol'},{}],
]) {
  const other=stage(raw,state);
  assert(!other.primary.material?.uniforms?.uIceMode);
  assert(!other.primary.userData.lunarOrbitGuide);
  const companion=other.group.getObjectByName('grand-orbit-companion-moon:moon');
  if (companion) assert(!companion.material.uniforms.uIceMode);
  syncIceObservation(app,other.primary);
  assert.equal(app.children.length,0);
  other.dispose();
}
const approach=AtlasScene.prototype.createApproachGlobe.call({state:{selectedPlanet:'earth',selectedMoon:'moon'}},{...target,visualBody:moon});
assert(!approach.material.uniforms.uIceMode);
approach.geometry.dispose();approach.material.dispose();moonStage.dispose();
console.log('PASS lunar direct observation: existing 10,384-triangle moon, four modes, science labels, reset and isolation');
