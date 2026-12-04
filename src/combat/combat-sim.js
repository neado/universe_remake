import {
  SURFACE_WEAPONS,
  ORBIT_WEAPONS,
  EVA_HARDWARE,
  ORION_HARDWARE,
  PLAYER_SURVIVAL,
  ENEMY_ARCHETYPES,
} from './combat-config.js';

const EPS = 1e-6;
const TAU = Math.PI * 2;
const clamp = (v, min, max) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min);
const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

function seededRng(seed) {
  let state = 0x811c9dc5;
  for (const ch of String(seed ?? 'ATLAS-7')) {
    state = Math.imul(state ^ ch.codePointAt(0), 0x01000193);
  }
  state = state >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function normalize(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (len < EPS) return { x: 0, y: 0, z: -1 };
  return { x: x / len, y: y / len, z: z / len };
}

/**
 * Shortest squared distance between segment [a, b] and point c.
 * Used for swept sphere-segment hit detection so fast projectiles never tunnel.
 */
export function segmentSphereDistanceSq(ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 1e-10) {
    const dx = cx - ax;
    const dy = cy - ay;
    const dz = cz - az;
    return dx * dx + dy * dy + dz * dz;
  }
  const t = clamp(((cx - ax) * abx + (cy - ay) * aby + (cz - az) * abz) / abLenSq, 0, 1);
  const px = ax + abx * t;
  const py = ay + aby * t;
  const pz = az + abz * t;
  const dx = cx - px;
  const dy = cy - py;
  const dz = cz - pz;
  return dx * dx + dy * dy + dz * dz;
}

function weakpointWorldPosition(enemy) {
  const arch = ENEMY_ARCHETYPES[enemy.archetype] ?? ENEMY_ARCHETYPES.wraith;
  const off = arch.weakpointOffset ?? { x: 0, y: 0, z: 0 };
  const sinY = Math.sin(enemy.yaw ?? 0);
  const cosY = Math.cos(enemy.yaw ?? 0);
  return {
    x: enemy.x + off.x * cosY + off.z * sinY,
    y: enemy.y + off.y,
    z: enemy.z - off.x * sinY + off.z * cosY,
    radius: arch.weakpointRadius ?? enemy.radius * 0.45,
  };
}

/**
 * Headless deterministic combat simulation for both Surface EVA Suit & Orbit EX-27 ORION.
 */
export class CombatSimulation {
  #seed;
  #terrainHeight;
  #rng;
  #nextId = 1;
  #events = [];

  constructor({ seed = 'ATLAS-7:mars', terrainHeight = () => 0, initialTheater = 'surface' } = {}) {
    this.#seed = String(seed ?? 'ATLAS-7:mars');
    this.#terrainHeight = typeof terrainHeight === 'function' ? terrainHeight : () => 0;
    this.#rng = seededRng(this.#seed);
    this.time = 0;
    this.theater = initialTheater === 'orbit' ? 'orbit' : 'surface';

    this.player = {
      x: 0,
      y: this.#terrainHeight(0, 0, this.#seed),
      z: 0,
      orbitY: 0,
      yaw: 0,
      pitch: 0,
      bank: 0,
      flightSpeed: 28,
      throttle: 22,
      boosting: false,
      jetpackHeight: 0,
      jetpackVel: 0,
      jetpacking: false,
      shield: PLAYER_SURVIVAL.maxShield,
      maxShield: PLAYER_SURVIVAL.maxShield,
      hull: PLAYER_SURVIVAL.maxHull,
      maxHull: PLAYER_SURVIVAL.maxHull,
      oxygen: PLAYER_SURVIVAL.maxOxygen,
      maxOxygen: PLAYER_SURVIVAL.maxOxygen,
      timeSinceHit: 99,
      rebootTimer: 0,
      iframeTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: -1,
      anchored: false,
      rollTimer: 0,
      rollCooldown: 0,
      airCartridges: EVA_HARDWARE.airCartridges.maxCharges,
      cartridgeCooldown: 0,
      surgeTimer: 0,
      scannerTimer: 0,
      scannerCooldown: 0,
      empCooldown: 0,
      turretCooldown: 0,
      casCooldown: 0,
    };

    this.surfaceWeaponState = {
      activeId: 'pulse-carbine',
      cooldown: 0,
      reloading: 0,
      reloadDuration: SURFACE_WEAPONS['pulse-carbine'].reloadDuration,
      recoil: 0,
      aiming: false,
      mag: {
        'pulse-carbine': SURFACE_WEAPONS['pulse-carbine'].magSize,
        'arc-sidearm': SURFACE_WEAPONS['arc-sidearm'].magSize,
      },
      reserve: {
        'pulse-carbine': SURFACE_WEAPONS['pulse-carbine'].startReserve,
        'arc-sidearm': SURFACE_WEAPONS['arc-sidearm'].startReserve,
      },
    };

    this.orbitWeaponState = {
      activeId: 'ion-cannons',
      cooldown: 0,
      heat: 0,
      overheated: false,
      overheatTimer: 0,
      purgeLockTimer: 0,
      purgeCooldown: 0,
      timeSinceShot: 99,
      recoil: 0,
      sensorHolding: false,
      sensorCooldown: 0,
      sensorProgress: new Map(), // enemyId -> 0..1
      lockedIds: [],
    };

    this.waves = { surface: 1, orbit: 1 };
    this.kills = 0;
    this.dodges = 0;
    this.score = 0;
    this.waveClearBanner = { surface: false, orbit: false };

    this.enemies = [];
    this.projectiles = [];
    this.turrets = [];
    this.casFlyby = null;

    this.#spawnWaveForTheater(this.theater, 1);
  }

  #uid(prefix) {
    return `${prefix}-${this.#nextId++}`;
  }

  #emit(type, payload = {}) {
    this.#events.push({ type, time: this.time, ...payload });
  }

  #terrainY(x, z) {
    return finite(this.#terrainHeight(x, z, this.#seed), 0);
  }

  #activeWeaponSpec() {
    if (this.theater === 'orbit') {
      return ORBIT_WEAPONS[this.orbitWeaponState.activeId] ?? ORBIT_WEAPONS['ion-cannons'];
    }
    return SURFACE_WEAPONS[this.surfaceWeaponState.activeId] ?? SURFACE_WEAPONS['pulse-carbine'];
  }

  #surfaceEnemies() {
    return this.enemies.filter((e) => e.theater === 'surface' && e.active);
  }

  #orbitEnemies() {
    return this.enemies.filter((e) => e.theater === 'orbit' && e.active);
  }

  #activeEnemies() {
    return this.theater === 'orbit' ? this.#orbitEnemies() : this.#surfaceEnemies();
  }

  #spawnEnemy(archetypeId, pos, wave) {
    const arch = ENEMY_ARCHETYPES[archetypeId];
    if (!arch) return null;
    const scale = 1 + Math.max(0, wave - 1) * 0.18;
    const hullMax = Math.round(arch.hull * scale);
    const shieldMax = Math.round(arch.shield * scale);
    const y = arch.theater === 'surface'
      ? this.#terrainY(pos.x, pos.z) + arch.hoverOffset
      : finite(pos.y, 0);
    const enemy = {
      id: this.#uid(arch.id),
      archetype: arch.id,
      label: arch.label,
      kind: arch.kind,
      theater: arch.theater,
      isBoss: Boolean(arch.isBoss),
      x: pos.x,
      y,
      z: pos.z,
      homeX: pos.x,
      homeZ: pos.z,
      yaw: 0,
      radius: arch.radius,
      hull: hullMax,
      maxHull: hullMax,
      shield: shieldMax,
      maxShield: shieldMax,
      active: true,
      state: 'engage',
      stateTimer: 0.7 + this.#rng() * 0.9,
      telegraphTimer: 0,
      telegraphTotal: arch.telegraphTime,
      telegraphAim: { x: 0, y: 0, z: 0 },
      burstLeft: 0,
      burstTimer: 0,
      attackIndex: 0,
      hitFlash: 0,
      scanned: false,
      strafeDir: this.#rng() < 0.5 ? -1 : 1,
      score: arch.score,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  #spawnWaveForTheater(theater, wave) {
    this.enemies = this.enemies.filter((e) => e.theater !== theater);
    this.waveClearBanner[theater] = false;
    if (theater === 'surface') {
      const baseSquad = [
        { type: 'wraith', x: -16, z: -32 },
        { type: 'aegis', x: 16, z: -30 },
        { type: 'goliath', x: 0, z: -38 },
      ];
      const extraCount = Math.min(4, Math.max(0, wave - 1));
      for (let i = 0; i < extraCount; i += 1) {
        const ang = -Math.PI * 0.75 + (i / Math.max(1, extraCount - 1 || 1)) * Math.PI * 0.5;
        const dist = 36 + (i % 2) * 8;
        baseSquad.push({
          type: i % 3 === 2 ? 'goliath' : i % 2 === 0 ? 'wraith' : 'aegis',
          x: Math.sin(ang) * dist,
          z: -Math.abs(Math.cos(ang)) * dist - 14,
        });
      }
      for (const spec of baseSquad) {
        this.#spawnEnemy(spec.type, { x: spec.x, z: spec.z }, wave);
      }
    } else {
      const px = this.player.x;
      const py = this.player.orbitY;
      const pz = this.player.z;
      const fwdX = -Math.sin(this.player.yaw);
      const fwdZ = -Math.cos(this.player.yaw);
      const rightX = Math.cos(this.player.yaw);
      const rightZ = -Math.sin(this.player.yaw);

      const placeOrbit = (lat, up, fwd) => ({
        x: px + fwdX * fwd + rightX * lat,
        y: py + up,
        z: pz + fwdZ * fwd + rightZ * lat,
      });

      this.#spawnEnemy('orbit-wraith', placeOrbit(-24, 6, 84), wave);
      this.#spawnEnemy('orbit-wraith', placeOrbit(26, -4, 96), wave);
      this.#spawnEnemy('orbit-gunship', placeOrbit(0, 8, 128), wave);
      if (wave >= 2) {
        this.#spawnEnemy('orbit-corvette', placeOrbit(6, 12, 165), wave);
      }
      if (wave >= 3) {
        this.#spawnEnemy('orbit-gunship', placeOrbit(-34, -8, 145), wave);
      }
    }
  }

  setTheater(theater) {
    const next = theater === 'orbit' ? 'orbit' : 'surface';
    if (this.theater === next) return;
    this.theater = next;
    this.projectiles = [];
    this.casFlyby = null;
    this.player.dashTimer = 0;
    this.player.rollTimer = 0;
    this.player.anchored = false;
    this.surfaceWeaponState.aiming = false;
    this.orbitWeaponState.sensorHolding = false;
    this.orbitWeaponState.sensorProgress.clear();
    this.orbitWeaponState.lockedIds = [];
    if (next === 'orbit') {
      this.player.orbitY = 0;
      this.player.y = 0;
      this.player.flightSpeed = Math.max(24, this.player.flightSpeed);
      if (this.#orbitEnemies().length === 0) {
        this.#spawnWaveForTheater('orbit', this.waves.orbit);
      }
    } else {
      this.player.y = this.#terrainY(this.player.x, this.player.z);
      if (this.#surfaceEnemies().length === 0) {
        this.#spawnWaveForTheater('surface', this.waves.surface);
      }
    }
    this.#emit('theater-changed', { theater: this.theater });
  }

  switchWeapon(targetId = null) {
    if (this.theater === 'orbit') {
      const next = targetId && ORBIT_WEAPONS[targetId]
        ? targetId
        : (this.orbitWeaponState.activeId === 'ion-cannons' ? 'ion-lance' : 'ion-cannons');
      if (next !== this.orbitWeaponState.activeId) {
        this.orbitWeaponState.activeId = next;
        this.orbitWeaponState.cooldown = Math.min(this.orbitWeaponState.cooldown, 0.12);
        this.#emit('weapon-switched', { theater: 'orbit', weaponId: next });
      }
      return this.orbitWeaponState.activeId;
    }
    const next = targetId && SURFACE_WEAPONS[targetId]
      ? targetId
      : (this.surfaceWeaponState.activeId === 'pulse-carbine' ? 'arc-sidearm' : 'pulse-carbine');
    if (next !== this.surfaceWeaponState.activeId) {
      this.surfaceWeaponState.activeId = next;
      this.surfaceWeaponState.reloading = 0;
      this.surfaceWeaponState.reloadDuration = SURFACE_WEAPONS[next].reloadDuration;
      this.surfaceWeaponState.cooldown = Math.min(this.surfaceWeaponState.cooldown, 0.10);
      this.#emit('weapon-switched', { theater: 'surface', weaponId: next });
    }
    return this.surfaceWeaponState.activeId;
  }

  reload() {
    if (this.theater === 'orbit') return this.triggerRadiatorPurge();
    const ws = this.surfaceWeaponState;
    const spec = SURFACE_WEAPONS[ws.activeId];
    if (ws.reloading > 0) return false;
    const mag = ws.mag[ws.activeId];
    const reserve = ws.reserve[ws.activeId];
    if (mag >= spec.magSize || reserve <= 0) return false;
    const speedMult = this.player.surgeTimer > 0 ? EVA_HARDWARE.airCartridges.surgeReloadMult : 1;
    ws.reloadDuration = spec.reloadDuration / speedMult;
    ws.reloading = ws.reloadDuration;
    this.#emit('reload-start', { weaponId: ws.activeId, duration: ws.reloadDuration });
    return true;
  }

  triggerRadiatorPurge() {
    if (this.theater !== 'orbit') return false;
    const os = this.orbitWeaponState;
    const spec = ORION_HARDWARE.radiators;
    if (os.purgeCooldown > 0 || os.heat <= 5) return false;
    os.heat = Math.max(0, os.heat - spec.purgeAmount);
    os.overheated = false;
    os.overheatTimer = 0;
    os.purgeLockTimer = spec.purgeLockDuration;
    os.purgeCooldown = spec.purgeCooldown;
    this.#emit('radiator-purge', { heat: os.heat });
    return true;
  }

  triggerScanner() {
    if (this.theater !== 'surface') return false;
    if (this.player.scannerCooldown > 0) return false;
    const spec = EVA_HARDWARE.scanner;
    this.player.scannerCooldown = spec.cooldown;
    this.player.scannerTimer = spec.duration;
    let marked = 0;
    for (const enemy of this.#surfaceEnemies()) {
      if (Math.hypot(enemy.x - this.player.x, enemy.z - this.player.z) <= spec.radius) {
        enemy.scanned = true;
        marked += 1;
      }
    }
    this.#emit('scanner-ping', { marked, x: this.player.x, y: this.player.y + 1.1, z: this.player.z });
    return true;
  }

  useAirCartridge() {
    if (this.theater !== 'surface') return false;
    const spec = EVA_HARDWARE.airCartridges;
    if (this.player.airCartridges <= 0 || this.player.cartridgeCooldown > 0) return false;
    this.player.airCartridges -= 1;
    this.player.cartridgeCooldown = spec.cooldown;
    this.player.shield = Math.min(this.player.maxShield, this.player.shield + spec.shieldRestore);
    this.player.oxygen = Math.min(this.player.maxOxygen, this.player.oxygen + spec.oxygenRestore);
    this.player.rebootTimer = 0;
    this.player.surgeTimer = spec.surgeDuration;
    this.#emit('cartridge-used', { remaining: this.player.airCartridges, shield: this.player.shield });
    return true;
  }

  setAnchored(active) {
    this.player.anchored = this.theater === 'surface' && Boolean(active) && this.player.dashTimer <= 0;
  }

  triggerDash(dirX = 0, dirZ = 0) {
    if (this.theater === 'orbit') return this.triggerBarrelRoll();
    const spec = EVA_HARDWARE.magneticSoles;
    if (this.player.dashCooldown > 0 || this.player.dashTimer > 0) return false;
    if (this.player.oxygen < spec.dashOxygenCost) return false;
    const dirLen = Math.hypot(dirX, dirZ);
    const fx = -Math.sin(this.player.yaw);
    const fz = -Math.cos(this.player.yaw);
    const nx = dirLen > 0.05 ? dirX / dirLen : fx;
    const nz = dirLen > 0.05 ? dirZ / dirLen : fz;
    this.player.oxygen = Math.max(0, this.player.oxygen - spec.dashOxygenCost);
    this.player.dashDirX = nx;
    this.player.dashDirZ = nz;
    this.player.dashTimer = spec.dashDuration;
    this.player.iframeTimer = Math.max(this.player.iframeTimer, spec.iframeDuration);
    this.player.dashCooldown = spec.dashCooldown;
    this.player.anchored = false;
    this.#emit('magnetic-dash', { x: this.player.x, y: this.player.y, z: this.player.z });
    return true;
  }

  triggerBarrelRoll() {
    if (this.theater !== 'orbit') return false;
    const spec = ORION_HARDWARE.barrelRoll;
    if (this.player.rollCooldown > 0 || this.player.rollTimer > 0) return false;
    this.player.rollTimer = spec.duration;
    this.player.iframeTimer = Math.max(this.player.iframeTimer, spec.iframeDuration);
    this.player.rollCooldown = spec.cooldown;
    // Breaking lock on incoming homing torpedoes
    let broken = 0;
    for (const proj of this.projectiles) {
      if (proj.owner === 'enemy' && proj.targetId === 'player') {
        proj.targetId = null;
        proj.turnRate = 0;
        broken += 1;
      }
    }
    this.#emit('barrel-roll', { brokenLocks: broken });
    return true;
  }

  triggerEmp() {
    if (this.theater !== 'surface') return false;
    const spec = EVA_HARDWARE.emp;
    if (this.player.empCooldown > 0) return false;
    this.player.empCooldown = spec.cooldown;
    this.player.shield = Math.min(this.player.maxShield, this.player.shield + 16);

    let hitEnemies = 0;
    for (const enemy of this.#surfaceEnemies()) {
      const dist = Math.hypot(enemy.x - this.player.x, enemy.z - this.player.z);
      if (dist <= spec.radius) {
        hitEnemies += 1;
        enemy.state = 'stunned';
        enemy.stateTimer = spec.stunDuration;
        enemy.telegraphTimer = 0;
        enemy.burstLeft = 0;
        this.#damageEnemy(enemy, spec.damage, { shieldMult: spec.shieldDamage / spec.damage, source: 'emp' });
        if (dist > 0.25) {
          const push = 4.5;
          enemy.x = clamp(enemy.x + ((enemy.x - this.player.x) / dist) * push, -140, 140);
          enemy.z = clamp(enemy.z + ((enemy.z - this.player.z) / dist) * push, -140, 140);
        }
      }
    }

    let intercepted = 0;
    this.projectiles = this.projectiles.filter((proj) => {
      if (proj.owner !== 'enemy' || proj.theater !== 'surface') return true;
      const dist = Math.hypot(proj.x - this.player.x, proj.y - (this.player.y + 1.1), proj.z - this.player.z);
      if (dist <= spec.radius) {
        intercepted += 1;
        this.score += 15;
        this.#emit('projectile-intercepted', { x: proj.x, y: proj.y, z: proj.z, kind: proj.kind });
        return false;
      }
      return true;
    });

    this.#emit('emp-blast', {
      x: this.player.x,
      y: this.player.y + 1.0,
      z: this.player.z,
      radius: spec.radius,
      hitEnemies,
      intercepted,
    });
    return true;
  }

  deployTurret() {
    if (this.theater !== 'surface') return false;
    const spec = EVA_HARDWARE.turret;
    if (this.player.turretCooldown > 0) return false;
    this.player.turretCooldown = spec.cooldown;
    if (this.turrets.length >= spec.maxActive) {
      this.turrets.shift();
    }
    const fx = -Math.sin(this.player.yaw);
    const fz = -Math.cos(this.player.yaw);
    const rx = Math.cos(this.player.yaw);
    const rz = -Math.sin(this.player.yaw);
    const x = clamp(this.player.x + fx * 2.5 + rx * 2.2, -135, 135);
    const z = clamp(this.player.z + fz * 2.5 + rz * 2.2, -135, 135);
    const y = this.#terrainY(x, z);
    const turret = {
      id: this.#uid('turret'),
      x,
      y,
      z,
      yaw: this.player.yaw,
      cooldown: 0.35,
    };
    this.turrets.push(turret);
    this.#emit('turret-deployed', { id: turret.id, x, y, z, count: this.turrets.length });
    return true;
  }

  triggerCasFlyby(targetPoint = null) {
    if (this.theater !== 'surface') return false;
    const spec = EVA_HARDWARE.casFlyby;
    if (this.player.casCooldown > 0 || this.casFlyby) return false;
    this.player.casCooldown = spec.cooldown;

    const fx = -Math.sin(this.player.yaw);
    const fz = -Math.cos(this.player.yaw);
    const anchor = targetPoint && Number.isFinite(targetPoint.x) && Number.isFinite(targetPoint.z)
      ? { x: clamp(targetPoint.x, -120, 120), z: clamp(targetPoint.z, -120, 120) }
      : { x: clamp(this.player.x + fx * 24, -120, 120), z: clamp(this.player.z + fz * 24, -120, 120) };

    const dirX = fx;
    const dirZ = fz;
    const startX = anchor.x - dirX * spec.corridorHalfLen;
    const startZ = anchor.z - dirZ * spec.corridorHalfLen;
    const endX = anchor.x + dirX * spec.corridorHalfLen;
    const endZ = anchor.z + dirZ * spec.corridorHalfLen;
    const flyY = this.#terrainY(anchor.x, anchor.z) + spec.altitude;

    this.casFlyby = {
      id: this.#uid('cas'),
      age: 0,
      duration: spec.duration,
      startX,
      startZ,
      endX,
      endZ,
      targetX: anchor.x,
      targetZ: anchor.z,
      x: startX,
      y: flyY,
      z: startZ,
      yaw: Math.atan2(-dirX, -dirZ),
      dirX,
      dirZ,
      salvosFired: 0,
      lanceFired: false,
    };
    this.#emit('cas-flyby-start', { targetX: anchor.x, targetZ: anchor.z });
    return true;
  }

  updateSensorLock(dt, holdingLock, aimOrigin, aimDir) {
    if (this.theater !== 'orbit') return [];
    const os = this.orbitWeaponState;
    const spec = ORION_HARDWARE.sensorDish;
    os.sensorHolding = Boolean(holdingLock) && os.sensorCooldown <= 0;
    if (!os.sensorHolding) return os.lockedIds;

    const origin = aimOrigin ?? { x: this.player.x, y: this.player.orbitY + 1.0, z: this.player.z };
    const dir = aimDir
      ? normalize(aimDir.x, aimDir.y, aimDir.z)
      : {
          x: -Math.sin(this.player.yaw) * Math.cos(this.player.pitch),
          y: Math.sin(this.player.pitch),
          z: -Math.cos(this.player.yaw) * Math.cos(this.player.pitch),
        };

    const lockedSet = new Set(os.lockedIds);
    for (const enemy of this.#orbitEnemies()) {
      const dx = enemy.x - origin.x;
      const dy = enemy.y - origin.y;
      const dz = enemy.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > spec.range || dist < EPS) continue;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / dist;
      if (dot >= spec.coneDot) {
        const prev = os.sensorProgress.get(enemy.id) ?? 0;
        const next = clamp(prev + dt / spec.lockTime, 0, 1);
        os.sensorProgress.set(enemy.id, next);
        if (next >= 1 && !lockedSet.has(enemy.id) && os.lockedIds.length < spec.maxLocks) {
          os.lockedIds.push(enemy.id);
          lockedSet.add(enemy.id);
          this.#emit('sensor-locked', { enemyId: enemy.id });
        }
      }
    }
    return os.lockedIds;
  }

  fireMissiles() {
    if (this.theater !== 'orbit') return 0;
    const os = this.orbitWeaponState;
    const spec = ORION_HARDWARE.sensorDish;
    if (os.sensorCooldown > 0 || os.lockedIds.length === 0) {
      os.sensorProgress.clear();
      os.lockedIds = [];
      return 0;
    }
    const launchedIds = os.lockedIds.filter((id) => this.#orbitEnemies().some((e) => e.id === id));
    if (launchedIds.length === 0) {
      os.sensorProgress.clear();
      os.lockedIds = [];
      return 0;
    }
    os.sensorCooldown = spec.cooldown;
    const fwdX = -Math.sin(this.player.yaw) * Math.cos(this.player.pitch);
    const fwdY = Math.sin(this.player.pitch);
    const fwdZ = -Math.cos(this.player.yaw) * Math.cos(this.player.pitch);
    const rightX = Math.cos(this.player.yaw);
    const rightZ = -Math.sin(this.player.yaw);

    launchedIds.forEach((enemyId, index) => {
      const side = (index % 2 === 0 ? -1 : 1) * (1.2 + index * 0.4);
      const sx = this.player.x + rightX * side;
      const sy = this.player.orbitY + 0.5;
      const sz = this.player.z + rightZ * side;
      this.projectiles.push({
        id: this.#uid('msl'),
        owner: 'player',
        kind: 'homing-missile',
        theater: 'orbit',
        x: sx,
        y: sy,
        z: sz,
        prevX: sx,
        prevY: sy,
        prevZ: sz,
        vx: fwdX * spec.missileSpeed,
        vy: fwdY * spec.missileSpeed,
        vz: fwdZ * spec.missileSpeed,
        speed: spec.missileSpeed,
        radius: spec.missileRadius,
        damage: spec.missileDamage,
        shieldMult: 1.25,
        weakpointMult: 1.3,
        splashRadius: 0,
        gravity: 0,
        targetId: enemyId,
        turnRate: spec.missileTurnRate,
        color: '#ff9d42',
        age: 0,
        maxAge: 4.5,
        dodged: false,
      });
    });

    os.sensorProgress.clear();
    os.lockedIds = [];
    this.#emit('missiles-launched', { count: launchedIds.length, targetIds: launchedIds });
    return launchedIds.length;
  }

  fire(aimRay = null) {
    if (this.player.rebootTimer > 0) return { fired: false, reason: 'rebooting' };
    if (this.theater === 'orbit') {
      const os = this.orbitWeaponState;
      const spec = ORBIT_WEAPONS[os.activeId];
      if (os.overheated || os.purgeLockTimer > 0) return { fired: false, reason: os.overheated ? 'overheated' : 'purging' };
      if (os.cooldown > EPS) return { fired: false, reason: 'cooldown' };
      os.cooldown = spec.fireCooldown;
      os.timeSinceShot = 0;
      os.recoil = 1.0;
      os.heat = clamp(os.heat + spec.heatPerShot, 0, ORION_HARDWARE.radiators.maxHeat);
      if (os.heat >= ORION_HARDWARE.radiators.maxHeat - EPS) {
        os.overheated = true;
        os.overheatTimer = ORION_HARDWARE.radiators.overheatLockDuration;
        this.#emit('radiator-overheat', { heat: os.heat });
      }

      const dir = aimRay?.direction
        ? normalize(aimRay.direction.x, aimRay.direction.y, aimRay.direction.z)
        : {
            x: -Math.sin(this.player.yaw) * Math.cos(this.player.pitch),
            y: Math.sin(this.player.pitch),
            z: -Math.cos(this.player.yaw) * Math.cos(this.player.pitch),
          };
      const baseOrigin = aimRay?.origin
        ? { x: aimRay.origin.x, y: aimRay.origin.y, z: aimRay.origin.z }
        : { x: this.player.x, y: this.player.orbitY + 0.5, z: this.player.z };

      const rightX = Math.cos(this.player.yaw);
      const rightZ = -Math.sin(this.player.yaw);
      const offsets = spec.twinBarrels ? [-1.35, 1.35] : [0];
      const spawnedIds = [];
      for (const lat of offsets) {
        const ox = baseOrigin.x + rightX * lat;
        const oy = baseOrigin.y - 0.1;
        const oz = baseOrigin.z + rightZ * lat;
        const id = this.#uid('bolt');
        spawnedIds.push(id);
        this.projectiles.push({
          id,
          owner: 'player',
          kind: spec.id,
          theater: 'orbit',
          x: ox,
          y: oy,
          z: oz,
          prevX: ox,
          prevY: oy,
          prevZ: oz,
          vx: dir.x * spec.projectileSpeed,
          vy: dir.y * spec.projectileSpeed,
          vz: dir.z * spec.projectileSpeed,
          speed: spec.projectileSpeed,
          radius: spec.projectileRadius,
          damage: spec.damage / offsets.length,
          shieldMult: spec.shieldMult,
          weakpointMult: spec.weakpointMult,
          splashRadius: 0,
          gravity: 0,
          targetId: null,
          turnRate: 0,
          color: spec.color,
          age: 0,
          maxAge: spec.range / spec.projectileSpeed,
          dodged: false,
        });
      }
      this.#emit('player-fire', { theater: 'orbit', weaponId: spec.id, heat: os.heat });
      return { fired: true, weaponId: spec.id, projectileIds: spawnedIds };
    }

    // Surface theater
    const ws = this.surfaceWeaponState;
    const spec = SURFACE_WEAPONS[ws.activeId];
    if (ws.reloading > 0) return { fired: false, reason: 'reloading' };
    if (ws.cooldown > EPS) return { fired: false, reason: 'cooldown' };
    if (ws.mag[ws.activeId] <= 0) return { fired: false, reason: 'empty' };

    ws.mag[ws.activeId] -= 1;
    ws.cooldown = spec.fireCooldown;
    const recoilScale = this.player.anchored ? EVA_HARDWARE.magneticSoles.anchorRecoilMult : 1;
    ws.recoil = clamp(ws.recoil + spec.recoil * recoilScale, 0, 1.2);

    const origin = aimRay?.origin
      ? { x: aimRay.origin.x, y: aimRay.origin.y, z: aimRay.origin.z }
      : { x: this.player.x, y: this.player.y + 1.45, z: this.player.z };
    const baseDir = aimRay?.direction
      ? normalize(aimRay.direction.x, aimRay.direction.y, aimRay.direction.z)
      : {
          x: -Math.sin(this.player.yaw) * Math.cos(this.player.pitch),
          y: Math.sin(this.player.pitch),
          z: -Math.cos(this.player.yaw) * Math.cos(this.player.pitch),
        };

    const spreadBase = ws.aiming ? spec.spreadAds : spec.spreadHip;
    const spread = spreadBase * (this.player.anchored ? EVA_HARDWARE.magneticSoles.anchorSpreadMult : 1);
    const dir = normalize(
      baseDir.x + (this.#rng() - 0.5) * 2 * spread,
      baseDir.y + (this.#rng() - 0.5) * 2 * spread,
      baseDir.z + (this.#rng() - 0.5) * 2 * spread,
    );

    const id = this.#uid('bolt');
    this.projectiles.push({
      id,
      owner: 'player',
      kind: spec.id,
      theater: 'surface',
      x: origin.x,
      y: origin.y,
      z: origin.z,
      prevX: origin.x,
      prevY: origin.y,
      prevZ: origin.z,
      vx: dir.x * spec.projectileSpeed,
      vy: dir.y * spec.projectileSpeed,
      vz: dir.z * spec.projectileSpeed,
      speed: spec.projectileSpeed,
      radius: spec.projectileRadius,
      damage: spec.damage,
      shieldMult: spec.shieldMult,
      weakpointMult: spec.weakpointMult,
      splashRadius: 0,
      gravity: 0,
      targetId: null,
      turnRate: 0,
      color: spec.color,
      age: 0,
      maxAge: spec.range / spec.projectileSpeed,
      dodged: false,
    });
    this.#emit('player-fire', { theater: 'surface', weaponId: spec.id, spread });
    return { fired: true, weaponId: spec.id, spread, recoil: ws.recoil, projectileIds: [id] };
  }

  spawnNextWave() {
    const theater = this.theater;
    this.waves[theater] += 1;
    if (theater === 'surface') {
      this.player.airCartridges = EVA_HARDWARE.airCartridges.maxCharges;
    }
    this.#spawnWaveForTheater(theater, this.waves[theater]);
    this.#emit('wave-spawned', { theater, wave: this.waves[theater] });
    return this.waves[theater];
  }

  #damagePlayer(amount, sourceKind = 'plasma') {
    if (this.player.iframeTimer > 0 || this.player.rebootTimer > 0) return false;
    const incoming = Math.max(0, finite(amount, 0));
    if (incoming <= 0) return false;
    const shieldHit = Math.min(this.player.shield, incoming);
    const hullHit = Math.min(this.player.hull, incoming - shieldHit);
    this.player.shield -= shieldHit;
    this.player.hull -= hullHit;
    this.player.timeSinceHit = 0;
    this.#emit('player-hit', {
      shieldDamage: shieldHit,
      hullDamage: hullHit,
      shield: this.player.shield,
      hull: this.player.hull,
      sourceKind,
    });
    if (this.player.hull <= 0) {
      this.player.rebootTimer = PLAYER_SURVIVAL.rebootDuration;
      this.#emit('player-overload', {});
    }
    return true;
  }

  #damageEnemy(enemy, baseDamage, { shieldMult = 1, weakpoint = false, weakpointMult = 1, source = 'weapon' } = {}) {
    if (!enemy || !enemy.active) return null;
    let dmg = Math.max(1, baseDamage);
    let crit = false;
    if (weakpoint) {
      let wpMult = weakpointMult;
      if (this.theater === 'surface') {
        if (this.player.scannerTimer > 0 || enemy.scanned) wpMult *= EVA_HARDWARE.scanner.weakpointBonusMult;
        if (this.player.anchored) wpMult *= (1 + EVA_HARDWARE.magneticSoles.anchorWeakpointBonus);
      }
      dmg *= wpMult;
      crit = true;
    }

    let shieldBroken = false;
    let shieldDmg = 0;
    let hullDmg = 0;

    if (enemy.shield > 0) {
      const effectiveShieldDamage = dmg * shieldMult;
      shieldDmg = Math.min(enemy.shield, effectiveShieldDamage);
      enemy.shield -= shieldDmg;
      if (enemy.shield <= 0) {
        enemy.shield = 0;
        shieldBroken = true;
      }
      const leftoverRatio = Math.max(0, 1 - shieldDmg / Math.max(EPS, effectiveShieldDamage));
      hullDmg = Math.min(enemy.hull, dmg * leftoverRatio);
      enemy.hull -= hullDmg;
    } else {
      hullDmg = Math.min(enemy.hull, dmg);
      enemy.hull -= hullDmg;
    }

    enemy.hitFlash = 0.22;
    const destroyed = enemy.hull <= 0;
    if (destroyed) {
      enemy.hull = 0;
      enemy.active = false;
      this.kills += 1;
      this.score += enemy.score;
      this.#emit('enemy-destroyed', {
        enemyId: enemy.id,
        label: enemy.label,
        x: enemy.x,
        y: enemy.y,
        z: enemy.z,
        score: enemy.score,
      });
      if (this.#activeEnemies().length === 0) {
        this.waveClearBanner[this.theater] = true;
        if (this.theater === 'surface') {
          this.player.airCartridges = Math.min(
            EVA_HARDWARE.airCartridges.maxCharges,
            this.player.airCartridges + 1,
          );
          for (const id of ['pulse-carbine', 'arc-sidearm']) {
            this.surfaceWeaponState.reserve[id] += SURFACE_WEAPONS[id].magSize;
          }
        }
        this.#emit('wave-cleared', { theater: this.theater, wave: this.waves[this.theater] });
      }
    } else {
      this.#emit('enemy-hit', {
        enemyId: enemy.id,
        x: enemy.x,
        y: enemy.y,
        z: enemy.z,
        totalDamage: Math.round(shieldDmg + hullDmg),
        shieldBroken,
        crit,
        weakpoint,
        source,
      });
    }
    return {
      damage: Math.round(shieldDmg + hullDmg),
      shieldBroken,
      crit,
      weakpoint,
      destroyed,
    };
  }

  #spawnEnemyVolley(enemy) {
    const arch = ENEMY_ARCHETYPES[enemy.archetype];
    if (!arch) return;
    const px = this.player.x;
    const py = this.theater === 'orbit' ? this.player.orbitY : this.player.y + 1.15;
    const pz = this.player.z;

    if (enemy.archetype === 'wraith') {
      enemy.burstLeft = arch.burstCount;
      enemy.burstTimer = 0;
      this.#fireSingleEnemyBolt(enemy, arch.projectileSpeed, arch.projectileDamage, '#ff5444', 0.26);
      enemy.burstLeft -= 1;
      enemy.burstTimer = arch.burstInterval;
    } else if (enemy.archetype === 'aegis') {
      const dir = normalize(px - enemy.x, py - enemy.y, pz - enemy.z);
      this.projectiles.push({
        id: this.#uid('orb'),
        owner: 'enemy',
        kind: 'disruptor-orb',
        theater: 'surface',
        x: enemy.x,
        y: enemy.y,
        z: enemy.z,
        prevX: enemy.x,
        prevY: enemy.y,
        prevZ: enemy.z,
        vx: dir.x * arch.projectileSpeed,
        vy: dir.y * arch.projectileSpeed,
        vz: dir.z * arch.projectileSpeed,
        speed: arch.projectileSpeed,
        radius: 0.55,
        hull: arch.orbHull,
        damage: arch.projectileDamage,
        shieldMult: 1.5,
        splashRadius: 0,
        gravity: 0,
        targetId: 'player',
        turnRate: arch.orbTurnRate,
        color: '#ff9638',
        age: 0,
        maxAge: 4.2,
        dodged: false,
      });
    } else if (enemy.archetype === 'goliath') {
      enemy.attackIndex += 1;
      if (enemy.attackIndex % 2 === 1) {
        // Twin heavy plasma bolts
        const rightX = Math.cos(enemy.yaw);
        const rightZ = -Math.sin(enemy.yaw);
        for (const side of [-0.75, 0.75]) {
          const sx = enemy.x + rightX * side;
          const sy = enemy.y + 0.25;
          const sz = enemy.z + rightZ * side;
          const dir = normalize(px - sx, py - sy, pz - sz);
          this.projectiles.push({
            id: this.#uid('ep'),
            owner: 'enemy',
            kind: 'heavy-plasma',
            theater: 'surface',
            x: sx,
            y: sy,
            z: sz,
            prevX: sx,
            prevY: sy,
            prevZ: sz,
            vx: dir.x * arch.projectileSpeed,
            vy: dir.y * arch.projectileSpeed,
            vz: dir.z * arch.projectileSpeed,
            speed: arch.projectileSpeed,
            radius: 0.34,
            damage: arch.projectileDamage,
            splashRadius: 0,
            gravity: 0,
            targetId: null,
            turnRate: 0,
            color: '#ff4238',
            age: 0,
            maxAge: 3.4,
            dodged: false,
          });
        }
      } else {
        // Lobbed twin mortar shells with explicit ground warning ring
        const tFlight = arch.mortarFlightTime;
        const g = 18.0;
        for (let m = 0; m < 2; m += 1) {
          const offsetAngle = (m === 0 ? -0.45 : 0.45) + (this.#rng() - 0.5) * 0.3;
          const dist = m === 0 ? 1.2 : 4.2;
          const tx = clamp(px + Math.cos(offsetAngle) * dist, -135, 135);
          const tz = clamp(pz + Math.sin(offsetAngle) * dist, -135, 135);
          const ty = this.#terrainY(tx, tz);
          const sy = enemy.y + 0.9;
          const vx = (tx - enemy.x) / tFlight;
          const vz = (tz - enemy.z) / tFlight;
          const vy = (ty - sy + 0.5 * g * tFlight * tFlight) / tFlight;
          this.projectiles.push({
            id: this.#uid('mortar'),
            owner: 'enemy',
            kind: 'mortar',
            theater: 'surface',
            x: enemy.x,
            y: sy,
            z: enemy.z,
            prevX: enemy.x,
            prevY: sy,
            prevZ: enemy.z,
            vx,
            vy,
            vz,
            speed: Math.hypot(vx, vy, vz),
            radius: 0.44,
            damage: arch.mortarDamage,
            splashRadius: arch.mortarSplashRadius,
            gravity: g,
            targetId: null,
            turnRate: 0,
            color: '#ff6c30',
            age: 0,
            maxAge: tFlight + 0.35,
            impactX: tx,
            impactY: ty,
            impactZ: tz,
            eta: tFlight,
            dodged: false,
          });
        }
      }
    } else if (enemy.archetype === 'orbit-wraith') {
      const rightX = Math.cos(enemy.yaw);
      const rightZ = -Math.sin(enemy.yaw);
      for (const side of [-2.2, 2.2]) {
        const sx = enemy.x + rightX * side;
        const sz = enemy.z + rightZ * side;
        const dir = normalize(px - sx, py - enemy.y, pz - sz);
        this.projectiles.push({
          id: this.#uid('obolt'),
          owner: 'enemy',
          kind: 'orbit-plasma',
          theater: 'orbit',
          x: sx,
          y: enemy.y,
          z: sz,
          prevX: sx,
          prevY: enemy.y,
          prevZ: sz,
          vx: dir.x * arch.projectileSpeed,
          vy: dir.y * arch.projectileSpeed,
          vz: dir.z * arch.projectileSpeed,
          speed: arch.projectileSpeed,
          radius: 0.9,
          damage: arch.projectileDamage,
          splashRadius: 0,
          gravity: 0,
          targetId: null,
          turnRate: 0,
          color: '#ff5244',
          age: 0,
          maxAge: 3.4,
          dodged: false,
        });
      }
    } else if (enemy.archetype === 'orbit-gunship' || enemy.archetype === 'orbit-corvette') {
      const fan = enemy.isBoss ? [-0.09, -0.03, 0.03, 0.09] : [-0.06, 0, 0.06];
      const baseDir = normalize(px - enemy.x, py - enemy.y, pz - enemy.z);
      for (const spreadAngle of fan) {
        const dir = normalize(
          baseDir.x * Math.cos(spreadAngle) - baseDir.z * Math.sin(spreadAngle),
          baseDir.y,
          baseDir.x * Math.sin(spreadAngle) + baseDir.z * Math.cos(spreadAngle),
        );
        this.projectiles.push({
          id: this.#uid('obolt'),
          owner: 'enemy',
          kind: 'orbit-plasma',
          theater: 'orbit',
          x: enemy.x,
          y: enemy.y,
          z: enemy.z,
          prevX: enemy.x,
          prevY: enemy.y,
          prevZ: enemy.z,
          vx: dir.x * arch.projectileSpeed,
          vy: dir.y * arch.projectileSpeed,
          vz: dir.z * arch.projectileSpeed,
          speed: arch.projectileSpeed,
          radius: 1.0,
          damage: arch.projectileDamage,
          splashRadius: 0,
          gravity: 0,
          targetId: null,
          turnRate: 0,
          color: '#ff4838',
          age: 0,
          maxAge: 3.6,
          dodged: false,
        });
      }
      // Tracking torpedo (breakable via Ion Barrel Roll)
      const torpCount = enemy.isBoss ? 2 : 1;
      for (let t = 0; t < torpCount; t += 1) {
        const side = torpCount === 2 ? (t === 0 ? -5 : 5) : 0;
        const dir = normalize(px - (enemy.x + side), py - enemy.y, pz - enemy.z);
        this.projectiles.push({
          id: this.#uid('torp'),
          owner: 'enemy',
          kind: 'torpedo',
          theater: 'orbit',
          x: enemy.x + side,
          y: enemy.y + 1.5,
          z: enemy.z,
          prevX: enemy.x + side,
          prevY: enemy.y + 1.5,
          prevZ: enemy.z,
          vx: dir.x * arch.torpedoSpeed,
          vy: dir.y * arch.torpedoSpeed,
          vz: dir.z * arch.torpedoSpeed,
          speed: arch.torpedoSpeed,
          radius: 1.3,
          damage: arch.torpedoDamage,
          splashRadius: 0,
          gravity: 0,
          targetId: 'player',
          turnRate: arch.torpedoTurnRate,
          color: '#ff963c',
          age: 0,
          maxAge: 5.0,
          dodged: false,
        });
      }
    }

    this.#emit('enemy-fire', { enemyId: enemy.id, archetype: enemy.archetype });
  }

  #fireSingleEnemyBolt(enemy, speed, damage, color, radius) {
    const py = this.player.y + 1.15;
    const dir = normalize(this.player.x - enemy.x, py - enemy.y, this.player.z - enemy.z);
    this.projectiles.push({
      id: this.#uid('ep'),
      owner: 'enemy',
      kind: 'plasma-bolt',
      theater: 'surface',
      x: enemy.x,
      y: enemy.y,
      z: enemy.z,
      prevX: enemy.x,
      prevY: enemy.y,
      prevZ: enemy.z,
      vx: dir.x * speed,
      vy: dir.y * speed,
      vz: dir.z * speed,
      speed,
      radius,
      damage,
      splashRadius: 0,
      gravity: 0,
      targetId: null,
      turnRate: 0,
      color,
      age: 0,
      maxAge: 3.0,
      dodged: false,
    });
  }

  #stepPlayer(dt, input = {}) {
    const p = this.player;
    p.timeSinceHit += dt;
    p.iframeTimer = Math.max(0, p.iframeTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.rollCooldown = Math.max(0, p.rollCooldown - dt);
    p.cartridgeCooldown = Math.max(0, p.cartridgeCooldown - dt);
    p.surgeTimer = Math.max(0, p.surgeTimer - dt);
    p.scannerTimer = Math.max(0, p.scannerTimer - dt);
    if (p.scannerTimer === 0) {
      for (const e of this.enemies) e.scanned = false;
    }
    p.scannerCooldown = Math.max(0, p.scannerCooldown - dt);
    p.empCooldown = Math.max(0, p.empCooldown - dt);
    p.turretCooldown = Math.max(0, p.turretCooldown - dt);
    p.casCooldown = Math.max(0, p.casCooldown - dt);

    if (p.rebootTimer > 0) {
      p.rebootTimer = Math.max(0, p.rebootTimer - dt);
      p.hull = Math.min(p.maxHull, p.hull + dt * 38);
      if (p.rebootTimer === 0) {
        p.shield = Math.min(p.maxShield, 65);
        this.#emit('player-rebooted', {});
      }
    } else if (p.timeSinceHit >= PLAYER_SURVIVAL.shieldRegenDelay && p.shield < p.maxShield) {
      p.shield = Math.min(p.maxShield, p.shield + PLAYER_SURVIVAL.shieldRegenRate * dt);
    }

    if (this.theater === 'surface') {
      const ws = this.surfaceWeaponState;
      ws.cooldown = Math.max(0, ws.cooldown - dt);
      ws.recoil = Math.max(0, ws.recoil - dt * 4.5);
      ws.aiming = Boolean(input.aiming);

      if (ws.reloading > 0) {
        ws.reloading = Math.max(0, ws.reloading - dt);
        if (ws.reloading === 0) {
          const spec = SURFACE_WEAPONS[ws.activeId];
          const need = spec.magSize - ws.mag[ws.activeId];
          const fill = Math.min(need, ws.reserve[ws.activeId]);
          ws.mag[ws.activeId] += fill;
          ws.reserve[ws.activeId] -= fill;
          this.#emit('reload-complete', { weaponId: ws.activeId, loaded: fill, mag: ws.mag[ws.activeId] });
        }
      }

      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        p.x = clamp(p.x + p.dashDirX * EVA_HARDWARE.magneticSoles.dashSpeed * dt, -260, 260);
        p.z = clamp(p.z + p.dashDirZ * EVA_HARDWARE.magneticSoles.dashSpeed * dt, -260, 260);
      } else {
        const moveX = finite(input.moveX, 0);
        const moveZ = finite(input.moveZ, 0);
        const len = Math.hypot(moveX, moveZ);
        if (len > 0.01) {
          const nx = moveX / Math.max(1, len);
          const nz = moveZ / Math.max(1, len);
          const fx = -Math.sin(p.yaw);
          const fz = -Math.cos(p.yaw);
          const rx = Math.cos(p.yaw);
          const rz = -Math.sin(p.yaw);
          const spec = SURFACE_WEAPONS[ws.activeId];
          let speed = (input.sprint ? 8.8 : 5.2) * spec.moveMult;
          if (p.jetpacking) speed *= 1.3;
          if (p.surgeTimer > 0) speed *= EVA_HARDWARE.airCartridges.surgeMoveMult;
          if (p.anchored) speed *= EVA_HARDWARE.magneticSoles.anchorMoveMult;
          if (ws.aiming) speed *= 0.82;
          p.x = clamp(p.x + (rx * nx + fx * -nz) * speed * dt, -260, 260);
          p.z = clamp(p.z + (rz * nx + fz * -nz) * speed * dt, -260, 260);
        }
      }

      // Jetpack physics
      const thrusting = Boolean(input.jetpack) && p.oxygen > 2;
      p.jetpacking = thrusting;
      const gScale = 0.72;
      if (thrusting) {
        p.jetpackVel = Math.min(10.5, p.jetpackVel + dt * 24);
        p.oxygen = Math.max(0, p.oxygen - dt * 13);
      } else {
        p.jetpackVel = Math.max(-11 * gScale, p.jetpackVel - dt * 16 * gScale);
      }
      p.jetpackHeight = clamp(p.jetpackHeight + p.jetpackVel * dt, 0, 16);
      if (p.jetpackHeight === 0) {
        p.jetpackVel = 0;
        if (!thrusting && p.oxygen < p.maxOxygen) {
          p.oxygen = Math.min(p.maxOxygen, p.oxygen + dt * 16);
        }
      }
      p.y = this.#terrainY(p.x, p.z) + p.jetpackHeight;
    } else {
      // Orbit flight & EX-27 thermal system
      const os = this.orbitWeaponState;
      const radSpec = ORION_HARDWARE.radiators;
      os.cooldown = Math.max(0, os.cooldown - dt);
      os.timeSinceShot += dt;
      os.recoil = Math.max(0, os.recoil - dt * 5.0);
      os.sensorCooldown = Math.max(0, os.sensorCooldown - dt);
      os.purgeCooldown = Math.max(0, os.purgeCooldown - dt);
      os.purgeLockTimer = Math.max(0, os.purgeLockTimer - dt);

      if (os.overheated) {
        os.overheatTimer = Math.max(0, os.overheatTimer - dt);
        os.heat = Math.max(0, os.heat - radSpec.passiveCoolRate * 1.4 * dt);
        if (os.overheatTimer === 0) {
          os.overheated = false;
          this.#emit('radiator-recovered', {});
        }
      } else {
        const coastBonus = os.timeSinceShot >= radSpec.coastDelay ? radSpec.coastCoolBonus : 0;
        os.heat = Math.max(0, os.heat - (radSpec.passiveCoolRate + coastBonus) * dt);
      }

      if (p.rollTimer > 0) p.rollTimer = Math.max(0, p.rollTimer - dt);
      const throttleInput = finite(input.throttle, 0);
      const turnInput = finite(input.turn, 0);
      const pitchInput = finite(input.pitchInput, 0);
      p.boosting = Boolean(input.boost);
      const maxSpeed = p.boosting ? 210 : 145;
      p.throttle = clamp(p.throttle + throttleInput * dt * 42 + (p.boosting ? dt * 30 : 0), 0, 100);
      p.flightSpeed = clamp(p.flightSpeed + throttleInput * dt * 22 + (p.boosting ? dt * 48 : 0), -60, maxSpeed);
      p.yaw += turnInput * dt * 0.95;
      p.pitch = clamp(p.pitch + pitchInput * dt * 0.72, -1.1, 1.1);
      p.bank = clamp(p.bank * (1 - Math.min(1, dt * 6)) + turnInput * dt * 2.2, -0.45, 0.45);

      const cosPitch = Math.cos(p.pitch);
      const speedNow = p.flightSpeed + (p.rollTimer > 0 ? ORION_HARDWARE.barrelRoll.rollBoostSpeed : 0);
      p.x += -Math.sin(p.yaw) * cosPitch * speedNow * dt;
      p.orbitY += Math.sin(p.pitch) * speedNow * dt;
      p.z += -Math.cos(p.yaw) * cosPitch * speedNow * dt;
      p.y = p.orbitY;
    }
  }

  #stepCasFlyby(dt) {
    const fly = this.casFlyby;
    if (!fly) return;
    const spec = EVA_HARDWARE.casFlyby;
    fly.age += dt;
    const t = clamp(fly.age / fly.duration, 0, 1);
    fly.x = fly.startX + (fly.endX - fly.startX) * t;
    fly.z = fly.startZ + (fly.endZ - fly.startZ) * t;
    fly.y = this.#terrainY(fly.targetX, fly.targetZ) + spec.altitude - Math.sin(t * Math.PI) * 5.5;

    const scheduledSalvos = Math.min(spec.salvoCount, Math.floor(t * (spec.salvoCount + 0.5)));
    while (fly.salvosFired < scheduledSalvos) {
      const idx = fly.salvosFired++;
      const frac = (idx + 0.5) / spec.salvoCount;
      const gx = fly.startX + (fly.endX - fly.startX) * frac;
      const gz = fly.startZ + (fly.endZ - fly.startZ) * frac;
      const gy = this.#terrainY(gx, gz);
      const dir = normalize(gx - fly.x, gy - fly.y, gz - fly.z);
      const speed = 135;
      this.projectiles.push({
        id: this.#uid('cas-bolt'),
        owner: 'player',
        kind: 'cas-salvo',
        theater: 'surface',
        x: fly.x,
        y: fly.y - 0.5,
        z: fly.z,
        prevX: fly.x,
        prevY: fly.y - 0.5,
        prevZ: fly.z,
        vx: dir.x * speed,
        vy: dir.y * speed,
        vz: dir.z * speed,
        speed,
        radius: 0.55,
        damage: spec.salvoDamage,
        shieldMult: 1.4,
        weakpointMult: 1.2,
        splashRadius: spec.salvoRadius,
        gravity: 0,
        targetId: null,
        turnRate: 0,
        color: '#54ecff',
        age: 0,
        maxAge: 1.0,
        impactX: gx,
        impactY: gy,
        impactZ: gz,
        dodged: false,
      });
    }

    if (!fly.lanceFired && t >= 0.52) {
      fly.lanceFired = true;
      const ty = this.#terrainY(fly.targetX, fly.targetZ);
      this.#explodeAoE(fly.targetX, ty + 0.8, fly.targetZ, spec.lanceRadius, spec.lanceDamage, 1.5, 'cas-lance');
      this.#emit('cas-lance-impact', { x: fly.targetX, y: ty, z: fly.targetZ, radius: spec.lanceRadius });
    }

    if (fly.age >= fly.duration) {
      this.casFlyby = null;
      this.#emit('cas-flyby-end', {});
    }
  }

  #stepTurrets(dt) {
    if (this.theater !== 'surface') return;
    const spec = EVA_HARDWARE.turret;
    const enemies = this.#surfaceEnemies();
    for (const turret of this.turrets) {
      turret.cooldown = Math.max(0, turret.cooldown - dt);
      let nearest = null;
      let minDist = spec.range;
      for (const e of enemies) {
        const d = Math.hypot(e.x - turret.x, e.z - turret.z);
        if (d < minDist) {
          minDist = d;
          nearest = e;
        }
      }
      if (!nearest) continue;
      turret.yaw = Math.atan2(nearest.x - turret.x, nearest.z - turret.z) + Math.PI;
      if (turret.cooldown <= 0) {
        turret.cooldown = spec.fireCooldown;
        const sx = turret.x;
        const sy = turret.y + 0.9;
        const sz = turret.z;
        const dir = normalize(nearest.x - sx, nearest.y - sy, nearest.z - sz);
        this.projectiles.push({
          id: this.#uid('tbolt'),
          owner: 'player',
          kind: 'turret-bolt',
          theater: 'surface',
          x: sx,
          y: sy,
          z: sz,
          prevX: sx,
          prevY: sy,
          prevZ: sz,
          vx: dir.x * spec.boltSpeed,
          vy: dir.y * spec.boltSpeed,
          vz: dir.z * spec.boltSpeed,
          speed: spec.boltSpeed,
          radius: 0.22,
          damage: spec.damage,
          shieldMult: 1.0,
          weakpointMult: 1.0,
          splashRadius: 0,
          gravity: 0,
          targetId: null,
          turnRate: 0,
          color: '#62f4ff',
          age: 0,
          maxAge: 1.4,
          dodged: false,
        });
        this.#emit('turret-fire', { turretId: turret.id, targetId: nearest.id });
      }
    }
  }

  #stepEnemies(dt) {
    const px = this.player.x;
    const py = this.theater === 'orbit' ? this.player.orbitY : this.player.y + 1.15;
    const pz = this.player.z;

    for (const enemy of this.#activeEnemies()) {
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      const arch = ENEMY_ARCHETYPES[enemy.archetype];
      if (!arch) continue;

      if (enemy.theater === 'surface') {
        const dx = px - enemy.x;
        const dz = pz - enemy.z;
        const dist = Math.hypot(dx, dz);
        enemy.yaw = Math.atan2(dx, dz);

        if (enemy.state !== 'stunned') {
          if (dist < 56) {
            const radial = clamp((dist - arch.standoff) * 0.25, -1, 1);
            const nx = dist > 0.05 ? dx / dist : 1;
            const nz = dist > 0.05 ? dz / dist : 0;
            const tx = -nz * enemy.strafeDir;
            const tz = nx * enemy.strafeDir;
            const moveFactor = enemy.state === 'telegraph' ? 0.25 : 1.0;
            enemy.x = clamp(enemy.x + (nx * radial + tx * 0.78) * arch.speed * moveFactor * dt, -145, 145);
            enemy.z = clamp(enemy.z + (nz * radial + tz * 0.78) * arch.speed * moveFactor * dt, -145, 145);
          }
          enemy.y = this.#terrainY(enemy.x, enemy.z) + arch.hoverOffset;
        }
      } else {
        const dx = px - enemy.x;
        const dy = py - enemy.y;
        const dz = pz - enemy.z;
        const dist = Math.hypot(dx, dy, dz);
        enemy.yaw = Math.atan2(dx, dz);
        const orbitAngle = this.time * 0.42 * enemy.strafeDir + (enemy.homeX ?? 0) * 0.05;
        const desiredDist = arch.standoff;
        const radial = dist > 1 ? clamp((dist - desiredDist) * 0.08, -1, 1) : 0;
        const nx = dist > 1 ? dx / dist : 0;
        const nz = dist > 1 ? dz / dist : -1;
        const tx = -nz * enemy.strafeDir;
        const tz = nx * enemy.strafeDir;
        enemy.x += (nx * radial + tx * 0.85) * arch.speed * dt;
        enemy.y += Math.sin(orbitAngle) * arch.speed * 0.35 * dt + clamp((py - enemy.y) * 0.12, -1, 1) * arch.speed * 0.25 * dt;
        enemy.z += (nz * radial + tz * 0.85) * arch.speed * dt;
      }

      if (enemy.burstLeft > 0) {
        enemy.burstTimer -= dt;
        if (enemy.burstTimer <= 0) {
          enemy.burstLeft -= 1;
          enemy.burstTimer = arch.burstInterval ?? 0.16;
          this.#fireSingleEnemyBolt(enemy, arch.projectileSpeed, arch.projectileDamage, '#ff5444', 0.26);
        }
      }

      if (enemy.state === 'stunned') {
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'engage';
          enemy.stateTimer = 0.8;
        }
        continue;
      }

      if (enemy.state === 'telegraph') {
        enemy.telegraphTimer -= dt;
        enemy.telegraphAim = { x: px, y: py, z: pz };
        if (enemy.telegraphTimer <= 0) {
          this.#spawnEnemyVolley(enemy);
          enemy.state = 'recover';
          enemy.stateTimer = arch.attackCooldown;
        }
        continue;
      }

      if (enemy.state === 'recover') {
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.state = 'engage';
          enemy.stateTimer = 0.35;
        }
        continue;
      }

      // Engage state
      enemy.stateTimer -= dt;
      const distToPlayer = enemy.theater === 'orbit'
        ? Math.hypot(px - enemy.x, py - enemy.y, pz - enemy.z)
        : Math.hypot(px - enemy.x, pz - enemy.z);
      if (enemy.stateTimer <= 0 && distToPlayer <= arch.engageRange) {
        enemy.state = 'telegraph';
        enemy.telegraphTotal = arch.telegraphTime;
        enemy.telegraphTimer = arch.telegraphTime;
        enemy.telegraphAim = { x: px, y: py, z: pz };
        this.#emit('enemy-telegraph', { enemyId: enemy.id, duration: arch.telegraphTime });
      }
    }
  }

  #explodeAoE(x, y, z, radius, damage, shieldMult, source) {
    let hitCount = 0;
    for (const enemy of this.#activeEnemies()) {
      const dist = Math.hypot(enemy.x - x, enemy.y - y, enemy.z - z);
      if (dist <= radius + enemy.radius) {
        const falloff = 1 - 0.35 * clamp(dist / Math.max(EPS, radius + enemy.radius), 0, 1);
        this.#damageEnemy(enemy, damage * falloff, { shieldMult, source });
        hitCount += 1;
      }
    }
    this.#emit('aoe-impact', { x, y, z, radius, hitCount, source });
  }

  #stepProjectiles(dt) {
    const px = this.player.x;
    const py = this.theater === 'orbit' ? this.player.orbitY : this.player.y + 1.15;
    const pz = this.player.z;
    const playerHitRadius = this.theater === 'orbit' ? 3.8 : 0.9;
    const nearMissRadius = this.theater === 'orbit'
      ? PLAYER_SURVIVAL.orbitNearMissRadius
      : PLAYER_SURVIVAL.surfaceNearMissRadius;

    const remaining = [];
    for (const proj of this.projectiles) {
      if (proj.theater !== this.theater) continue;
      proj.age += dt;
      if (proj.age >= proj.maxAge) continue;

      proj.prevX = proj.x;
      proj.prevY = proj.y;
      proj.prevZ = proj.z;

      if (proj.gravity > 0) {
        proj.vy -= proj.gravity * dt;
      } else if (proj.targetId && proj.turnRate > 0) {
        let tx = null;
        let ty = null;
        let tz = null;
        if (proj.targetId === 'player') {
          tx = px;
          ty = py;
          tz = pz;
        } else {
          const tEnemy = this.enemies.find((e) => e.id === proj.targetId && e.active);
          if (tEnemy) {
            tx = tEnemy.x;
            ty = tEnemy.y;
            tz = tEnemy.z;
          }
        }
        if (tx !== null) {
          const desired = normalize(tx - proj.x, ty - proj.y, tz - proj.z);
          const cur = normalize(proj.vx, proj.vy, proj.vz);
          const blend = clamp(proj.turnRate * dt, 0, 1);
          const nextDir = normalize(
            cur.x + (desired.x - cur.x) * blend,
            cur.y + (desired.y - cur.y) * blend,
            cur.z + (desired.z - cur.z) * blend,
          );
          const spd = proj.speed || Math.hypot(proj.vx, proj.vy, proj.vz);
          proj.vx = nextDir.x * spd;
          proj.vy = nextDir.y * spd;
          proj.vz = nextDir.z * spd;
        }
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;

      let consumed = false;

      if (proj.owner === 'player') {
        // Check hitting destructible enemy disruptor orbs first
        for (const other of this.projectiles) {
          if (other.owner !== 'enemy' || other.kind !== 'disruptor-orb' || other.hull <= 0) continue;
          const r = proj.radius + other.radius + 0.35;
          if (segmentSphereDistanceSq(proj.prevX, proj.prevY, proj.prevZ, proj.x, proj.y, proj.z, other.x, other.y, other.z) <= r * r) {
            other.hull -= proj.damage;
            consumed = true;
            if (other.hull <= 0) {
              this.score += 35;
              this.#emit('projectile-intercepted', { x: other.x, y: other.y, z: other.z, kind: other.kind });
            }
            break;
          }
        }

        if (!consumed) {
          let hitEnemy = null;
          let hitWeakpoint = false;
          let bestDistSq = Infinity;
          for (const enemy of this.#activeEnemies()) {
            const wp = weakpointWorldPosition(enemy);
            const wpR = wp.radius + proj.radius;
            const wpDistSq = segmentSphereDistanceSq(
              proj.prevX, proj.prevY, proj.prevZ, proj.x, proj.y, proj.z,
              wp.x, wp.y, wp.z,
            );
            const bodyR = enemy.radius + proj.radius;
            const bodyDistSq = segmentSphereDistanceSq(
              proj.prevX, proj.prevY, proj.prevZ, proj.x, proj.y, proj.z,
              enemy.x, enemy.y, enemy.z,
            );
            if (wpDistSq <= wpR * wpR && wpDistSq < bestDistSq) {
              bestDistSq = wpDistSq;
              hitEnemy = enemy;
              hitWeakpoint = true;
            } else if (bodyDistSq <= bodyR * bodyR && bodyDistSq < bestDistSq) {
              bestDistSq = bodyDistSq;
              hitEnemy = enemy;
              hitWeakpoint = false;
            }
          }

          if (hitEnemy) {
            consumed = true;
            if (proj.splashRadius > 0) {
              this.#explodeAoE(proj.x, proj.y, proj.z, proj.splashRadius, proj.damage, proj.shieldMult ?? 1.2, proj.kind);
            } else {
              this.#damageEnemy(hitEnemy, proj.damage, {
                shieldMult: proj.shieldMult ?? 1,
                weakpoint: hitWeakpoint,
                weakpointMult: proj.weakpointMult ?? 1.5,
                source: proj.kind,
              });
            }
          }
        }

        if (!consumed && proj.theater === 'surface') {
          const groundY = this.#terrainY(proj.x, proj.z);
          if (proj.y <= groundY + 0.08) {
            consumed = true;
            if (proj.splashRadius > 0) {
              this.#explodeAoE(proj.x, groundY + 0.4, proj.z, proj.splashRadius, proj.damage, proj.shieldMult ?? 1.2, proj.kind);
            } else {
              this.#emit('terrain-impact', { x: proj.x, y: groundY, z: proj.z, color: proj.color });
            }
          }
        }
      } else {
        // Enemy projectile vs player or terrain
        if (proj.kind === 'mortar') {
          const groundY = this.#terrainY(proj.x, proj.z);
          if (proj.y <= groundY + 0.1) {
            consumed = true;
            const distPlayer = Math.hypot(px - proj.x, (this.player.y + 1.0) - groundY, pz - proj.z);
            this.#emit('mortar-impact', { x: proj.x, y: groundY, z: proj.z, radius: proj.splashRadius });
            if (distPlayer <= proj.splashRadius) {
              this.#damagePlayer(proj.damage, 'mortar');
            } else if (!proj.dodged && distPlayer <= proj.splashRadius + nearMissRadius) {
              proj.dodged = true;
              this.dodges += 1;
              this.score += PLAYER_SURVIVAL.dodgeScore;
              this.#emit('player-dodge', { kind: 'mortar', score: PLAYER_SURVIVAL.dodgeScore });
            }
          }
        } else {
          const hitR = playerHitRadius + proj.radius;
          const distSq = segmentSphereDistanceSq(
            proj.prevX, proj.prevY, proj.prevZ, proj.x, proj.y, proj.z,
            px, py, pz,
          );
          if (distSq <= hitR * hitR) {
            if (this.player.iframeTimer > 0) {
              if (!proj.dodged) {
                proj.dodged = true;
                this.dodges += 1;
                this.score += PLAYER_SURVIVAL.dodgeScore;
                this.#emit('player-dodge', { kind: proj.kind, score: PLAYER_SURVIVAL.dodgeScore });
              }
            } else {
              consumed = true;
              this.#damagePlayer(proj.damage, proj.kind);
            }
          } else if (!proj.dodged && distSq <= (hitR + nearMissRadius) ** 2) {
            const movingOrEvading = this.player.dashTimer > 0
              || this.player.rollTimer > 0
              || this.player.jetpacking
              || this.player.iframeTimer > 0;
            if (movingOrEvading || proj.age > 0.15) {
              proj.dodged = true;
              this.dodges += 1;
              this.score += PLAYER_SURVIVAL.dodgeScore;
              this.#emit('player-dodge', { kind: proj.kind, score: PLAYER_SURVIVAL.dodgeScore });
            }
          }

          if (!consumed && proj.theater === 'surface') {
            const groundY = this.#terrainY(proj.x, proj.z);
            if (proj.y <= groundY + 0.08) {
              consumed = true;
              this.#emit('terrain-impact', { x: proj.x, y: groundY, z: proj.z, color: proj.color });
            }
          }
        }
      }

      if (!consumed) remaining.push(proj);
    }

    this.projectiles = remaining.filter((p) => !(p.owner === 'enemy' && p.kind === 'disruptor-orb' && p.hull <= 0));
  }

  step(dtSeconds, input = {}) {
    const dt = clamp(dtSeconds, 0, 0.05);
    this.time += dt;
    this.#events = [];

    if (dt > 0) {
      this.#stepPlayer(dt, input);
      this.#stepCasFlyby(dt);
      this.#stepTurrets(dt);
      this.#stepEnemies(dt);
      this.#stepProjectiles(dt);
    }

    return {
      events: this.#events.slice(),
      snapshot: this.snapshot(),
    };
  }

  snapshot() {
    const p = this.player;
    const sw = this.surfaceWeaponState;
    const ow = this.orbitWeaponState;
    const activeWeapon = this.#activeWeaponSpec();
    return {
      time: this.time,
      theater: this.theater,
      wave: this.waves[this.theater],
      waveCleared: this.waveClearBanner[this.theater],
      kills: this.kills,
      dodges: this.dodges,
      score: this.score,
      player: {
        x: p.x,
        y: p.y,
        z: p.z,
        orbitY: p.orbitY,
        yaw: p.yaw,
        pitch: p.pitch,
        bank: p.bank,
        flightSpeed: p.flightSpeed,
        throttle: p.throttle,
        boosting: p.boosting,
        jetpackHeight: p.jetpackHeight,
        jetpacking: p.jetpacking,
        shield: p.shield,
        maxShield: p.maxShield,
        hull: p.hull,
        maxHull: p.maxHull,
        oxygen: p.oxygen,
        maxOxygen: p.maxOxygen,
        rebootTimer: p.rebootTimer,
        iframeTimer: p.iframeTimer,
        dashing: p.dashTimer > 0,
        dashCooldown: p.dashCooldown,
        rolling: p.rollTimer > 0,
        rollTimer: p.rollTimer,
        rollCooldown: p.rollCooldown,
        anchored: p.anchored,
        airCartridges: p.airCartridges,
        maxAirCartridges: EVA_HARDWARE.airCartridges.maxCharges,
        cartridgeCooldown: p.cartridgeCooldown,
        surgeTimer: p.surgeTimer,
        scannerTimer: p.scannerTimer,
        scannerCooldown: p.scannerCooldown,
        empCooldown: p.empCooldown,
        turretCooldown: p.turretCooldown,
        casCooldown: p.casCooldown,
      },
      weapon: this.theater === 'surface'
        ? {
            id: sw.activeId,
            name: activeWeapon.name,
            shortName: activeWeapon.shortName,
            mag: sw.mag[sw.activeId],
            magSize: activeWeapon.magSize,
            reserve: sw.reserve[sw.activeId],
            cooldown: sw.cooldown,
            reloading: sw.reloading,
            reloadDuration: sw.reloadDuration,
            recoil: sw.recoil,
            aiming: sw.aiming,
            color: activeWeapon.color,
          }
        : {
            id: ow.activeId,
            name: activeWeapon.name,
            shortName: activeWeapon.shortName,
            cooldown: ow.cooldown,
            heat: ow.heat,
            maxHeat: ORION_HARDWARE.radiators.maxHeat,
            overheated: ow.overheated,
            overheatTimer: ow.overheatTimer,
            purgeLockTimer: ow.purgeLockTimer,
            purgeCooldown: ow.purgeCooldown,
            recoil: ow.recoil,
            sensorHolding: ow.sensorHolding,
            sensorCooldown: ow.sensorCooldown,
            lockedIds: [...ow.lockedIds],
            sensorProgress: Object.fromEntries(ow.sensorProgress.entries()),
            color: activeWeapon.color,
          },
      enemies: this.#activeEnemies().map((e) => {
        const wp = weakpointWorldPosition(e);
        return {
          id: e.id,
          archetype: e.archetype,
          label: e.label,
          kind: e.kind,
          theater: e.theater,
          isBoss: e.isBoss,
          x: e.x,
          y: e.y,
          z: e.z,
          yaw: e.yaw,
          radius: e.radius,
          hull: e.hull,
          maxHull: e.maxHull,
          shield: e.shield,
          maxShield: e.maxShield,
          state: e.state,
          telegraphProgress: e.state === 'telegraph'
            ? clamp(1 - e.telegraphTimer / Math.max(EPS, e.telegraphTotal), 0, 1)
            : 0,
          telegraphAim: { ...e.telegraphAim },
          hitFlash: e.hitFlash,
          scanned: e.scanned || p.scannerTimer > 0,
          weakpoint: wp,
        };
      }),
      projectiles: this.projectiles.map((proj) => ({ ...proj })),
      turrets: this.turrets.map((t) => ({ ...t })),
      casFlyby: this.casFlyby ? { ...this.casFlyby } : null,
    };
  }
}
