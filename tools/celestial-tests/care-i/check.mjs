import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CARE_ID, CARE_SYSTEM, syncKeelIceObservation } from '../../../src/celestial-observers/care-i/index.js';
import { CHANNELS, SITES, geology, measure } from '../../../src/celestial-observers/care-i/model.js';
import { EUROPA_FRAME } from '../../../src/celestial-observers/care-i/europa-reference.js';
import { readFileSync } from 'node:fs';
assert.equal(CARE_ID,'care-i'); assert.equal(CARE_SYSTEM,'carina');
const catalog=readFileSync(new URL('../../../src/data/star-systems-catalog.js',import.meta.url),'utf8');
assert.match(catalog,/id:\s*'carina-e'[\s\S]{0,900}id:\s*'care-i', name:\s*'Keel Ice'/);
const fake={};
for(const target of ['carina-e','carina-f','car-star','card-i']) assert.doesNotThrow(()=>syncKeelIceObservation(fake,'carina',target,()=>{}));
assert.doesNotThrow(()=>syncKeelIceObservation(fake,'sirius','care-i',()=>{}));
for (const s of SITES) {
 const z=geology(s.x,s.y);
 for(const grain of [0,.42,1]) for(const cover of [0,.58,1]) {
  for(const channel of Object.keys(CHANNELS)){
   const a=measure(z,grain,cover,channel);
   assert.ok([a.cont,a.refl,a.depth,a.grain,a.cover].every(Number.isFinite));
   assert.ok(a.cont>0&&a.cont<=1&&a.refl>0&&a.refl<=1);
   assert.ok(Math.abs(a.depth-(1-a.refl/a.cont))<1e-12);
  }
  assert.equal(measure(z,grain,cover,'continuum').depth,0);
  assert.ok(measure(z,grain,cover,'ice15').depth < measure(z,grain,cover,'ice20').depth);
 }
 assert.ok(measure(z,1,.25,'ice20').depth > measure(z,0,.25,'ice20').depth);
 assert.ok(measure(z,.5,1,'ice20').depth < measure(z,.5,0,'ice20').depth);
}
assert.ok(geology(SITES[2].x,SITES[2].y).dark > .60, 'C crosshair samples the actual procedural dark seam');
assert.equal(createHash('sha256').update(Buffer.from(EUROPA_FRAME.split(',')[1],'base64')).digest('hex'),
 'b68362878e3c54b576d4993a1af63f6b5e5f4124df127daa7da2d0590cb8ae0b');
console.log('PASS: exact fictional satellite route, band-depth definition, grain/cover response, original NASA/JPL JPEG identity');
