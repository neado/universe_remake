import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { measure, target } from '../../../src/celestial-observers/vegac-ii/optics.js';
const root = new URL('../../../docs/celestial/vegac-ii/evidence/',import.meta.url);
const data = file => readFile(new URL(file,root));
const components = JSON.parse(await data('components.json'));
const baseline = JSON.parse(await data('baseline.json'));
assert.equal(components.kind,'standalone-component');
assert.equal(baseline.kind,'native-baseline-only');
assert.equal(baseline.route,target.route);
assert.equal(baseline.integratedObserver,false);
assert.equal(baseline.passed,true);
assert.deepEqual([...components.errors,...baseline.errors],[]);
const sums = Object.fromEntries((await data('SHA256SUMS')).toString().trim().split('\n').map(row => {
  const [hash,file] = row.split('  ');
  assert.match(file,/^[a-z0-9.-]+$/);
  return [file,hash];
}));
for (const [file,hash] of Object.entries(sums)) {
  assert.equal(createHash('sha256').update(await data(file)).digest('hex'),hash,file);
}
assert.equal(components.build,sums['instrument.html']);
assert.equal(components.frames.length,8);
const native = baseline.steps.filter(s => s.archived !== false);
const frames = [...components.frames,...native];
assert.equal(frames.length,11);
assert.equal(new Set(frames.map(f => f.sha256)).size,frames.length);
assert.deepEqual((await readdir(root)).filter(f => f.endsWith('.png')).sort(),frames.map(f=>f.file).sort());
for (const f of frames) {
  assert.equal(sums[f.file],f.sha256);
  const bytes = await data(f.file);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),f.width ?? baseline.viewport.width);
  assert.equal(bytes.readUInt32BE(20),f.height ?? baseline.viewport.height);
  if (f.lens) assert.equal(measure(f.radius,f.opening).transmission,f.transmission);
  else assert.equal(f.moon,target.moonId);
}
console.log('Vega-M2: 8 isolated component frames, 3 legacy native frames, frozen build and hashes OK');
