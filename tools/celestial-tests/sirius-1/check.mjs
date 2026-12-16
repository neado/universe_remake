import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { sodiumLines,sources,sodiumBoundary,isSiriusI,modelSpectrum,modelWindow,modelPeakCount,
  syncSiriusIObservation } from '../../../src/celestial-observers/sirius-1/index.js';

const system=getStarSystemPreset('sirius');
const choices=buildIntraSystemWarpTargets(system);
const target=choices.find(c=>c.id==='sirius-1');
assert(target && isSiriusI(system,target));
assert(!isSiriusI({id:'sirius'},target));
assert(!isSiriusI({...system,procedural:true},target));
assert(!isSiriusI(system,{...target,systemId:'wrong'}));
assert(!isSiriusI(system,{...target,isMoon:true}));
assert(!isSiriusI(system,{...target,body:{...target.body,procedural:true}}));
for(const neighbor of choices.filter(c=>c.id!=='sirius-1'))assert(!isSiriusI(system,neighbor));
assert.deepEqual(sodiumLines.map(n=>n.nm),[588.995,589.5924]);
assert.equal(modelPeakCount(.12),2);
assert.equal(modelPeakCount(.88),1);
assert.equal(modelPeakCount(.12,false),0);
assert(modelWindow('d2',.12).mean>modelWindow('d1',.12).mean);
assert(modelWindow('d1',.12).mean>modelWindow('nearby',.12).mean);
assert.equal(modelWindow('d2',.12,false).mean,.125);
assert.equal(modelWindow('nearby',.88,false).mean,.125);
assert(Number.isFinite(modelSpectrum(589,NaN)));
function integral(w){
 let sum=0;
 for(let x=586;x<=593;x+=.001)sum+=(modelSpectrum(x,w)-.125)*.001;
 return sum;
}
for(const w of [.08,.12,.38,.88,1]){
 assert(Math.abs(integral(w)-.112)<.00001,'do not remove line area when broadening');
}
assert.match(sodiumBoundary,/实测双星.*虚构设定.*钠原子谱线.*不是天狼星光谱/);
assert.match(sources.lab,/nist\.gov/);
assert.match(sources.mercury,/mercurys-sodium-tail/);
assert.match(sources.binary,/white-dwarf-star/);

class Fake {
 constructor(doc){this.ownerDocument=doc;this.children=[];this.attrs={};this.handlers={};}
 setAttribute(k,v){this.attrs[k]=v;if(k==='value')this.value=v;}
 addEventListener(k,f){this.handlers[k]=f;}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}}
 get isConnected(){return this.root || this.parent?.isConnected || false;}
 showModal(){this.open=true;}
 close(){if(this.open){this.open=false;this.handlers.close?.();}}
 click(){this.handlers.click?.();}
 focus(){this.ownerDocument.focused=this;}
}
const doc={
 createElement(){return new Fake(doc);},createElementNS(){return new Fake(doc);},
 createTextNode(text){const t=new Fake(doc);t.textContent=text;return t;},
 querySelector(){return doc.head.children[0];},
};doc.head=new Fake(doc);
const app=new Fake(doc);app.root=true;
function find(n,k,v){if(n.attrs[k]!=null && (v==null||n.attrs[k]===v))return n;for(const c of n.children){const x=find(c,k,v);if(x)return x;}return null;}
let releases=0;
syncSiriusIObservation(app,system,target,()=>releases++);
syncSiriusIObservation(app,system,target,()=>releases++);
const launch=find(app,'data-sirius-na-observation');
assert(launch);
assert.equal(app.children.length,1);
launch.click();
assert.equal(releases,1);
let dialog=find(app,'data-sirius-na-dialog');
assert(dialog.open);
assert.match(find(dialog,'data-sirius-na-output').textContent,/双峰可分.*0\.515/);
find(dialog,'data-sirius-na-band','d1').click();
assert.match(find(dialog,'data-sirius-na-output').textContent,/D₁.*0\.333/);
find(dialog,'data-sirius-na-preset','0.88').click();
assert.match(find(dialog,'data-sirius-na-output').textContent,/双线混叠.*0\.188/);
find(dialog,'data-sirius-na-signal').click();
assert.match(find(dialog,'data-sirius-na-output').textContent,/连续谱参照.*0\.125/);
const range=find(dialog,'data-sirius-na-width'); range.value='0.29';range.handlers.input();
assert.match(range.attrs['aria-valuetext'],/0\.29.*连续谱/);
find(dialog,'data-sirius-na-close').click();
assert.equal(doc.focused,launch);
assert(!find(app,'data-sirius-na-dialog'));
launch.click();
dialog=find(app,'data-sirius-na-dialog');
assert.match(find(dialog,'data-sirius-na-output').textContent,/双峰可分.*D₂.*0\.515/);
syncSiriusIObservation(app,null,null);
assert.equal(app.children.length,0);assert(!dialog.open);
launch.click();
assert.equal(app.children.length,0);
assert.equal(doc.head.children.length,1);
console.log('PASS fictional Sirius I only; lab wavelengths, broadening/conserved area, continuum, labels and modal reset.');
