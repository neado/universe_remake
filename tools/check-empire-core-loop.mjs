import assert from 'node:assert/strict';
import { createEmpireCoreLoop } from '../src/empire-core-loop.js';

const ledger = { rewards: 0 };
let resolverCalls = 0;
const loop = createEmpireCoreLoop({
  ledger,
  getNextStation: ({ discovery }) => ({ id: 'station-beta', from: discovery?.id }),
  rewardResolver: ({ scan }) => { resolverCalls += 1; return { credits: scan?.quality === 'high' ? 50 : 10 }; },
});

const step = (event, data) => { const result = loop.dispatch(event, data); assert.equal(result.ok, true, `${event} should advance`); return result; };
assert.equal(loop.getState().label, '发现');
const rejected = loop.dispatch('scan', { quality: 'high' });
assert.equal(rejected.status, 'rejected');
assert.equal(loop.getState().stage, 'discovery');
step('discovery', { id: 'station-alpha' });
step('warp', { mode: 'interstellar' });
step('arrival', { distance: 0.2 });
step('takeover', { pilot: 'atlas' });
step('scan', { quality: 'high' });
step('reward');
assert.equal(ledger.rewards, 1);
assert.equal(resolverCalls, 1);
const duplicate = loop.dispatch('reward');
assert.equal(duplicate.status, 'duplicate');
assert.equal(ledger.rewards, 1);
assert.equal(resolverCalls, 1);
step('next');
assert.deepEqual(loop.getState().nextStation, { id: 'station-beta', from: 'station-alpha' });
assert.equal(loop.getState().label, '下一站');
console.log(JSON.stringify({ ok: true, stage: loop.getState().stage, label: loop.getState().label, rewardCount: ledger.rewards, nextStation: loop.getState().nextStation }));
