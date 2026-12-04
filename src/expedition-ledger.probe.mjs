import assert from 'node:assert/strict';
import { ExpeditionLedger, LEDGER_RESOURCE_KEYS, LEDGER_VERSION } from './expedition-ledger.js';

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, value) { this.data.set(key, String(value)); }
  removeItem(key) { this.data.delete(key); }
}

class FlakyStorage extends MemoryStorage {
  failWrites = false;
  setItem(key, value) {
    if (this.failWrites) throw new Error('quota full or storage blocked');
    super.setItem(key, value);
  }
}

const passed = [];
function check(name, callback) {
  callback();
  passed.push(name);
}

check('v1 persistence, semantic returns, duplicates, and JSON compatibility', () => {
  const storage = new MemoryStorage();
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.key, 'atlas-drift-ledger-v1');
  assert.equal(ledger.persistent, false);
  assert.equal(ledger.visit('mars', { surface: 'north' }), true);
  assert.equal(ledger.persistent, true);
  assert.equal(ledger.visit('mars'), false);
  assert.equal(ledger.discover({ id: 'flora-1', kind: 'flora', name: 'Glass fern', context: { biome: 'basalt' } }), true);
  assert.equal(ledger.discover({ id: 'flora-1', kind: 'flora', name: 'Duplicate' }), false);
  assert.equal(ledger.rename('mars', '  Red Frontier  '), true);
  assert.equal(ledger.rename('mars', '   '), false);
  assert.equal(ledger.collect('carbon', 3.5), 3.5);
  assert.equal(ledger.collect('gold', Number.POSITIVE_INFINITY), 0);
  assert.equal(ledger.collect('unknown', 1), 0);
  assert.equal(ledger.upload(['flora-1']), 1);
  assert.equal(ledger.upload(['flora-1']), 0);
  assert.equal(ledger.persistent, true);

  const serialized = JSON.parse(storage.getItem('atlas-drift-ledger-v1'));
  assert.deepEqual(Object.keys(serialized).sort(), ['discoveries', 'inventory', 'names', 'version', 'visited']);
  assert.equal(serialized.version, LEDGER_VERSION);
  assert.deepEqual(Object.keys(serialized.inventory).sort(), [...LEDGER_RESOURCE_KEYS].sort());
  const reloaded = new ExpeditionLedger({ storage });
  assert.equal(reloaded.persistent, true);
  assert.deepEqual(reloaded.snapshot().visited, ['mars']);
  assert.equal(reloaded.snapshot().discoveries[0].uploaded, true);
  assert.equal(reloaded.snapshot().names.mars, 'Red Frontier');
  assert.equal(reloaded.snapshot().inventory.carbon, 3.5);
});

check('storage absent still records gameplay state in memory', () => {
  const ledger = new ExpeditionLedger({ storage: null });
  assert.equal(ledger.persistent, false);
  assert.equal(ledger.visit('session-system'), true);
  assert.equal(ledger.discover({ id: 'session-find', kind: 'flora', name: 'Session fern', context: { sector: 2 } }), true);
  assert.equal(ledger.collect('oxygen', 7), 7);
  assert.equal(ledger.rename('session-system', 'This session'), true);
  assert.equal(ledger.upload(['session-find']), 1);
  assert.equal(ledger.persistent, false);
  const snapshot = ledger.snapshot();
  assert.deepEqual(snapshot.visited, ['session-system']);
  assert.equal(snapshot.discoveries[0].uploaded, true);
  assert.equal(snapshot.names['session-system'], 'This session');
  assert.equal(snapshot.inventory.oxygen, 7);
});

check('blocked storage keeps visits, discoveries, cargo, names and uploads in memory', () => {
  const blockedStorage = {
    getItem() { throw new Error('storage access denied'); },
    setItem() { throw new Error('storage access denied'); },
  };
  const ledger = new ExpeditionLedger({ storage: blockedStorage });
  assert.equal(ledger.persistent, false);
  assert.equal(ledger.visit('blocked-system'), true);
  assert.equal(ledger.discover({ id: 'blocked-find', kind: 'poi', name: 'Blocked archive', context: null }), true);
  assert.equal(ledger.collect('ferrite', 11), 11);
  assert.equal(ledger.rename('blocked-system', 'Memory first'), true);
  assert.equal(ledger.upload(['blocked-find']), 1);
  assert.equal(ledger.persistent, false);
  const snapshot = ledger.snapshot();
  assert.deepEqual(snapshot.visited, ['blocked-system']);
  assert.equal(snapshot.discoveries[0].uploaded, true);
  assert.equal(snapshot.inventory.ferrite, 11);
  assert.equal(snapshot.names['blocked-system'], 'Memory first');
});

check('failed writes retain loaded and new state, then persist on a later retry', () => {
  const storage = new FlakyStorage();
  const seedLedger = new ExpeditionLedger({ storage });
  assert.equal(seedLedger.visit('old-system'), true);
  assert.equal(seedLedger.discover({ id: 'old-find', kind: 'poi', name: 'Old landmark' }), true);

  storage.failWrites = true;
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.persistent, true);
  assert.equal(ledger.visit('new-system'), true);
  assert.equal(ledger.discover({ id: 'new-find', kind: 'flora', name: 'New growth' }), true);
  assert.equal(ledger.collect('carbon', 23), 23);
  assert.equal(ledger.persistent, false);
  assert.deepEqual(ledger.snapshot().visited, ['old-system', 'new-system']);
  assert.deepEqual(ledger.snapshot().discoveries.map(item => item.id), ['old-find', 'new-find']);
  assert.equal(ledger.snapshot().inventory.carbon, 23);

  storage.failWrites = false;
  assert.equal(ledger.rename('old-system', 'Persistence recovered'), true);
  assert.equal(ledger.persistent, true);
  const reloaded = new ExpeditionLedger({ storage });
  assert.deepEqual(reloaded.snapshot().visited, ['old-system', 'new-system']);
  assert.deepEqual(reloaded.snapshot().discoveries.map(item => item.id), ['old-find', 'new-find']);
  assert.equal(reloaded.snapshot().inventory.carbon, 23);
  assert.equal(reloaded.snapshot().names['old-system'], 'Persistence recovered');
});

check('malformed v1 data recovers to clean memory and can be overwritten', () => {
  const storage = new MemoryStorage();
  storage.setItem('atlas-drift-ledger-v1', '{malformed');
  const recovered = new ExpeditionLedger({ storage });
  assert.equal(recovered.persistent, false);
  assert.deepEqual(recovered.snapshot().visited, []);
  assert.equal(recovered.snapshot().discoveries.length, 0);
  assert.equal(recovered.visit('after-recovery'), true);
  assert.equal(recovered.persistent, true);
  assert.equal(JSON.parse(storage.getItem('atlas-drift-ledger-v1')).version, LEDGER_VERSION);
});

check('resource bounds and persistence status are read-only', () => {
  const ledger = new ExpeditionLedger({ storage: null });
  assert.equal(ledger.collect('carbon', 1_000_001), 1_000_000);
  assert.equal(ledger.collect('carbon', 1), 0);
  assert.equal(ledger.collect('oxygen', -1), 0);
  assert.equal(ledger.collect('sodium', Number.NaN), 0);
  assert.equal(ledger.snapshot().inventory.carbon, 1_000_000);
  const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ledger), 'persistent');
  assert.equal(typeof descriptor.get, 'function');
  assert.equal(descriptor.set, undefined);
  assert.equal(ledger.persistent, false);
});

console.log(JSON.stringify({ status: 'PASS', passedChecks: passed.length, checks: passed }, null, 2));
