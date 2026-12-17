import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { out,hash } from './lab.mjs';
const bytes=name=>readFile(resolve(out,name));
const components=JSON.parse(await bytes('component.json'));
const baseline=JSON.parse(await bytes('native.json'));
const frames=[...components.frames,...baseline.states.filter(x=>x.name)];
assert.equal(frames.length,11);
assert.equal(new Set(frames.map(x=>x.sha256)).size,frames.length);
assert.equal((await readdir(out)).filter(s=>s.endsWith('.png')).length,frames.length);
assert.equal(hash(await bytes('frozen.html')),components.frozen);
assert.equal(hash(await bytes('native-build.sha256')),baseline.manifest);
assert.equal(baseline.candidateIntegrated,false);
assert.equal(baseline.route,'atlas-orbit:carc-i');
assert.deepEqual(baseline.states.map(x=>x.mode),['solar','orbit','orbit','solar','orbit','solar']);
assert.ok(components.minimumDelta>12);
for(const {name,sha256} of frames){
  assert.match(name,/^\d{2}-[a-z-]+\.png$/);
  const image=await bytes(name);
  assert.equal(hash(image),sha256);
  assert.equal(image.readUInt32BE(16),1360);
  assert.equal(image.readUInt32BE(20),840);
}
console.log('PASS: 8 distinct observer views + 3 baseline frames; SHA-256 / dimensions / frozen builds');
