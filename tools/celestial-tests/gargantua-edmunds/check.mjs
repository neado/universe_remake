import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {
  edmSites,isEdmundsThermalOrbit,edmundsInertia,edmundsResponse,edmundsTemperature,edmundsPatch,
} from '../../../src/celestial-observers/gargantua-edmunds/index.js';
import {THEMIS_SHA256,THEMIS_JPEG,THEMIS_CREDIT} from '../../../src/celestial-observers/gargantua-edmunds/themis.js';

const exact=getStarSystemPreset('gargantua').planets.find(p=>p.id==='gargantua-edmunds');
assert.equal(exact.name,'埃德蒙兹暖岩星');
assert(isEdmundsThermalOrbit('gargantua',exact.id));
for(const [system,id] of [['gargantua','gargantua-miller'],['gargantua','gargantua-mann'],
  ['gargantua','edmunds-i'],['gargantua','gargantua-star'],['gargantua-bh',exact.id],[null,null]]) {
  assert(!isEdmundsThermalOrbit(system,id));
}
assert(exact.landable);assert.deepEqual(exact.moons.map(m=>m.id),['edmunds-i']);
const p=Object.fromEntries(Object.entries(edmSites).map(([k,s])=>[k,edmundsPatch(s.x,s.y)]));
const I=Object.fromEntries(Object.entries(p).map(([k,s])=>[k,edmundsInertia(s.dust)]));
assert(I.rock>1300&&I.sand<160&&I.fan>I.sand&&I.fan<I.rock);
const at=(k,h,c=0)=>edmundsTemperature(h,edmundsInertia(p[k].dust,c),p[k].insolation);
assert(at('sand',15)>at('rock',15)+9);
assert(at('rock',4)>at('sand',4)+6);
assert(at('rock',21)>at('sand',21)+11);
assert(edmundsResponse(I.rock).lagHours>edmundsResponse(I.sand).lagHours+1);
assert(edmundsInertia(p.rock.dust,.85)<I.rock);
assert(at('rock',4,.85)<at('rock',4)-3);
assert(Math.abs(at('rock',0)-at('rock',24))<1e-10);
assert.equal(edmundsTemperature(12,0,0),286);
const bytes=Buffer.from(THEMIS_JPEG.split(',')[1],'base64');
assert.equal(bytes.readUInt16BE(),0xffd8);
assert.equal(bytes.length,95905);
assert.equal(createHash('sha256').update(bytes).digest('hex'),THEMIS_SHA256);
assert.equal(THEMIS_CREDIT,'NASA/JPL/Arizona State University');
console.log('PASS: exact Edmunds only, night/day inversion and lag, dust overlay, locked period and NASA/JPL/ASU asset');
