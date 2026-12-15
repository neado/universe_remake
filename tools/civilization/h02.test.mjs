import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, inspect, merge, opening, restore, section, step, throughWindow } from './h02.mjs';

const here = { x: -0.55, z: 0.36 };
const receipt = { type: 'receipt', from: 'B07', to: 'H02', cargo: 'ice' };
const action = { type: 'divert' };
const delivered = step(initial, receipt).state;
const recorded = step(delivered, action, here).state;

test('看过线路板不等于交货；只收指定路线和货种', () => {
  for (const event of [action, { ...receipt, type: 'seen' }, { ...receipt, from: 'A03' },
    { ...receipt, cargo: 'ore' }, { ...receipt, to: 'H01' }]) {
    assert.deepEqual(step(initial, event, here), { state: initial, effect: null });
  }
  assert.equal(delivered.phase, 'delivered');
  assert.equal(step(delivered, receipt).state, delivered);
});

test('远处、隔窗和非法坐标都不能引流；无论是否引流均能回站', () => {
  for (const feet of [{ x: -1.21, z: 0 }, { x: -0.9, z: 1 }, { x: 0.5, z: 0 },
    { x: 0, z: 0 }, { x: NaN, z: 0 }, undefined]) {
    assert.equal(inspect(delivered, feet).canDivert, false);
    assert.deepEqual(step(delivered, action, feet), { state: delivered, effect: null });
  }
  assert.equal(inspect(delivered, { x: -1.2, z: 0 }).canDivert, true);
  for (const state of [initial, delivered, recorded]) assert.equal(inspect(state).canReturn, true);
});

test('一次雨窗，离站再读仍有刻度；不重复发出瞬态效果', () => {
  assert.equal(inspect(delivered, here).gauge, '空尺');
  assert.equal(step(delivered, action, here).effect, 'rain-window-once');
  assert.equal(delivered.phase, 'delivered'); // previous record untouched
  const loaded = restore(JSON.stringify(recorded));
  assert.equal(inspect(loaded).waterline, true);
  assert.equal(inspect(loaded).gauge, '满尺');
  for (const event of [receipt, action]) assert.deepEqual(step(loaded, event, here), { state: loaded, effect: null });
});

test('同档合并不允许旧值覆盖进度；拒绝其他章节或坏档', () => {
  const states = [initial, delivered, recorded];
  for (const [i, a] of states.entries()) for (const [j, b] of states.entries()) {
    assert.deepEqual(merge(a, b), states[Math.max(i, j)]);
  }
  for (const json of ['null', '{', '{}', JSON.stringify({ ...recorded, episode: 'B07' }),
    JSON.stringify({ ...initial, phase: 'unknown' })]) assert.throws(() => restore(json));
});

test('弧壳截面只有一个高点、厚端到薄端不反转、窗上缘贴合薄端', () => {
  const ribs = Array.from({ length: 101 }, (_, i) => section(i / 100));
  let peaks = 0;
  for (let i = 1; i < ribs.length; i++) {
    const a = ribs[i - 1], b = ribs[i];
    assert.ok(b.x > a.x && b.underside >= 2.4 && b.top > b.underside);
    assert.ok(b.top - b.underside < a.top - a.underside);
    if (b.top > a.top && b.top > ribs[i + 1]?.top) peaks++;
  }
  assert.equal(peaks, 1);
  assert.equal(ribs.at(-1).underside, opening.top);
  assert.throws(() => section(-0.01));
});

test('横移两米：车与岸相对错开，边缘货车被框遮住，墙内物体不进窗', () => {
  const a = { x: -3, y: 1.55, z: -1 }, b = { ...a, z: 1 };
  const train = { x: 18, y: 2, z: 0 };
  const shore = { x: 1800, y: 3, z: 0 };
  const offset = (eye) => throughWindow(eye, train).z - throughWindow(eye, shore).z;
  assert.ok(Math.abs(offset(a) - offset(b)) > 0.25);
  const tail = { ...train, z: 84 };
  assert.ok(throughWindow(a, tail));
  assert.equal(throughWindow(b, tail), null);
  assert.equal(throughWindow(a, { ...train, x: -1 }), null);
  assert.equal(throughWindow(a, { ...train, y: 28 }), null);
});
