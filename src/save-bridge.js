/**
 * ATLAS DRIFT 跨端统一存档桥接模块（主图谱 ExpeditionLedger v2 ↔ 探索版旧键与多单补给）
 *
 * 设计约束：
 * 1. 纯 ES Module，零 DOM / 浏览器强依赖，完整兼容离线 file://、临时端口与 Node 自动化校验；
 * 2. 严格保留探索版既有键名与 3 字段 JSON 契约（`{ discoveredWonderIds, resonatedBeaconIds, delivery }`），
 *    确保既有 `delivery.probe.mjs` 100% 向后兼容；
 * 3. 所有迁移均保证幂等（多次导入绝不重复递增补给计数、信用点或重复发现）；
 * 4. 单字段损坏或存储配额失败绝不清空玩家核心档案，清晰返回修复与持久状态。
 */

export const EXPLORE_ARCHIVE_KEY = 'atlas_drift_explore_archive_v1';
export const SIGHTSEEING_STAMPS_KEY = 'atlas_drift_sightseeing_stamps_v1';
export const HOMEPORT_COLONY_ID = 'imperial-homeport';
export const LEGACY_DELIVERY_ORDER_ID = 'legacy-explore-twin-arc-homeport-1';
export const LEGACY_DELIVERY_MIGRATED_FLAG = 'legacy-delivery-v1-migrated';

export const DEFAULT_TWIN_ARC_ROUTE = Object.freeze({
  routeId: 'twin-arc-homeport',
  origin: '阿特拉斯双弧港',
  destination: '帝国生态母港',
  cargo: '双弧港标准星际补给舱',
  reward: 250,
  reputationDelta: 40,
});

const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const VALID_LEGACY_DELIVERY = new Set(['available', 'loaded', 'delivered']);
const MAX_EXPLORE_IDS = 128;

function cleanId(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 120 || RESERVED_KEYS.has(trimmed) || /[\u0000-\u001f\u007f]/u.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function cleanIdList(raw, maxLen = MAX_EXPLORE_IDS) {
  if (!Array.isArray(raw)) return { ids: [], repaired: raw !== undefined, dropped: 0 };
  const ids = [];
  const seen = new Set();
  let dropped = 0;
  for (const item of raw) {
    const id = cleanId(item);
    if (!id) {
      dropped += 1;
      continue;
    }
    if (seen.has(id)) continue;
    if (ids.length >= maxLen) {
      dropped += 1;
      continue;
    }
    seen.add(id);
    ids.push(id);
  }
  return { ids, repaired: dropped > 0, dropped };
}

function cloneSafeMeta(value, depth = 0, seen = new Set()) {
  if (depth > 6 || value == null) return null;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[\u0000-\u001f\u007f]/gu, '').slice(0, 200);
    return cleaned;
  }
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'object' || seen.has(value)) return null;

  seen.add(value);
  let out;
  if (Array.isArray(value)) {
    out = value.slice(0, 32).map((item) => cloneSafeMeta(item, depth + 1, seen));
  } else {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      seen.delete(value);
      return null;
    }
    out = {};
    let count = 0;
    for (const key of Object.keys(value)) {
      if (RESERVED_KEYS.has(key) || count >= 32) continue;
      out[key] = cloneSafeMeta(value[key], depth + 1, seen);
      count += 1;
    }
  }
  seen.delete(value);
  return out;
}

/**
 * 清洗旧版探索档案对象（`atlas_drift_explore_archive_v1`）。
 * 保持单字段宽容回退语义：非法 `delivery` 回退 `'available'`，坏数组项剔除但保留其余有效 ID。
 */
export function sanitizeExploreArchive(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      archive: { discoveredWonderIds: [], resonatedBeaconIds: [], delivery: 'available' },
      repaired: raw != null,
      droppedCount: 0,
    };
  }
  const wonders = cleanIdList(raw.discoveredWonderIds);
  const beacons = cleanIdList(raw.resonatedBeaconIds);
  const deliveryValid = VALID_LEGACY_DELIVERY.has(raw.delivery);
  const delivery = deliveryValid ? raw.delivery : 'available';
  const deliveryRepaired = raw.delivery !== undefined && !deliveryValid;
  return {
    archive: {
      discoveredWonderIds: wonders.ids,
      resonatedBeaconIds: beacons.ids,
      delivery,
    },
    repaired: wonders.repaired || beacons.repaired || deliveryRepaired,
    droppedCount: wonders.dropped + beacons.dropped + (deliveryRepaired ? 1 : 0),
  };
}

/**
 * 清洗探索版打卡印章对象（`atlas_drift_sightseeing_stamps_v1`）。
 * 支持可选白名单 `allowedIds`（Array 或 Set），跳过损坏与保留键条目。
 */
export function sanitizeSightseeingStamps(raw, allowedIds = null) {
  const allowSet = allowedIds ? new Set(allowedIds) : null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { stamps: {}, stampIds: [], repaired: raw != null, droppedCount: 0 };
  }
  const stamps = {};
  const stampIds = [];
  let droppedCount = 0;
  let repaired = false;
  for (const [rawId, entry] of Object.entries(raw)) {
    const id = cleanId(rawId);
    if (!id || (allowSet && !allowSet.has(id)) || !entry || typeof entry !== 'object' || Array.isArray(entry)) {
      droppedCount += 1;
      repaired = true;
      continue;
    }
    const unlockedAt = Number.isFinite(entry.unlockedAt) && entry.unlockedAt > 0 ? Math.floor(entry.unlockedAt) : 0;
    if (unlockedAt === 0 && entry.unlockedAt !== undefined) repaired = true;
    stamps[id] = {
      unlockedAt,
      meta: cloneSafeMeta(entry.meta ?? null),
    };
    stampIds.push(id);
    if (stampIds.length >= MAX_EXPLORE_IDS) break;
  }
  return { stamps, stampIds, repaired, droppedCount };
}

function safeReadJsonKey(storage, key) {
  if (!storage || typeof storage.getItem !== 'function' || !key) return { status: 'absent', value: null };
  try {
    const raw = storage.getItem(key);
    if (raw == null) return { status: 'absent', value: null };
    if (typeof raw !== 'string') return { status: 'corrupt', value: null };
    return { status: 'ok', value: JSON.parse(raw) };
  } catch {
    return { status: 'corrupt', value: null };
  }
}

function wonderDiscoveryId(wonderId) {
  return `explore-wonder:${wonderId}`;
}

function wonderVisitId(wonderId) {
  return `explore:${wonderId}`;
}

function nextSupplyOrderId(snapshot, routeId = DEFAULT_TWIN_ARC_ROUTE.routeId) {
  const used = new Set((snapshot.supplies?.history ?? []).map((item) => item.id));
  if (snapshot.supplies?.activeOrder?.id) used.add(snapshot.supplies.activeOrder.id);
  let seq = Math.max(1, (snapshot.supplies?.completedCount ?? 0) + 1);
  while (used.has(`supply-${routeId}-${String(seq).padStart(4, '0')}`)) {
    seq += 1;
  }
  return `supply-${routeId}-${String(seq).padStart(4, '0')}`;
}

/**
 * 将探索版既有旧键（`atlas_drift_explore_archive_v1` + `atlas_drift_sightseeing_stamps_v1`）
 * 无损、幂等地迁移并合并到统一 `ExpeditionLedger v2` 中。
 * 绝不删除或破坏原探索键，重复执行零副作用、零重复奖励。
 */
export function importLegacyExploreToLedger(ledger, options = {}) {
  if (!ledger || typeof ledger.snapshot !== 'function') {
    throw new TypeError('importLegacyExploreToLedger requires an ExpeditionLedger instance');
  }
  const storage = Object.hasOwn(options, 'storage') ? options.storage : ledger.storage;
  const exploreKey = options.exploreKey || EXPLORE_ARCHIVE_KEY;
  const stampsKey = options.stampsKey || SIGHTSEEING_STAMPS_KEY;
  const colonyId = options.colonyId || HOMEPORT_COLONY_ID;
  const allowedStampIds = options.allowedStampIds || null;
  const legacyReward = Number.isFinite(options.legacyDeliveryReward) && options.legacyDeliveryReward >= 0
    ? options.legacyDeliveryReward
    : DEFAULT_TWIN_ARC_ROUTE.reward;

  const report = {
    importedWonders: 0,
    importedBeacons: 0,
    importedStamps: 0,
    importedDelivery: null,
    repairedSources: [],
    alreadySynced: true,
  };

  const snapBefore = ledger.snapshot();
  const prevColony = snapBefore.colonies?.[colonyId] ?? {
    resonanceBeacons: [],
    postcards: [],
    facilities: [],
    reputation: 0,
  };
  const existingBeacons = new Set(prevColony.resonanceBeacons);
  const existingPostcards = new Set(prevColony.postcards);
  const existingFacilities = new Set(prevColony.facilities);
  const existingDiscoveries = new Set(snapBefore.discoveries.map((item) => item.id));

  // 1) 探索版档案键（奇观、共鸣信标、单次三态补给）
  const exploreRead = safeReadJsonKey(storage, exploreKey);
  if (exploreRead.status === 'corrupt') {
    report.repairedSources.push(exploreKey);
  } else if (exploreRead.status === 'ok') {
    const { archive, repaired } = sanitizeExploreArchive(exploreRead.value);
    if (repaired) report.repairedSources.push(exploreKey);

    for (const wonderId of archive.discoveredWonderIds) {
      ledger.visit(wonderVisitId(wonderId));
      const discId = wonderDiscoveryId(wonderId);
      if (!existingDiscoveries.has(discId)) {
        const added = ledger.discover({
          id: discId,
          kind: '奇观',
          name: wonderId.slice(0, 32),
          context: { source: 'explore-archive', wonderId },
        });
        if (added) {
          existingDiscoveries.add(discId);
          report.importedWonders += 1;
          report.alreadySynced = false;
        }
      }
    }

    const newBeacons = archive.resonatedBeaconIds.filter((id) => !existingBeacons.has(id));
    if (newBeacons.length > 0) {
      ledger.recordColonyProgress(colonyId, {
        resonanceBeacons: newBeacons,
        reputationDelta: newBeacons.length * 15,
      });
      report.importedBeacons = newBeacons.length;
      report.alreadySynced = false;
    }

    const latestSnap = ledger.snapshot();
    const alreadyMigratedLegacyDelivery = existingFacilities.has(LEGACY_DELIVERY_MIGRATED_FLAG)
      || latestSnap.supplies.completedCount > 0
      || latestSnap.supplies.history.some((item) => item.id === LEGACY_DELIVERY_ORDER_ID);

    if (archive.delivery === 'loaded' && !alreadyMigratedLegacyDelivery && !latestSnap.supplies.activeOrder) {
      const accepted = ledger.acceptSupplyOrder({
        id: LEGACY_DELIVERY_ORDER_ID,
        origin: DEFAULT_TWIN_ARC_ROUTE.origin,
        destination: DEFAULT_TWIN_ARC_ROUTE.destination,
        cargo: DEFAULT_TWIN_ARC_ROUTE.cargo,
      });
      if (accepted) {
        report.importedDelivery = 'loaded';
        report.alreadySynced = false;
      }
    } else if (archive.delivery === 'delivered' && !alreadyMigratedLegacyDelivery) {
      const active = latestSnap.supplies.activeOrder;
      let settled = false;
      if (active && active.id === LEGACY_DELIVERY_ORDER_ID) {
        settled = ledger.completeSupplyOrder(LEGACY_DELIVERY_ORDER_ID, legacyReward);
      } else if (!active) {
        const accepted = ledger.acceptSupplyOrder({
          id: LEGACY_DELIVERY_ORDER_ID,
          origin: DEFAULT_TWIN_ARC_ROUTE.origin,
          destination: DEFAULT_TWIN_ARC_ROUTE.destination,
          cargo: DEFAULT_TWIN_ARC_ROUTE.cargo,
        });
        if (accepted) settled = ledger.completeSupplyOrder(LEGACY_DELIVERY_ORDER_ID, legacyReward);
      }
      if (settled) {
        ledger.recordColonyProgress(colonyId, {
          facilities: [LEGACY_DELIVERY_MIGRATED_FLAG],
          reputationDelta: DEFAULT_TWIN_ARC_ROUTE.reputationDelta,
        });
        report.importedDelivery = 'delivered';
        report.alreadySynced = false;
      }
    }
  }

  // 2) 探索版打卡印章键
  const stampsRead = safeReadJsonKey(storage, stampsKey);
  if (stampsRead.status === 'corrupt') {
    report.repairedSources.push(stampsKey);
  } else if (stampsRead.status === 'ok') {
    const { stampIds, repaired } = sanitizeSightseeingStamps(stampsRead.value, allowedStampIds);
    if (repaired) report.repairedSources.push(stampsKey);

    const newStamps = stampIds.filter((id) => !existingPostcards.has(id));
    if (newStamps.length > 0) {
      ledger.recordColonyProgress(colonyId, {
        postcards: newStamps,
        reputationDelta: newStamps.length * 10,
      });
      report.importedStamps = newStamps.length;
      report.alreadySynced = false;
    }
  }

  return report;
}

/**
 * 将总账关键探索字段以精确 3 键格式镜像回旧键（兼容 `delivery.probe.mjs` 与旧 UI）。
 */
export function mirrorLedgerToLegacyExplore(ledger, options = {}) {
  const storage = Object.hasOwn(options, 'storage') ? options.storage : ledger?.storage;
  const exploreKey = options.exploreKey || EXPLORE_ARCHIVE_KEY;
  const colonyId = options.colonyId || HOMEPORT_COLONY_ID;
  if (!ledger || !storage || typeof storage.setItem !== 'function') {
    return { saved: false, payload: null };
  }

  const snap = ledger.snapshot();
  const prevRead = safeReadJsonKey(storage, exploreKey);
  const prevClean = prevRead.status === 'ok'
    ? sanitizeExploreArchive(prevRead.value).archive
    : { discoveredWonderIds: [], resonatedBeaconIds: [], delivery: 'available' };

  const wonderSet = new Set(prevClean.discoveredWonderIds);
  for (const d of snap.discoveries) {
    if (d.id.startsWith('explore-wonder:')) {
      const wid = cleanId(d.id.slice('explore-wonder:'.length));
      if (wid) wonderSet.add(wid);
    }
  }
  const colony = snap.colonies?.[colonyId];
  const beaconSet = new Set([...prevClean.resonatedBeaconIds, ...(colony?.resonanceBeacons ?? [])]);

  let delivery = 'available';
  if (snap.supplies.activeOrder) delivery = 'loaded';
  else if (snap.supplies.completedCount > 0) delivery = 'delivered';

  const payload = {
    discoveredWonderIds: [...wonderSet].slice(0, MAX_EXPLORE_IDS),
    resonatedBeaconIds: [...beaconSet].slice(0, MAX_EXPLORE_IDS),
    delivery,
  };
  try {
    storage.setItem(exploreKey, JSON.stringify(payload));
    return { saved: true, payload };
  } catch {
    return { saved: false, payload };
  }
}

/**
 * 统一多单连续港口补给推进器（双弧港装货 → 帝国母港卸货 → 结算并支持无限连续接下一单）。
 */
export function advanceSupplyRoute(ledger, {
  port,
  route = DEFAULT_TWIN_ARC_ROUTE,
  colonyId = HOMEPORT_COLONY_ID,
  mirrorStorage = undefined,
  exploreKey = EXPLORE_ARCHIVE_KEY,
} = {}) {
  if (!ledger || typeof ledger.snapshot !== 'function') {
    throw new TypeError('advanceSupplyRoute requires an ExpeditionLedger instance');
  }
  const activeRoute = {
    ...DEFAULT_TWIN_ARC_ROUTE,
    ...(route && typeof route === 'object' ? route : {}),
  };
  const snap = ledger.snapshot();
  const active = snap.supplies.activeOrder;
  const doMirror = mirrorStorage !== null;
  const targetMirrorStorage = mirrorStorage === undefined ? ledger.storage : mirrorStorage;

  if (port === 'twin-arc') {
    if (active) {
      return {
        action: 'noop',
        reason: 'already-loaded',
        delivery: 'loaded',
        order: active,
        completedCount: snap.supplies.completedCount,
        credits: snap.supplies.credits,
        saved: ledger.persistent,
        mirrorSaved: false,
      };
    }
    const orderId = nextSupplyOrderId(snap, activeRoute.routeId);
    const accepted = ledger.acceptSupplyOrder({
      id: orderId,
      origin: activeRoute.origin,
      destination: activeRoute.destination,
      cargo: activeRoute.cargo,
    });
    const after = ledger.snapshot();
    const mirror = doMirror && accepted
      ? mirrorLedgerToLegacyExplore(ledger, { storage: targetMirrorStorage, exploreKey, colonyId })
      : { saved: false };
    return {
      action: accepted ? 'loaded' : 'noop',
      reason: accepted ? null : 'order-rejected',
      delivery: after.supplies.activeOrder ? 'loaded' : (after.supplies.completedCount > 0 ? 'delivered' : 'available'),
      order: after.supplies.activeOrder,
      completedCount: after.supplies.completedCount,
      credits: after.supplies.credits,
      saved: ledger.persistent,
      mirrorSaved: mirror.saved,
    };
  }

  if (port === 'homeport') {
    if (!active) {
      return {
        action: 'noop',
        reason: 'no-active-order',
        delivery: snap.supplies.completedCount > 0 ? 'delivered' : 'available',
        order: null,
        completedCount: snap.supplies.completedCount,
        credits: snap.supplies.credits,
        saved: ledger.persistent,
        mirrorSaved: false,
      };
    }
    const settled = ledger.completeSupplyOrder(active.id, activeRoute.reward);
    if (settled) {
      // 任何 v2 补给完单都会把 delivery='delivered' 镜像回旧探索键，同步写入迁移锚点彻底杜绝二次重复入账
      ledger.recordColonyProgress(colonyId, {
        facilities: [LEGACY_DELIVERY_MIGRATED_FLAG],
        reputationDelta: activeRoute.reputationDelta,
      });
    }
    const after = ledger.snapshot();
    const mirror = doMirror && settled
      ? mirrorLedgerToLegacyExplore(ledger, { storage: targetMirrorStorage, exploreKey, colonyId })
      : { saved: false };
    return {
      action: settled ? 'delivered' : 'noop',
      reason: settled ? null : 'settlement-failed',
      delivery: after.supplies.activeOrder ? 'loaded' : (after.supplies.completedCount > 0 ? 'delivered' : 'available'),
      order: active,
      reward: settled ? activeRoute.reward : 0,
      completedCount: after.supplies.completedCount,
      credits: after.supplies.credits,
      saved: ledger.persistent,
      mirrorSaved: mirror.saved,
    };
  }

  return {
    action: 'noop',
    reason: 'unknown-port',
    delivery: active ? 'loaded' : (snap.supplies.completedCount > 0 ? 'delivered' : 'available'),
    order: active,
    completedCount: snap.supplies.completedCount,
    credits: snap.supplies.credits,
    saved: ledger.persistent,
    mirrorSaved: false,
  };
}

/**
 * 取消当前在途补给订单，并同步将探索旧键镜像回退为 delivered（已有完单）或 available（尚无完单），
 * 避免主图谱取消在途单后探索版旧键残留过期 loaded 状态。
 */
export function cancelActiveSupplyOrder(ledger, {
  colonyId = HOMEPORT_COLONY_ID,
  mirrorStorage = undefined,
  exploreKey = EXPLORE_ARCHIVE_KEY,
} = {}) {
  if (!ledger || typeof ledger.snapshot !== 'function') {
    throw new TypeError('cancelActiveSupplyOrder requires an ExpeditionLedger instance');
  }
  const before = ledger.snapshot();
  const prevOrder = before.supplies.activeOrder;
  if (!prevOrder) {
    return {
      action: 'noop',
      reason: 'no-active-order',
      cancelledOrder: null,
      delivery: before.supplies.completedCount > 0 ? 'delivered' : 'available',
      completedCount: before.supplies.completedCount,
      credits: before.supplies.credits,
      saved: Boolean(ledger.persistent),
      mirrorSaved: false,
    };
  }
  const cancelled = ledger.cancelSupplyOrder();
  const after = ledger.snapshot();
  const doMirror = mirrorStorage !== null;
  const targetMirrorStorage = mirrorStorage === undefined ? ledger.storage : mirrorStorage;
  const mirror = doMirror && cancelled
    ? mirrorLedgerToLegacyExplore(ledger, { storage: targetMirrorStorage, exploreKey, colonyId })
    : { saved: false };
  return {
    action: cancelled ? 'cancelled' : 'noop',
    reason: cancelled ? null : 'cancel-failed',
    cancelledOrder: cancelled ? prevOrder : null,
    delivery: after.supplies.activeOrder ? 'loaded' : (after.supplies.completedCount > 0 ? 'delivered' : 'available'),
    completedCount: after.supplies.completedCount,
    credits: after.supplies.credits,
    saved: Boolean(ledger.persistent),
    mirrorSaved: mirror.saved,
  };
}

/**
 * 存储拒写/配额满额后的一键故障恢复落盘：不修改玩家内存进度，重新尝试写入 v2 总账主键与探索旧键镜像。
 */
export function retryLedgerPersistence(ledger, {
  colonyId = HOMEPORT_COLONY_ID,
  mirrorStorage = undefined,
  exploreKey = EXPLORE_ARCHIVE_KEY,
} = {}) {
  if (!ledger || typeof ledger.save !== 'function') {
    throw new TypeError('retryLedgerPersistence requires an ExpeditionLedger instance');
  }
  const ledgerSaved = Boolean(ledger.save());
  const doMirror = mirrorStorage !== null;
  const targetMirrorStorage = mirrorStorage === undefined ? ledger.storage : mirrorStorage;
  const mirror = doMirror
    ? mirrorLedgerToLegacyExplore(ledger, { storage: targetMirrorStorage, exploreKey, colonyId })
    : { saved: false, payload: null };
  return {
    ledgerSaved,
    mirrorSaved: mirror.saved,
    persistent: Boolean(ledger.persistent),
    repairedFields: Array.isArray(ledger.repairedFields) ? [...ledger.repairedFields] : [],
  };
}

/**
 * 构建主图谱「远征发现档案」面板可直接渲染的在途补给接续与存档健康视图模型。
 */
export function buildSupplyDispatchView(ledger, importReport = null, colonyId = HOMEPORT_COLONY_ID) {
  const snap = ledger.snapshot();
  const colony = snap.colonies?.[colonyId] ?? null;
  const activeOrder = snap.supplies.activeOrder ? { ...snap.supplies.activeOrder } : null;
  const history = Array.isArray(snap.supplies.history) ? snap.supplies.history : [];
  const lastOrder = history.length > 0 ? { ...history[history.length - 1] } : null;
  const repairedFields = Array.isArray(ledger.repairedFields) ? [...ledger.repairedFields] : [];
  const repairedSources = Array.isArray(importReport?.repairedSources) ? [...importReport.repairedSources] : [];
  const persistent = Boolean(ledger.persistent);
  const needsRetrySave = typeof ledger.saveFailed === 'boolean'
    ? (ledger.saveFailed || ledger.storageReady === false)
    : !persistent;
  return {
    activeOrder,
    lastOrder,
    completedCount: snap.supplies.completedCount,
    credits: snap.supplies.credits,
    reputation: colony ? colony.reputation : 0,
    canAccept: !activeOrder,
    canDeliver: Boolean(activeOrder),
    canCancel: Boolean(activeOrder),
    persistent,
    needsRetrySave,
    repairedFields,
    repairedSources,
    hasRepairNotice: repairedFields.length > 0 || repairedSources.length > 0,
  };
}

/**
 * 构建跨主图谱、探索版、殖民地与独立遭遇战的统一进度摘要。
 */
export function buildUnifiedSaveSummary(ledger, colonyId = HOMEPORT_COLONY_ID) {
  const snap = ledger.snapshot();
  const colony = snap.colonies?.[colonyId] ?? null;
  const quests = Object.values(snap.quests ?? {});
  return {
    version: snap.version,
    persistent: Boolean(ledger.persistent),
    migratedFrom: ledger.migratedFrom ?? null,
    repairedFields: Array.isArray(ledger.repairedFields) ? [...ledger.repairedFields] : [],
    visitedCount: snap.visited.length,
    discoveryCount: snap.discoveries.length,
    uploadedCount: snap.discoveries.filter((item) => item.uploaded).length,
    suppliesCompleted: snap.supplies.completedCount,
    credits: snap.supplies.credits,
    hasActiveOrder: Boolean(snap.supplies.activeOrder),
    activeOrderId: snap.supplies.activeOrder?.id ?? null,
    colonyBeacons: colony ? colony.resonanceBeacons.length : 0,
    colonyStamps: colony ? colony.postcards.length : 0,
    colonyReputation: colony ? colony.reputation : 0,
    questsCompleted: quests.filter((q) => q.completed).length,
    encountersResolved: snap.encounters.totalResolved,
    encounterWins: snap.encounters.wins,
    activeShipId: snap.fleet.activeShipId,
  };
}
