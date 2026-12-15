import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { limits, run, restore } from './relay.mjs';

const departure = ['jump', 'check'];
const alternate = [...departure, 'mark', 'tow', 'land'];
const temporary = [...departure, 'relay', 'tow', 'land'];
const restoreService = ['fit', 'verify'];

test('no invented warning; a single loss cannot clear a stale route', () => {
  assert.equal(run().alert, 'none');
  assert.equal(run(['jump']).alert, 'suspected');
  assert.throws(() => run(['jump', 'mark']), /复核/);
  assert.throws(() => run(departure, { secondReport: false }), /第二站/);
  assert.throws(() => run([...departure, 'tow']), /导航/);
  assert.throws(() => run([...departure, 'mark', 'wait', 'tow']), /导航/);
  assert.equal(run([...departure, 'mark', 'wait', 'mark', 'tow']).phase, 'anchor');
});

for (const [facility, steps] of [['trunk', 1], ['bypass', 4], ['berth', 5]]) {
  test(facility + ': each transfer needs a usable, serviced gate and space for the entire consignment', () => {
    for (const fault of [{ open: false }, { serviced: false }, { slots: 1 }]) {
      const scenario = { [facility]: fault };
      assert.throws(() => run(alternate, scenario), /关闭|检修|货位/);
      assert.equal(run(alternate.slice(0, steps - 1), scenario).receipt, 'none');
    }
    const fixture = { [facility]: { slots: limits.kitSlots } };
    assert.equal(run(alternate, fixture).resources[facility].slots, 0);
    assert.equal(fixture[facility].slots, limits.kitSlots);
  });
}

test('a manifest cannot release or fit an incompatible or nonexistent item', () => {
  for (const fault of [{ kitReleased: false }, { compatible: false }])
    assert.throws(() => run(alternate, fault), /授权/);
  assert.throws(() => run(['jump', 'land']), /锚地/);
  assert.throws(() => run([...departure, 'fit']), /先签收/);
  assert.throws(() => run([...alternate, 'land']), /锚地/);
  for (const fault of [{ heatSpare: 0 }, { alloyLots: 0 }])
    assert.throws(() => run([...alternate, 'fit'], fault), /合金/);
  assert.throws(() => run([...alternate, 'fit', 'fit']), /只装配一次/);
});

test('a witnessed receipt stays local until reconnection; the sector, not the outpost, clears the service', () => {
  const witnessed = run(alternate);
  assert.equal(witnessed.receipt, 'local');
  assert.equal(witnessed.online, false);
  assert.equal(witnessed.localPower, true);
  assert.equal(witnessed.published, 0);
  assert.throws(() => run([...alternate, 'verify']), /永久中继/);
  const linked = run([...alternate, 'fit']);
  assert.equal(linked.published, 1);
  assert.equal(linked.localPower, false);
  assert.equal(linked.receipt, 'filed');
  assert.equal(linked.nextRotation, false);
  assert.equal(linked.resources.alloyLots, 0);
  assert.equal(linked.resources.heatSpare, 0);
  const next = run([...alternate, ...restoreService]);
  assert.equal(next.nextRotation, true);
  assert.equal(next.published, 1);
  assert.equal(next.reserve, 5);
  for (const s of [witnessed, linked, next]) {
    assert.equal(s.outpost, 'expedition');
    assert.equal(s.jurisdictionChanged, false);
    assert.equal(s.coloniesAdded, 0);
  }
});

test('temporary coverage can send a family message earlier but consumes a buoy, power and a slot in time', () => {
  const contact = run(temporary);
  assert.equal(contact.online, true);
  assert.equal(contact.receipt, 'filed');
  assert.equal(contact.published, 1);
  assert.equal(contact.localPower, false);
  assert.equal(contact.nextRotation, false);
  assert.equal(contact.reserve, run(alternate).reserve - 1);
  assert.throws(() => run([...departure, 'relay', 'relay']), /用完/);
  const expired = run([...temporary, 'wait', 'wait', 'wait']);
  assert.equal(expired.localPower, true);
  assert.equal(expired.online, false);
  assert.equal(expired.receipt, 'filed');
  assert.equal(run([...temporary, ...restoreService]).published, 1);
  assert.equal(run([...temporary, ...restoreService]).reserve, 4);
});

test('rescue and the closed loop are never silently spent on another shift', () => {
  const last = ['jump', ...Array(9).fill('wait')];
  assert.equal(run(last).discretionary, 0);
  assert.throws(() => run([...last, 'wait']), /救援/);
  const stop = run([...last, 'hold']);
  assert.equal(stop.reserve, limits.loop + limits.rescue);
  assert.equal(stop.nextRotation, false);
  assert.equal(stop.outcome, 'shelter');
  assert.throws(() => run([...last, 'hold', 'jump']), /已结束/);
});

test('same fixture and command record restore the consequence, not arbitrary flags or repeated cargo', () => {
  const s = run([...alternate, ...restoreService]);
  const save = JSON.stringify({ ...s.record, reserve: 999, localPower: true });
  assert.deepEqual(restore(save), s);
  assert.throws(() => restore(save, { heatSpare: 0 }), /场景变化/);
  assert.throws(() => restore('{}'), /不是本轮/);
  assert.throws(() => run(['constructor']), /未知动作/);
  for (const slots of [-2, 2.5, NaN, Infinity, '2']) assert.throws(() => run([], { berth: { slots } }));
  assert.throws(() => run([...s.record.commands, 'verify']), /已结束/);
});

test('CLI accepts a local receipt code in another process without granting early rotation', () => {
  const file = fileURLToPath(new URL('./relay-demo.mjs', import.meta.url));
  const cli = (...args) => spawnSync(process.execPath, [file, ...args], { encoding: 'utf8' });
  const first = cli(...alternate);
  assert.equal(first.status, 0);
  assert.match(first.stdout, /签收只记在本地/);
  assert.match(first.stdout, /班线未恢复/);
  const code = first.stdout.match(/回访码：(\S+)/)[1];
  const second = cli('--from', code, 'fit', 'verify');
  assert.equal(second.status, 0);
  assert.match(second.stdout, /轮换恢复/);
  assert.equal(cli('--from', code, 'land').status, 1);
  assert.equal(cli('--from', 'not-a-code').status, 1);
});
