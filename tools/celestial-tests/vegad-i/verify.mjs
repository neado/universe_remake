import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { target } from '../../../src/celestial-observers/vegad-i/index.js';
import { illuminated, stations } from '../../../src/celestial-observers/vegad-i/terrain.js';
import { permitted, validateQueue } from '../../dot-coordination.mjs';

const dir=resolve(process.argv[2]??'docs/celestial/vegad-i/evidence');
const readJson=async file=>JSON.parse(await readFile(file,'utf8'));
const queue=validateQueue(await readJson('coordination/targets.json'));
const task=queue.find(t=>t.id===target.id);
assert.equal(task.system,target.systemId);
assert.deepEqual(task.routes,[target.route]);
assert.equal(stations.length,8);
for(const [angle,value] of [[0,1],[60,.75],[90,.5],[120,.25],[180,0]]) {
  assert.ok(Math.abs(illuminated(angle)-value)<1e-9);
}
const component=await readJson(join(dir,'component.json'));
const native=await readJson(join(dir,'native.json'));
assert.ok(component.ok && native.ok);
assert.equal(native.route,target.route);
assert.equal(native.type,'native-baseline');
assert.deepEqual(native.actions.map(a=>a.orbit),['false','true','true','false']);
for(const a of native.actions) assert.equal(a.moon, target.id);
assert.equal(component.frames.length,8);
const manifest=(await readFile(join(dir,'SHA256SUMS'),'utf8')).trim().split('\n');
const digest=new Map();
for (const line of manifest) {
  const [,expected,file]=/^([a-f0-9]{64})  ([a-zA-Z0-9.-]+)$/.exec(line)??[];
  assert.ok(file&&permitted('vegad-i','docs/celestial/vegad-i/evidence/'+file));
  assert.ok(!digest.has(file));
  const data=await readFile(join(dir,file));
  const actual=createHash('sha256').update(data).digest('hex');
  assert.equal(actual,expected,file);
  if(file.endsWith('.png')) {
    assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a');
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[1440,900]);
  }
  digest.set(file,actual);
}
assert.equal(digest.get('vegad-i.html'),component.build);
for (const [index,frame] of component.frames.entries()) {
  assert.equal(digest.get(frame.name),frame.sha256);
  assert.equal(stations[index].title,frame.title);
}
const images=(await readdir(dir)).filter(f=>f.endsWith('.png'));
assert.equal(images.length,10);
assert.ok(images.every(file=>digest.has(file)));
assert.equal(new Set(images.map(f=>digest.get(f))).size,10);
assert.ok(digest.has('native.json')&&digest.has('component.json'));
console.log('PASS: target, registered route, phase model, baseline identity, 8 component + 2 native frames, frozen HTML, SHA-256.');
