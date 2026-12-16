import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createDestinations } from '../../../src/atlas-destinations.js';
import { target, station } from '../../../src/celestial-observers/sir3-iii/index.js';
import { makeRelief } from '../../../src/celestial-observers/sir3-iii/terrain.js';
const root = new URL('../../../',import.meta.url);
const evidence = new URL('docs/celestial/sir3-iii/evidence/', root);
const read = async path => JSON.parse(await readFile(path));
const sha = b=>createHash('sha256').update(b).digest('hex');

const matches=createDestinations().filter(d=>d.key===target.key);
assert.equal(matches.length,1);
for(const prop of ['name','systemId','bodyId','moonId'])assert.equal(matches[0][prop],target[prop]);
assert.equal(matches[0].scale,7);
assert.equal(target.fictional,true);
const queue=await read(new URL('coordination/targets.json',root));
const entry=queue.targets.find(t=>t.id===target.id);
assert.equal(entry.system,target.systemId);
assert.deepEqual(entry.routes,[target.route]);
const views=Array.from({length:8},(_,i)=>station(i));
assert.equal(new Set(views.map(v=>[v.lon,v.lat,v.light[1]].join('/'))).size,8);
assert.ok(views.some(v=>v.map));
assert.ok(views.every(v=>v.light[1]>=0&&v.light[1]<=180&&v.moon[2]>0&&v.ring[1]>0));
assert.throws(()=>station(-1),RangeError);
assert.throws(()=>station(8),RangeError);
const changed=station(0);
changed.light[0]=999;
assert.deepEqual(station(0),views[0]);
const map=makeRelief();
assert.equal(map.pixels.length,4*map.width*map.height);
assert.equal(sha(map.pixels),sha(makeRelief().pixels));
const component=await read(new URL('component.json',evidence));
const baseline=await read(new URL('native.json',evidence));
assert.equal(component.htmlSha256,sha(await readFile(new URL('canis-iii.html',evidence))));
assert.equal(baseline.route,target.route);
assert.equal(baseline.result,'PASS');
assert.deepEqual(baseline.returnTuple.slice(1,6),[7,target.systemId,null,target.bodyId,target.moonId]);
assert.equal(component.frames.length,8);
assert.equal(new Set(component.frames.map(f=>f.sha256)).size,8);
assert.deepEqual(component.failures,[]);
assert.deepEqual(baseline.failures,[]);
for(const [i,f] of component.frames.entries()) {
  assert.equal(f.name,views[i].title);
  assert.equal(sha(await readFile(new URL(f.file,evidence))),f.sha256);
}
for(const tag of ['orbit','chase']) {
  const step=baseline.steps.find(x=>x.tag===tag);
  assert.equal(sha(await readFile(new URL(tag+'.png',evidence))),step.sha256);
}
console.log('PASS: Canis III destination, route, isolated stations, repeatable relief, frozen HTML + 10 PNGs');
