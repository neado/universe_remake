import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import {
  isCarinaLavaOrbit,lavaRelativeRadiance,lavaCoolingAge,lavaBin,createCarinaLavaObservation,
} from '../src/ui/carina-lava-observation.js';
import {
  CHORS_PATERA_JPEG,CHORS_PATERA_JPEG_SHA256,CHORS_PATERA_LICENSE,CHORS_PATERA_SOURCE,CHORS_PATERA_CREDIT,
} from '../src/ui/carina-lava-observation-image.js';

assert.ok(isCarinaLavaOrbit('carina','carina-b'));
for (const ids of [['carina-pillars','car-lava'],['carina','carina-star'],['carina','carina-c'],['vega','carina-b']]) {
  assert.ok(!isCarinaLavaOrbit(...ids));
}
assert.equal(createCarinaLavaObservation('carina-b',null,null),null);
assert.equal(createCarinaLavaObservation('car-star',null,null),null);
assert.equal(lavaRelativeRadiance(0,4.8),0);
assert.equal(lavaRelativeRadiance(1450,3.5),1);
assert.equal(lavaRelativeRadiance(1450,4.8),1);
assert.ok(lavaRelativeRadiance(720,3.5)<lavaRelativeRadiance(720,4.8));
assert.ok(lavaRelativeRadiance(1280,4.8)>lavaRelativeRadiance(720,4.8));
assert.equal(lavaCoolingAge(0),1350);
assert.ok(lavaCoolingAge(.2)>lavaCoolingAge(.8));
assert.ok(lavaCoolingAge(1)>655);
const oneHigh=Float32Array.of(.01,.01,.01,1);
assert.equal(lavaBin(oneHigh,2,2,1),oneHigh);
const b=lavaBin(oneHigh,2,2,2);
assert.ok(b[0]>.01&&b[0]<1);
assert.ok(b.every(q=>Math.abs(q-.2575)<1e-7));
const uneven=lavaBin(Float32Array.of(1,0,1,0,1,0),3,2,2);
assert.deepEqual(Array.from(uneven),[.5,.5,.5,.5,.5,.5]);
const image=Buffer.from(CHORS_PATERA_JPEG.split(',')[1],'base64');
assert.equal(image.readUInt16BE(),0xffd8);
assert.equal(image.length,138727);
assert.equal(createHash('sha256').update(image).digest('hex'),CHORS_PATERA_JPEG_SHA256);
assert.match(CHORS_PATERA_CREDIT,/Mura et al\. \(2024\), Fig\. 5 B\/C/);
assert.equal(CHORS_PATERA_LICENSE,'https://creativecommons.org/licenses/by/4.0/');
assert.equal(CHORS_PATERA_SOURCE,'https://doi.org/10.1038/s43247-024-01486-5');
const atlas=getStarSystemPreset('carina').planets.find(p=>p.id==='carina-b');
const explore=STAR_SYSTEMS.find(s=>s.id==='carina-pillars').wonders.find(p=>p.id==='car-lava');
assert.match(atlas.name,/虚构/);
assert.match(explore.kind,/Carina b.*虚构/);
assert.match(explore.desc,/均非天文观测/);
assert.equal(atlas.temperatureC,1420);
assert.equal(explore.planetType,'lava');
assert.deepEqual(explore.pos,[-540,8,120]);
console.log('Carina b exact identity, band math, crust cooling, unresolved pixel dilution and image provenance: PASS');
