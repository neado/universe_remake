/**
 * Local expedition ledger for visits, discoveries, names and cargo.
 * Upload is a local archive flag only; this module never transmits data.
 */

export const LEDGER_VERSION = 1;
export const LEDGER_RESOURCE_KEYS = Object.freeze([
  'carbon', 'ferrite', 'sodium', 'oxygen', 'chromatic', 'gold'
]);

const MAX_NAME_LENGTH = 32;
const MAX_INVENTORY_AMOUNT = 1_000_000;
const RESERVED_IDS = new Set(['__proto__', 'prototype', 'constructor']);

function cleanState() {
  return {
    version: LEDGER_VERSION,
    visited: [],
    discoveries: [],
    names: {},
    inventory: Object.fromEntries(LEDGER_RESOURCE_KEYS.map(key => [key, 0]))
  };
}

function normalizeId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const id = String(value).trim();
  if (!id || id.length > 160 || RESERVED_IDS.has(id) || /[\u0000-\u001f\u007f]/u.test(id)) return null;
  return id;
}

function cleanName(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  const length = [...name].length;
  if (length < 1 || length > MAX_NAME_LENGTH || /[\u0000-\u001f\u007f]/u.test(name)) return null;
  return name;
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

function validStoredState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== LEDGER_VERSION) return null;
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
    const id = normalizeId(rawId), name = cleanName(rawName);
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

  return { version: LEDGER_VERSION, visited, discoveries, names, inventory };
}

function copyState(state) {
  const discoveries = state.discoveries.map(item => ({
    ...item,
    context: cloneSerializable(item.context).value
  }));
  return {
    version: state.version,
    visited: [...state.visited],
    discoveries,
    names: { ...state.names },
    inventory: { ...state.inventory }
  };
}

export class ExpeditionLedger {
  #persistent = false;

  constructor(options = {}) {
    const config = options && typeof options === 'object' ? options : {};
    this.key = typeof config.key === 'string' && config.key.trim() ? config.key.trim() : 'atlas-drift-ledger-v1';
    this.state = cleanState();
    this.storage = null;
    this.storageReady = false;

    try {
      this.storage = Object.hasOwn(config, 'storage') ? config.storage : globalThis.localStorage;
      const canRead = Boolean(this.storage && typeof this.storage.getItem === 'function');
      this.storageReady = Boolean(canRead && typeof this.storage.setItem === 'function');
      if (canRead) this._load();
    } catch {
      this.storage = null;
      this.storageReady = false;
      this.#persistent = false;
    }
  }

  _load() {
    try {
      if (!this.storage || typeof this.storage.getItem !== 'function') {
        this.storageReady = false;
        this.#persistent = false;
        return;
      }
      const raw = this.storage.getItem(this.key);
      if (raw == null) { this.state = cleanState(); this.#persistent = false; return; }
      if (typeof raw !== 'string') { this.state = cleanState(); this.#persistent = false; return; }
      const parsed = JSON.parse(raw);
      const valid = validStoredState(parsed);
      this.state = valid ?? cleanState();
      this.#persistent = Boolean(valid);
    } catch {
      this.state = cleanState();
      this.storageReady = false;
      this.#persistent = false;
    }
  }

  get persistent() {
    return this.#persistent;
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
    if (!id || !kind || !name || this.state.discoveries.some(item => item.id === id)) return false;
    const context = cloneSerializable(input.context ?? null);
    if (!context.ok) return false;
    let createdAt;
    try { createdAt = new Date().toISOString(); } catch { return false; }
    this.state.discoveries.push({ id, kind, name, context: context.value, uploaded: false, createdAt });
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

  save() {
    this.#persistent = false;
    if (!this.storage) { this.storageReady = false; return false; }
    try {
      if (typeof this.storage.setItem !== 'function') { this.storageReady = false; return false; }
      this.storage.setItem(this.key, JSON.stringify(this.state));
      this.storageReady = true;
      this.#persistent = true;
      return true;
    } catch {
      this.storageReady = false;
      return false;
    }
  }

  reset() {
    this.state = cleanState();
    this.#persistent = false;
    if (!this.storage) { this.storageReady = false; return false; }
    try {
      if (typeof this.storage.removeItem === 'function') {
        this.storage.removeItem(this.key);
        this.storageReady = true;
        this.#persistent = true;
        return true;
      }
      if (typeof this.storage.setItem === 'function') {
        this.storage.setItem(this.key, JSON.stringify(this.state));
        this.storageReady = true;
        this.#persistent = true;
        return true;
      }
    } catch {
      try {
        if (typeof this.storage.setItem === 'function') {
          this.storage.setItem(this.key, JSON.stringify(this.state));
          this.storageReady = true;
          this.#persistent = true;
          return true;
        }
      } catch { /* Keep the in-memory ledger clean and fail closed. */ }
    }
    this.storageReady = false;
    return false;
  }
}

export default ExpeditionLedger;
