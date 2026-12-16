import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { limits, measure, normalDepth, projection, target } from '../../../src/celestial-observers/vegac-ii/optics.js';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';
const queue = JSON.parse(await readFile(new URL('../../../coordination/targets.json',import.meta.url)));

test('Vega-M2 is the second listed moon of Vega c, never Vega-M1', () => {
  const parent = STAR_SYSTEMS_CATALOG.find(s => s.id === target.systemId).planets.find(p => p.id === target.bodyId);
  assert.equal(parent.hasRing, true);
  assert.equal(parent.kind,'ice-giant');
  assert.equal(parent.moons[1].id,target.moonId);
  assert.equal(parent.moons[1].name,target.name);
  assert.equal(target.key,'moon:vega:vegac-ii');
  assert.deepEqual(queue.targets.find(t => t.id === target.moonId).routes,[target.route]);
});

test('unattenuated calibration and contrast of two gaps against their surroundings', () => {
  assert.equal(measure(2.475,25).transmission,1);
  assert.equal(normalDepth(1.12),0);
  const t = r => measure(r,25).transmission;
  assert(t(1.771) > 0.9 && t(1.604) < 0.1);
  assert(t(2.084) > t(2.035) && t(2.084) > t(2.12));
  assert(t(1.805) < t(1.77));
});

test('nonnegative, mirror-symmetric depth; loss grows towards grazing', () => {
  for (let r = 1120; r <= 2520; r++) {
    const radius = r / 1000;
    let prev = 0;
    for (const b of [5,7,25,45,65]) {
      const {transmission,depth} = measure(radius,b);
      assert(transmission >= prev && transmission <= 1);
      assert.equal(measure(radius,-b).transmission,transmission);
      assert(Math.abs(-Math.log(transmission) * Math.sin(b * Math.PI / 180) - depth) < 1e-12);
      prev = transmission;
    }
  }
});

test('point source follows projected major axis, never enters planetary disk', () => {
  for (const lens of [0,1,2,3]) for (const opening of [-65,5,25,65]) {
    for (const [w,h] of [[390,490],[1366,612],[820,640],[640,320]]) {
      for (const r of [limits.min,1.42,1.771,2.085,limits.max]) {
        const p = projection(w,h,lens,opening,lens === 3 ? r : 1.78);
        const [x,y] = p.place(r);
        assert(x > 0 && x < w && y > 0 && y < h);
        const u = ((x-p.x)*p.cos + (y-p.y)*p.sin)/p.radius;
        const v = ((y-p.y)*p.cos - (x-p.x)*p.sin)/p.radius;
        assert(Math.abs(Math.hypot(u,v/p.mu)-r)<1e-12);
        assert(Math.hypot(u,v)>1);
      }
    }
  }
});

test('singular sightlines and invalid samples are rejected', () => {
  for (const pair of [[NaN,35],[2,0],[1.08,12],[2.1,80],[Infinity,35],[1.6,-4]]) {
    assert.throws(() => measure(...pair));
  }
});
