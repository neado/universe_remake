import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  CARINA_CONTROL_K,CARINA_DESIGN_K,carinaPhotonFraction,carinaTransmission,createCarinaObservation,isCarinaOrbit,
} from '../src/ui/carina-observation.js';
import {
  MYSTIC_MOUNTAIN_IMAGE_CREDIT,MYSTIC_MOUNTAIN_IMAGE_LICENSE,MYSTIC_MOUNTAIN_IMAGE_SOURCE,
  MYSTIC_MOUNTAIN_INFRARED_JPEG,MYSTIC_MOUNTAIN_INFRARED_SHA256,
  MYSTIC_MOUNTAIN_VISIBLE_JPEG,MYSTIC_MOUNTAIN_VISIBLE_SHA256,
} from '../src/ui/carina-observation-images.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';

const f=carinaPhotonFraction(CARINA_DESIGN_K),control=carinaPhotonFraction(CARINA_CONTROL_K);
assert.ok(Math.abs(f-.0190582035743)<1e-12, '21,500 K blackbody photon fraction by numerical quadrature');
assert.ok(Math.abs(control-5.061366591817e-10)<1e-16, '5,800 K blackbody photon fraction');
assert.equal(carinaPhotonFraction(0),0);
assert.equal(carinaPhotonFraction(NaN),0);
assert.ok(carinaPhotonFraction(26000)>f);
assert.ok(f>control*1e7);
assert.equal(carinaTransmission(0),1);
assert.equal(carinaTransmission(4,0),1);
assert.ok(Math.abs(carinaTransmission(2.8)-.0608100626252)<1e-12);
assert.ok(carinaTransmission(6)<carinaTransmission(2));
assert.ok(carinaTransmission(4,.2)>carinaTransmission(4,1));
assert.equal(carinaTransmission(6),carinaTransmission(99));
assert.ok(isCarinaOrbit('carina','carina-star'));
for(const ids of [['carina','carina-b'],['carina-pillars','car-star'],['solar','carina-star'],[null,null]]){
  assert.ok(!isCarinaOrbit(...ids));
}
assert.equal(createCarinaObservation('carina-star',null,null),null);
assert.equal(createCarinaObservation('car-lava',null,null),null);
const explore=STAR_SYSTEMS.find(s=>s.id==='carina-pillars');
assert.match(explore.distanceLy,/118\.4 LY（设定）/);
assert.match(explore.spectral,/虚构 B2 IV/);
const exploreStar=explore.wonders.find(w=>w.id==='car-star');
assert.ok(exploreStar.isStarAnchor);
assert.match(exploreStar.desc,/不是海山二/);
assert.deepEqual(exploreStar.pos,[0,16,-260]);assert.equal(exploreStar.radius,196);
const source = name => readFileSync(new URL(name,import.meta.url),'utf8');
const catalog=source('../src/data/star-systems-catalog.js');
const atlas=catalog.slice(catalog.indexOf("id: 'carina',"),catalog.indexOf("id: 'gargantua',"));
assert.match(atlas,/虚构的 B2 IV 蓝白亚巨星/);
assert.match(atlas,/temperatureK: 21500/);
const sights=source('../src/explore/sightseeing-manager.js');
const carinaSight=sights.slice(sights.indexOf("id: 'carina-pillars',"),sights.indexOf("id: 'gargantua-bh',"));
assert.match(carinaSight,/118\.4 LY（设定）/);
assert.doesNotMatch(carinaSight,/7,500|创生星云/);
assert.match(MYSTIC_MOUNTAIN_IMAGE_CREDIT,/M\. Livio and the Hubble 20th Anniversary Team \(STScI\)/);
assert.equal(MYSTIC_MOUNTAIN_IMAGE_SOURCE,'https://esahubble.org/images/heic1007b/');
assert.equal(MYSTIC_MOUNTAIN_IMAGE_LICENSE,'https://creativecommons.org/licenses/by/4.0/');
for(const [uri,sha,size] of [
  [MYSTIC_MOUNTAIN_VISIBLE_JPEG,MYSTIC_MOUNTAIN_VISIBLE_SHA256,64378],
  [MYSTIC_MOUNTAIN_INFRARED_JPEG,MYSTIC_MOUNTAIN_INFRARED_SHA256,68196],
]){
  const bytes=Buffer.from(uri.split(',')[1],'base64');
  assert.match(uri,/^data:image\/jpeg;base64,/);
  assert.equal(bytes.readUInt16BE(),0xffd8);assert.equal(bytes.length,size);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha);
}
assert.notEqual(MYSTIC_MOUNTAIN_VISIBLE_SHA256,MYSTIC_MOUNTAIN_INFRARED_SHA256);
console.log('Carina identity, H I photon tail, grey attenuation, licensed offline image provenance: PASS',
  {blackbody21500:f,blackbody5800:control,mixedSlabTransmission:carinaTransmission(2.8)});
