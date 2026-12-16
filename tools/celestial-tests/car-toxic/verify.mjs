import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { sha } from './host.mjs';

const evidence = 'docs/celestial/car-toxic/evidence/';
const pinned = (await readFile(evidence+'SHA256SUMS','utf8')).trim().split('\n');
const index = await readFile(evidence+'README.md','utf8');
const files = (await readdir(evidence)).filter(s => s.endsWith('.png')).sort();
assert.equal(files.length,10);
const sums = new Set();
for (const file of ['instrument.html', ...files]) {
  const hex = await sha(evidence+file);
  assert(pinned.includes(hex+'  '+file), file);
  assert(index.includes(']('+file+')') && index.includes(hex), file);
  sums.add(hex);
}
assert.equal(sums.size,11);
for (const item of (await readFile(evidence+'SOURCES.sha256','utf8')).trim().split('\n')) {
  const [hash,file] = item.split('  ');
  assert(/^(src\/celestial-observers|tools\/celestial-tests)\/car-toxic\/[a-z]+\.(m?js|html)$/.test(file));
  assert.equal(await sha(file),hash,file);
}
if (process.argv[2]) assert.equal(await sha(process.argv[2]), 'e20114ea24246033450ad9454721ca1245df343434737707d8200810233831b5');
console.log('PASS: source hashes, frozen component, 10 unique PNG originals, index' + (process.argv[2] ? ', Explore baseline' : ''));
