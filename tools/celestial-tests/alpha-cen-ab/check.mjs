import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
  alphaCloudField, alphaCloudSpectrum, centerToGeo, cloudProbes, isAlphaCenOuterOrbit,
} from '../../../src/celestial-observers/alpha-cen-ab/index.js';
import {GALILEO_JPEG,GALILEO_SHA256,GALILEO_CREDIT,GALILEO_SOURCE} from '../../../src/celestial-observers/alpha-cen-ab/galileo-jupiter.js';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';

assert(isAlphaCenOuterOrbit('alpha-centauri','alpha-cen-ab'));
for(const [s,b] of [['alpha-centauri','alpha-centauri-star'],['alpha-centauri','acen-i'],
  ['alpha-centauri','proxima-b'],['sirius','alpha-cen-ab'],[null,null]])assert(!isAlphaCenOuterOrbit(s,b));
const body=getStarSystemPreset('alpha-centauri').planets.find(p=>p.id==='alpha-cen-ab');
assert.match(body.name,/气巨星 · 虚构/);assert.equal(body.kind,'gas-giant');assert.equal(body.landable,false);
const at=key=>{
  const p=cloudProbes[key];
  return alphaCloudField(p.lon,p.lat);
};
const gap=alphaCloudSpectrum(at('gap')),bank=alphaCloudSpectrum(at('bank'));
assert(gap.visible<.23&&gap.thermal>.86);
assert(bank.visible>.9&&bank.methane>.7&&bank.thermal<.12);
assert(alphaCloudSpectrum(at('bank'),.35).thermal>alphaCloudSpectrum(at('bank'),1).thermal);
assert(alphaCloudSpectrum(at('bank'),2.2).thermal<alphaCloudSpectrum(at('bank'),1).thermal);
assert(alphaCloudSpectrum(at('bank'),1,.28).thermal<alphaCloudSpectrum(at('bank'),1,1).thermal);
assert(alphaCloudSpectrum(at('bank'),1,.28).methane<alphaCloudSpectrum(at('bank'),1,1).methane);
for(const lat of [-70,-20,0,22,64]){
  for(const key of ['tau','high','pigment','weather'])
    assert(Math.abs(alphaCloudField(-180,lat)[key]-alphaCloudField(180,lat)[key])<1e-10,key);
}
assert.deepEqual(centerToGeo(274,156,0),{lon:0,lat:0,mu:1});
assert(Math.abs(centerToGeo(274,156,99).lon-99)<1e-12);
assert.equal(centerToGeo(40,156,0),null);
const bytes=Buffer.from(GALILEO_JPEG.split(',')[1],'base64');
assert.equal(bytes.readUInt16BE(),0xffd8);
assert.equal(bytes.length,50238);
assert.equal(createHash('sha256').update(bytes).digest('hex'),GALILEO_SHA256);
assert.equal(GALILEO_CREDIT,'NASA/JPL-Caltech');
assert.match(GALILEO_SOURCE,/pia01114/);
console.log('PASS: exact fictional giant, methane/high cloud vs thermal window reversal, opacity/projected path and seam, NASA/JPL asset hash');
