/**
 * ATLAS DRIFT 宇宙奇观探索游戏逻辑核心（纯 ES Module，零 DOM / 零 Three.js）
 * 统一管理：
 *  1. 22 处宇宙奇观的发现、图鉴进度、篇章统计与远征者军衔
 *  2. 深空神秘信号追踪（自动推荐下一处未发现奇观，支持一键锁定目标导航）
 *  3. 近轨奇观二选一科学抉择结算（轻松探索 + 轻策略，无惩罚性失败，幂等防重复刷奖）
 *  4. 3 项星舰探索改装（扫描仪 / 护盾 / 引擎）消耗货舱资源升级并持久化至 ExpeditionLedger v2
 */
import {
  COSMIC_WONDERS_CATALOG,
  EXPLORER_RANKS,
  SHIP_UPGRADE_MODULES,
  WONDER_CHAPTERS,
  getWonderById,
} from './data/cosmic-wonders-catalog.js';
import { ExpeditionLedger, LEDGER_RESOURCE_KEYS } from './expedition-ledger.js';

export const WONDER_DISCOVERY_PREFIX = 'wonder:';
const UPGRADE_QUEST_PREFIX = 'ship-mod:';
const TRACK_QUEST_ID = 'wonder-tracked-signal';

export const RESOURCE_LABELS_ZH = Object.freeze({
  carbon: '碳',
  ferrite: '铁素体',
  sodium: '钠',
  oxygen: '氧',
  chromatic: '铬金属',
  gold: '金',
});

function scaleReward(reward, multiplier = 1) {
  const out = {};
  if (!reward || typeof reward !== 'object') return out;
  for (const key of LEDGER_RESOURCE_KEYS) {
    const base = Number(reward[key]);
    if (Number.isFinite(base) && base > 0) {
      out[key] = Math.max(1, Math.round(base * multiplier));
    }
  }
  return out;
}

export function formatResourceMap(map) {
  if (!map || typeof map !== 'object') return '';
  const parts = [];
  for (const key of LEDGER_RESOURCE_KEYS) {
    const val = Math.floor(Number(map[key]));
    if (Number.isFinite(val) && val > 0) {
      parts.push(`${RESOURCE_LABELS_ZH[key] ?? key} ${val}`);
    }
  }
  return parts.join(' · ');
}

export function formatRewardDelta(map, credits = 0) {
  if (!map || typeof map !== 'object') return credits > 0 ? `+${credits} 信用点` : '';
  const parts = [];
  for (const key of LEDGER_RESOURCE_KEYS) {
    const val = Math.floor(Number(map[key]));
    if (Number.isFinite(val) && val > 0) {
      parts.push(`${RESOURCE_LABELS_ZH[key] ?? key} +${val}`);
    }
  }
  if (Number.isFinite(credits) && credits > 0) {
    parts.push(`+${Math.round(credits)} 信用点`);
  }
  return parts.join(' · ');
}

function resolveRank(discoveredCount) {
  let rank = EXPLORER_RANKS[0];
  for (const entry of EXPLORER_RANKS) {
    if (discoveredCount >= entry.minCount) rank = entry;
  }
  return rank;
}

/**
 * 创建宇宙奇观探索控制器，底层直接挂载统一的 ExpeditionLedger v2 实例。
 */
export function createWonderExpedition({ ledger = null, storage = null } = {}) {
  const store = ledger instanceof ExpeditionLedger
    ? ledger
    : (ledger && typeof ledger.discover === 'function'
      ? ledger
      : (storage ? new ExpeditionLedger({ storage }) : new ExpeditionLedger()));

  function getDiscoveredMap() {
    const map = new Map();
    const list = store.state?.discoveries ?? [];
    for (const item of list) {
      if (!item || typeof item.id !== 'string') continue;
      if (item.id.startsWith(WONDER_DISCOVERY_PREFIX)) {
        const wonderId = item.id.slice(WONDER_DISCOVERY_PREFIX.length);
        map.set(wonderId, item);
      }
    }
    return map;
  }

  function isDiscovered(wonderId) {
    return getDiscoveredMap().has(wonderId);
  }

  function getModuleLevel(moduleId) {
    const q = store.state?.quests?.[`${UPGRADE_QUEST_PREFIX}${moduleId}`];
    const m = /^lv([1-3])$/.exec(String(q?.stage || ''));
    return m ? Number(m[1]) : 1;
  }

  function getShipUpgrades() {
    const inventory = store.state?.inventory ?? {};
    const modules = SHIP_UPGRADE_MODULES.map((spec) => {
      const level = getModuleLevel(spec.id);
      const currentSpec = spec.levels.find((l) => l.level === level) ?? spec.levels[0];
      const nextSpec = spec.levels.find((l) => l.level === level + 1) ?? null;
      let canAfford = false;
      if (nextSpec?.cost) {
        canAfford = Object.entries(nextSpec.cost).every(([k, need]) => (inventory[k] ?? 0) >= need);
      }
      return {
        id: spec.id,
        name: spec.name,
        summary: spec.summary,
        level,
        maxLevel: spec.levels.length,
        current: currentSpec,
        next: nextSpec,
        canAfford,
        costText: nextSpec?.cost ? formatResourceMap(nextSpec.cost) : '已达满级',
      };
    });

    const scanner = modules.find((m) => m.id === 'scanner')?.current ?? SHIP_UPGRADE_MODULES[0].levels[0];
    const shield = modules.find((m) => m.id === 'shield')?.current ?? SHIP_UPGRADE_MODULES[1].levels[0];
    const engine = modules.find((m) => m.id === 'engine')?.current ?? SHIP_UPGRADE_MODULES[2].levels[0];

    return {
      modules,
      effects: {
        rangeMult: scanner.rangeMult ?? 1.0,
        scanDurationSec: scanner.scanSec ?? 1.25,
        rewardBonus: scanner.rewardBonus ?? 0,
        riskyBonus: shield.riskyBonus ?? 0,
        stabilityMult: shield.stabilityMult ?? 1.0,
        engineSpeedMult: engine.speedMult ?? 1.0,
      },
    };
  }

  function upgradeModule(moduleId) {
    const spec = SHIP_UPGRADE_MODULES.find((m) => m.id === moduleId);
    if (!spec) return { ok: false, reason: 'unknown-module' };
    const currentLevel = getModuleLevel(moduleId);
    const nextSpec = spec.levels.find((l) => l.level === currentLevel + 1);
    if (!nextSpec || !nextSpec.cost) return { ok: false, reason: 'max-level', level: currentLevel };

    const inv = store.state?.inventory ?? {};
    for (const [key, need] of Object.entries(nextSpec.cost)) {
      if ((inv[key] ?? 0) < need) {
        return { ok: false, reason: 'insufficient-resources', missingKey: key, need, have: inv[key] ?? 0 };
      }
    }

    // 原子扣减货舱资源（若底层 ledger 有 spendResources 则调用，否则安全就地扣减并持久化）
    if (typeof store.spendResources === 'function') {
      const spent = store.spendResources(nextSpec.cost);
      if (!spent) return { ok: false, reason: 'spend-failed' };
    } else {
      for (const [key, need] of Object.entries(nextSpec.cost)) {
        store.state.inventory[key] = Math.max(0, (store.state.inventory[key] ?? 0) - need);
      }
    }

    store.updateQuest(`${UPGRADE_QUEST_PREFIX}${moduleId}`, {
      stage: `lv${nextSpec.level}`,
      completed: nextSpec.level >= spec.levels.length,
      progress: nextSpec.level / spec.levels.length,
    });

    return {
      ok: true,
      moduleId,
      level: nextSpec.level,
      label: nextSpec.label,
      upgrades: getShipUpgrades(),
    };
  }

  function getTrackedWonderId() {
    const saved = store.state?.quests?.[TRACK_QUEST_ID]?.stage;
    if (saved && getWonderById(saved) && !isDiscovered(saved)) {
      return saved;
    }
    const nextUndiscovered = COSMIC_WONDERS_CATALOG.find((w) => !isDiscovered(w.id));
    return nextUndiscovered?.id ?? COSMIC_WONDERS_CATALOG[0]?.id ?? null;
  }

  function setTrackedWonder(wonderId) {
    const target = getWonderById(wonderId);
    if (!target) return null;
    store.updateQuest(TRACK_QUEST_ID, {
      stage: target.id,
      completed: isDiscovered(target.id),
      progress: isDiscovered(target.id) ? 1 : 0.25,
    });
    return target;
  }

  function getTrackedWonder() {
    const id = getTrackedWonderId();
    return id ? getWonderById(id) : null;
  }

  /**
   * 匹配当前近轨天体对应的宇宙奇观（若该天体无登记奇观则返回 null）。
   */
  function getWonderForOrbitTarget({ systemId = 'sol', targetId = '', isStar = false } = {}) {
    const sys = String(systemId || 'sol').toLowerCase();
    const tid = String(targetId || '').toLowerCase();
    return COSMIC_WONDERS_CATALOG.find((w) => {
      if (w.systemId !== sys) return false;
      if (isStar && w.isStar) return true;
      return w.targetId.toLowerCase() === tid;
    }) ?? null;
  }

  /**
   * 结算奇观二选一科学抉择：幂等写入 ExpeditionLedger v2 发现档案、货舱资源与信用点。
   */
  function resolveWonderChoice(wonderId, choiceIndex = 0) {
    const wonder = getWonderById(wonderId);
    if (!wonder) return { ok: false, reason: 'unknown-wonder' };
    const choice = wonder.choices[choiceIndex] ?? wonder.choices[0];
    if (!choice) return { ok: false, reason: 'unknown-choice' };

    const discoveryId = `${WONDER_DISCOVERY_PREFIX}${wonder.id}`;
    if (isDiscovered(wonder.id)) {
      return {
        ok: true,
        alreadyDiscovered: true,
        wonder,
        choice,
        reward: {},
        credits: 0,
        rewardText: '',
        summary: getCodexSummary(),
      };
    }

    const prevRank = resolveRank(getDiscoveredMap().size);
    const { effects } = getShipUpgrades();
    const mult = 1 + effects.rewardBonus + (choice.risky ? effects.riskyBonus : 0);
    const reward = scaleReward(choice.reward, mult);
    const credits = Math.round((choice.credits ?? 150) * mult);

    const added = store.discover({
      id: discoveryId,
      kind: 'wonder',
      name: wonder.name,
      context: {
        wonderId: wonder.id,
        chapter: wonder.chapter,
        rarity: wonder.rarity,
        systemId: wonder.systemId,
        targetId: wonder.targetId,
        choiceId: choice.id,
        reward,
        credits,
      },
    });
    if (!added) {
      return { ok: true, alreadyDiscovered: true, wonder, choice, reward: {}, credits: 0, rewardText: '', summary: getCodexSummary() };
    }

    for (const key of LEDGER_RESOURCE_KEYS) {
      const amount = reward[key];
      if (Number.isFinite(amount) && amount > 0) {
        store.collect(key, amount);
      }
    }
    if (credits > 0) {
      if (typeof store.addCredits === 'function') store.addCredits(credits);
      else if (store.state?.supplies) {
        store.state.supplies.credits = Math.min(100_000_000, (store.state.supplies.credits ?? 0) + credits);
      }
    }

    // 同步推进全局奇观图鉴进度任务，并自动将追踪信号切往下一处未发现奇观
    const discoveredCount = getDiscoveredMap().size;
    const total = COSMIC_WONDERS_CATALOG.length;
    const nextRank = resolveRank(discoveredCount);
    const rankUp = nextRank.title !== prevRank.title;
    store.updateQuest('wonder-codex', {
      stage: `${discoveredCount}/${total}`,
      completed: discoveredCount >= total,
      progress: discoveredCount / Math.max(1, total),
    });

    const nextSignal = COSMIC_WONDERS_CATALOG.find((w) => !isDiscovered(w.id));
    if (nextSignal) {
      store.updateQuest(TRACK_QUEST_ID, { stage: nextSignal.id, completed: false, progress: 0.25 });
    } else {
      store.updateQuest(TRACK_QUEST_ID, { stage: wonder.id, completed: true, progress: 1 });
    }

    return {
      ok: true,
      alreadyDiscovered: false,
      rankUp,
      wonder,
      choice,
      reward,
      credits,
      rewardText: formatRewardDelta(reward, credits),
      nextSignal: nextSignal ?? null,
      summary: getCodexSummary(),
    };
  }

  function getCodexSummary() {
    const discoveredMap = getDiscoveredMap();
    const total = COSMIC_WONDERS_CATALOG.length;
    const discoveredCount = discoveredMap.size;
    const trackedId = getTrackedWonderId();
    const rank = resolveRank(discoveredCount);

    const chapters = WONDER_CHAPTERS.map((ch) => {
      const items = COSMIC_WONDERS_CATALOG.filter((w) => w.chapter === ch.id);
      const found = items.filter((w) => discoveredMap.has(w.id)).length;
      return { ...ch, total: items.length, discovered: found };
    });

    const entries = COSMIC_WONDERS_CATALOG.map((w) => {
      const rec = discoveredMap.get(w.id) ?? null;
      return {
        ...w,
        discovered: Boolean(rec),
        tracked: w.id === trackedId,
        discoveredAt: rec?.createdAt ?? null,
        chosenId: rec?.context?.choiceId ?? null,
      };
    });

    return {
      total,
      totalCount: total,
      discoveredCount,
      progressRatio: discoveredCount / Math.max(1, total),
      rank,
      trackedId,
      trackedWonder: trackedId ? getWonderById(trackedId) : null,
      chapters,
      entries,
      wonders: entries,
      credits: store.state?.supplies?.credits ?? 0,
      inventory: { ...(store.state?.inventory ?? {}) },
      upgrades: getShipUpgrades(),
    };
  }

  return {
    ledger: store,
    isDiscovered,
    getShipUpgrades,
    upgradeModule,
    getTrackedWonder,
    getTrackedWonderId,
    setTrackedWonder,
    getWonderForOrbitTarget,
    resolveWonderChoice,
    getCodexSummary,
  };
}
