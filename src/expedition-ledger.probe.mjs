import assert from 'node:assert/strict';
import {
  ExpeditionLedger,
  LEDGER_DEFAULT_KEY,
  LEDGER_LEGACY_KEY,
  LEDGER_RESOURCE_KEYS,
  LEDGER_VERSION,
  migrateLedgerState,
} from './expedition-ledger.js';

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

check('v2 persistence, semantic returns, fleet/colonies/supplies/quests/encounters', () => {
  assert.equal(LEDGER_VERSION, 2);
  const storage = new MemoryStorage();
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.key, LEDGER_DEFAULT_KEY);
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

  // v2 新增：舰队、殖民地、补给订单、任务与遭遇进度
  assert.equal(ledger.setActiveShip('elysanthem-explorer'), true);
  assert.equal(ledger.updateShip('elysanthem-explorer', { hull: 94, shield: 88, fuel: 76, preset: 'frost-pearl' }), true);
  assert.equal(ledger.recordColonyProgress('imperial-homeport', {
    resonanceBeacons: ['central-sanctum', 'berth-bay', 'central-sanctum'],
    postcards: ['ring-dawn'],
    facilities: ['twin-arc-dock'],
    reputationDelta: 120,
  }), true);
  assert.equal(ledger.acceptSupplyOrder({
    id: 'order-001',
    origin: '双弧港 B3',
    destination: '帝国母港',
    cargo: '超导冷却芯',
  }), true);
  assert.equal(ledger.completeSupplyOrder('order-001', 350), true);
  assert.equal(ledger.completeSupplyOrder('order-001', 350), false);
  assert.equal(ledger.acceptSupplyOrder({
    id: 'order-001',
    origin: '双弧港 B3',
    destination: '帝国母港',
    cargo: '重复单据',
  }), false);
  assert.equal(ledger.updateQuest('aurora-mars', { stage: 'hub-restarted', completed: true }), true);
  assert.equal(ledger.recordEncounter({
    id: 'enc-orion-1',
    outcome: 'victory',
    sector: '猎户臂',
    reward: { gold: 42, chromatic: 15 },
  }), true);
  assert.equal(ledger.recordEncounter({
    id: 'enc-orion-1',
    outcome: 'victory',
    sector: '猎户臂',
    reward: { gold: 999 },
  }), false);

  const serialized = JSON.parse(storage.getItem(LEDGER_DEFAULT_KEY));
  assert.deepEqual(
    Object.keys(serialized).sort(),
    ['colonies', 'discoveries', 'encounters', 'fleet', 'inventory', 'names', 'quests', 'supplies', 'version', 'visited'],
  );
  assert.equal(serialized.version, LEDGER_VERSION);
  assert.deepEqual(Object.keys(serialized.inventory).sort(), [...LEDGER_RESOURCE_KEYS].sort());

  const reloaded = new ExpeditionLedger({ storage });
  assert.equal(reloaded.persistent, true);
  assert.equal(reloaded.migratedFrom, null);
  const snap = reloaded.snapshot();
  assert.deepEqual(snap.visited, ['mars']);
  assert.equal(snap.discoveries[0].uploaded, true);
  assert.equal(snap.names.mars, 'Red Frontier');
  assert.equal(snap.inventory.carbon, 3.5);
  assert.equal(snap.inventory.gold, 42);
  assert.equal(snap.inventory.chromatic, 15);
  assert.equal(snap.fleet.ships['elysanthem-explorer'].hull, 94);
  assert.deepEqual(snap.colonies['imperial-homeport'].resonanceBeacons, ['central-sanctum', 'berth-bay']);
  assert.equal(snap.supplies.completedCount, 1);
  assert.equal(snap.supplies.credits, 350);
  assert.equal(snap.quests['aurora-mars'].completed, true);
  assert.equal(snap.encounters.totalResolved, 1);
  assert.equal(snap.encounters.wins, 1);
});

check('lossless v1 -> v2 migration from legacy key and idempotency across reloads', () => {
  const storage = new MemoryStorage();
  const legacyV1 = {
    version: 1,
    visited: ['sol', 'mars', 'sol'],
    discoveries: [
      { id: 'disc-1', kind: 'poi', name: 'Aurora Hub', context: { site: 'mars' }, uploaded: true, createdAt: '2026-12-10T00:00:00.000Z' },
    ],
    names: { mars: '赤星前哨' },
    inventory: { carbon: 12, ferrite: 8, sodium: 4, oxygen: 20, chromatic: 2, gold: 5 },
  };
  storage.setItem(LEDGER_LEGACY_KEY, JSON.stringify(legacyV1));

  const first = new ExpeditionLedger({ storage });
  assert.equal(first.persistent, true);
  assert.equal(first.migratedFrom, 1);
  const snap1 = first.snapshot();
  assert.equal(snap1.version, 2);
  assert.deepEqual(snap1.visited, ['sol', 'mars']);
  assert.equal(snap1.discoveries.length, 1);
  assert.equal(snap1.names.mars, '赤星前哨');
  assert.equal(snap1.inventory.oxygen, 20);
  assert.equal(snap1.supplies.completedCount, 0);

  // 追加 v2 进度后再次重载，验证不会再被旧 v1 覆盖（重复迁移幂等）
  assert.equal(first.visit('europa'), true);
  assert.equal(first.collect('gold', 10), 10);
  const second = new ExpeditionLedger({ storage });
  assert.equal(second.persistent, true);
  assert.equal(second.migratedFrom, null);
  assert.deepEqual(second.snapshot().visited, ['sol', 'mars', 'europa']);
  assert.equal(second.snapshot().inventory.gold, 15);

  // 纯函数重复调用迁移同样幂等
  const pass1 = migrateLedgerState(legacyV1);
  const pass2 = migrateLedgerState(pass1.state);
  assert.equal(pass1.migratedFrom, 1);
  assert.equal(pass2.migratedFrom, null);
  assert.deepEqual(pass2.state, pass1.state);
});

check('v1 data stored under same key upgrades in place cleanly', () => {
  const storage = new MemoryStorage();
  storage.setItem(LEDGER_DEFAULT_KEY, JSON.stringify({
    version: 1,
    visited: ['earth'],
    discoveries: [],
    names: { earth: '蓝色母星' },
    inventory: { carbon: 1, ferrite: 0, sodium: 0, oxygen: 2, chromatic: 0, gold: 0 },
  }));
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.migratedFrom, 1);
  assert.equal(ledger.persistent, true);
  assert.equal(JSON.parse(storage.getItem(LEDGER_DEFAULT_KEY)).version, 2);
  assert.equal(ledger.snapshot().names.earth, '蓝色母星');
});

check('storage absent still records v2 gameplay state in memory', () => {
  const ledger = new ExpeditionLedger({ storage: null });
  assert.equal(ledger.persistent, false);
  assert.equal(ledger.visit('session-system'), true);
  assert.equal(ledger.discover({ id: 'session-find', kind: 'flora', name: 'Session fern', context: { sector: 2 } }), true);
  assert.equal(ledger.collect('oxygen', 7), 7);
  assert.equal(ledger.rename('session-system', 'This session'), true);
  assert.equal(ledger.upload(['session-find']), 1);
  assert.equal(ledger.updateQuest('q1', { stage: 'active', progress: 0.5 }), true);
  assert.equal(ledger.persistent, false);
  const snapshot = ledger.snapshot();
  assert.deepEqual(snapshot.visited, ['session-system']);
  assert.equal(snapshot.discoveries[0].uploaded, true);
  assert.equal(snapshot.names['session-system'], 'This session');
  assert.equal(snapshot.inventory.oxygen, 7);
  assert.equal(snapshot.quests.q1.progress, 0.5);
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

check('failed writes retain migrated and new state, then persist on a later retry', () => {
  const storage = new FlakyStorage();
  storage.setItem(LEDGER_LEGACY_KEY, JSON.stringify({
    version: 1,
    visited: ['old-system'],
    discoveries: [{ id: 'old-find', kind: 'poi', name: 'Old landmark', context: null, uploaded: false, createdAt: '2026-12-10T00:00:00.000Z' }],
    names: {},
    inventory: { carbon: 0, ferrite: 0, sodium: 0, oxygen: 0, chromatic: 0, gold: 0 },
  }));

  storage.failWrites = true;
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.migratedFrom, 1);
  assert.equal(ledger.persistent, false);
  assert.equal(ledger.visit('new-system'), true);
  assert.equal(ledger.discover({ id: 'new-find', kind: 'flora', name: 'New growth' }), true);
  assert.equal(ledger.collect('carbon', 23), 23);
  assert.equal(ledger.persistent, false);

  storage.failWrites = false;
  assert.equal(ledger.rename('old-system', 'Persistence recovered'), true);
  assert.equal(ledger.persistent, true);
  const reloaded = new ExpeditionLedger({ storage });
  assert.deepEqual(reloaded.snapshot().visited, ['old-system', 'new-system']);
  assert.deepEqual(reloaded.snapshot().discoveries.map((item) => item.id), ['old-find', 'new-find']);
  assert.equal(reloaded.snapshot().inventory.carbon, 23);
  assert.equal(reloaded.snapshot().names['old-system'], 'Persistence recovered');
});

check('malformed v2 and invalid version data recover cleanly and resist prototype pollution', () => {
  const storage = new MemoryStorage();
  storage.setItem(LEDGER_DEFAULT_KEY, '{malformed');
  const recovered = new ExpeditionLedger({ storage });
  assert.equal(recovered.persistent, false);
  assert.deepEqual(recovered.snapshot().visited, []);
  assert.equal(recovered.visit('after-recovery'), true);
  assert.equal(recovered.persistent, true);
  assert.equal(JSON.parse(storage.getItem(LEDGER_DEFAULT_KEY)).version, LEDGER_VERSION);

  assert.equal(migrateLedgerState({ version: 99, visited: [] }), null);
  assert.equal(migrateLedgerState({ version: 2, visited: ['__proto__'] }), null);
  assert.equal(recovered.visit('__proto__'), false);
  assert.equal(recovered.updateShip('constructor', { hull: 50 }), false);

  // v2 单个扩展域损坏时分域容错：保住核心发现/命名并上报 repairedFields
  const partialStorage = new MemoryStorage();
  partialStorage.setItem(LEDGER_DEFAULT_KEY, JSON.stringify({
    version: 2,
    visited: ['mars'],
    discoveries: [{ id: 'd1', kind: 'poi', name: 'Base', context: null, uploaded: true, createdAt: '2026-12-13T00:00:00.000Z' }],
    names: { mars: '赤星' },
    inventory: { carbon: 1, ferrite: 2, sodium: 3, oxygen: 4, chromatic: 5, gold: 6 },
    fleet: { activeShipId: 'elysanthem-explorer', ships: {} },
    colonies: {},
    supplies: 'broken-field',
    quests: {},
    encounters: { totalResolved: 0, wins: 0, retreats: 0, history: [] },
  }));
  const repaired = new ExpeditionLedger({ storage: partialStorage });
  assert.equal(repaired.persistent, true);
  assert.deepEqual(repaired.repairedFields, ['supplies']);
  assert.equal(repaired.snapshot().names.mars, '赤星');
  assert.equal(repaired.snapshot().discoveries.length, 1);
});

check('resource bounds, reset clearing both v2 and legacy key, and read-only status', () => {
  const storage = new MemoryStorage();
  storage.setItem(LEDGER_LEGACY_KEY, '{}');
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.collect('carbon', 1_000_001), 1_000_000);
  assert.equal(ledger.collect('carbon', 1), 0);
  assert.equal(ledger.collect('oxygen', -1), 0);
  assert.equal(ledger.collect('sodium', Number.NaN), 0);
  assert.equal(ledger.snapshot().inventory.carbon, 1_000_000);

  assert.equal(ledger.reset(), true);
  assert.equal(storage.getItem(LEDGER_DEFAULT_KEY), null);
  assert.equal(storage.getItem(LEDGER_LEGACY_KEY), null);

  const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ledger), 'persistent');
  assert.equal(typeof descriptor.get, 'function');
  assert.equal(descriptor.set, undefined);
});

console.log(JSON.stringify({ status: 'PASS', version: LEDGER_VERSION, passedChecks: passed.length, checks: passed }, null, 2));
