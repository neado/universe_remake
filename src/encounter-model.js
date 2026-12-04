/**
 * EncounterModel(seed, specs) owns simulation health and cooldowns. Each target
 * has a stable id, arena (surface/orbit), x/y/z, radius, health and reward.
 * update(dtSeconds) advances cooldowns. fire({arena, origin, direction, range,
 * damage, blocked}) checks the nearest sphere along a finite ray. Successful
 * hit results include healthRemaining after damage. Optional
 * blocked({origin, direction, point, distance, arena, enemyId}) reports terrain
 * or mesh occlusion. Its result includes hit, miss, reason, enemyId, damage,
 * destroyed, reward, distance and remaining cooldown. Callers own rendering
 * and may move targets with setTargetPosition(arena, id, position).
 * replaceTargets(arena, specs) starts a new encounter only for that arena.
 * snapshot(arena) returns copies. hurt(amount) consumes shields before health.
 * createOrbitTargets(origin, count) supplies example targets for orbital play.
 */

const DEFAULTS = Object.freeze({
  surface: Object.freeze({ radius: 0.9, range: 75, cooldown: 0.20, damage: 34 }),
  orbit: Object.freeze({ radius: 4.5, range: 340, cooldown: 0.25, damage: 32 }),
});
const WORLD_LIMIT = 1e9;
const MAX_VALUE = 1e6;
const EPSILON = 1e-8;

function rulesFor(arena) {
  if (arena === 'surface' || arena === 'orbit') return DEFAULTS[arena];
  return null;
}

function bounded(value, fallback, min, max = MAX_VALUE) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function vector(value) {
  if (!value) return null;
  const { x, y, z } = value;
  if ([x, y, z].some(component => !Number.isFinite(component) || Math.abs(component) > WORLD_LIMIT)) return null;
  return { x, y, z };
}

function normalize(direction) {
  if (!direction) return null;
  const length = Math.hypot(direction.x, direction.y, direction.z);
  if (length < EPSILON) return null;
  return { x: direction.x / length, y: direction.y / length, z: direction.z / length };
}

function entryDistance(origin, direction, target, range) {
  const x = target.x - origin.x;
  const y = target.y - origin.y;
  const z = target.z - origin.z;
  const along = x * direction.x + y * direction.y + z * direction.z;
  const radiusSquared = target.radius ** 2;
  if (x * x + y * y + z * z <= radiusSquared) return 0;
  if (along <= 0 || along > range + target.radius) return null;
  const perpendicularSquared = (x - direction.x * along) ** 2
    + (y - direction.y * along) ** 2
    + (z - direction.z * along) ** 2;
  if (perpendicularSquared > radiusSquared) return null;
  const distance = Math.max(0, along - Math.sqrt(radiusSquared - perpendicularSquared));
  return distance <= range ? distance : null;
}

function makeTarget(spec, arena) {
  const rules = rulesFor(arena);
  const id = typeof spec?.id === 'string' ? spec.id.trim() : '';
  const position = vector(spec?.position ?? spec);
  if (!rules || !id || !position) return null;
  const health = bounded(spec.health, 100, 0);
  return {
    id, arena, ...position,
    radius: bounded(spec.radius, rules.radius, 0.01, 1000),
    health, maxHealth: bounded(spec.maxHealth, health, health),
    reward: bounded(spec.reward, 1, 0),
    active: spec.active !== false && health > 0,
  };
}

function createArena() {
  return { targets: new Map(), cooldown: 0, kills: 0, earned: 0 };
}

function miss(reason, cooldown = 0) {
  return { hit: false, miss: true, reason, enemyId: null, damage: 0, destroyed: false, reward: 0, distance: null, cooldown };
}

function seededRandom(seed) {
  let state = 0x811c9dc5;
  for (const character of String(seed)) state = Math.imul(state ^ character.codePointAt(0), 0x01000193);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class EncounterModel {
  #arenas = { surface: createArena(), orbit: createArena() };
  #player;
  #seed;

  constructor(seed = 'ATLAS-7', specs = []) {
    this.#seed = String(seed ?? 'ATLAS-7');
    this.resetPlayer();
    const targets = Array.isArray(specs) ? specs : [];
    for (const arena of ['surface', 'orbit']) {
      this.replaceTargets(arena, targets.filter(spec => (spec?.arena ?? 'surface') === arena));
    }
  }

  replaceTargets(arena, specs = []) {
    if (!rulesFor(arena)) return false;
    const state = createArena();
    for (const spec of Array.isArray(specs) ? specs : []) {
      const target = makeTarget(spec, arena);
      if (target && !state.targets.has(target.id)) state.targets.set(target.id, target);
    }
    this.#arenas[arena] = state;
    return true;
  }

  setTargetPosition(arena, id, position) {
    const next = vector(position);
    const target = rulesFor(arena) ? this.#arenas[arena].targets.get(id) : null;
    if (!next || !target) return false;
    target.x = next.x;
    target.y = next.y;
    target.z = next.z;
    return true;
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    for (const state of Object.values(this.#arenas)) {
      state.cooldown = Math.max(0, state.cooldown - dt);
    }
  }

  fire(input = {}) {
    const { arena = 'surface', origin, direction, damage, range, blocked } = input && typeof input === 'object' ? input : {};
    const rules = rulesFor(arena);
    const from = vector(origin);
    const heading = normalize(vector(direction));
    if (!rules || !from || !heading) return miss('invalid-ray');
    const maxRange = bounded(range, rules.range, 0, WORLD_LIMIT);
    const requestedDamage = bounded(damage, rules.damage, 0);
    if (maxRange <= 0 || requestedDamage <= 0) return miss('invalid-ray');
    const state = this.#arenas[arena];
    if (this.#player.health === 0) return miss('player-down', state.cooldown);
    if (state.cooldown > EPSILON) return miss('cooldown', state.cooldown);
    state.cooldown = rules.cooldown;

    let nearest = null;
    let distance = Infinity;
    for (const target of state.targets.values()) {
      if (!target.active) continue;
      const entry = entryDistance(from, heading, target, maxRange);
      if (entry !== null && entry < distance) {
        distance = entry;
        nearest = target;
      }
    }
    if (!nearest) return miss('empty', state.cooldown);

    if (typeof blocked === 'function') {
      const point = { x: from.x + heading.x * distance, y: from.y + heading.y * distance, z: from.z + heading.z * distance };
      try {
        if (blocked({ origin: { ...from }, direction: { ...heading }, point, distance, arena, enemyId: nearest.id })) {
          return miss('occluded', state.cooldown);
        }
      } catch {
        return miss('occlusion-error', state.cooldown);
      }
    }

    const appliedDamage = Math.min(nearest.health, requestedDamage);
    nearest.health -= appliedDamage;
    const destroyed = nearest.health === 0;
    const reward = destroyed ? nearest.reward : 0;
    if (destroyed) {
      nearest.active = false;
      state.kills += 1;
      state.earned += reward;
    }
    return {
      hit: true, miss: false, reason: 'hit', enemyId: nearest.id, damage: appliedDamage,
      destroyed, reward, distance, cooldown: state.cooldown, healthRemaining: nearest.health,
    };
  }

  resetPlayer({ health = 100, shield = 100 } = {}) {
    this.#player = { health: bounded(health, 100, 0), shield: bounded(shield, 100, 0) };
    return { ...this.#player };
  }

  hurt(amount) {
    const incoming = bounded(amount, 0, 0);
    const shieldDamage = Math.min(this.#player.shield, incoming);
    const healthDamage = Math.min(this.#player.health, incoming - shieldDamage);
    this.#player.shield -= shieldDamage;
    this.#player.health -= healthDamage;
    return { ...this.#player, shieldDamage, healthDamage, defeated: this.#player.health === 0 };
  }

  snapshot(arena = 'surface') {
    if (!rulesFor(arena)) return null;
    const state = this.#arenas[arena];
    return {
      arena, cooldown: state.cooldown, kills: state.kills, earned: state.earned,
      player: { ...this.#player },
      targets: Array.from(state.targets.values(), target => ({ ...target })),
    };
  }

  createOrbitTargets(origin = { x: 0, y: 0, z: 0 }, count = 3) {
    const base = vector(origin) ?? { x: 0, y: 0, z: 0 };
    const total = Math.floor(bounded(count, 3, 0, 8));
    const rng = seededRandom(this.#seed + ':orbit-targets');
    return Array.from({ length: total }, (_, index) => {
      const radius = 4.5 + rng() * 2;
      const x = index === 0 ? 0 : (index % 2 ? -1 : 1) * (14 + rng() * 24);
      const y = index === 0 ? 0 : (rng() - 0.5) * 23;
      const z = -52 - index * 24 - rng() * 12;
      return {
        id: 'orbit-contact-' + (index + 1), arena: 'orbit', x: base.x + x, y: base.y + y,
        z: base.z + z, radius, health: 64 + index * 16, reward: 25 + index * 5, active: true,
      };
    });
  }
}

