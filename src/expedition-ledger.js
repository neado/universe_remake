/**
 * 本地远征进度与统一存档底座（v2）
 * 负责访问记录、发现档案、自定义命名、资源库存，以及舰队、殖民地、港口补给、任务与遭遇进度持久化。
 * 兼容从 LEDGER_VERSION = 1（含旧键 atlas-drift-ledger-v1）无损迁移至 v2，并保证重复迁移幂等。
 * 所有数据仅保存在本机，永不对外传输。
 */

export const LEDGER_VERSION = 2;
export const LEDGER_LEGACY_KEY = 'atlas-drift-ledger-v1';
export const LEDGER_DEFAULT_KEY = 'atlas-drift-ledger-v2';

// Preserve the destination of a retired encounter without rewriting old saves.
export function discoveryForDisplay(item) {
  if (item.id !== 'encounter:sky-ray:imp-gas') return item;
  return { ...item, kind:'观测', name:item.context?.world || '奥林匹斯带环巨星' };
}

export const LEDGER_RESOURCE_KEYS = Object.freeze([
  'carbon', 'ferrite', 'sodium', 'oxygen', 'chromatic', 'gold',
]);

const MAX_NAME_LENGTH = 32;
const MAX_LABEL_LENGTH = 80;
const MAX_INVENTORY_AMOUNT = 1_000_000;
const MAX_CREDITS_AMOUNT = 100_000_000;
const MAX_HISTORY_ENTRIES = 64;
const RESERVED_IDS = new Set(['__proto__', 'prototype', 'constructor']);
const VALID_ENCOUNTER_OUTCOMES = new Set(['resolved', 'victory', 'retreat', 'failed', 'diplomatic', 'scanned']);

function clampNum(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function nowIso() {
  try {
    return new Date().toISOString();
  } catch {
    return '1970-01-01T00:00:00.000Z';
  }
}

function defaultFleetState() {
  return {
    activeShipId: 'elysanthem-explorer',
    ships: {},
  };
}

function defaultSuppliesState() {
  return {
    completedCount: 0,
    credits: 0,
    activeOrder: null,
    history: [],
  };
}

function defaultEncountersState() {
  return {
    totalResolved: 0,
    wins: 0,
    retreats: 0,
    history: [],
  };
}

function cleanState() {
  return {
    version: LEDGER_VERSION,
    visited: [],
    discoveries: [],
    names: {},
    inventory: Object.fromEntries(LEDGER_RESOURCE_KEYS.map((key) => [key, 0])),
    fleet: defaultFleetState(),
    colonies: {},
    supplies: defaultSuppliesState(),
    quests: {},
    encounters: defaultEncountersState(),
  };
}

function normalizeId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const id = String(value).trim();
  if (!id || id.length > 160 || RESERVED_IDS.has(id) || /[\u0000-\u001f\u007f]/u.test(id)) return null;
  return id;
}

function cleanText(value, maxLen = MAX_NAME_LENGTH) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const length = [...text].length;
  if (length < 1 || length > maxLen || /[\u0000-\u001f\u007f]/u.test(text)) return null;
  return text;
}

function cleanName(value) {
  return cleanText(value, MAX_NAME_LENGTH);
}

function cleanIdArray(input, maxLen = 256) {
  if (!Array.isArray(input)) return null;
  const out = [];
  const seen = new Set();
  for (const item of input) {
    const id = normalizeId(item);
    if (!id) return null;
    if (!seen.has(id) && out.length < maxLen) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function cloneSerializable(value, depth = 0, seen = new Set()) {
  if (depth > 12) return { ok: false };
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return { ok: true, value };
  if (typeof value === 'number') return Number.isFinite(value) ? { ok: true, value } : { ok: false };
  if (typeof value !== 'object' || seen.has(value)) return { ok: false };

  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    const entries = [];
    for (const item of value) {
      const cloned = cloneSerializable(item, depth + 1, seen);
      if (!cloned.ok) { seen.delete(value); return { ok: false }; }
      entries.push(cloned.value);
    }
    result = entries;
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) { seen.delete(value); return { ok: false }; }
    result = {};
    for (const key of Object.keys(value)) {
      if (RESERVED_IDS.has(key)) { seen.delete(value); return { ok: false }; }
      const cloned = cloneSerializable(value[key], depth + 1, seen);
      if (!cloned.ok) { seen.delete(value); return { ok: false }; }
      result[key] = cloned.value;
    }
  }
  seen.delete(value);
  return { ok: true, value: result };
}

function validateV1Core(value) {
  if (!Array.isArray(value.visited) || !Array.isArray(value.discoveries)) return null;
  if (!value.names || typeof value.names !== 'object' || Array.isArray(value.names)) return null;
  if (!value.inventory || typeof value.inventory !== 'object' || Array.isArray(value.inventory)) return null;

  const visited = [];
  const visitedSet = new Set();
  for (const entry of value.visited) {
    const id = normalizeId(entry);
    if (!id) return null;
    if (!visitedSet.has(id)) { visitedSet.add(id); visited.push(id); }
  }

  const discoveries = [];
  const discoveryIds = new Set();
  for (const item of value.discoveries) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const id = normalizeId(item.id);
    const kind = cleanName(item.kind);
    const name = cleanName(item.name);
    if (!id || !kind || !name || typeof item.uploaded !== 'boolean' || typeof item.createdAt !== 'string') return null;
    if (discoveryIds.has(id)) return null;
    const context = cloneSerializable(item.context ?? null);
    if (!context.ok) return null;
    discoveryIds.add(id);
    discoveries.push({ id, kind, name, context: context.value, uploaded: item.uploaded, createdAt: item.createdAt });
  }

  const names = {};
  for (const [rawId, rawName] of Object.entries(value.names)) {
    const id = normalizeId(rawId);
    const name = cleanName(rawName);
    if (!id || !name) return null;
    names[id] = name;
  }

  const inventoryEntries = Object.entries(value.inventory);
  if (inventoryEntries.length !== LEDGER_RESOURCE_KEYS.length) return null;
  const inventory = {};
  for (const key of LEDGER_RESOURCE_KEYS) {
    const amount = value.inventory[key];
    if (!Number.isFinite(amount) || amount < 0 || amount > MAX_INVENTORY_AMOUNT) return null;
    inventory[key] = amount;
  }

  return { visited, discoveries, names, inventory };
}

function validateFleet(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const activeShipId = normalizeId(raw.activeShipId);
  if (!activeShipId || !raw.ships || typeof raw.ships !== 'object' || Array.isArray(raw.ships)) return null;
  const ships = {};
  for (const [rawId, entry] of Object.entries(raw.ships)) {
    const id = normalizeId(rawId);
    if (!id || !entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    if (typeof entry.updatedAt !== 'string') return null;
    const preset = entry.preset == null ? null : cleanText(entry.preset, MAX_LABEL_LENGTH);
    if (entry.preset != null && !preset) return null;
    if (!Number.isFinite(entry.hull) || !Number.isFinite(entry.shield) || !Number.isFinite(entry.fuel)) return null;
    ships[id] = {
      hull: clampNum(entry.hull, 0, 100, 100),
      shield: clampNum(entry.shield, 0, 100, 100),
      fuel: clampNum(entry.fuel, 0, 100, 100),
      preset,
      updatedAt: entry.updatedAt,
    };
  }
  return { activeShipId, ships };
}

function validateColonies(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const colonies = {};
  for (const [rawId, entry] of Object.entries(raw)) {
    const id = normalizeId(rawId);
    if (!id || !entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const resonanceBeacons = cleanIdArray(entry.resonanceBeacons, 128);
    const postcards = cleanIdArray(entry.postcards, 128);
    const facilities = cleanIdArray(entry.facilities, 128);
    if (!resonanceBeacons || !postcards || !facilities) return null;
    if (!Number.isFinite(entry.reputation) || entry.reputation < 0 || entry.reputation > MAX_CREDITS_AMOUNT) return null;
    if (typeof entry.updatedAt !== 'string') return null;
    colonies[id] = {
      resonanceBeacons,
      postcards,
      facilities,
      reputation: entry.reputation,
      updatedAt: entry.updatedAt,
    };
  }
  return colonies;
}

function validateSupplyOrder(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = normalizeId(raw.id);
  const origin = cleanText(raw.origin, MAX_LABEL_LENGTH);
  const destination = cleanText(raw.destination, MAX_LABEL_LENGTH);
  const cargo = cleanText(raw.cargo, MAX_LABEL_LENGTH);
  const status = cleanName(raw.status);
  if (!id || !origin || !destination || !cargo || !status || typeof raw.acceptedAt !== 'string') return null;
  return { id, origin, destination, cargo, status, acceptedAt: raw.acceptedAt };
}

function validateSupplies(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!Number.isInteger(raw.completedCount) || raw.completedCount < 0 || raw.completedCount > MAX_INVENTORY_AMOUNT) return null;
  if (!Number.isFinite(raw.credits) || raw.credits < 0 || raw.credits > MAX_CREDITS_AMOUNT) return null;
  const activeOrder = raw.activeOrder === null ? null : validateSupplyOrder(raw.activeOrder);
  if (raw.activeOrder !== null && !activeOrder) return null;
  if (!Array.isArray(raw.history)) return null;
  const history = [];
  const seen = new Set();
  for (const item of raw.history) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const id = normalizeId(item.id);
    const origin = cleanText(item.origin, MAX_LABEL_LENGTH);
    const destination = cleanText(item.destination, MAX_LABEL_LENGTH);
    const cargo = cleanText(item.cargo, MAX_LABEL_LENGTH);
    if (!id || !origin || !destination || !cargo || typeof item.completedAt !== 'string') return null;
    if (!Number.isFinite(item.reward) || item.reward < 0 || item.reward > MAX_CREDITS_AMOUNT) return null;
    if (seen.has(id)) return null;
    seen.add(id);
    history.push({ id, origin, destination, cargo, reward: item.reward, completedAt: item.completedAt });
  }
  return {
    completedCount: raw.completedCount,
    credits: raw.credits,
    activeOrder,
    history: history.slice(-MAX_HISTORY_ENTRIES),
  };
}

function validateQuests(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const quests = {};
  for (const [rawId, entry] of Object.entries(raw)) {
    const id = normalizeId(rawId);
    if (!id || !entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const stage = cleanText(entry.stage, MAX_LABEL_LENGTH);
    if (!stage || typeof entry.completed !== 'boolean' || typeof entry.updatedAt !== 'string') return null;
    if (!Number.isFinite(entry.progress) || entry.progress < 0 || entry.progress > 1) return null;
    quests[id] = {
      stage,
      completed: entry.completed,
      progress: entry.progress,
      updatedAt: entry.updatedAt,
    };
  }
  return quests;
}

function validateEncounters(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!Number.isInteger(raw.totalResolved) || raw.totalResolved < 0 || raw.totalResolved > MAX_INVENTORY_AMOUNT) return null;
  if (!Number.isInteger(raw.wins) || raw.wins < 0 || raw.wins > raw.totalResolved) return null;
  if (!Number.isInteger(raw.retreats) || raw.retreats < 0 || raw.retreats > raw.totalResolved) return null;
  if (!Array.isArray(raw.history)) return null;
  const history = [];
  const seen = new Set();
  for (const item of raw.history) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const id = normalizeId(item.id);
    const sector = cleanText(item.sector, MAX_LABEL_LENGTH);
    if (!id || !sector || !VALID_ENCOUNTER_OUTCOMES.has(item.outcome) || typeof item.resolvedAt !== 'string') return null;
    const reward = cloneSerializable(item.reward ?? null);
    if (!reward.ok) return null;
    if (seen.has(id)) return null;
    seen.add(id);
    history.push({ id, outcome: item.outcome, sector, reward: reward.value, resolvedAt: item.resolvedAt });
  }
  return {
    totalResolved: raw.totalResolved,
    wins: raw.wins,
    retreats: raw.retreats,
    history: history.slice(-MAX_HISTORY_ENTRIES),
  };
}

/**
 * 校验并无损迁移原始存档对象（支持 v1 -> v2、v2 幂等直通及扩展域分域容错修复）。
 * 核心域（visited / discoveries / names / inventory）保持严格校验；
 * v2 扩展域（fleet / colonies / supplies / quests / encounters）若单个字段损坏或缺失，
 * 仅将该域安全回退至默认值并在 `repairedFields` 中报告，避免老玩家核心发现与命名被整包清空。
 * 返回 `{ state, migratedFrom, repairedFields }`，核心损坏或未知版本返回 `null`。
 */
export function migrateLedgerState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  if (value.version === 1) {
    const core = validateV1Core(value);
    if (!core) return null;
    return {
      migratedFrom: 1,
      repairedFields: [],
      state: {
        version: LEDGER_VERSION,
        ...core,
        fleet: defaultFleetState(),
        colonies: {},
        supplies: defaultSuppliesState(),
        quests: {},
        encounters: defaultEncountersState(),
      },
    };
  }

  if (value.version === LEDGER_VERSION) {
    const core = validateV1Core(value);
    if (!core) return null;
    const repairedFields = [];
    const fleet = validateFleet(value.fleet);
    const colonies = validateColonies(value.colonies);
    const supplies = validateSupplies(value.supplies);
    const quests = validateQuests(value.quests);
    const encounters = validateEncounters(value.encounters);
    if (!fleet) repairedFields.push('fleet');
    if (!colonies) repairedFields.push('colonies');
    if (!supplies) repairedFields.push('supplies');
    if (!quests) repairedFields.push('quests');
    if (!encounters) repairedFields.push('encounters');
    return {
      migratedFrom: null,
      repairedFields,
      state: {
        version: LEDGER_VERSION,
        ...core,
        fleet: fleet ?? defaultFleetState(),
        colonies: colonies ?? {},
        supplies: supplies ?? defaultSuppliesState(),
        quests: quests ?? {},
        encounters: encounters ?? defaultEncountersState(),
      },
    };
  }

  return null;
}

function copyState(state) {
  const discoveries = state.discoveries.map((item) => ({
    ...item,
    context: cloneSerializable(item.context).value,
  }));
  const ships = {};
  for (const [id, entry] of Object.entries(state.fleet.ships)) {
    ships[id] = { ...entry };
  }
  const colonies = {};
  for (const [id, entry] of Object.entries(state.colonies)) {
    colonies[id] = {
      resonanceBeacons: [...entry.resonanceBeacons],
      postcards: [...entry.postcards],
      facilities: [...entry.facilities],
      reputation: entry.reputation,
      updatedAt: entry.updatedAt,
    };
  }
  const quests = {};
  for (const [id, entry] of Object.entries(state.quests)) {
    quests[id] = { ...entry };
  }
  return {
    version: state.version,
    visited: [...state.visited],
    discoveries,
    names: { ...state.names },
    inventory: { ...state.inventory },
    fleet: {
      activeShipId: state.fleet.activeShipId,
      ships,
    },
    colonies,
    supplies: {
      completedCount: state.supplies.completedCount,
      credits: state.supplies.credits,
      activeOrder: state.supplies.activeOrder ? { ...state.supplies.activeOrder } : null,
      history: state.supplies.history.map((item) => ({ ...item })),
    },
    quests,
    encounters: {
      totalResolved: state.encounters.totalResolved,
      wins: state.encounters.wins,
      retreats: state.encounters.retreats,
      history: state.encounters.history.map((item) => ({
        ...item,
        reward: cloneSerializable(item.reward).value,
      })),
    },
  };
}

export class ExpeditionLedger {
  #persistent = false;
  #migratedFrom = null;
  #repairedFields = [];
  #saveFailed = false;

  constructor(options = {}) {
    const config = options && typeof options === 'object' ? options : {};
    this.key = typeof config.key === 'string' && config.key.trim() ? config.key.trim() : LEDGER_DEFAULT_KEY;
    this.legacyKey = Object.hasOwn(config, 'legacyKey')
      ? (typeof config.legacyKey === 'string' && config.legacyKey.trim() ? config.legacyKey.trim() : null)
      : (this.key === LEDGER_DEFAULT_KEY ? LEDGER_LEGACY_KEY : null);
    this.state = cleanState();
    this.storage = null;
    this.storageReady = false;

    try {
      this.storage = Object.hasOwn(config, 'storage') ? config.storage : globalThis.localStorage;
      const canRead = Boolean(this.storage && typeof this.storage.getItem === 'function');
      this.storageReady = Boolean(canRead && typeof this.storage.setItem === 'function');
      this.#saveFailed = !this.storageReady;
      if (canRead) this._load();
    } catch {
      this.storage = null;
      this.storageReady = false;
      this.#persistent = false;
      this.#saveFailed = true;
    }
  }

  _tryReadKey(storageKey) {
    if (!storageKey || !this.storage || typeof this.storage.getItem !== 'function') return { status: 'absent' };
    const raw = this.storage.getItem(storageKey);
    if (raw == null) return { status: 'absent' };
    if (typeof raw !== 'string') return { status: 'corrupt' };
    try {
      const parsed = JSON.parse(raw);
      const migrated = migrateLedgerState(parsed);
      if (!migrated) return { status: 'corrupt' };
      return { status: 'ok', ...migrated };
    } catch {
      return { status: 'corrupt' };
    }
  }

  _load() {
    this.#migratedFrom = null;
    this.#repairedFields = [];
    try {
      const primary = this._tryReadKey(this.key);
      if (primary.status === 'ok') {
        this.state = primary.state;
        this.#migratedFrom = primary.migratedFrom;
        this.#repairedFields = Array.isArray(primary.repairedFields) ? [...primary.repairedFields] : [];
        if (primary.migratedFrom !== null || this.#repairedFields.length > 0) {
          // 原地 v1 升级或扩展域分域修复：自动回写干净 v2 存档；写失败时仍保留完整内存态
          this.save();
        } else {
          this.#persistent = true;
        }
        return;
      }

      // 主键不存在或核心损坏，尝试从 v1 旧键无损迁移
      if (this.legacyKey && this.legacyKey !== this.key) {
        const legacy = this._tryReadKey(this.legacyKey);
        if (legacy.status === 'ok') {
          this.state = legacy.state;
          this.#migratedFrom = legacy.migratedFrom ?? 1;
          this.#repairedFields = Array.isArray(legacy.repairedFields) ? [...legacy.repairedFields] : [];
          this.save();
          return;
        }
      }

      this.state = cleanState();
      this.#persistent = false;
      if (primary.status === 'corrupt') {
        this.#repairedFields = ['core'];
      }
    } catch {
      this.state = cleanState();
      this.storageReady = false;
      this.#persistent = false;
      this.#saveFailed = true;
    }
  }

  get persistent() {
    return this.#persistent;
  }

  get saveFailed() {
    return this.#saveFailed;
  }

  get migratedFrom() {
    return this.#migratedFrom;
  }

  get repairedFields() {
    return [...this.#repairedFields];
  }

  snapshot() {
    return copyState(this.state);
  }

  visit(id, _context = undefined) {
    const normalized = normalizeId(id);
    if (!normalized || this.state.visited.includes(normalized)) return false;
    this.state.visited.push(normalized);
    this.save();
    return true;
  }

  discover(input) {
    if (!input || typeof input !== 'object') return false;
    const id = normalizeId(input.id);
    const kind = cleanName(input.kind);
    const name = cleanName(input.name);
    if (!id || !kind || !name || this.state.discoveries.some((item) => item.id === id)) return false;
    const context = cloneSerializable(input.context ?? null);
    if (!context.ok) return false;
    this.state.discoveries.push({ id, kind, name, context: context.value, uploaded: false, createdAt: nowIso() });
    this.save();
    return true;
  }

  rename(id, name) {
    const normalizedId = normalizeId(id);
    const normalizedName = cleanName(name);
    if (!normalizedId || !normalizedName) return false;
    this.state.names[normalizedId] = normalizedName;
    this.save();
    return true;
  }

  collect(resource, amount) {
    if (!LEDGER_RESOURCE_KEYS.includes(resource) || !Number.isFinite(amount) || amount < 0) return 0;
    const current = this.state.inventory[resource];
    const added = Math.min(amount, MAX_INVENTORY_AMOUNT - current);
    if (added <= 0) return 0;
    this.state.inventory[resource] = current + added;
    this.save();
    return added;
  }

  /** 原子扣减多项货舱资源（用于星舰模块改装；任一项余额不足则拒绝且不改动库存） */
  spendResources(costMap) {
    if (!costMap || typeof costMap !== 'object' || Array.isArray(costMap)) return false;
    const entries = [];
    for (const [key, rawAmount] of Object.entries(costMap)) {
      if (!LEDGER_RESOURCE_KEYS.includes(key)) return false;
      const amount = Math.floor(Number(rawAmount) || 0);
      if (amount < 0) return false;
      if (amount === 0) continue;
      if ((this.state.inventory[key] ?? 0) < amount) return false;
      entries.push([key, amount]);
    }
    if (!entries.length) return true;
    for (const [key, amount] of entries) {
      this.state.inventory[key] = Math.max(0, (this.state.inventory[key] ?? 0) - amount);
    }
    this.save();
    return true;
  }

  /** 安全增加星际信用点余额（奇观探索科学回报结算） */
  addCredits(amount) {
    const safe = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
    if (safe <= 0) return 0;
    const prev = this.state.supplies.credits ?? 0;
    const next = Math.min(MAX_CREDITS_AMOUNT, prev + safe);
    const added = next - prev;
    if (added <= 0) return 0;
    this.state.supplies.credits = next;
    this.save();
    return added;
  }

  upload(ids = undefined) {
    let selected;
    if (ids === undefined) selected = null;
    else if (Array.isArray(ids)) selected = new Set(ids.map(normalizeId).filter(Boolean));
    else return 0;
    let count = 0;
    for (const item of this.state.discoveries) {
      if (!item.uploaded && (selected === null || selected.has(item.id))) {
        item.uploaded = true;
        count += 1;
      }
    }
    if (!count) return 0;
    this.save();
    return count;
  }

  /** 更新或登记指定舰船的状态（船体/护盾/燃料/外观预设） */
  updateShip(shipId, patch = {}) {
    const id = normalizeId(shipId);
    if (!id || !patch || typeof patch !== 'object') return false;
    const prev = this.state.fleet.ships[id] ?? { hull: 100, shield: 100, fuel: 100, preset: null, updatedAt: nowIso() };
    const nextPreset = Object.hasOwn(patch, 'preset')
      ? (patch.preset == null ? null : cleanText(patch.preset, MAX_LABEL_LENGTH))
      : prev.preset;
    if (Object.hasOwn(patch, 'preset') && patch.preset != null && !nextPreset) return false;
    this.state.fleet.ships[id] = {
      hull: Object.hasOwn(patch, 'hull') ? clampNum(patch.hull, 0, 100, prev.hull) : prev.hull,
      shield: Object.hasOwn(patch, 'shield') ? clampNum(patch.shield, 0, 100, prev.shield) : prev.shield,
      fuel: Object.hasOwn(patch, 'fuel') ? clampNum(patch.fuel, 0, 100, prev.fuel) : prev.fuel,
      preset: nextPreset,
      updatedAt: nowIso(),
    };
    this.save();
    return true;
  }

  /** 切换当前驾驶主力舰 */
  setActiveShip(shipId) {
    const id = normalizeId(shipId);
    if (!id) return false;
    this.state.fleet.activeShipId = id;
    this.save();
    return true;
  }

  /** 增量记录殖民地/母港探索进度（信标、明信片、已解锁设施与声望） */
  recordColonyProgress(colonyId, patch = {}) {
    const id = normalizeId(colonyId);
    if (!id || !patch || typeof patch !== 'object') return false;
    const prev = this.state.colonies[id] ?? {
      resonanceBeacons: [],
      postcards: [],
      facilities: [],
      reputation: 0,
      updatedAt: nowIso(),
    };
    const mergeUnique = (base, incoming) => {
      if (!Array.isArray(incoming)) return base;
      const out = [...base];
      const set = new Set(out);
      for (const item of incoming) {
        const clean = normalizeId(item);
        if (clean && !set.has(clean) && out.length < 128) {
          set.add(clean);
          out.push(clean);
        }
      }
      return out;
    };
    const repDelta = Number.isFinite(patch.reputationDelta) && patch.reputationDelta > 0 ? patch.reputationDelta : 0;
    const nextRep = Object.hasOwn(patch, 'reputation')
      ? clampNum(patch.reputation, 0, MAX_CREDITS_AMOUNT, prev.reputation)
      : Math.min(MAX_CREDITS_AMOUNT, prev.reputation + repDelta);
    this.state.colonies[id] = {
      resonanceBeacons: mergeUnique(prev.resonanceBeacons, patch.resonanceBeacons),
      postcards: mergeUnique(prev.postcards, patch.postcards),
      facilities: mergeUnique(prev.facilities, patch.facilities),
      reputation: nextRep,
      updatedAt: nowIso(),
    };
    this.save();
    return true;
  }

  /** 接取港口补给/货运任务（默认不覆盖在途订单，需显式传 options.replace = true） */
  acceptSupplyOrder(order, options = {}) {
    if (!order || typeof order !== 'object') return false;
    if (this.state.supplies.activeOrder && !options?.replace) return false;
    const id = normalizeId(order.id);
    const origin = cleanText(order.origin, MAX_LABEL_LENGTH);
    const destination = cleanText(order.destination, MAX_LABEL_LENGTH);
    const cargo = cleanText(order.cargo, MAX_LABEL_LENGTH);
    if (!id || !origin || !destination || !cargo) return false;
    if (this.state.supplies.history.some((item) => item.id === id)) return false;
    this.state.supplies.activeOrder = {
      id,
      origin,
      destination,
      cargo,
      status: 'in-transit',
      acceptedAt: nowIso(),
    };
    this.save();
    return true;
  }

  /** 完成当前补给订单并幂等结算奖励（防重复交单） */
  completeSupplyOrder(orderId, reward = 0) {
    const id = normalizeId(orderId);
    const active = this.state.supplies.activeOrder;
    if (!id || !active || active.id !== id) return false;
    if (this.state.supplies.history.some((item) => item.id === id)) return false;
    const safeReward = Number.isFinite(reward) && reward >= 0 ? Math.min(reward, MAX_CREDITS_AMOUNT) : 0;
    this.state.supplies.activeOrder = null;
    this.state.supplies.completedCount = Math.min(MAX_INVENTORY_AMOUNT, this.state.supplies.completedCount + 1);
    this.state.supplies.credits = Math.min(MAX_CREDITS_AMOUNT, this.state.supplies.credits + safeReward);
    this.state.supplies.history.push({
      id: active.id,
      origin: active.origin,
      destination: active.destination,
      cargo: active.cargo,
      reward: safeReward,
      completedAt: nowIso(),
    });
    if (this.state.supplies.history.length > MAX_HISTORY_ENTRIES) {
      this.state.supplies.history.splice(0, this.state.supplies.history.length - MAX_HISTORY_ENTRIES);
    }
    this.save();
    return true;
  }

  /** 取消当前进行中的补给订单 */
  cancelSupplyOrder() {
    if (!this.state.supplies.activeOrder) return false;
    this.state.supplies.activeOrder = null;
    this.save();
    return true;
  }

  /** 更新探索任务阶段与进度 */
  updateQuest(questId, patch = {}) {
    const id = normalizeId(questId);
    if (!id || !patch || typeof patch !== 'object') return false;
    const prev = this.state.quests[id] ?? { stage: 'started', completed: false, progress: 0, updatedAt: nowIso() };
    const stage = Object.hasOwn(patch, 'stage') ? cleanText(patch.stage, MAX_LABEL_LENGTH) : prev.stage;
    if (!stage) return false;
    const completed = Object.hasOwn(patch, 'completed') ? Boolean(patch.completed) : prev.completed;
    const progress = Object.hasOwn(patch, 'progress')
      ? clampNum(patch.progress, 0, 1, prev.progress)
      : (completed ? 1 : prev.progress);
    this.state.quests[id] = {
      stage,
      completed,
      progress,
      updatedAt: nowIso(),
    };
    this.save();
    return true;
  }

  /** 写入独立遭遇玩法结算记录（按 id 去重防重复领奖，可自动入库资源奖励） */
  recordEncounter(entry) {
    if (!entry || typeof entry !== 'object') return false;
    const id = normalizeId(entry.id);
    const sector = cleanText(entry.sector, MAX_LABEL_LENGTH);
    const outcome = entry.outcome;
    if (!id || !sector || !VALID_ENCOUNTER_OUTCOMES.has(outcome)) return false;
    if (this.state.encounters.history.some((item) => item.id === id)) return false;
    const reward = cloneSerializable(entry.reward ?? null);
    if (!reward.ok) return false;

    this.state.encounters.totalResolved = Math.min(MAX_INVENTORY_AMOUNT, this.state.encounters.totalResolved + 1);
    if (outcome === 'victory' || outcome === 'resolved' || outcome === 'diplomatic' || outcome === 'scanned') {
      this.state.encounters.wins = Math.min(this.state.encounters.totalResolved, this.state.encounters.wins + 1);
    } else if (outcome === 'retreat') {
      this.state.encounters.retreats = Math.min(this.state.encounters.totalResolved, this.state.encounters.retreats + 1);
    }
    this.state.encounters.history.push({
      id,
      outcome,
      sector,
      reward: reward.value,
      resolvedAt: nowIso(),
    });
    if (this.state.encounters.history.length > MAX_HISTORY_ENTRIES) {
      this.state.encounters.history.splice(0, this.state.encounters.history.length - MAX_HISTORY_ENTRIES);
    }

    // 若遭遇奖励附带标准资源映射，同步计入库存
    if (reward.value && typeof reward.value === 'object' && !Array.isArray(reward.value)) {
      for (const key of LEDGER_RESOURCE_KEYS) {
        const delta = reward.value[key];
        if (Number.isFinite(delta) && delta > 0) {
          this.state.inventory[key] = Math.min(MAX_INVENTORY_AMOUNT, this.state.inventory[key] + delta);
        }
      }
    }
    this.save();
    return true;
  }

  save() {
    this.#persistent = false;
    if (!this.storage) { this.storageReady = false; this.#saveFailed = true; return false; }
    try {
      if (typeof this.storage.setItem !== 'function') { this.storageReady = false; this.#saveFailed = true; return false; }
      this.storage.setItem(this.key, JSON.stringify(this.state));
      this.storageReady = true;
      this.#persistent = true;
      this.#saveFailed = false;
      return true;
    } catch {
      this.storageReady = false;
      this.#saveFailed = true;
      return false;
    }
  }

  reset() {
    this.state = cleanState();
    this.#persistent = false;
    this.#migratedFrom = null;
    this.#repairedFields = [];
    if (!this.storage) { this.storageReady = false; this.#saveFailed = true; return false; }
    const keysToClear = [this.key, ...(this.legacyKey && this.legacyKey !== this.key ? [this.legacyKey] : [])];
    try {
      if (typeof this.storage.removeItem === 'function') {
        for (const k of keysToClear) this.storage.removeItem(k);
        this.storageReady = true;
        this.#persistent = true;
        this.#saveFailed = false;
        return true;
      }
      if (typeof this.storage.setItem === 'function') {
        this.storage.setItem(this.key, JSON.stringify(this.state));
        this.storageReady = true;
        this.#persistent = true;
        this.#saveFailed = false;
        return true;
      }
    } catch {
      try {
        if (typeof this.storage.setItem === 'function') {
          this.storage.setItem(this.key, JSON.stringify(this.state));
          this.storageReady = true;
          this.#persistent = true;
          this.#saveFailed = false;
          return true;
        }
      } catch { /* 保持干净内存态并安全降级 */ }
    }
    this.storageReady = false;
    this.#saveFailed = true;
    return false;
  }
}

export default ExpeditionLedger;
