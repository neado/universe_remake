import assert from 'node:assert/strict';
import { CombatSimulation, segmentSphereDistanceSq } from './combat-sim.js';
import { SURFACE_WEAPONS, ORBIT_WEAPONS, EVA_HARDWARE, ORION_HARDWARE } from './combat-config.js';

const flatTerrain = () => 0;

// 1. Segment-sphere swept collision anti-tunneling
{
  const dSq = segmentSphereDistanceSq(0, 0, 0, 0, 0, -100, 0, 0, -50);
  assert.equal(dSq, 0, 'swept segment should detect center intersection without tunneling');
  const dSqMiss = segmentSphereDistanceSq(0, 0, 0, 0, 0, -100, 5, 0, -50);
  assert.equal(dSqMiss, 25, 'swept segment should compute exact perpendicular distance squared');
}

// 2. Dual-weapon switch, ammo, reload lockout, and Arc Sidearm shield shred (1.75x)
{
  const sim = new CombatSimulation({ seed: 'probe-1', terrainHeight: flatTerrain, initialTheater: 'surface' });
  let snap = sim.snapshot();
  assert.equal(snap.theater, 'surface');
  assert.equal(snap.weapon.id, 'pulse-carbine');
  assert.equal(snap.enemies.length, 3);

  // Fire at Aegis Drone (which has shield=85) directly along aim ray
  const aegis = snap.enemies.find((e) => e.archetype === 'aegis');
  assert.ok(aegis, 'surface wave 1 includes aegis shield drone');
  const aimDir = {
    x: aegis.x - snap.player.x,
    y: aegis.y - (snap.player.y + 1.45),
    z: aegis.z - snap.player.z,
  };
  const fire1 = sim.fire({ origin: { x: snap.player.x, y: snap.player.y + 1.45, z: snap.player.z }, direction: aimDir });
  assert.equal(fire1.fired, true);
  assert.equal(sim.snapshot().weapon.mag, SURFACE_WEAPONS['pulse-carbine'].magSize - 1);

  // Switch to Arc Sidearm and test reload blocking fire
  const switched = sim.switchWeapon('arc-sidearm');
  assert.equal(switched, 'arc-sidearm');
  sim.step(0.05);
  sim.step(0.05);
  sim.step(0.05);
  const sideOrigin = { x: snap.player.x, y: snap.player.y + 1.45, z: snap.player.z };
  const fireSide = sim.fire({ origin: sideOrigin, direction: aimDir });
  assert.equal(fireSide.fired, true);
  assert.equal(sim.snapshot().weapon.mag, SURFACE_WEAPONS['arc-sidearm'].magSize - 1);

  // Reload starts and blocks firing until duration completes
  assert.equal(sim.reload(), true);
  const blockedDuringReload = sim.fire({ origin: sideOrigin, direction: aimDir });
  assert.equal(blockedDuringReload.fired, false);
  assert.equal(blockedDuringReload.reason, 'reloading');

  for (let i = 0; i < 20; i += 1) sim.step(0.05);
  snap = sim.snapshot();
  assert.equal(snap.weapon.reloading, 0);
  assert.equal(snap.weapon.mag, SURFACE_WEAPONS['arc-sidearm'].magSize);
  // Arc sidearm projectile (shieldMult 1.75) + carbine projectile should have reduced Aegis shield
  const aegisAfter = snap.enemies.find((e) => e.id === aegis.id);
  assert.ok(aegisAfter.shield < aegis.shield, 'physical projectiles should hit aegis shield');
}

// 3. Chest Terrain Scanner (Q) weakpoint bonus & weakpoint crit hit
{
  const sim = new CombatSimulation({ seed: 'probe-wp', terrainHeight: flatTerrain, initialTheater: 'surface' });
  assert.equal(sim.triggerScanner(), true);
  const snap = sim.snapshot();
  const goliath = snap.enemies.find((e) => e.archetype === 'goliath');
  assert.ok(goliath && goliath.scanned, 'scanner marks enemies in radius');
  const wp = goliath.weakpoint;
  const origin = { x: wp.x, y: wp.y, z: wp.z + 8 };
  const dir = { x: 0, y: 0, z: -1 };
  // Fire right into weakpoint
  const res = sim.fire({ origin, direction: dir });
  assert.equal(res.fired, true);
  let sawCrit = false;
  for (let i = 0; i < 10; i += 1) {
    const { events } = sim.step(0.02);
    if (events.some((ev) => ev.type === 'enemy-hit' && ev.crit && ev.weakpoint)) sawCrit = true;
  }
  assert.equal(sawCrit, true, 'hitting enemy weakpoint emits crit weakpoint event');
}

// 4. Backpack 3x Air Cartridges (T) & Magnetic Grip Soles Dash/Anchor (Ctrl)
{
  const sim = new CombatSimulation({ seed: 'probe-eva', terrainHeight: flatTerrain, initialTheater: 'surface' });
  // Damage player shield first via internal step with enemy bolt or test direct dash/cartridge
  assert.equal(sim.snapshot().player.airCartridges, 3);
  assert.equal(sim.useAirCartridge(), true);
  let snap = sim.snapshot();
  assert.equal(snap.player.airCartridges, 2);
  assert.ok(snap.player.surgeTimer > 0, 'air cartridge activates surge');
  // Cooldown prevents immediate second use
  assert.equal(sim.useAirCartridge(), false);
  for (let i = 0; i < 70; i += 1) sim.step(0.05); // 3.5s
  assert.equal(sim.useAirCartridge(), true);
  for (let i = 0; i < 70; i += 1) sim.step(0.05);
  assert.equal(sim.useAirCartridge(), true);
  for (let i = 0; i < 70; i += 1) sim.step(0.05);
  assert.equal(sim.useAirCartridge(), false, 'cannot use cartridge when 0 remain');

  // Magnetic Dash
  const x0 = sim.snapshot().player.x;
  assert.equal(sim.triggerDash(1, 0), true);
  sim.step(0.05);
  snap = sim.snapshot();
  assert.ok(snap.player.x > x0 + 0.5, 'magnetic dash moves player rapidly');
  assert.ok(snap.player.iframeTimer > 0, 'magnetic dash grants i-frames');

  // Magnetic Anchor reduces spread
  for (let i = 0; i < 15; i += 1) sim.step(0.05);
  sim.setAnchored(true);
  const fAnchored = sim.fire({ origin: { x: 0, y: 1.45, z: 0 }, direction: { x: 0, y: 0, z: -1 } });
  sim.setAnchored(false);
  for (let i = 0; i < 10; i += 1) sim.step(0.05);
  const fNormal = sim.fire({ origin: { x: 0, y: 1.45, z: 0 }, direction: { x: 0, y: 0, z: -1 } });
  assert.ok(fAnchored.spread < fNormal.spread, 'magnetic anchor tightens spread');
}

// 5. Enemy mandatory telegraph before firing & EMP stun + projectile interception + dodge
{
  const sim = new CombatSimulation({ seed: 'probe-ai', terrainHeight: flatTerrain, initialTheater: 'surface' });
  let sawTelegraph = false;
  let sawEnemyFire = false;
  for (let i = 0; i < 60; i += 1) {
    const { events, snapshot } = sim.step(0.05);
    if (events.some((e) => e.type === 'enemy-telegraph')) sawTelegraph = true;
    if (events.some((e) => e.type === 'enemy-fire')) {
      sawEnemyFire = true;
      assert.equal(sawTelegraph, true, 'enemy must telegraph before firing');
      break;
    }
    if (snapshot.enemies.some((e) => e.state === 'telegraph')) sawTelegraph = true;
  }
  assert.equal(sawTelegraph, true);
  assert.equal(sawEnemyFire, true);

  // Move player closer so EMP hits enemies and intercepts enemy projectiles
  sim.player.x = 0;
  sim.player.z = -18;
  for (let i = 0; i < 20; i += 1) sim.step(0.05);
  const hadEnemyProj = sim.snapshot().projectiles.some((p) => p.owner === 'enemy');
  assert.equal(sim.triggerEmp(), true);
  const afterEmp = sim.snapshot();
  assert.ok(afterEmp.enemies.some((e) => e.state === 'stunned'), 'EMP stuns nearby enemies');
  if (hadEnemyProj) {
    const remainingCloseEnemyProj = afterEmp.projectiles.filter(
      (p) => p.owner === 'enemy' && Math.hypot(p.x - afterEmp.player.x, p.z - afterEmp.player.z) <= EVA_HARDWARE.emp.radius,
    );
    assert.equal(remainingCloseEnemyProj.length, 0, 'EMP intercepts enemy projectiles within radius');
  }
}

// 6. Auto-Turret & EX-27 CAS Flyby on surface
{
  const sim = new CombatSimulation({ seed: 'probe-cas', terrainHeight: flatTerrain, initialTheater: 'surface' });
  assert.equal(sim.deployTurret(), true);
  assert.equal(sim.snapshot().turrets.length, 1);
  assert.equal(sim.triggerCasFlyby({ x: 0, z: -34 }), true);
  assert.ok(sim.snapshot().casFlyby !== null);

  let casImpact = false;
  let turretFired = false;
  for (let i = 0; i < 65; i += 1) {
    const { events } = sim.step(0.05);
    if (events.some((e) => e.type === 'cas-lance-impact')) casImpact = true;
    if (events.some((e) => e.type === 'turret-fire')) turretFired = true;
  }
  assert.equal(casImpact, true, 'EX-27 CAS flyby delivers central lance impact');
  assert.equal(turretFired, true, 'deployed turret fires physical bolts');
  assert.equal(sim.snapshot().casFlyby, null, 'CAS flyby finishes after duration');
}

// 7. Orbit Theater: Wing Radiator thermal overheat/purge, Dorsal Sensor Dish lock & missiles, Ion Barrel Roll & Boss Wave 2
{
  const sim = new CombatSimulation({ seed: 'probe-orbit', terrainHeight: flatTerrain, initialTheater: 'orbit' });
  let snap = sim.snapshot();
  assert.equal(snap.theater, 'orbit');
  assert.equal(snap.weapon.id, 'ion-cannons');
  assert.equal(snap.enemies.length, 3);

  // Switch to Ion Lance and overheat radiators intentionally
  assert.equal(sim.switchWeapon('ion-lance'), 'ion-lance');
  for (let i = 0; i < 6; i += 1) {
    sim.fire();
    for (let s = 0; s < 12; s += 1) sim.step(0.05);
    if (sim.snapshot().weapon.overheated) break;
  }
  // Fire rapidly with ion-cannons to guarantee reaching 100 heat
  sim.switchWeapon('ion-cannons');
  for (let i = 0; i < 20; i += 1) {
    const res = sim.fire();
    if (res.reason === 'overheated') break;
    for (let s = 0; s < 4; s += 1) sim.step(0.05);
  }
  assert.equal(sim.snapshot().weapon.overheated, true, 'rapid firing overheats wing radiators');
  assert.equal(sim.fire().reason, 'overheated', 'overheat locks weapon fire');

  // Radiator Purge vents heat and clears overheat
  assert.equal(sim.triggerRadiatorPurge(), true);
  snap = sim.snapshot();
  assert.equal(snap.weapon.overheated, false);
  assert.ok(snap.weapon.heat <= 50, 'active radiator purge drops heat sharply');
  // Purge brief lock blocks immediate shot, then unlocks
  assert.equal(sim.fire().reason, 'purging');
  for (let s = 0; s < 15; s += 1) sim.step(0.05);
  assert.equal(sim.fire().fired, true, 'weapon resumes after purge lock');

  // Dorsal Sensor Dish multi-lock & homing missiles
  const target = sim.snapshot().enemies[0];
  const dirToTarget = {
    x: target.x - sim.snapshot().player.x,
    y: target.y - (sim.snapshot().player.orbitY + 1.0),
    z: target.z - sim.snapshot().player.z,
  };
  for (let s = 0; s < 14; s += 1) {
    sim.updateSensorLock(0.05, true, { x: sim.snapshot().player.x, y: sim.snapshot().player.orbitY + 1.0, z: sim.snapshot().player.z }, dirToTarget);
    sim.step(0.05);
  }
  assert.ok(sim.snapshot().weapon.lockedIds.length >= 1, 'sensor dish locks enemy in forward cone');
  const launched = sim.fireMissiles();
  assert.ok(launched >= 1, 'fires homing micro-missiles for locked targets');
  assert.ok(sim.snapshot().projectiles.some((p) => p.kind === 'homing-missile'));

  // Ion Barrel Roll breaks incoming torpedo lock & grants i-frames
  assert.equal(sim.triggerBarrelRoll(), true);
  assert.ok(sim.snapshot().player.rolling);
  assert.ok(sim.snapshot().player.iframeTimer >= ORION_HARDWARE.barrelRoll.iframeDuration - 0.05);

  // Wave 2 spawns Orbital Boss Corvette
  const nextWave = sim.spawnNextWave();
  assert.equal(nextWave, 2);
  assert.ok(sim.snapshot().enemies.some((e) => e.archetype === 'orbit-corvette' && e.isBoss), 'Wave 2 orbit spawns Dreadnought Corvette boss');
}

console.log(JSON.stringify({
  status: 'PASS',
  groups: 7,
  checkedAt: new Date().toISOString(),
  note: 'All CombatSimulation unit and gameplay contract assertions passed',
}, null, 2));
