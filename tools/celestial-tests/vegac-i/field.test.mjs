import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';
import { ID, ROUTE, DESTINATION, mountVegaM1 } from '../../../src/celestial-observers/vegac-i/index.mjs';
import { SIGMA, SURFACE, prepareField, read, temperature, compareAtSameLight, views } from '../../../src/celestial-observers/vegac-i/field.mjs';
import { projection } from '../../../src/celestial-observers/vegac-i/optics.mjs';

const evidence = new URL('../../../docs/celestial/vegac-i/evidence/', import.meta.url);
const json = name => JSON.parse(readFileSync(new URL(name, evidence), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function field(size) {
  const generator = prepareField(size);
  for (let next = generator.next(); ; next = generator.next()) if (next.done) return next.value;
}
const map = field(256);

test('alias, physical ID, catalog parent and only registered route agree', () => {
  const system = STAR_SYSTEMS_CATALOG.find(s => s.id === 'vega');
  const world = system.planets.find(b => b.id === 'vega-c');
  const moon = world.moons.find(m => m.id === ID);
  assert.equal(moon.name, 'Vega-M1');
  assert.equal(DESTINATION, 'moon:vega:vegac-i');
  assert.equal(ROUTE, 'atlas-orbit:vegac-i');
  assert.equal(typeof mountVegaM1, 'function');
  const { targets } = json('../../../../coordination/targets.json');
  assert.deepEqual(targets.find(t => t.id === ID).routes, [ROUTE]);
  assert.equal(system.star.luminosity, 40.1);
  assert.equal(world.semiMajorAxisKm, 1520000000);
});

test('equilibrium satisfies the local absorbed flux, and dark or off-disc is not 0 K', () => {
  const point = read(map, 0, 0, 0);
  assert.equal(point.mu, 1);
  assert(Math.abs(SURFACE.emissivity * SIGMA * point.kelvin ** 4 - SURFACE.irradiance * (1 - point.a)) < 1e-9);
  assert.equal(read(map, 0.65, 0, -130).kelvin, null);
  assert.equal(read(map, 0.8, 0.8, 0), null);
  assert.equal(read(map, 0, 1, 0).kelvin, null);
  assert.equal(temperature(0.3, -1), null);
  assert(temperature(0.3, 0.5) < temperature(0.3, 1));
});

test('fixed map, no incidental lighting in the albedo field, and equal-incidence differential', () => {
  assert.deepEqual(field(256).albedo, map.albedo);
  const frost = read(map, ...views[1].mark, -62), plain = read(map, ...views[2].mark, 68);
  assert.equal(frost.a, read(map, ...views[1].mark, 89).a);
  assert(frost.a > plain.a);
  assert(compareAtSameLight(frost.a, plain.a) > 0);
  assert.equal(compareAtSameLight(frost.a, plain.a), -compareAtSameLight(plain.a, frost.a));
  assert.equal(compareAtSameLight(frost.a, frost.a), 0);
});

test('station reticles remain on the visible hemisphere on large and narrow layouts', () => {
  for (const [w, h] of [[1420, 880], [412, 860], [320, 815], [800, 620]]) {
    for (const v of views) {
      const { cx, cy, r } = projection(w, h, v);
      const [x, y] = v.mark;
      assert(read(map, x, y, v.light).kelvin > 0);
      assert(cx + r * x > 0 && cx + r * x < w);
      assert(cy + r * y > 0 && cy + r * y < h);
    }
  }
});

test('frozen bundle and ten distinct PNGs match recorded dimensions and digests', () => {
  const component = json('component.json'), native = json('baseline.json');
  assert.equal(component.kind, 'component-render');
  assert.equal(native.kind, 'native-baseline');
  assert.equal(component.route, ROUTE);
  assert.equal(native.route, ROUTE);
  assert.deepEqual([...component.errors, ...native.errors], []);
  assert.equal(hash(readFileSync(new URL(component.bundle, evidence))), component.build);
  assert.equal(component.frames.length, 8);
  assert.equal(new Set(component.frames.map(f => f.state)).size, 8);
  assert.deepEqual(native.frames.map(f => f.step), ['selected', 'orbit', 'chase', 'return']);
  for (const f of [native.frames[0], native.frames.at(-1)]) {
    assert.deepEqual([f['system-branch'], f['system-planet'], f.moon], ['vega', 'vega-c', ID]);
  }
  const seen = new Set();
  for (const f of [...component.frames, ...native.frames.slice(1, 3)]) {
    const bytes = readFileSync(new URL(f.png || f.step + '.png', evidence));
    const { width, height } = f.viewport ?? native.viewport;
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), width);
    assert.equal(bytes.readUInt32BE(20), height);
    assert.equal(hash(bytes), f.sha256);
    seen.add(f.sha256);
  }
  assert.equal(seen.size, 10);
});
