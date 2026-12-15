/**
 * P1 统一存档融合自动化验证套件（旧存档迁移、损坏回退、多单补给与跨端隔离）
 */
import assert from 'node:assert/strict';
import {
  ExpeditionLedger,
  LEDGER_DEFAULT_KEY,
  LEDGER_LEGACY_KEY,
  LEDGER_VERSION,
} from '../src/expedition-ledger.js';
import {
  EXPLORE_ARCHIVE_KEY,
  HOMEPORT_COLONY_ID,
  LEGACY_DELIVERY_MIGRATED_FLAG,
  LEGACY_DELIVERY_ORDER_ID,
  SIGHTSEEING_STAMPS_KEY,
  advanceSupplyRoute,
  buildSupplyDispatchView,
  buildUnifiedSaveSummary,
  cancelActiveSupplyOrder,
  importLegacyExploreToLedger,
  mirrorLedgerToLegacyExplore,
  retryLedgerPersistence,
  sanitizeExploreArchive,
  sanitizeSightseeingStamps,
} from '../src/save-bridge.js';
import {
  FaultInjectingStorage,
  InMemoryStorage,
  SAVE_FUSION_SAMPLES,
  createSampleStorage,
} from './fixtures/save-fusion-samples.mjs';

const passed = [];
function runCase(name, fn) {
  fn();
  passed.push(name);
}

// 1. 联合旧存档（主图谱 v1 + 探索版 loaded + 打卡印章）无损迁移 & 3 次重复迁移严格幂等
runCase('combined legacy v1 + explore loaded + stamps migration and 3x idempotency', () => {
  const storage = createSampleStorage('combinedLegacyLoaded');
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.migratedFrom, 1);
  assert.equal(ledger.persistent, true);
  assert.deepEqual(ledger.repairedFields, []);

  const r1 = importLegacyExploreToLedger(ledger, { storage });
  assert.equal(r1.importedWonders, 3);
  assert.equal(r1.importedBeacons, 2);
  assert.equal(r1.importedStamps, 3);
  assert.equal(r1.importedDelivery, 'loaded');
  assert.deepEqual(r1.repairedSources, []);
  assert.equal(r1.alreadySynced, false);

  const snap1 = ledger.snapshot();
  assert.equal(snap1.version, LEDGER_VERSION);
  assert.equal(snap1.names.mars, '赤焰港');
  assert.equal(snap1.inventory.gold, 12);
  assert.equal(snap1.supplies.activeOrder?.id, LEGACY_DELIVERY_ORDER_ID);
  assert.deepEqual(snap1.colonies[HOMEPORT_COLONY_ID].resonanceBeacons, ['central-sanctum', 'berth-bay']);
  assert.deepEqual(snap1.colonies[HOMEPORT_COLONY_ID].postcards, ['imperial-core', 'dyson-horizon', 'mass-driver']);

  // 连续重载并再次导入 2 次：必须零重复写入、零重复奖励
  for (let i = 0; i < 2; i += 1) {
    const reloaded = new ExpeditionLedger({ storage });
    assert.equal(reloaded.migratedFrom, null);
    const repeat = importLegacyExploreToLedger(reloaded, { storage });
    assert.equal(repeat.importedWonders, 0);
    assert.equal(repeat.importedBeacons, 0);
    assert.equal(repeat.importedStamps, 0);
    assert.equal(repeat.importedDelivery, null);
    assert.equal(repeat.alreadySynced, true);
    assert.deepEqual(reloaded.snapshot(), snap1);
  }
});

// 2. 探索版旧 delivered 档迁移幂等性（含超越 64 条历史滚动后也不二次发奖）
runCase('legacy delivered migration idempotency even after >64 subsequent supply orders', () => {
  const storage = createSampleStorage('legacyExploreDelivered');
  const ledger = new ExpeditionLedger({ storage });

  const r1 = importLegacyExploreToLedger(ledger, { storage, legacyDeliveryReward: 250 });
  assert.equal(r1.importedWonders, 2);
  assert.equal(r1.importedBeacons, 3);
  assert.equal(r1.importedStamps, 1);
  assert.equal(r1.importedDelivery, 'delivered');

  assert.equal(ledger.snapshot().supplies.completedCount, 1);
  assert.equal(ledger.snapshot().supplies.credits, 250);
  assert.ok(ledger.snapshot().colonies[HOMEPORT_COLONY_ID].facilities.includes(LEGACY_DELIVERY_MIGRATED_FLAG));

  // 再连续完成 68 单把 LEGACY_DELIVERY_ORDER_ID 滚出 64 条 history 窗口
  for (let i = 0; i < 68; i += 1) {
    const loadRes = advanceSupplyRoute(ledger, { port: 'twin-arc', route: { reward: 100, reputationDelta: 5 } });
    assert.equal(loadRes.action, 'loaded');
    const delivRes = advanceSupplyRoute(ledger, { port: 'homeport', route: { reward: 100, reputationDelta: 5 } });
    assert.equal(delivRes.action, 'delivered');
  }
  const snapAfter69 = ledger.snapshot();
  assert.equal(snapAfter69.supplies.completedCount, 69);
  assert.equal(snapAfter69.supplies.credits, 250 + 68 * 100);
  assert.equal(snapAfter69.supplies.history.length, 64);
  assert.equal(snapAfter69.supplies.history.some((x) => x.id === LEGACY_DELIVERY_ORDER_ID), false);

  // 重新加载后再导入旧键：由于 facilities 存在迁移锚点标记，绝不重复算单或发奖！
  const reloaded = new ExpeditionLedger({ storage });
  const rRepeat = importLegacyExploreToLedger(reloaded, { storage, legacyDeliveryReward: 250 });
  assert.equal(rRepeat.importedDelivery, null);
  assert.equal(rRepeat.alreadySynced, true);
  assert.equal(reloaded.snapshot().supplies.completedCount, 69);
  assert.equal(reloaded.snapshot().supplies.credits, 250 + 68 * 100);
});

// 3. v2 扩展域单字段损坏分域抢救（保住所有核心发现、命名、库存、舰队、殖民地和任务）
runCase('partial corrupt v2 repairs only bad extension domains and preserves core progress', () => {
  const storage = createSampleStorage('partialCorruptV2');
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.persistent, true);
  assert.deepEqual(ledger.repairedFields.sort(), ['encounters', 'supplies']);

  const snap = ledger.snapshot();
  assert.deepEqual(snap.visited, ['sol', 'earth', 'titan']);
  assert.equal(snap.discoveries.length, 1);
  assert.equal(snap.discoveries[0].id, 'titan-vortex');
  assert.equal(snap.names.titan, '琥珀迷雾星');
  assert.equal(snap.inventory.gold, 33);
  assert.equal(snap.fleet.ships['elysanthem-explorer'].hull, 86);
  assert.equal(snap.colonies[HOMEPORT_COLONY_ID].reputation, 160);
  assert.equal(snap.quests['mars-survey'].completed, true);
  // 损坏的两个扩展域被干净重置
  assert.equal(snap.supplies.completedCount, 0);
  assert.equal(snap.supplies.activeOrder, null);
  assert.equal(snap.encounters.totalResolved, 0);
  assert.equal(snap.encounters.wins, 0);

  // 自动回写后再次加载，repairedFields 归空
  const reloaded = new ExpeditionLedger({ storage });
  assert.deepEqual(reloaded.repairedFields, []);
  assert.equal(reloaded.snapshot().names.titan, '琥珀迷雾星');
});

// 4. 探索版脏数组、原型污染键与非法 delivery 单字段清洗
runCase('dirty explore archive and stamps sanitize safely against prototype pollution', () => {
  const storage = createSampleStorage('dirtyLegacyExploreAndStamps');
  const rawExplore = JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY));
  const cleanExplore = sanitizeExploreArchive(rawExplore);
  assert.equal(cleanExplore.repaired, true);
  assert.deepEqual(cleanExplore.archive, {
    discoveredWonderIds: ['imp-station', 'dys-array'],
    resonatedBeaconIds: ['berth-bay', 'azure-oasis'],
    delivery: 'available',
  });

  const rawStamps = JSON.parse(storage.getItem(SIGHTSEEING_STAMPS_KEY));
  const cleanStamps = sanitizeSightseeingStamps(rawStamps, ['imperial-core', 'dyson-horizon']);
  assert.equal(cleanStamps.repaired, true);
  assert.deepEqual(cleanStamps.stampIds, ['imperial-core', 'dyson-horizon']);
  assert.equal(Object.hasOwn(cleanStamps.stamps, '__proto__'), false);
  assert.equal(cleanStamps.stamps['dyson-horizon'].unlockedAt, 0);

  const ledger = new ExpeditionLedger({ storage });
  const r = importLegacyExploreToLedger(ledger, { storage, allowedStampIds: ['imperial-core', 'dyson-horizon'] });
  assert.equal(r.importedWonders, 2);
  assert.equal(r.importedBeacons, 2);
  assert.equal(r.importedStamps, 2);
  assert.deepEqual(r.repairedSources.sort(), [EXPLORE_ARCHIVE_KEY, SIGHTSEEING_STAMPS_KEY].sort());
});

// 5. 彻底截断 JSON 损坏恢复 + 后续可继续保存
runCase('truncated malformed JSON across all keys recovers cleanly and resumes persistence', () => {
  const storage = createSampleStorage('truncatedCorruptJson');
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.persistent, false);
  assert.deepEqual(ledger.snapshot().visited, []);

  const report = importLegacyExploreToLedger(ledger, { storage });
  assert.deepEqual(report.repairedSources.sort(), [EXPLORE_ARCHIVE_KEY, SIGHTSEEING_STAMPS_KEY].sort());

  const step = advanceSupplyRoute(ledger, { port: 'twin-arc' });
  assert.equal(step.action, 'loaded');
  assert.equal(step.saved, true);
  assert.equal(step.mirrorSaved, true);

  // 旧探索键也已同步恢复为标准 3 字段有效 JSON
  const mirrored = JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY));
  assert.deepEqual(Object.keys(mirrored).sort(), ['delivery', 'discoveredWonderIds', 'resonatedBeaconIds']);
  assert.equal(mirrored.delivery, 'loaded');
});

// 6. 主键版本非法（version: 99）但旧键 v1 完好时的自动抢救回退
runCase('unknown primary version falls back cleanly to healthy legacy v1 key', () => {
  const storage = createSampleStorage('corruptPrimaryWithHealthyV1Fallback');
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.migratedFrom, 1);
  assert.equal(ledger.persistent, true);
  assert.equal(ledger.snapshot().names.saturn, '瑰环巨星');
  assert.equal(ledger.snapshot().discoveries[0].id, 'enceladus-stripes');
  assert.equal(JSON.parse(storage.getItem(LEDGER_DEFAULT_KEY)).version, LEDGER_VERSION);
});

// 7. 连续 5 单多单补给全生命周期（含旧 loaded 接续、防重复接单/交单、中途取消再接单、跨刷新恢复）
runCase('multi-order continuous supply routes with legacy handoff, cancel/retry, and reload recovery', () => {
  const storage = createSampleStorage('combinedLegacyLoaded');
  const ledger = new ExpeditionLedger({ storage });
  importLegacyExploreToLedger(ledger, { storage });

  // 在途状态不可盲目再装货（防误覆盖）
  const blockedLoad = advanceSupplyRoute(ledger, { port: 'twin-arc' });
  assert.equal(blockedLoad.action, 'noop');
  assert.equal(blockedLoad.reason, 'already-loaded');
  assert.equal(ledger.acceptSupplyOrder({ id: 'override-attempt', origin: 'A', destination: 'B', cargo: 'C' }), false);

  // 先交付旧 loaded 订单（第 1 单）
  const finishLegacy = advanceSupplyRoute(ledger, { port: 'homeport', route: SAVE_FUSION_SAMPLES.multiSupplyRoutes[0] });
  assert.equal(finishLegacy.action, 'delivered');
  assert.equal(finishLegacy.completedCount, 1);
  assert.equal(finishLegacy.credits, 250);

  // 重复点击母港交付：无在途单 -> noop
  const dupDeliver = advanceSupplyRoute(ledger, { port: 'homeport' });
  assert.equal(dupDeliver.action, 'noop');
  assert.equal(dupDeliver.reason, 'no-active-order');

  // 接第 2 单 -> 中途取消 -> 再次接单 -> 刷新重载后在途单完好 -> 交付
  const load2 = advanceSupplyRoute(ledger, { port: 'twin-arc', route: SAVE_FUSION_SAMPLES.multiSupplyRoutes[1] });
  assert.equal(load2.action, 'loaded');
  assert.equal(ledger.cancelSupplyOrder(), true);
  assert.equal(ledger.snapshot().supplies.activeOrder, null);

  const load2Retry = advanceSupplyRoute(ledger, { port: 'twin-arc', route: SAVE_FUSION_SAMPLES.multiSupplyRoutes[1] });
  assert.equal(load2Retry.action, 'loaded');
  const afterReload = new ExpeditionLedger({ storage });
  assert.equal(afterReload.snapshot().supplies.activeOrder?.id, load2Retry.order.id);
  const deliver2 = advanceSupplyRoute(afterReload, { port: 'homeport', route: SAVE_FUSION_SAMPLES.multiSupplyRoutes[1] });
  assert.equal(deliver2.action, 'delivered');
  assert.equal(deliver2.completedCount, 2);
  assert.equal(deliver2.credits, 550);

  // 连续跑完剩余 3 单（第 3、4、5 单）
  let expectedCredits = 550;
  for (const route of SAVE_FUSION_SAMPLES.multiSupplyRoutes.slice(2)) {
    const l = advanceSupplyRoute(afterReload, { port: 'twin-arc', route });
    assert.equal(l.action, 'loaded');
    const d = advanceSupplyRoute(afterReload, { port: 'homeport', route });
    assert.equal(d.action, 'delivered');
    expectedCredits += route.reward;
  }
  assert.equal(afterReload.snapshot().supplies.completedCount, 5);
  assert.equal(afterReload.snapshot().supplies.credits, expectedCredits);
  assert.equal(afterReload.snapshot().supplies.history.length, 5);
});

// 8. 存储不可用 / 配额满额 / 镜像写失败降级与恢复
runCase('storage quota failures preserve in-memory supply/migration progress and recover cleanly', () => {
  const storage = new FaultInjectingStorage(SAVE_FUSION_SAMPLES.combinedLegacyLoaded, { failWrites: true });
  const ledger = new ExpeditionLedger({ storage });
  assert.equal(ledger.migratedFrom, 1);
  assert.equal(ledger.persistent, false);
  const imp = importLegacyExploreToLedger(ledger, { storage });
  assert.equal(imp.importedDelivery, 'loaded');

  const deliv = advanceSupplyRoute(ledger, { port: 'homeport' });
  assert.equal(deliv.action, 'delivered');
  assert.equal(deliv.saved, false);
  assert.equal(deliv.mirrorSaved, false);
  assert.equal(deliv.completedCount, 1);

  // 存储配额恢复后：下一单与镜像同步自动恢复持久化
  storage.failWrites = false;
  const nextLoad = advanceSupplyRoute(ledger, { port: 'twin-arc' });
  assert.equal(nextLoad.action, 'loaded');
  assert.equal(nextLoad.saved, true);
  assert.equal(nextLoad.mirrorSaved, true);

  const reloaded = new ExpeditionLedger({ storage });
  assert.equal(reloaded.persistent, true);
  assert.equal(reloaded.snapshot().supplies.completedCount, 1);
  assert.equal(reloaded.snapshot().supplies.activeOrder?.id, nextLoad.order.id);
});

// 9. 跨源隔离与统一进度摘要（模拟不同端口或 file:// 独立源互不污染 + 遭遇战/舰队汇总）
runCase('cross-origin storage isolation and unified save summary across atlas/explore/encounters', () => {
  const originA = new InMemoryStorage();
  const originB = new InMemoryStorage();
  const ledgerA = new ExpeditionLedger({ storage: originA });
  const ledgerB = new ExpeditionLedger({ storage: originB });

  ledgerA.visit('sol');
  ledgerA.updateShip('elysanthem-explorer', { hull: 95, shield: 100, fuel: 88, preset: 'ivory-gold' });
  ledgerA.recordEncounter({ id: 'enc-orbit-1', outcome: 'victory', sector: '火星近轨', reward: { gold: 10, chromatic: 4 } });
  advanceSupplyRoute(ledgerA, { port: 'twin-arc', mirrorStorage: originA });
  advanceSupplyRoute(ledgerA, { port: 'homeport', mirrorStorage: originA });

  // 源 B 保持干净独立
  assert.deepEqual(ledgerB.snapshot().visited, []);
  assert.equal(ledgerB.snapshot().supplies.completedCount, 0);

  // 镜像旧键保持严格 3 字段结构
  const mirror = mirrorLedgerToLegacyExplore(ledgerA, { storage: originA });
  assert.equal(mirror.saved, true);
  assert.deepEqual(Object.keys(mirror.payload).sort(), ['delivery', 'discoveredWonderIds', 'resonatedBeaconIds']);

  const summary = buildUnifiedSaveSummary(ledgerA);
  assert.equal(summary.version, 2);
  assert.equal(summary.persistent, true);
  assert.equal(summary.suppliesCompleted, 1);
  assert.equal(summary.credits, 250);
  assert.equal(summary.encountersResolved, 1);
  assert.equal(summary.encounterWins, 1);
  assert.equal(summary.activeShipId, 'elysanthem-explorer');
});

// 10. 探索端接单 -> 主图谱接续在途订单并完成签收 -> 探索旧键与重载后双端严格一致
runCase('atlas main handoff accepts explore in-transit order, signs delivery, and mirrors back to explore', () => {
  const storage = new InMemoryStorage();
  // 模拟探索端在双弧港装货
  const exploreLedger = new ExpeditionLedger({ storage });
  const loaded = advanceSupplyRoute(exploreLedger, { port: 'twin-arc', mirrorStorage: storage });
  assert.equal(loaded.action, 'loaded');
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'loaded');

  // 回到主图谱打开统一账本：应直接看到同一张在途补给单
  const atlasLedger = new ExpeditionLedger({ storage });
  const importReport = importLegacyExploreToLedger(atlasLedger, { storage });
  const beforeView = buildSupplyDispatchView(atlasLedger, importReport);
  assert.equal(beforeView.canDeliver, true);
  assert.equal(beforeView.canAccept, false);
  assert.equal(beforeView.activeOrder?.id, loaded.order.id);
  assert.equal(beforeView.completedCount, 0);

  // 主图谱点击「完成签收」结算并同步回写探索旧键
  const signed = advanceSupplyRoute(atlasLedger, { port: 'homeport', mirrorStorage: storage });
  assert.equal(signed.action, 'delivered');
  assert.equal(signed.saved, true);
  assert.equal(signed.mirrorSaved, true);
  assert.equal(signed.completedCount, 1);
  assert.equal(signed.credits, 250);
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'delivered');

  // 再次返回探索端重载：旧键与 v2 总账均已结算，可立即接取下一单且零重复奖励
  const backExplore = new ExpeditionLedger({ storage });
  const reImport = importLegacyExploreToLedger(backExplore, { storage });
  assert.equal(reImport.importedDelivery, null);
  assert.equal(backExplore.snapshot().supplies.activeOrder, null);
  assert.equal(backExplore.snapshot().supplies.completedCount, 1);
  assert.equal(backExplore.snapshot().supplies.credits, 250);
  const nextView = buildSupplyDispatchView(backExplore, reImport);
  assert.equal(nextView.canAccept, true);
  assert.equal(nextView.canDeliver, false);
  assert.equal(nextView.lastOrder?.id, loaded.order.id);
});

// 11. 主图谱取消在途补给订单时同步回写探索旧键（防残留过期 loaded）
runCase('cancelActiveSupplyOrder clears active order and syncs legacy explore delivery state', () => {
  const storage = new InMemoryStorage();
  const ledger = new ExpeditionLedger({ storage });
  // 首单未完时取消 -> 旧键应回到 available
  advanceSupplyRoute(ledger, { port: 'twin-arc', mirrorStorage: storage });
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'loaded');
  const c1 = cancelActiveSupplyOrder(ledger, { mirrorStorage: storage });
  assert.equal(c1.action, 'cancelled');
  assert.equal(c1.delivery, 'available');
  assert.equal(c1.mirrorSaved, true);
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'available');

  // 完成 1 单后再接第 2 单并取消 -> 旧键应回落到 delivered 而非 available
  advanceSupplyRoute(ledger, { port: 'twin-arc', mirrorStorage: storage });
  advanceSupplyRoute(ledger, { port: 'homeport', mirrorStorage: storage });
  advanceSupplyRoute(ledger, { port: 'twin-arc', mirrorStorage: storage });
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'loaded');
  const c2 = cancelActiveSupplyOrder(ledger, { mirrorStorage: storage });
  assert.equal(c2.action, 'cancelled');
  assert.equal(c2.delivery, 'delivered');
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'delivered');
});

// 12. 存储配额故障 -> 会话内完成签收 -> 配额恢复后通过 retryLedgerPersistence 一键落盘 + 坏档修复告警视图
runCase('retryLedgerPersistence recovers from write outage without extra mutation and surfaces repair notices', () => {
  const storage = new FaultInjectingStorage(SAVE_FUSION_SAMPLES.partialCorruptV2, { failWrites: true });
  const ledger = new ExpeditionLedger({ storage });
  const imp = importLegacyExploreToLedger(ledger, { storage });
  const faultView = buildSupplyDispatchView(ledger, imp);
  assert.equal(faultView.persistent, false);
  assert.equal(faultView.needsRetrySave, true);
  assert.equal(faultView.hasRepairNotice, true);
  assert.deepEqual(faultView.repairedFields.sort(), ['encounters', 'supplies']);

  // 写失败状态下在内存中照常接单并签收
  advanceSupplyRoute(ledger, { port: 'twin-arc', mirrorStorage: storage });
  const signedInMem = advanceSupplyRoute(ledger, { port: 'homeport', mirrorStorage: storage });
  assert.equal(signedInMem.action, 'delivered');
  assert.equal(signedInMem.saved, false);
  assert.equal(signedInMem.mirrorSaved, false);

  // 恢复可写后，直接调用 retryLedgerPersistence（无需再做业务操作）即可双键落盘
  storage.failWrites = false;
  const retry = retryLedgerPersistence(ledger, { mirrorStorage: storage });
  assert.equal(retry.ledgerSaved, true);
  assert.equal(retry.mirrorSaved, true);
  assert.equal(retry.persistent, true);

  const reloaded = new ExpeditionLedger({ storage });
  assert.equal(reloaded.persistent, true);
  assert.deepEqual(reloaded.repairedFields, []);
  assert.equal(reloaded.snapshot().names.titan, '琥珀迷雾星');
  assert.equal(reloaded.snapshot().supplies.completedCount, 1);
  assert.equal(JSON.parse(storage.getItem(EXPLORE_ARCHIVE_KEY)).delivery, 'delivered');
});

// 13. 全新空档与纯损坏核心回退绝不误报“配额已满”；仅真实存储不可写/配额失败才触发重试落盘提示
runCase('fresh storage and corrupt-core reset never false-positive quota failure', () => {
  const emptyStorage = new InMemoryStorage();
  const fresh = new ExpeditionLedger({ storage: emptyStorage });
  const freshView = buildSupplyDispatchView(fresh, null);
  assert.equal(fresh.saveFailed, false);
  assert.equal(freshView.needsRetrySave, false);
  assert.equal(freshView.hasRepairNotice, false);

  const corruptStorage = createSampleStorage('truncatedCorruptJson');
  const recovered = new ExpeditionLedger({ storage: corruptStorage });
  const recoveredImp = importLegacyExploreToLedger(recovered, { storage: corruptStorage });
  const recoveredView = buildSupplyDispatchView(recovered, recoveredImp);
  assert.equal(recovered.saveFailed, false);
  assert.equal(recoveredView.needsRetrySave, false);
  assert.equal(recoveredView.hasRepairNotice, true);
  assert.deepEqual(recoveredView.repairedFields, ['core']);
});

console.log(JSON.stringify({
  status: 'PASS',
  suite: 'save-fusion',
  passedCount: passed.length,
  cases: passed,
}, null, 2));
