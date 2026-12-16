import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { ID, ROUTE, ALIAS, SITES, sample, probe, unproject, frame } from '../../../src/celestial-observers/vegab-i/model.mjs';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';

test('one catalog moon, one queue route and one stable lookup alias', async () => {
  const queue = JSON.parse(await readFile(new URL('../../../coordination/targets.json',import.meta.url)));
  const matches = queue.targets.filter(t => t.id === ID);
  assert.equal(matches.length,1);
  assert.deepEqual(matches[0].routes,[ROUTE]);
  const system = getStarSystemPreset(matches[0].system);
  const body = system.planets.find(b => b.moons.some(m => m.id === ID));
  assert.equal(body.id,'vega-b');
  assert.equal(body.moons.find(m => m.id === ID).name,'Lyra I');
  assert.equal(ALIAS,'moon:vega:vegab-i');
});

test('all projections use a unit sphere and fail closed outside the limb', () => {
  for (const [w,h] of [[1360,743],[430,720],[844,300]]) {
    for (const i of SITES.keys()) {
      const f = frame(w,h,i,1);
      assert.equal(probe(f,f.ox+1.02*f.r,f.oy),null);
      for (const [u,v] of [[0,0],[.3,-.51],[-.12,.97]]) {
        const p = unproject(f,f.ox+u*f.r,f.oy+v*f.r);
        assert.ok(Math.abs(Math.hypot(p.x,p.y,p.z)-1)<1e-10);
        const r = sample(p.x,p.y,p.z);
        assert.ok([r.relief,r.thermal,r.albedo].every(Number.isFinite));
        assert.ok(r.thermal >= 0 && r.thermal <= 1);
      }
    }
  }
});

test('body-fixed sampling: bright main rim, cool gap on the east side of the northern basin', () => {
  for (const [site, basin] of [[2,1],[3,2]]) {
    const f = frame(1360,743,site,1), compact = frame(430,720,site,1);
    const center = probe(f,f.ox,f.oy);
    assert.equal(center.basin,basin);
    assert.deepEqual(center,probe(compact,compact.ox,compact.oy));
    const line = offset => Array.from({length:315}, (_,i) => probe(f,(i+.5)*f.w/315,f.oy+offset*f.h));
    const peak = half => half.reduce((a,b) => a.value > b.value ? a : b);
    const west = peak(line(0).slice(0,154)), east = peak(line(0).slice(165));
    assert.equal(west.feature,'热岸');
    assert.ok(west.value > center.value+30);
    if (basin === 1) {
      assert.equal(east.feature,'热岸');
      assert.ok(east.value > center.value+30);
    } else {
      const southEast = peak(line(.05).slice(165));
      assert.ok(east.value < west.value - 30);
      assert.equal(southEast.feature,'热岸');
      assert.ok(southEast.value > east.value+30);
    }
  }
});

test('no phantom basins on the far hemisphere or beyond the two local catchments', () => {
  let main = 0, north = 0;
  for (let i = -64; i <= 64; i++) for (let j = -64; j <= 64; j++) {
    const x = i/64, y = j/64;
    if (x*x+y*y > 1) continue;
    const z = Math.sqrt(1-x*x-y*y), s = sample(x,y,z);
    assert.equal(sample(x,y,-z).lake,0);
    if (s.lake < .1) continue;
    if (s.basin === 1) {
      assert.ok(Math.hypot(x,y)<.33); main++;
    } else {
      assert.equal(s.basin,2); assert.ok(Math.hypot(x+.395,y-.473)<.21); north++;
    }
  }
  assert.ok(main>north && north>40);
});
