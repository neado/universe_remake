import assert from 'node:assert/strict';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { isSiriusIV, cloudLayerModel as model, cloudRadiance, sources } from '../../../src/celestial-observers/sirius-4/index.js';
const spec=STAR_SYSTEMS_CATALOG.find(s=>s.id==='sirius');
const body=spec.planets.find(p=>p.id==='sirius-4');
assert.equal(body.realRadiusKm,24200);
assert.equal(body.moons[0].id,'sir4-i');
assert(isSiriusIV(spec,body));
const native=buildIntraSystemWarpTargets(spec).find(p=>p.id===body.id);
assert(isSiriusIV(spec,native));
assert(!isSiriusIV(spec,{...native,body:{...body,id:'invalid'}}));
assert(!isSiriusIV({...spec,isCatalogPreset:false},body));
assert(!isSiriusIV(spec,{...body,systemId:'not-sirius'}));
assert(!isSiriusIV(spec,{...body,landable:true}));
for(const p of spec.planets.filter(p=>p!==body))assert(!isSiriusIV(spec,p));
assert(!isSiriusIV(spec,body.moons[0]));
assert(!isSiriusIV(null,body));
assert(!isSiriusIV(spec,null));
for(const view of ['direct','slant']){
  const [hi,mid,deep]=['high','middle','deep'].map(layer=>model({view,layer}));
  assert(hi.contrastRatio>mid.contrastRatio && mid.contrastRatio>deep.contrastRatio);
  assert(hi.band.cloud>mid.band.cloud && mid.band.cloud>deep.band.cloud);
  assert.equal(hi.band.deck,deep.band.deck);
  assert(Math.abs(hi.band.cloud-mid.band.cloud)>Math.abs(hi.window.cloud-mid.window.cloud));
  for(const transfer of [hi.band,deep.band,hi.window,deep.window]){
    assert(cloudRadiance(.6,.9,.7,transfer)>cloudRadiance(.6,.9,0,transfer));
    assert.equal(cloudRadiance(.6,.9,0,transfer),.6*transfer.deck);
  }
}
const straight=model(), slant=model({layer:'high',view:'slant'}), off=model({layer:'high',view:'slant',methane:false});
assert(slant.airmass>straight.airmass && slant.band.deck<straight.band.deck && slant.contrastRatio>straight.contrastRatio);
assert.deepEqual(off.window,off.band);
assert.equal(off.contrastRatio,1);
assert.equal(cloudRadiance(.6,.9,.7,off.band),cloudRadiance(.6,.9,.7,off.window));
assert.match(sources.neptune,/science\.nasa\.gov/);
console.log('PASS Sirius IV identity/layer controls, normalized scatter, longer path, no-absorber and source scope');
