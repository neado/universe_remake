import assert from 'node:assert/strict';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { PROTEUS_SAMPLE_KM } from '../src/scene/proteus-observation.js';
import { syncProteusObservation } from '../src/ui/proteus-observation.js';

const neptune = SOLAR_BODIES.find(p => p.id === 'neptune');
const target = (id,procedural=false) => ({
  id, body: neptune.moons.find(m => m.id === id),
  isMoon:true, parentId:'neptune', systemId:'sol', procedural,
});
const open = (raw,state={}) => AtlasScene.prototype.createOrbitStage.call({
  state:{seed:'ATLAS-7',...state}, camera:{aspect:1.6},
},raw,0,0);
assert.equal(PROTEUS_SAMPLE_KM,8);
const stage=open(target('proteus')), primary=stage.primary, uniforms=primary.material.uniforms;
assert(primary.userData.proteusVoyagerObservation);
assert.equal(uniforms.uProteusVoyager.value,0);
assert(uniforms.uLight.value.equals(stage.sunDir));
assert.equal(primary.geometry.index.count / 3, 10384);
assert.equal(primary.children.length,0);
assert(!primary.material.transparent && primary.material.depthWrite);

class Element {
  constructor(tag) {
    this.tagName=tag;
    this.attributes=new Map();
    this.listeners=new Map();
    this.children=[];
    this.dataset={};
    this.style={setProperty(name,value){this[name]=value;}};
  }
  setAttribute(name,value) { this.attributes.set(name,value); }
  addEventListener(type,fn) { this.listeners.set(type,fn); }
  append(...children) { for (const child of children) { child.parent=this; this.children.push(child); } }
  remove() { this.parent.children=this.parent.children.filter(x=>x!==this); this.parent=null; }
  click() { this.listeners.get('click')?.(); }
}
const app=new Element('div'); app.ownerDocument={createElement:tag=>new Element(tag)};
let redraws=0;
const sync=p=>syncProteusObservation(app,p,()=>redraws++);
sync(primary);
const panel=app.children[0], [row,note,link]=panel.children;
const [visible,coarse]=row.children;
assert.equal(app.children.length,1);
assert.equal(panel.dataset.proteusObservation,'proteus');
assert.equal(coarse.type,'button');
assert.equal(link.href,'https://www.jpl.nasa.gov/images/pia00055-1989n1/');
assert.equal(link.rel,'noopener noreferrer');
assert.equal(visible.attributes.get('aria-pressed'),'true');
coarse.click();
assert.equal(uniforms.uProteusVoyager.value,1);
assert.equal(coarse.attributes.get('aria-pressed'),'true');
assert.match(note.textContent,/采样示意，并非原片/);
sync(primary);
assert.equal(app.children[0],panel);
assert.equal(redraws,1);
visible.click();
assert.equal(uniforms.uProteusVoyager.value,0);
coarse.click();
sync(null);
assert.equal(app.children.length,0);
assert.equal(uniforms.uProteusVoyager.value,0);
coarse.click();
assert.equal(uniforms.uProteusVoyager.value,0);
assert.equal(redraws,3);

for (const raw of [target('triton'),target('nereid'),target('proteus',true),
                    {...target('proteus'),parentId:'saturn'}]) {
  const s=open(raw); sync(s.primary);
  assert(!s.primary.material.uniforms?.uProteusVoyager);
  assert.equal(app.children.length,0);
  s.dispose();
}
const distant=open({body:neptune,isMoon:false,systemId:'sol'});
const companion=distant.group.getObjectByName('grand-orbit-companion-moon:proteus');
assert(companion && !companion.material.uniforms?.uProteusVoyager);
sync(companion);
assert.equal(app.children.length,0);
distant.dispose();
stage.dispose();
console.log('PASS Proteus observation: 8 km calibration, scoped buttons, JPL citation, reversible modes and isolation');
