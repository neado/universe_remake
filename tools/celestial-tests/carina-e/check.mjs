import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {carinaEReference,carinaEGamma,carinaELorentz,carinaEFlux,carinaEDetectorFlux,
  carinaEMatchCore,carinaEEquivalentWidth,isCarinaESpectrum} from '../../../src/celestial-observers/carina-e/index.js';
import {IRWIN_FIGURE_PNG,IRWIN_FIGURE_SHA256} from '../../../src/celestial-observers/carina-e/reference-spectra.js';

assert(isCarinaESpectrum('carina','carina-e'));
for(const [s,i] of [['carina','carina-b'],['carina','care-i'],['carina-pillars','car-icegiant'],
  ['sirius','sirius-4'],['carina','carina-f'],[null,null]])assert(!isCarinaESpectrum(s,i));
const c=getStarSystemPreset('carina').planets.find(p=>p.id==='carina-e');
assert.match(c.name,/深蓝冰巨星/);assert(c.hasRing&&!c.landable);
const a={pressure:.45,column:.65,haze:.12},b={...a,pressure:2.5};
assert(Object.isFrozen(carinaEReference));
assert(carinaEGamma(b.pressure)>carinaEGamma(a.pressure));
assert(carinaEFlux(0,b)>carinaEFlux(0,a));
assert(carinaEFlux(1.2,b)<carinaEFlux(1.2,a));
for(const p of [.12,2.6]){
  let sum=0;
  for(let i=-20000;i<20000;i++)sum+=carinaELorentz((i+.5)*.01,p)*.01;
  assert(Math.abs(1-sum)<.004);
}
const matched={pressure:2.55,haze:.34};matched.column=carinaEMatchCore(matched.pressure,matched.haze);
assert(Math.abs(carinaEFlux(0,matched)-carinaEFlux(0,a))<1e-10);
assert(100*(carinaEFlux(1.2,a)-carinaEFlux(1.2,matched))>10);
assert(carinaEFlux(0,{...a,haze:.42})>carinaEFlux(0,a));
assert(carinaEDetectorFlux(0,a,true)>carinaEFlux(0,a));
assert(carinaEEquivalentWidth(a)>0);
assert(Math.abs(carinaEEquivalentWidth(a,true)-carinaEEquivalentWidth(a))<.01);
assert.equal(carinaEFlux(1.25,a),carinaEFlux(-1.25,a));
const bytes=Buffer.from(IRWIN_FIGURE_PNG.split(',')[1],'base64');
assert.equal(bytes.length,106298);
assert.equal(bytes.readUInt32BE(16),913);assert.equal(bytes.readUInt32BE(20),613);
assert.equal(createHash('sha256').update(bytes).digest('hex'),IRWIN_FIGURE_SHA256);
console.log('PASS: exact fictional ID, area-normalized pressure wings, matched core vs wing, haze, detector, original-science figure hash');
