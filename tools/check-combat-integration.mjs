/**
 * 独立战斗模块全链路纯 Node 自动化探针（零 DOM / 零 GPU 依赖）
 * 验证：
 *  1. 同源双向返回协议（分块网页 / 离线单文件 / file:// / referrer / 畸形 #atlas 过滤）
 *  2. 真实 CombatSimulation 击杀清波 → ExpeditionLedger v2 幂等入账与货舱资源回写 + 持久化重载
 *  3. 轨道战清波入账、主动撤离战利品回收与无击杀保护、过载战损去重
 *  4. 本地存储配额受限内存保底 + retrySave 一键恢复落盘
 *  5. 战斗地表 ELYSANTHEM 双弧基地（createExpeditionStation）零 NaN 实例化与清波导光切换
 */
import assert from 'node:assert/strict';
import { encodeAtlasReturn } from '../src/atlas-return.js';
import { ExpeditionLedger, LEDGER_DEFAULT_KEY } from '../src/expedition-ledger.js';
import { CombatSimulation } from '../src/combat/combat-sim.js';
import {
  computeCombatReward,
  createCombatLedgerBridge,
  formatCombatReward,
  resolveCombatNavigationLinks,
} from '../src/combat/combat-ledger-bridge.js';
import { terrainHeight } from '../src/world-data.js';
import { getExpeditionBiome } from '../src/scene/surface-expedition.js';
import { createExpeditionStation } from '../src/scene/expedition-station.js';

function createMemoryStorage({ failWrites = false } = {}) {
  const map = new Map();
  return {
    failWrites,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (this.failWrites) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log('Running combat integration probe...');

test('同源导航：分块网页版透传合法 #atlas 返回 ../index.html 与探索页', () => {
  const token = encodeAtlasReturn({
    view: 'solar',
    scaleId: 8,
    selectedPlanet: 'mars',
    timeScale: 2,
    orbitMode: 'au',
    bodyScaleMode: 'realistic',
  });
  assert.ok(token && token.length > 0);
  const links = resolveCombatNavigationLinks({
    href: `http://127.0.0.1:4173/combat/atlas-combat.html#atlas=${encodeURIComponent(token)}`,
    protocol: 'http:',
    hash: `#atlas=${encodeURIComponent(token)}`,
  });
  assert.equal(links.isStandalone, false);
  assert.equal(links.hasReturnAnchor, true);
  assert.ok(links.atlasRelative.startsWith('../index.html#atlas='));
  assert.ok(links.exploreRelative.startsWith('../explore/atlas-explore.html#atlas='));
  assert.equal(links.exploreRelative.includes('standalone=1'), false);
});

test('同源导航：离线单文件 (#standalone=1 / file:// / referrer) 自动回落 ../atlas-drift.html', () => {
  const token = encodeAtlasReturn({ view: 'solar', scaleId: 8, selectedPlanet: 'earth' });
  const fromStandaloneHash = resolveCombatNavigationLinks({
    href: `http://127.0.0.1:4173/combat/atlas-combat.html#atlas=${encodeURIComponent(token)}&standalone=1`,
    protocol: 'http:',
    hash: `#atlas=${encodeURIComponent(token)}&standalone=1`,
  });
  assert.equal(fromStandaloneHash.isStandalone, true);
  assert.ok(fromStandaloneHash.atlasRelative.startsWith('../atlas-drift.html#atlas='));
  assert.ok(fromStandaloneHash.exploreRelative.includes('standalone=1'));

  const fromFileProtocol = resolveCombatNavigationLinks({
    href: 'file:///D:/Projects/univee-remake2/dist/combat/atlas-combat.html',
    protocol: 'file:',
    hash: '',
  });
  assert.equal(fromFileProtocol.isStandalone, true);
  assert.equal(fromFileProtocol.atlasRelative, '../atlas-drift.html');
  assert.equal(fromFileProtocol.exploreRelative, '../explore/atlas-explore.html#standalone=1');

  const fromReferrer = resolveCombatNavigationLinks({
    href: 'http://127.0.0.1:4173/combat/atlas-combat.html',
    protocol: 'http:',
    hash: '',
    referrer: 'http://127.0.0.1:4173/atlas-drift.html',
  });
  assert.equal(fromReferrer.isStandalone, true);
  assert.equal(fromReferrer.atlasRelative, '../atlas-drift.html');
});

test('同源导航：过滤非法、畸形或超长 #atlas 注入负载', () => {
  const malformed = resolveCombatNavigationLinks({
    href: 'http://127.0.0.1:4173/combat/atlas-combat.html#atlas=javascript:alert(1)',
    protocol: 'http:',
    hash: '#atlas=javascript:alert(1)',
  });
  assert.equal(malformed.hasReturnAnchor, false);
  assert.equal(malformed.atlasRelative, '../index.html');

  const oversized = resolveCombatNavigationLinks({
    href: 'http://127.0.0.1:4173/combat/atlas-combat.html',
    protocol: 'http:',
    hash: `#atlas=${'A'.repeat(2600)}`,
  });
  assert.equal(oversized.hasReturnAnchor, false);
  assert.equal(oversized.atlasRelative, '../index.html');
});

test('真实模拟清波入账：地表第 1 波击毁全部敌人自动写 v2 账本与货舱，且幂等防刷', () => {
  const storage = createMemoryStorage();
  const sim = new CombatSimulation({ seed: 'probe-ledger-surface', terrainHeight: () => 0, initialTheater: 'surface' });
  const bridge = createCombatLedgerBridge({ storage, sessionId: 'surf01' });

  let waveSettlement = null;
  let guard = 0;
  while (!sim.snapshot().waveCleared && guard < 400) {
    guard += 1;
    const snap = sim.snapshot();
    const target = snap.enemies[0];
    if (!target) break;
    if (snap.weapon.mag <= 0 && snap.weapon.reloading <= 0) {
      sim.reload();
    } else if (snap.weapon.reloading <= 0) {
      const origin = { x: target.x, y: target.y, z: target.z + 6 };
      sim.fire({ origin, direction: { x: 0, y: 0, z: -1 } });
    }
    const { events, snapshot } = sim.step(0.05);
    const settled = bridge.handleSimEvents(events, snapshot);
    const win = settled.find((s) => s.outcome === 'victory');
    if (win) waveSettlement = win;
  }

  assert.equal(sim.snapshot().waveCleared, true, '第 1 波应被真实弹道肃清');
  assert.ok(waveSettlement, '清波应产出 victory 账本结算');
  assert.equal(waveSettlement.sector, 'combat:surface');
  assert.ok(waveSettlement.reward.ferrite > 0 && waveSettlement.reward.gold > 0);
  assert.ok(formatCombatReward(waveSettlement.reward).includes('铁素体'));

  // 重复投递同一波次清场事件必须被幂等拦截
  const dup = bridge.handleSimEvents([{ type: 'wave-cleared', theater: 'surface', wave: 1 }], sim.snapshot());
  assert.equal(dup.length, 0, '同波次重复事件不得重复入账');

  // 重新从同源 storage 加载 ExpeditionLedger v2，验证数据持久保留
  assert.ok(storage.getItem(LEDGER_DEFAULT_KEY), 'v2 账本键应已落盘');
  const reloaded = new ExpeditionLedger({ storage });
  assert.equal(reloaded.state.encounters.totalResolved, 1);
  assert.equal(reloaded.state.encounters.wins, 1);
  assert.equal(reloaded.state.encounters.history[0].id, 'combat-surface-w1-surf01');
  assert.equal(reloaded.state.inventory.ferrite, waveSettlement.reward.ferrite);
  assert.equal(reloaded.state.inventory.chromatic, waveSettlement.reward.chromatic);
  assert.equal(reloaded.state.inventory.gold, waveSettlement.reward.gold);
});

test('轨道清波、主动撤离回收与空击杀保护', () => {
  const storage = createMemoryStorage();
  const bridge = createCombatLedgerBridge({ storage, sessionId: 'mix02' });

  // 轨道第 2 波胜利
  const orbitSettle = bridge.handleSimEvents(
    [
      { type: 'enemy-destroyed' },
      { type: 'player-dodge' },
      { type: 'player-dodge' },
      { type: 'wave-cleared', theater: 'orbit', wave: 2 },
    ],
    { theater: 'orbit', wave: 2 },
  );
  assert.equal(orbitSettle.length, 1);
  assert.equal(orbitSettle[0].sector, 'combat:orbit');
  assert.deepEqual(
    orbitSettle[0].reward,
    computeCombatReward({ theater: 'orbit', wave: 2, kills: 1, dodges: 2, outcome: 'victory' }),
  );

  // 未清波击破 2 敌后主动撤离
  bridge.handleSimEvents([{ type: 'enemy-destroyed' }, { type: 'enemy-destroyed' }], { theater: 'surface', wave: 1 });
  const retreat1 = bridge.settleRetreat({ theater: 'surface', wave: 1 });
  assert.equal(retreat1.settled, true);
  assert.equal(retreat1.outcome, 'retreat');
  assert.equal(retreat1.reward.ferrite, 8);
  assert.equal(retreat1.reward.chromatic, 4);

  // 再次撤离无未结算击破应被安全拦截
  const retreatEmpty = bridge.settleRetreat({ theater: 'surface', wave: 1 });
  assert.equal(retreatEmpty.settled, false);
  assert.equal(retreatEmpty.reason, 'no-pending-kills');

  // 过载战损每波去重
  const fail1 = bridge.handleSimEvents([{ type: 'player-overload' }], { theater: 'surface', wave: 1 });
  const fail2 = bridge.handleSimEvents([{ type: 'player-overload' }], { theater: 'surface', wave: 1 });
  assert.equal(fail1.length, 1);
  assert.equal(fail2.length, 0);

  const summary = bridge.getSummary();
  assert.equal(summary.totalEncounters, 3);
  assert.equal(summary.victories, 1);
  assert.equal(summary.retreats, 1);
  assert.equal(summary.failed, 1);
});

test('写盘配额受限内存保底与 retrySave 一键恢复落盘', () => {
  const storage = createMemoryStorage({ failWrites: true });
  const bridge = createCombatLedgerBridge({ storage, sessionId: 'quota03' });
  const settled = bridge.handleSimEvents(
    [{ type: 'enemy-destroyed' }, { type: 'wave-cleared', theater: 'surface', wave: 1 }],
    { theater: 'surface', wave: 1 },
  );
  assert.equal(settled.length, 1);
  assert.equal(settled[0].saveFailed, true);

  const degraded = bridge.getSummary();
  assert.equal(degraded.needsRetrySave, true);
  assert.equal(degraded.totalEncounters, 1);
  assert.ok(degraded.inventory.ferrite > 0);
  assert.equal(storage.getItem(LEDGER_DEFAULT_KEY), null);

  // 解除写盘故障并触发重试保存
  storage.failWrites = false;
  const retried = bridge.retrySave();
  assert.equal(retried.ok, true);
  assert.equal(retried.summary.needsRetrySave, false);
  assert.ok(storage.getItem(LEDGER_DEFAULT_KEY), '重试保存后 v2 账本必须落盘');

  const reloaded = new ExpeditionLedger({ storage });
  assert.equal(reloaded.state.encounters.totalResolved, 1);
});

test('地表战场 ELYSANTHEM 双弧基地实例化零 NaN 与清波导光更新', () => {
  const seed = 'ATLAS-7:mars';
  const biome = getExpeditionBiome(seed, true);
  const station = createExpeditionStation(seed, terrainHeight, biome);
  assert.equal(station.name, 'expedition-station');
  assert.ok(station.getObjectByName('Twin arc observatory'), '应包含双弧观测厅');
  assert.ok(station.getObjectByName('Split antenna'), '应包含分裂天线');
  assert.ok(station.getObjectByName('Research wing'), '应包含生态研究翼');
  assert.ok(Array.isArray(station.userData.obstacles) && station.userData.obstacles.length >= 4);

  let meshCount = 0;
  station.updateMatrixWorld(true);
  station.traverse((obj) => {
    if (!obj.isMesh) return;
    meshCount += 1;
    const pos = obj.geometry?.attributes?.position;
    if (pos) {
      for (let i = 0; i < pos.count; i += 1) {
        assert.ok(Number.isFinite(pos.getX(i)), '顶点 X 不得为 NaN');
        assert.ok(Number.isFinite(pos.getY(i)), '顶点 Y 不得为 NaN');
        assert.ok(Number.isFinite(pos.getZ(i)), '顶点 Z 不得为 NaN');
      }
    }
  });
  assert.ok(meshCount >= 8, `双弧基地网格数过低: ${meshCount}`);
  assert.doesNotThrow(() => {
    station.userData.update(1.2, 0);
    station.userData.update(2.4, 1);
  });
});

test('无参构造默认绑定 globalThis.localStorage 且 storageReady 为真', () => {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const mockLocal = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocal,
    configurable: true,
    writable: true,
  });
  try {
    const bridge = createCombatLedgerBridge({ sessionId: 'default-ls' });
    const summary = bridge.getSummary();
    assert.equal(summary.storageReady, true, '无参构造应自动绑定 globalThis.localStorage');
    assert.equal(summary.needsRetrySave, false, '全新正常本地存储不得误报需要重试保存');
    const settled = bridge.handleSimEvents(
      [{ type: 'enemy-destroyed' }, { type: 'wave-cleared', theater: 'surface', wave: 1 }],
      { theater: 'surface', wave: 1 },
    );
    assert.equal(settled.length, 1);
    assert.ok(mockLocal.getItem(LEDGER_DEFAULT_KEY), '无参构造写入应落盘到 localStorage');
  } finally {
    if (prevDescriptor) Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    else delete globalThis.localStorage;
  }
});

console.log(`Combat integration probe PASSED (${passed}/8).`);
