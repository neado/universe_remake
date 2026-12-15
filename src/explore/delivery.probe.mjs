import assert from 'node:assert/strict';
import { ExploreArchiveStore } from './resonance-beacons.js';

const archive = { discoveredWonderIds: ['imp-station'], resonatedBeaconIds: ['berth-bay'] };
let raw = JSON.stringify(archive);
let writes = 0;
const storage = {
  getItem: () => raw,
  setItem(key, value) {
    assert.equal(key, 'test');
    raw = value;
    writes++;
  },
};
const load = () => new ExploreArchiveStore('test', storage);
const first = load();
assert.equal(first.serviceDock('homeport'), null);
assert.equal(writes, 0);
assert.deepEqual(first.serviceDock('twin-arc'), { delivery: 'loaded', saved: true });
const resumed = load();
assert.equal(resumed.getSummary().delivery, 'loaded');
assert.equal(resumed.serviceDock('twin-arc'), null);
assert.deepEqual(resumed.serviceDock('homeport'), { delivery: 'delivered', saved: true });
const completed = load();
assert.equal(completed.serviceDock('homeport'), null);
assert.equal(completed.serviceDock('twin-arc'), null);
assert.equal(writes, 2);
assert.deepEqual(JSON.parse(raw), { ...archive, delivery: 'delivered' });
raw = JSON.stringify({ ...archive, delivery: 'unknown' });
assert.equal(load().getSummary().delivery, 'available');
assert.deepEqual(load().getDiscoveredWonders(), archive.discoveredWonderIds);
storage.setItem = () => { throw Error('quota'); };
const session = load();
assert.deepEqual(session.serviceDock('twin-arc'), { delivery: 'loaded', saved: false });
assert.equal(session.getSummary().delivery, 'loaded');
assert.equal(load().getSummary().delivery, 'available');
session.clear();
assert.equal(session.getSummary().delivery, 'available');
console.log('PASS delivery, resume, idempotence, legacy data, corrupt field, quota, reset');
