/**
 * ATLAS DRIFT P1 统一存档融合测试样本库（供 Node 探针与 Playwright/Edge 浏览器端复用）
 *
 * 覆盖四类高危场景：
 *   1. 旧存档无损迁移（主图谱 v1 旧键 / v1 原地 / 探索版 archive v1 三态 / 印章 v1 / 联合迁移）
 *   2. 损坏回退与安全边界（截断 JSON / 未知版本 / 核心域损坏 / v2 单扩展域损坏抢救 / 原型污染 / 脏数组 / 配额失败 / 跨源隔离）
 *   3. 多单连续港口补给（5 连单 / 取消重接 / 旧 loaded 接续多单 / 超 64 条历史滚动 / 重复交单幂等）
 *   4. 舰队、殖民地、任务与独立遭遇战跨端融合
 */

import { LEDGER_DEFAULT_KEY, LEDGER_LEGACY_KEY } from '../../src/expedition-ledger.js';
import { EXPLORE_ARCHIVE_KEY, SIGHTSEEING_STAMPS_KEY } from '../../src/save-bridge.js';

export class InMemoryStorage {
  constructor(initialEntries = {}) {
    this.data = new Map();
    for (const [k, v] of Object.entries(initialEntries)) {
      this.data.set(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }

  getItem(key) {
    return this.data.has(key) ? this.data.get(key) : null;
  }

  setItem(key, value) {
    this.data.set(key, String(value));
  }

  removeItem(key) {
    this.data.delete(key);
  }

  snapshotRaw() {
    return Object.fromEntries(this.data.entries());
  }
}

export class FaultInjectingStorage extends InMemoryStorage {
  constructor(initialEntries = {}, opts = {}) {
    super(initialEntries);
    this.failReads = Boolean(opts.failReads);
    this.failWrites = Boolean(opts.failWrites);
    this.failRemove = Boolean(opts.failRemove);
    this.failWriteOnKeys = opts.failWriteOnKeys ? new Set(opts.failWriteOnKeys) : null;
  }

  getItem(key) {
    if (this.failReads) throw new Error('SecurityError: storage read blocked');
    return super.getItem(key);
  }

  setItem(key, value) {
    if (this.failWrites || (this.failWriteOnKeys && this.failWriteOnKeys.has(key))) {
      throw new Error('QuotaExceededError: storage quota exceeded');
    }
    super.setItem(key, value);
  }

  removeItem(key) {
    if (this.failRemove) throw new Error('SecurityError: storage remove blocked');
    super.removeItem(key);
  }
}

export const SAVE_FUSION_SAMPLES = Object.freeze({
  // 1) 主图谱 v1 旧键 + 探索版 loaded + 打卡印章（最典型的老玩家跨端升级样本）
  combinedLegacyLoaded: {
    [LEDGER_LEGACY_KEY]: {
      version: 1,
      visited: ['sol', 'mars', 'europa', 'mars'],
      discoveries: [
        {
          id: 'mars-aurora-hub',
          kind: '远征',
          name: '极光中枢',
          context: { world: '火星', source: 'surface-expedition' },
          uploaded: true,
          createdAt: '2026-12-10T08:00:00.000Z',
        },
        {
          id: 'europa-plume-01',
          kind: '地貌',
          name: '南极冰羽裂谷',
          context: { world: '木卫二' },
          uploaded: false,
          createdAt: '2026-12-11T10:30:00.000Z',
        },
      ],
      names: { mars: '赤焰港', europa: '玄冰星' },
      inventory: { carbon: 18, ferrite: 24, sodium: 9, oxygen: 31, chromatic: 6, gold: 12 },
    },
    [EXPLORE_ARCHIVE_KEY]: {
      discoveredWonderIds: ['imp-station', 'dys-array', 'bh-horizon'],
      resonatedBeaconIds: ['central-sanctum', 'berth-bay'],
      delivery: 'loaded',
    },
    [SIGHTSEEING_STAMPS_KEY]: {
      'imperial-core': { unlockedAt: 1797100000000, meta: { system: '帝国生态母港' } },
      'dyson-horizon': { unlockedAt: 1797100500000, meta: { system: '戴森视界' } },
      'mass-driver': { unlockedAt: 1797100900000, meta: { ringDeg: 0 } },
    },
  },

  // 2) 探索版已完成单次送货的老档案（用于验证 delivered 幂等迁移，多次刷新绝不二次发奖）
  legacyExploreDelivered: {
    [EXPLORE_ARCHIVE_KEY]: {
      discoveredWonderIds: ['imp-station', 'ancient-gate'],
      resonatedBeaconIds: ['central-sanctum', 'beta-spire', 'axial-bearing'],
      delivery: 'delivered',
    },
    [SIGHTSEEING_STAMPS_KEY]: {
      'ancient-gate': { unlockedAt: 1797120000000, meta: { note: '猎户座圣门' } },
    },
  },

  // 3) v2 存档但扩展域部分损坏（supplies 为非法字符串 + encounters 胜场超过总数）——必须保住全部核心发现与命名
  partialCorruptV2: {
    [LEDGER_DEFAULT_KEY]: {
      version: 2,
      visited: ['sol', 'earth', 'titan'],
      discoveries: [
        {
          id: 'titan-vortex',
          kind: '大气',
          name: '土卫六北极极涡',
          context: { world: '土卫六' },
          uploaded: true,
          createdAt: '2026-12-13T09:15:00.000Z',
        },
      ],
      names: { titan: '琥珀迷雾星' },
      inventory: { carbon: 5, ferrite: 10, sodium: 2, oxygen: 14, chromatic: 8, gold: 33 },
      fleet: {
        activeShipId: 'elysanthem-explorer',
        ships: {
          'elysanthem-explorer': {
            hull: 86,
            shield: 92,
            fuel: 64,
            preset: 'frost-pearl',
            updatedAt: '2026-12-13T11:00:00.000Z',
          },
        },
      },
      colonies: {
        'imperial-homeport': {
          resonanceBeacons: ['central-sanctum'],
          postcards: ['imperial-core'],
          facilities: ['twin-arc-dock'],
          reputation: 160,
          updatedAt: '2026-12-13T11:05:00.000Z',
        },
      },
      supplies: 'CORRUPTED_STRING_PAYLOAD',
      quests: {
        'mars-survey': { stage: 'completed', completed: true, progress: 1, updatedAt: '2026-12-13T10:00:00.000Z' },
      },
      encounters: {
        totalResolved: 1,
        wins: 99,
        retreats: 0,
        history: [],
      },
    },
  },

  // 4) 探索版旧键混合脏数据 + 原型污染 + 非法 delivery（验证单字段容错清洗）
  dirtyLegacyExploreAndStamps: {
    [EXPLORE_ARCHIVE_KEY]: JSON.stringify({
      discoveredWonderIds: ['imp-station', 42, null, '', '   ', '__proto__', 'constructor', 'bad\u0007id', 'dys-array', 'imp-station'],
      resonatedBeaconIds: ['berth-bay', 'prototype', {}, 'azure-oasis'],
      delivery: 'invalid-state-999',
    }),
    [SIGHTSEEING_STAMPS_KEY]: '{"imperial-core":{"unlockedAt":1797101000000,"meta":{"ok":true}},"__proto__":{"unlockedAt":1},"bad-entry":"not-object","dyson-horizon":{"unlockedAt":-50,"meta":{"note":"bad-ts"}}}',
  },

  // 5) 彻底损坏 JSON（验证零崩溃回退 + 后续正常持久化恢复）
  truncatedCorruptJson: {
    [LEDGER_DEFAULT_KEY]: '{"version":2,"visited":["sol"',
    [EXPLORE_ARCHIVE_KEY]: '{broken_explore_json',
    [SIGHTSEEING_STAMPS_KEY]: 'not-even-json',
  },

  // 6) 未知高版本 + 主键损坏但旧键 v1 完好（验证自动回退抢救旧 v1 存档）
  corruptPrimaryWithHealthyV1Fallback: {
    [LEDGER_DEFAULT_KEY]: '{"version":99,"visited":["future"]}',
    [LEDGER_LEGACY_KEY]: {
      version: 1,
      visited: ['sol', 'saturn'],
      discoveries: [
        {
          id: 'enceladus-stripes',
          kind: '冰泉',
          name: '虎纹冰裂隙',
          context: { world: '土卫二' },
          uploaded: true,
          createdAt: '2026-12-12T12:00:00.000Z',
        },
      ],
      names: { saturn: '瑰环巨星' },
      inventory: { carbon: 4, ferrite: 6, sodium: 1, oxygen: 8, chromatic: 3, gold: 9 },
    },
  },

  // 7) 连续多单补给路线剧本（供浏览器或脚本模拟 5 连单）
  multiSupplyRoutes: [
    { routeId: 'twin-arc-homeport', origin: '阿特拉斯双弧港', destination: '帝国生态母港', cargo: '超导冷却芯', reward: 250, reputationDelta: 40 },
    { routeId: 'twin-arc-homeport', origin: '阿特拉斯双弧港', destination: '帝国生态母港', cargo: '生态环净水膜组', reward: 300, reputationDelta: 45 },
    { routeId: 'twin-arc-homeport', origin: '阿特拉斯双弧港', destination: '帝国生态母港', cargo: '准晶校准棱镜', reward: 360, reputationDelta: 50 },
    { routeId: 'twin-arc-outpost', origin: '阿特拉斯双弧港', destination: '戴森能源中继前哨', cargo: '磁约束散热片', reward: 420, reputationDelta: 55 },
    { routeId: 'twin-arc-outpost', origin: '阿特拉斯双弧港', destination: '双星观测前哨', cargo: '低温光谱接收阵', reward: 480, reputationDelta: 60 },
  ],
});

/**
 * 便捷构造注入了指定样本的模拟存储（Node 探针使用）。
 */
export function createSampleStorage(sampleName, faultOpts = null) {
  const sample = SAVE_FUSION_SAMPLES[sampleName];
  if (!sample || typeof sample !== 'object' || Array.isArray(sample)) {
    throw new Error(`Unknown save fusion sample: ${sampleName}`);
  }
  return faultOpts ? new FaultInjectingStorage(sample, faultOpts) : new InMemoryStorage(sample);
}
