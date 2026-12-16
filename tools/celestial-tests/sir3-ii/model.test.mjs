import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, ROUTE, VIEWS, SCIENCE, projectView } from '../../../src/celestial-observers/sir3-ii/model.mjs';
test('same physical ID and single route', () => {
  assert.equal(ID, 'sir3-ii');
  assert.equal(ROUTE, 'atlas-orbit:sir3-ii');
});
test('eight immutable and distinct render presets, separate reflectance and relief', () => {
  const values = Object.values(VIEWS);
  assert.equal(values.length, 8);
  assert.equal(new Set(values.map(({lon,lat,sun,range,mode}) => [lon,lat,sun,range,mode].join(','))).size, 8);
  assert.ok(values.every(Object.isFrozen));
  assert.deepEqual(new Set(values.map(v => v.mode)), new Set([0, 1]));
});
test('sanitized inputs and safe fallback', () => {
  assert.equal(projectView('constructor').title, VIEWS.arrival.title);
  const out = projectView('crosslight', { lon: 300, lat: -94, range: .1, sun: NaN, mode: 2 });
  assert.deepEqual([out.lon,out.lat,out.range,out.sun,out.mode],[180,-78,.8,67,0]);
});
test('science labels distinguish physical anchors from game geometry', () => {
  assert.match(SCIENCE.observed,/没有表明/);
  assert.match(SCIENCE.inference,/卡西尼/);
  assert.match(SCIENCE.fiction,/游戏设定/);
});

