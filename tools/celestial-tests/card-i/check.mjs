import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { validateQueue } from '../../dot-coordination.mjs';
import { identity, views, pose, clamp, wrap } from '../../../src/celestial-observers/card-i/views.js';
import { mapHeight, mapWidth, makeSurface } from '../../../src/celestial-observers/card-i/surface.js';
import { evidence, hash } from './runner.mjs';

const q=validateQueue(JSON.parse(await readFile('coordination/targets.json','utf8')));
const t=q.find(t=>t.id===identity.id);
assert.deepEqual(t.routes,[identity.route]);
assert.equal(t.system,identity.system);
const parent=getStarSystemPreset(t.system).planets.find(p=>p.id===identity.parent);
assert.ok(parent.hasRing);
assert.equal(parent.moons[0].id,'card-i');
assert.equal(parent.moons[0].name,identity.name);
assert.equal(identity.kind,'fictional');
assert.equal(views.length,8);
assert.equal(new Set(views.map(v=>[v.lon,v.lat,v.roll,v.phase].join(','))).size,8);
for(let index=0;index<views.length;index++) {
  const v=pose(index);
  assert.equal(v.zoom,1);assert.equal(v.index,index);
  assert.ok(v.phase>=0&&v.phase<=165&&v.lon>=0&&v.lon<360);
  v.lat=-80;
  assert.notEqual(pose(index).lat,-80);
}
assert.throws(()=>pose(-1),RangeError);
assert.throws(()=>pose(8),RangeError);
assert.equal(wrap(-15),345);
assert.equal(wrap(720),0);
assert.equal(clamp(2.6,.65,2.5),2.5);
const data=makeSurface();
assert.equal(data.length,mapWidth*mapHeight*4);
assert.equal(hash(data),hash(makeSurface()));
assert.notEqual(hash(data),hash(makeSurface(77)));
let sum=0,mid=0,hi=0,lo=255;
for(let y=0;y<mapHeight;y++) {
  for(let x=0;x<mapWidth;x++){
    const i=(y*mapWidth+x)*4;
    hi=Math.max(hi,data[i]);lo=Math.min(lo,data[i]);
    if(y===mapHeight/2)mid+=data[i+2];
    sum+=data[i+2];assert.equal(data[i+3],255);
  }
}
assert(hi-lo>255/2,"height atlas must occupy more than half the byte range");
assert(mid/mapWidth>115&&sum/(mapWidth*mapHeight)<15,"raised material should remain near the equator");
console.log('PASS: card-i identity, single route, 8 poses, input bounds, deterministic relief, equatorial belt.');
if(process.argv.includes('--evidence')) {
  const read=name=>readFile(resolve(evidence,name));
  const component=JSON.parse(await read('component.json')), native=JSON.parse(await read('native.json'));
  const records=[...component.records,...native.steps.filter(s=>s.filename)];
  const files=await readdir(evidence);
  assert.equal(component.buildSha256,hash(await read('argos-i.html')));
  assert.equal(hash(JSON.stringify(native.build)),native.buildSha256);
  assert.equal(native.route,identity.route);
  assert.deepEqual(native.steps.map(s=>s.phase),['select','enter','observe','exit','re-enter','return']);
  for (const report of [component,native]) {
    assert.equal(report.result,'PASS');
    assert.deepEqual(report.errors,[]);
  }
  assert.equal(component.records.length,8);
  assert.equal(files.filter(f=>f.endsWith('.png')).length,10);
  assert.equal(new Set(records.map(s=>s.sha256)).size,10);
  for (const record of records) {
    const image=await read(record.filename);
    assert.equal(hash(image),record.sha256);
    const viewport=record.width?record:native.viewport;
    assert.equal(image.readUInt32BE(16),viewport.width);
    assert.equal(image.readUInt32BE(20),viewport.height);
  }
  console.log('PASS: component freeze, native build manifest, 10 unique PNG hashes and original dimensions.');
}
