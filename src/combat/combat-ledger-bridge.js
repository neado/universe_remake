/**
 * 独立战斗模块统一进度桥接与同源双向导航协议（纯 ES Module，零 DOM 依赖）
 * - 接入 ExpeditionLedger v2（atlas-drift-ledger-v2）：清波胜利、主动撤离与过载战损均按幂等 id 入账，
 *   并将战斗战利品同步回写至统一远征货舱 inventory。
 * - 解析并透传 #atlas=...&standalone=1 返回锚点，确保主图谱 ↔ 战斗模块 ↔ 深空探索三端同源往返不断链。
 */
import { decodeAtlasReturn } from '../atlas-return.js';
import { ExpeditionLedger, LEDGER_RESOURCE_KEYS } from '../expedition-ledger.js';

export const COMBAT_RESOURCE_LABELS = Object.freeze({
  carbon: '碳',
  ferrite: '铁素体',
  sodium: '钠',
  oxygen: '氧',
  chromatic: '铬金属',
  gold: '金',
});

const MAX_ATLAS_HASH_LENGTH = 2048;

function clampInt(value, min = 0, max = 9999) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function emptyInventoryMap() {
  const out = {};
  for (const key of LEDGER_RESOURCE_KEYS) out[key] = 0;
  return out;
}

function normalizeTheater(theater) {
  return theater === 'orbit' ? 'orbit' : 'surface';
}

/**
 * 解析当前战斗页的同源返回与跨模块跳转链接。
 * 兼容分块网页版（../index.html）与离线单文件版（../atlas-drift.html），并过滤非法或超长 #atlas 参数。
 */
export function resolveCombatNavigationLinks({
  href = '',
  protocol = '',
  hash = '',
  referrer = '',
} = {}) {
  const rawHash = String(hash || '').replace(/^#/, '');
  const source = new URLSearchParams(rawHash);
  const explicitStandalone = source.get('standalone');
  let isStandalone = false;
  if (explicitStandalone === '1') {
    isStandalone = true;
  } else if (explicitStandalone === '0') {
    isStandalone = false;
  } else if (protocol === 'file:') {
    isStandalone = true;
  } else if (typeof referrer === 'string' && /\/atlas-drift\.html(?:[?#]|$)/i.test(referrer)) {
    isStandalone = true;
  }

  const rawAtlas = source.get('atlas');
  const atlasValid = Boolean(
    rawAtlas &&
    rawAtlas.length <= MAX_ATLAS_HASH_LENGTH &&
    decodeAtlasReturn(rawAtlas) !== null,
  );
  const safeAtlas = atlasValid ? rawAtlas : null;

  const atlasRelative = isStandalone ? '../atlas-drift.html' : '../index.html';
  const exploreRelative = '../explore/atlas-explore.html';

  const atlasHashParams = new URLSearchParams();
  if (safeAtlas) atlasHashParams.set('atlas', safeAtlas);
  const atlasHash = atlasHashParams.toString();

  const exploreHashParams = new URLSearchParams();
  if (safeAtlas) exploreHashParams.set('atlas', safeAtlas);
  if (isStandalone) exploreHashParams.set('standalone', '1');
  const exploreHash = exploreHashParams.toString();

  const buildUrl = (relativePath, fragment) => {
    const suffix = fragment ? `#${fragment}` : '';
    if (href) {
      try {
        const u = new URL(relativePath, href);
        u.hash = fragment;
        return u.href;
      } catch {
        return `${relativePath}${suffix}`;
      }
    }
    return `${relativePath}${suffix}`;
  };

  return {
    isStandalone,
    hasReturnAnchor: atlasValid,
    atlasHref: buildUrl(atlasRelative, atlasHash),
    exploreHref: buildUrl(exploreRelative, exploreHash),
    atlasRelative: atlasHash ? `${atlasRelative}#${atlasHash}` : atlasRelative,
    exploreRelative: exploreHash ? `${exploreRelative}#${exploreHash}` : exploreRelative,
  };
}

/**
 * 确定性计算战斗战利品，仅产出 ExpeditionLedger v2 合法资源键，确保跨端库存一致。
 */
export function computeCombatReward({
  theater = 'surface',
  wave = 1,
  kills = 0,
  dodges = 0,
  outcome = 'victory',
} = {}) {
  const mode = normalizeTheater(theater);
  const safeWave = clampInt(wave, 1, 99);
  const safeKills = clampInt(kills, 0, 999);
  const safeDodges = clampInt(dodges, 0, 999);

  if (outcome === 'victory') {
    const dodgeGold = Math.min(mode === 'orbit' ? 10 : 8, Math.floor(safeDodges / 2));
    if (mode === 'orbit') {
      return {
        chromatic: 12 + safeWave * 5,
        ferrite: 10 + safeWave * 4,
        sodium: 6 + safeWave * 2,
        gold: 6 + safeWave * 3 + dodgeGold,
      };
    }
    return {
      ferrite: 14 + safeWave * 6,
      carbon: 8 + safeWave * 3,
      chromatic: 6 + safeWave * 4,
      gold: 4 + Math.floor(safeWave * 2.5) + dodgeGold,
    };
  }

  if (outcome === 'retreat' && safeKills > 0) {
    const reward = {
      ferrite: Math.min(48, safeKills * 4),
      chromatic: Math.min(32, safeKills * 2),
    };
    if (safeKills >= 3) {
      reward.gold = Math.min(8, safeKills);
    }
    return reward;
  }

  return {};
}

/**
 * 将资源奖励对象格式化为紧凑中文标签（供 HUD 提示与档案同步卡显示）。
 */
export function formatCombatReward(reward) {
  if (!reward || typeof reward !== 'object') return '';
  const parts = [];
  for (const key of LEDGER_RESOURCE_KEYS) {
    const amount = Math.floor(Number(reward[key]));
    if (Number.isFinite(amount) && amount > 0) {
      parts.push(`${COMBAT_RESOURCE_LABELS[key] ?? key} +${amount}`);
    }
  }
  return parts.join(' · ');
}

function defaultSessionId() {
  const t = Date.now().toString(36);
  const r = Math.floor(Math.random() * 0xffff).toString(36).padStart(3, '0');
  return `${t}-${r}`;
}

/**
 * 创建独立战斗模块与 ExpeditionLedger v2 的桥接器。
 * 负责波次清场自动发奖、主动撤离回收、过载记录、幂等去重与存储失败恢复。
 */
export function createCombatLedgerBridge({
  ledger = null,
  storage = null,
  sessionId = null,
} = {}) {
  const store = ledger instanceof ExpeditionLedger
    ? ledger
    : (ledger && typeof ledger.recordEncounter === 'function'
      ? ledger
      : (storage ? new ExpeditionLedger({ storage }) : new ExpeditionLedger()));

  const safeSessionId = String(sessionId || defaultSessionId())
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24) || 'session';

  const sessionReward = emptyInventoryMap();
  const pendingKillsByTheater = { surface: 0, orbit: 0 };
  const pendingDodgesByTheater = { surface: 0, orbit: 0 };
  let sessionEncounters = 0;
  let retreatSeq = 0;
  let lastSettlement = null;

  function accumulateSessionReward(reward) {
    if (!reward || typeof reward !== 'object') return;
    for (const key of LEDGER_RESOURCE_KEYS) {
      const amount = Math.floor(Number(reward[key]));
      if (Number.isFinite(amount) && amount > 0) {
        sessionReward[key] += amount;
      }
    }
  }

  function record({ id, outcome, theater, reward }) {
    const mode = normalizeTheater(theater);
    const sector = mode === 'orbit' ? 'combat:orbit' : 'combat:surface';
    const recorded = Boolean(store.recordEncounter({
      id,
      outcome,
      sector,
      reward,
    }));
    if (!recorded) {
      return {
        settled: false,
        duplicate: true,
        id,
        outcome,
        sector,
        reward,
        rewardText: formatCombatReward(reward),
        saveFailed: Boolean(store.saveFailed),
      };
    }
    sessionEncounters += 1;
    accumulateSessionReward(reward);
    const rewardText = formatCombatReward(reward);
    lastSettlement = {
      id,
      outcome,
      sector,
      reward: { ...reward },
      rewardText,
      at: new Date().toISOString(),
    };
    return {
      settled: true,
      duplicate: false,
      id,
      outcome,
      sector,
      reward,
      rewardText,
      saveFailed: Boolean(store.saveFailed),
    };
  }

  /**
   * 消费单步模拟事件队列，返回本步产生的所有账本结算结果数组。
   */
  function handleSimEvents(events = [], snapshot = null) {
    const settlements = [];
    const activeTheater = normalizeTheater(snapshot?.theater);
    for (const ev of events) {
      if (!ev || typeof ev !== 'object') continue;
      if (ev.type === 'enemy-destroyed') {
        pendingKillsByTheater[activeTheater] += 1;
      } else if (ev.type === 'player-dodge' || ev.type === 'dodge-success') {
        pendingDodgesByTheater[activeTheater] += 1;
      } else if (ev.type === 'wave-cleared') {
        const mode = normalizeTheater(ev.theater ?? activeTheater);
        const wave = clampInt(ev.wave ?? snapshot?.wave ?? 1, 1, 99);
        const kills = pendingKillsByTheater[mode];
        const dodges = pendingDodgesByTheater[mode];
        const reward = computeCombatReward({
          theater: mode,
          wave,
          kills,
          dodges,
          outcome: 'victory',
        });
        const id = `combat-${mode}-w${wave}-${safeSessionId}`;
        const result = record({ id, outcome: 'victory', theater: mode, reward });
        if (result.settled) {
          pendingKillsByTheater[mode] = 0;
          pendingDodgesByTheater[mode] = 0;
          settlements.push(result);
        }
      } else if (ev.type === 'player-overload') {
        const mode = activeTheater;
        const wave = clampInt(snapshot?.wave ?? 1, 1, 99);
        const id = `combat-${mode}-w${wave}-overload-${safeSessionId}`;
        const result = record({ id, outcome: 'failed', theater: mode, reward: {} });
        if (result.settled) {
          settlements.push(result);
        }
      }
    }
    return settlements;
  }

  /**
   * 主动结算当前未清波的战利品（撤离归档），无待结算击杀时安全返回不写空记录。
   */
  function settleRetreat(snapshot = null) {
    const mode = normalizeTheater(snapshot?.theater);
    const wave = clampInt(snapshot?.wave ?? 1, 1, 99);
    const pendingKills = pendingKillsByTheater[mode];
    if (pendingKills <= 0) {
      return {
        settled: false,
        reason: 'no-pending-kills',
        saveFailed: Boolean(store.saveFailed),
      };
    }
    retreatSeq += 1;
    const reward = computeCombatReward({
      theater: mode,
      wave,
      kills: pendingKills,
      dodges: pendingDodgesByTheater[mode],
      outcome: 'retreat',
    });
    const id = `combat-${mode}-w${wave}-retreat-${retreatSeq}-${safeSessionId}`;
    const result = record({ id, outcome: 'retreat', theater: mode, reward });
    if (result.settled) {
      pendingKillsByTheater[mode] = 0;
      pendingDodgesByTheater[mode] = 0;
    }
    return result;
  }

  function retrySave() {
    const ok = typeof store.save === 'function' ? Boolean(store.save()) : false;
    return {
      ok,
      summary: getSummary(),
    };
  }

  function getSummary() {
    const state = store.state ?? {};
    const enc = state.encounters ?? {};
    const inv = state.inventory ?? {};
    const history = Array.isArray(enc.history) ? enc.history : [];
    const failedCount = history.filter((item) => item?.outcome === 'failed').length;
    const inventoryCopy = emptyInventoryMap();
    for (const key of LEDGER_RESOURCE_KEYS) {
      inventoryCopy[key] = clampInt(inv[key], 0, 999999);
    }
    const saveFailed = Boolean(store.saveFailed);
    return {
      schemaVersion: state.version ?? 2,
      storageReady: Boolean(store.storageReady),
      saveFailed,
      needsRetrySave: saveFailed,
      totalEncounters: clampInt(enc.totalResolved, 0, 999999),
      victories: clampInt(enc.wins, 0, 999999),
      retreats: clampInt(enc.retreats, 0, 999999),
      failed: failedCount,
      sessionEncounters,
      sessionReward: { ...sessionReward },
      sessionRewardText: formatCombatReward(sessionReward),
      inventory: inventoryCopy,
      pendingKills: pendingKillsByTheater.surface + pendingKillsByTheater.orbit,
      pendingKillsByTheater: { ...pendingKillsByTheater },
      lastSettlement: lastSettlement ? { ...lastSettlement, reward: { ...lastSettlement.reward } } : null,
    };
  }

  return {
    ledger: store,
    sessionId: safeSessionId,
    handleSimEvents,
    settleRetreat,
    retrySave,
    getSummary,
  };
}
