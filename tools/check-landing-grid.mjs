import assert from 'node:assert/strict';
import { createLandingGrid } from '../src/scene/landing-grid.js';
import { terrainHeight } from '../src/world-data.js';

const palette = { name: 'earth-alpine', groundLow: '#264234', groundMid: '#3d6e48', groundHigh: '#98a6ad', rockColor: '#48525c' };
let samples = 0;
const seed = 'ATLAS-7:earth';
const { geometry, update } = createLandingGrid(seed, palette, (x, z) => {
  samples++;
  return terrainHeight(x, z, seed);
});
const initial = samples;
const points = geometry.attributes.position, indices = geometry.index.array;
const states = [];
for (const [x,z] of [[0,0], [41,0], [-72,121], [320,-320], [0,0]]) {
  const before = performance.now();
  samples = 0;
  update(x,z);
  const ms = performance.now() - before;
  assert.equal(update(x + .1, z), false);
  if (x === 41) assert(samples > 0 && samples < initial * .35, 'overlapping samples retained');
  const edges = new Map();
  function edge(a,b) {
    const id = Math.min(a,b) * points.count + Math.max(a,b);
    edges.set(id, (edges.get(id) ?? 0) + 1);
  }
  let area = 0, minDistance = Infinity;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2];
    if (a === b || b === c || a === c) continue;
    const ax = points.getX(a), az = points.getZ(a);
    const signed = (points.getZ(b)-az)*(points.getX(c)-ax)-(points.getX(b)-ax)*(points.getZ(c)-az);
    assert(signed > 0, 'all triangles face up');
    area += signed / 2;
    minDistance = Math.min(minDistance, Math.hypot(ax - x, az - z));
    edge(a,b); edge(b,c); edge(c,a);
  }
  assert.equal(area,760*760);
  assert(minDistance < .36);
  for (const [id, shared] of edges) {
    if (shared === 2) continue;
    const a = Math.floor(id / points.count), b = id % points.count;
    assert.equal(shared,1);
    assert(['getX','getZ'].some(get => Math.abs(points[get](a)) === 380 && points[get](a) === points[get](b)), 'open edge inside terrain');
  }
  assert(geometry.attributes.normal.array.every(Number.isFinite));
  states.push({ x, z, samples, ms, area });
}
const version = points.version;
const start = performance.now();
let slices = 0, longest = 0;
for (;;) {
  const then = performance.now();
  const swapped = update(-41, 0, 3);
  longest = Math.max(longest, performance.now() - then);
  slices++;
  if (swapped) break;
  assert.equal(points.version, version, 'unfinished mesh must stay off the GPU');
  assert(slices < 1300);
}
assert(slices > 1 && points.version === version + 1);
console.log(JSON.stringify({ status:'PASS', initial, states, streaming: { slices, longest, total:performance.now()-start } }));
