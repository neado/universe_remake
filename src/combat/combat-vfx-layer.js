import * as THREE from 'three';

function mk(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/**
 * Compact 3rd-person ARC-7 Arc Sidearm matching the drop-leg holster in Image 1.
 */
export function createArcSidearmWorldModel() {
  const gun = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2e34', roughness: 0.48, metalness: 0.42 });
  const tan = new THREE.MeshStandardMaterial({ color: '#c4ab86', roughness: 0.44, metalness: 0.18 });
  const amber = new THREE.MeshBasicMaterial({ color: '#ffae38' });

  const frame = mk(new THREE.BoxGeometry(0.044, 0.068, 0.24), dark, 0, 0, -0.06);
  const slide = mk(new THREE.BoxGeometry(0.048, 0.036, 0.25), tan, 0, 0.044, -0.065);
  const grip = mk(new THREE.BoxGeometry(0.040, 0.11, 0.056), dark, 0, -0.07, 0.03);
  grip.rotation.x = -0.22;
  const arcRail = mk(new THREE.BoxGeometry(0.020, 0.016, 0.22), amber, 0, 0.016, -0.08);
  const muzzleFlash = mk(new THREE.OctahedronGeometry(0.06, 0), amber, 0, 0.025, -0.22);
  muzzleFlash.scale.set(0.75, 0.75, 1.9);
  muzzleFlash.visible = false;

  gun.add(frame, slide, grip, arcRail, muzzleFlash);
  gun.userData.muzzleFlash = muzzleFlash;
  return gun;
}

/**
 * First-person EVA gloved hands + ARC-7 Arc Sidearm viewmodel.
 * Shares the exact { object, update, dispose } contract as createFPSViewModel.
 */
export function createArcSidearmFPSViewModel(THREE_LIB = THREE) {
  const root = new THREE_LIB.Group();
  root.name = 'fps-sidearm-viewmodel';
  const ownedGeometries = new Set();
  const ownedMaterials = new Set();

  const mat = (color, roughness = 0.58, metalness = 0.16, emissive = null) => {
    const options = { color, roughness, metalness };
    if (emissive) { options.emissive = emissive; options.emissiveIntensity = 1.1; }
    const material = new THREE_LIB.MeshStandardMaterial(options);
    ownedMaterials.add(material);
    return material;
  };

  const graphite = mat('#30343a', 0.72, 0.18);
  const sleeve = mat('#27292c', 0.9, 0.03);
  const tan = mat('#b9a17f', 0.56, 0.12);
  const tanLight = mat('#d0bc98', 0.58, 0.08);
  const gloveMat = mat('#33363b', 0.72, 0.12);
  const orange = mat('#e2762b', 0.38, 0.24);
  const steel = mat('#a8b2b7', 0.28, 0.78);
  const amber = mat('#ffae38', 0.22, 0.28, '#9c4e08');
  const lensMat = new THREE_LIB.MeshBasicMaterial({ color: '#ffc96b', transparent: true, opacity: 0.65, depthWrite: false });
  const flashMat = new THREE_LIB.MeshBasicMaterial({ color: '#ffd078', transparent: true, opacity: 0.90, depthWrite: false });
  ownedMaterials.add(lensMat);
  ownedMaterials.add(flashMat);

  function mesh(geometry, material, parent, position, scale) {
    ownedGeometries.add(geometry);
    const item = new THREE_LIB.Mesh(geometry, material);
    if (position) item.position.set(...position);
    if (scale) item.scale.set(...scale);
    item.castShadow = false;
    item.receiveShadow = false;
    parent.add(item);
    return item;
  }
  const box = (parent, material, size, pos, scale) => mesh(new THREE_LIB.BoxGeometry(...size), material, parent, pos, scale);
  const ellipsoid = (parent, material, radius, pos, scale) => mesh(new THREE_LIB.SphereGeometry(radius, 16, 10), material, parent, pos, scale);
  const capsule = (parent, material, radius, length, pos, rotZ = 0) => {
    const item = mesh(new THREE_LIB.CapsuleGeometry(radius, length, 5, 10), material, parent, pos);
    item.rotation.z = rotZ;
    return item;
  };

  const leftArm = new THREE_LIB.Group();
  const rightArm = new THREE_LIB.Group();
  root.add(leftArm, rightArm);
  const armSleeves = [];
  for (const [index, arm] of [leftArm, rightArm].entries()) {
    const forearm = capsule(arm, sleeve, 1, 1, [0, 0, 0]);
    armSleeves.push(forearm);
    const side = index === 0 ? -1 : 1;
    const vambrace = box(arm, tan, [0.078, 0.088, 0.068], [side * -0.005, -0.004, -0.004]);
    vambrace.scale.set(1, 0.68, 0.76);
    box(arm, orange, [0.048, 0.010, 0.016], [side * -0.005, 0.036, -0.004]);
    const glove = ellipsoid(arm, gloveMat, 1, [side * 0.006, 0.006, -0.030], [0.044, 0.028, 0.055]);
    glove.rotation.x = -0.20;
    box(arm, tanLight, [0.036, 0.010, 0.035], [side * 0.006, 0.028, -0.035]);
    box(arm, orange, [0.022, 0.006, 0.012], [side * 0.006, 0.035, -0.023]);
  }

  const weaponPivot = new THREE_LIB.Group();
  weaponPivot.position.set(0.22, -0.26, -0.84);
  weaponPivot.scale.setScalar(0.86);
  root.add(weaponPivot);

  const weapon = new THREE_LIB.Group();
  weaponPivot.add(weapon);

  box(weapon, graphite, [0.056, 0.068, 0.29], [0, -0.008, -0.07]);
  box(weapon, tan, [0.062, 0.044, 0.30], [0, 0.046, -0.08]);
  box(weapon, steel, [0.034, 0.032, 0.14], [0, 0.004, -0.25]);
  const grip = capsule(weapon, graphite, 0.024, 0.095, [0, -0.105, 0.042]);
  grip.rotation.x = -0.24;
  box(weapon, amber, [0.018, 0.014, 0.25], [0, 0.018, -0.10]);
  box(weapon, amber, [0.066, 0.018, 0.085], [0, 0.012, -0.02]);

  const cell = new THREE_LIB.Group();
  cell.position.set(0, -0.095, 0.042);
  weapon.add(cell);
  box(cell, orange, [0.034, 0.085, 0.048], [0, -0.035, 0]);

  const optic = new THREE_LIB.Group();
  optic.position.set(0, 0.118, -0.09);
  weapon.add(optic);
  mesh(new THREE_LIB.TorusGeometry(0.026, 0.0038, 8, 28), graphite, optic);
  mesh(new THREE_LIB.TorusGeometry(0.021, 0.0014, 6, 24), lensMat, optic, [0, 0, -0.004]);
  box(optic, steel, [0.046, 0.014, 0.035], [0, -0.038, 0]);

  const flash = new THREE_LIB.Group();
  flash.position.set(0, 0.014, -0.34);
  weapon.add(flash);
  const flashCore = mesh(new THREE_LIB.IcosahedronGeometry(0.058, 1), flashMat, flash, [0, 0, -0.035], [0.7, 0.7, 1.5]);
  flash.visible = false;

  const basePos = weaponPivot.position.clone();
  const armAxis = new THREE_LIB.Vector3(0, 1, 0);
  const wrist = new THREE_LIB.Vector3();
  const shoulder = new THREE_LIB.Vector3();
  const direction = new THREE_LIB.Vector3();
  const handPoint = new THREE_LIB.Vector3();
  let recoilOffset = 0;
  let flashTimer = 0;
  let disposed = false;

  const smooth = (a, b, t) => {
    const x = THREE_LIB.MathUtils.clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };

  function placeArm(arm, index, point, bob, reach) {
    arm.position.copy(point);
    arm.position.y += bob;
    arm.rotation.set(index === 0 ? -0.22 * reach : 0, 0, index === 0 ? 0.16 * reach : 0);
    wrist.set(0, -0.035, 0.065);
    shoulder.set(index === 0 ? -0.25 : 0.36, -0.58, -0.38).sub(arm.position);
    shoulder.applyQuaternion(arm.quaternion.clone().invert());
    direction.copy(shoulder).sub(wrist);
    const length = direction.length();
    const forearm = armSleeves[index];
    forearm.position.copy(wrist).add(shoulder).multiplyScalar(0.5);
    forearm.quaternion.setFromUnitVectors(armAxis, direction.normalize());
    forearm.scale.set(0.033, length / 3, 0.037);
  }

  function update({ aiming = false, reloadProgress = 0, recoil = 0, gait = 0, turn = 0, dt = 0, visible = true } = {}) {
    if (disposed) return;
    const safeDt = THREE_LIB.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const aim = aiming ? 1 : 0;
    const reload = THREE_LIB.MathUtils.clamp(Number.isFinite(reloadProgress) ? reloadProgress : 0, 0, 1);
    const safeGait = Number.isFinite(gait) ? gait : 0;
    const safeTurn = THREE_LIB.MathUtils.clamp(Number.isFinite(turn) ? turn : 0, -1, 1);
    const safeRecoil = THREE_LIB.MathUtils.clamp(Number.isFinite(recoil) ? recoil : 0, 0, 1);
    root.visible = visible !== false;

    recoilOffset = Math.max(recoilOffset, safeRecoil);
    recoilOffset *= Math.exp(-safeDt * 11.0);
    if (safeRecoil > 0.01) flashTimer = Math.max(flashTimer, 0.065);
    else flashTimer = Math.max(0, flashTimer - safeDt);
    flash.visible = flashTimer > 0;
    const fScale = 0.72 + Math.max(0, flashTimer / 0.065) * 0.42;
    flashCore.scale.set(0.7 * fScale, 0.7 * fScale, 1.5 * fScale);

    const reloadReach = smooth(0.08, 0.32, reload) * (1 - smooth(0.74, 0.96, reload));
    const cellOut = smooth(0.18, 0.36, reload) * (1 - smooth(0.50, 0.65, reload));
    cell.position.set(0, -0.095 - 0.16 * cellOut, 0.042 + 0.03 * cellOut);

    weaponPivot.position.set(
      THREE_LIB.MathUtils.lerp(basePos.x, 0, aim),
      THREE_LIB.MathUtils.lerp(basePos.y, -0.102, aim),
      THREE_LIB.MathUtils.lerp(basePos.z, -0.84, aim) + 0.038 * recoilOffset,
    );
    weaponPivot.rotation.set(-0.07 * recoilOffset, -0.03 * safeTurn, 0.02 * safeTurn);
    weapon.rotation.x = 0.09 * recoilOffset;

    const strideBob = Math.sin(safeGait) * 0.004 * (1 - 0.8 * aim);
    weaponPivot.updateMatrix();
    weapon.updateMatrix();
    handPoint.set(0.016, -0.108, 0.045).applyMatrix4(weapon.matrix).applyMatrix4(weaponPivot.matrix);
    placeArm(rightArm, 1, handPoint, -strideBob, 0);
    handPoint.set(
      THREE_LIB.MathUtils.lerp(-0.018, 0, reloadReach),
      THREE_LIB.MathUtils.lerp(-0.115, -0.14 - 0.16 * cellOut, reloadReach),
      THREE_LIB.MathUtils.lerp(0.015, 0.042, reloadReach),
    ).applyMatrix4(weapon.matrix).applyMatrix4(weaponPivot.matrix);
    placeArm(leftArm, 0, handPoint, strideBob, reloadReach);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    for (const g of ownedGeometries) g.dispose();
    for (const m of ownedMaterials) m.dispose();
    ownedGeometries.clear();
    ownedMaterials.clear();
  }

  update({ visible: false });
  return { object: root, update, dispose };
}

/**
 * Aegis Shield Drone with rotating shield emitter & translucent geodesic energy bubble.
 */
export function createShieldDroneModel() {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.36, metalness: 0.56, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: '#c4ab86', roughness: 0.42, metalness: 0.25, flatShading: true });
  const amber = new THREE.MeshBasicMaterial({ color: '#ffae38' });
  const cyan = new THREE.MeshBasicMaterial({ color: '#58f2ff' });

  const core = mk(new THREE.CylinderGeometry(0.46, 0.52, 0.42, 6), dark, 0, 0, 0);
  const brow = mk(new THREE.BoxGeometry(0.56, 0.18, 0.36), trim, 0, 0.22, 0.16);
  const eye = mk(new THREE.SphereGeometry(0.16, 12, 10), amber, 0, 0.06, 0.46);
  const ringA = mk(new THREE.TorusGeometry(0.84, 0.032, 6, 20), cyan, 0, 0, 0);
  ringA.rotation.x = Math.PI / 2;
  const ringB = mk(new THREE.TorusGeometry(0.68, 0.025, 6, 18), amber, 0, 0, 0);

  for (const side of [-1, 1]) {
    const fin = mk(new THREE.BoxGeometry(0.14, 0.54, 0.52), trim, side * 0.62, 0.04, -0.06);
    fin.rotation.z = side * -0.26;
    group.add(fin);
  }

  const shieldMat = new THREE.MeshBasicMaterial({
    color: '#54ecff',
    transparent: true,
    opacity: 0.22,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shieldShell = mk(new THREE.IcosahedronGeometry(1.25, 1), shieldMat, 0, 0, 0);

  group.add(core, brow, eye, ringA, ringB, shieldShell);
  group.userData.rings = [ringA, ringB];
  group.userData.shieldShell = shieldShell;
  return group;
}

/**
 * Distinct 3D enemy craft for Orbit Theater:
 * 'orbit-wraith' | 'orbit-gunship' | 'orbit-corvette'
 */
export function createOrbitEnemyModel(kind = 'orbit-wraith') {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#262b34', roughness: 0.36, metalness: 0.58, flatShading: true });
  const crimson = new THREE.MeshStandardMaterial({
    color: kind === 'orbit-corvette' ? '#7a2220' : '#94322a',
    roughness: 0.34,
    metalness: 0.38,
    emissive: '#360c0a',
    emissiveIntensity: 0.35,
    flatShading: true,
  });
  const alloy = new THREE.MeshStandardMaterial({ color: '#9ba6b4', roughness: 0.28, metalness: 0.65, flatShading: true });
  const redGlow = new THREE.MeshBasicMaterial({ color: '#ff4e3e' });
  const amberGlow = new THREE.MeshBasicMaterial({ color: '#ffa83e' });

  const rings = [];
  if (kind === 'orbit-corvette') {
    const hull = mk(new THREE.BoxGeometry(5.6, 3.6, 15.5), dark, 0, 0, 0);
    const prow = mk(new THREE.ConeGeometry(3.4, 5.5, 4), crimson, 0, 0, 9.6);
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    const dorsalCore = mk(new THREE.SphereGeometry(2.2, 16, 12), amberGlow, 0, 3.2, 0);
    const coreRing = mk(new THREE.TorusGeometry(3.1, 0.22, 8, 24), redGlow, 0, 3.2, 0);
    coreRing.rotation.x = Math.PI / 2;
    rings.push(coreRing);
    group.add(hull, prow, dorsalCore, coreRing);

    for (const side of [-1, 1]) {
      const sponson = mk(new THREE.BoxGeometry(2.6, 1.8, 9.5), crimson, side * 4.4, -0.3, -1.0);
      const wing = mk(new THREE.BoxGeometry(5.2, 0.36, 4.4), alloy, side * 6.8, 0.1, -1.6);
      const thruster = mk(new THREE.CylinderGeometry(1.1, 1.3, 2.4, 12), redGlow, side * 2.1, 0, -8.5);
      thruster.rotation.x = Math.PI / 2;
      group.add(sponson, wing, thruster);
    }

    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#ff7058', transparent: true, opacity: 0.18, wireframe: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const shieldShell = mk(new THREE.IcosahedronGeometry(10.2, 1), shieldMat, 0, 0, 0);
    group.add(shieldShell);
    group.userData.shieldShell = shieldShell;
  } else if (kind === 'orbit-gunship') {
    const body = mk(new THREE.BoxGeometry(3.4, 2.1, 8.2), dark, 0, 0, 0);
    const canopy = mk(new THREE.BoxGeometry(2.0, 1.1, 2.8), crimson, 0, 1.2, 1.8);
    const dorsalPod = mk(new THREE.SphereGeometry(1.15, 14, 10), amberGlow, 0, 1.9, -0.5);
    const ring = mk(new THREE.TorusGeometry(4.4, 0.16, 6, 24), redGlow, 0, 0, 0);
    ring.rotation.x = Math.PI / 2;
    rings.push(ring);
    group.add(body, canopy, dorsalPod, ring);
    for (const side of [-1, 1]) {
      const boom = mk(new THREE.BoxGeometry(1.2, 1.2, 7.6), crimson, side * 3.1, -0.2, 0.3);
      const thruster = mk(new THREE.SphereGeometry(0.68, 10, 8), amberGlow, side * 3.1, -0.2, -3.9);
      group.add(boom, thruster);
    }
    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#58ecff', transparent: true, opacity: 0.18, wireframe: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const shieldShell = mk(new THREE.IcosahedronGeometry(6.5, 1), shieldMat, 0, 0, 0);
    group.add(shieldShell);
    group.userData.shieldShell = shieldShell;
  } else {
    // orbit-wraith interceptor
    const fuselage = mk(new THREE.OctahedronGeometry(2.4, 0), dark, 0, 0, 0);
    fuselage.scale.set(0.95, 0.45, 2.1);
    const nose = mk(new THREE.BoxGeometry(1.4, 0.7, 2.4), crimson, 0, 0.4, 2.2);
    const eye = mk(new THREE.SphereGeometry(0.65, 12, 8), redGlow, 0, 0.25, 3.2);
    const ring = mk(new THREE.TorusGeometry(2.6, 0.12, 6, 20), amberGlow, 0, 0, 0);
    ring.rotation.x = Math.PI / 2;
    rings.push(ring);
    group.add(fuselage, nose, eye, ring);
    for (const side of [-1, 1]) {
      const wing = mk(new THREE.BoxGeometry(4.2, 0.22, 1.9), crimson, side * 2.8, 0, 0.6);
      wing.rotation.y = side * 0.4;
      const jet = mk(new THREE.SphereGeometry(0.45, 8, 6), amberGlow, side * 1.4, 0, -3.1);
      group.add(wing, jet);
    }
  }
  group.userData.rings = rings;
  return group;
}

/**
 * Synchronizes 3D physical projectiles, enemy telegraph charge lasers, mortar ground impact rings,
 * scanned weakpoint markers, and player hardware aura visuals with simulation state.
 */
export class CombatVFXLayer {
  constructor(scene, terrainHeight, seed) {
    this.scene = scene;
    this.terrainHeight = terrainHeight;
    this.seed = seed;
    this.projectileMeshes = new Map();
    this.mortarRings = new Map();
    this.telegraphVisuals = new Map();
    this.weakpointVisuals = new Map();
    this.transientEffects = [];

    // Shared geometries/materials for pooled efficiency
    this.boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8);
    this.boltGeo.rotateX(Math.PI / 2);
    this.orbGeo = new THREE.IcosahedronGeometry(0.45, 1);
    this.missileGeo = new THREE.ConeGeometry(0.24, 1.5, 8);
    this.missileGeo.rotateX(Math.PI / 2);
    this.ringGeo = new THREE.RingGeometry(0.86, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.wpGeo = new THREE.TorusGeometry(0.55, 0.055, 6, 20);

    // Anchor ground ring under EVA boots
    this.anchorRingMat = new THREE.MeshBasicMaterial({
      color: '#54ecff', side: THREE.DoubleSide, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.anchorRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.85, 28), this.anchorRingMat);
    this.anchorRing.rotation.x = -Math.PI / 2;
    this.anchorRing.visible = false;
    this.scene.add(this.anchorRing);

    // CAS ground strike corridor beacon
    this.casRingMat = new THREE.MeshBasicMaterial({
      color: '#ffae38', side: THREE.DoubleSide, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.casRing = new THREE.Mesh(new THREE.RingGeometry(7.2, 8.2, 36), this.casRingMat);
    this.casRing.rotation.x = -Math.PI / 2;
    this.casRing.visible = false;
    this.scene.add(this.casRing);
  }

  spawnShockwave(pos, maxRadius, color = '#58f2ff', duration = 0.55) {
    const geo = new THREE.SphereGeometry(1, 24, 16);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.52, wireframe: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y, pos.z);
    this.scene.add(mesh);
    this.transientEffects.push({
      mesh, age: 0, duration,
      update: (t) => {
        mesh.scale.setScalar(1 + t * maxRadius);
        mat.opacity = (1 - t) * (1 - t) * 0.55;
      },
      dispose: () => {
        this.scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  }

  sync(snapshot, dt, time) {
    if (!snapshot) return;
    const isOrbit = snapshot.theater === 'orbit';

    // 1. Magnetic Grip Anchor ring
    if (!isOrbit && snapshot.player?.anchored) {
      const py = this.terrainHeight(snapshot.player.x, snapshot.player.z, this.seed) + 0.14;
      this.anchorRing.position.set(snapshot.player.x, py, snapshot.player.z);
      this.anchorRing.rotation.z = time * 2.2;
      this.anchorRing.visible = true;
    } else {
      this.anchorRing.visible = false;
    }

    // 2. EX-27 CAS corridor target indicator
    if (!isOrbit && snapshot.casFlyby) {
      const fy = this.terrainHeight(snapshot.casFlyby.targetX, snapshot.casFlyby.targetZ, this.seed) + 0.25;
      this.casRing.position.set(snapshot.casFlyby.targetX, fy, snapshot.casFlyby.targetZ);
      this.casRing.scale.setScalar(0.85 + Math.sin(time * 14) * 0.15);
      this.casRing.visible = true;
    } else {
      this.casRing.visible = false;
    }

    // 3. Physical Projectiles + Mortar Ground Warning Rings
    const seenProj = new Set();
    const seenMortar = new Set();
    for (const proj of snapshot.projectiles ?? []) {
      seenProj.add(proj.id);
      let mesh = this.projectileMeshes.get(proj.id);
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: proj.color || '#72f4ff',
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const geo = proj.kind === 'disruptor-orb' || proj.kind === 'mortar'
          ? this.orbGeo
          : proj.kind === 'homing-missile' || proj.kind === 'torpedo'
            ? this.missileGeo
            : this.boltGeo;
        mesh = new THREE.Mesh(geo, mat);
        const s = isOrbit ? (proj.kind === 'torpedo' ? 1.8 : 2.2) : (proj.kind === 'cas-salvo' ? 1.9 : 1.0);
        mesh.scale.setScalar(s);
        this.scene.add(mesh);
        this.projectileMeshes.set(proj.id, mesh);
      }
      mesh.position.set(proj.x, proj.y, proj.z);
      const speedLen = Math.hypot(proj.vx, proj.vy, proj.vz);
      if (speedLen > 0.05 && proj.kind !== 'disruptor-orb') {
        mesh.lookAt(proj.x + proj.vx, proj.y + proj.vy, proj.z + proj.vz);
      } else {
        mesh.rotation.y += dt * 6;
        mesh.rotation.x += dt * 4;
      }

      if (proj.kind === 'mortar' && Number.isFinite(proj.impactX)) {
        seenMortar.add(proj.id);
        let ring = this.mortarRings.get(proj.id);
        if (!ring) {
          const rMat = new THREE.MeshBasicMaterial({
            color: '#ff4838', side: THREE.DoubleSide, transparent: true, opacity: 0.65,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          ring = new THREE.Mesh(this.ringGeo, rMat);
          ring.position.set(proj.impactX, (proj.impactY ?? 0) + 0.16, proj.impactZ);
          ring.scale.setScalar(proj.splashRadius || 4.2);
          this.scene.add(ring);
          this.mortarRings.set(proj.id, ring);
        }
        ring.material.opacity = 0.45 + 0.4 * Math.abs(Math.sin(time * 12));
      }
    }

    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!seenProj.has(id)) {
        this.scene.remove(mesh);
        mesh.material.dispose();
        this.projectileMeshes.delete(id);
      }
    }
    for (const [id, ring] of this.mortarRings.entries()) {
      if (!seenMortar.has(id)) {
        this.scene.remove(ring);
        ring.material.dispose();
        this.mortarRings.delete(id);
      }
    }

    // 4. Enemy Telegraph Charge Orb + Laser Sight + Scanned Weakpoint Marker
    const seenTele = new Set();
    const seenWp = new Set();
    for (const enemy of snapshot.enemies ?? []) {
      if (enemy.state === 'telegraph' && enemy.telegraphProgress > 0) {
        seenTele.add(enemy.id);
        let entry = this.telegraphVisuals.get(enemy.id);
        if (!entry) {
          const orbMat = new THREE.MeshBasicMaterial({
            color: '#ff4e3e', transparent: true, opacity: 0.85,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          const orb = new THREE.Mesh(this.orbGeo, orbMat);
          const lineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, -1),
          ]);
          const lineMat = new THREE.LineBasicMaterial({
            color: '#ff5244', transparent: true, opacity: 0.55,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          const line = new THREE.Line(lineGeo, lineMat);
          this.scene.add(orb, line);
          entry = { orb, line, orbMat, lineGeo, lineMat };
          this.telegraphVisuals.set(enemy.id, entry);
        }
        const p = enemy.telegraphProgress;
        entry.orb.position.set(enemy.x, enemy.y + (isOrbit ? 0 : 0.25), enemy.z);
        entry.orb.scale.setScalar((isOrbit ? 2.4 : 0.45) * (0.4 + p * 1.4));
        entry.orbMat.opacity = 0.45 + p * 0.55;

        const posAttr = entry.lineGeo.attributes.position;
        posAttr.setXYZ(0, enemy.x, enemy.y, enemy.z);
        posAttr.setXYZ(1, enemy.telegraphAim.x, enemy.telegraphAim.y, enemy.telegraphAim.z);
        posAttr.needsUpdate = true;
        entry.lineMat.opacity = 0.2 + p * 0.65;
      }

      if (enemy.scanned && enemy.weakpoint) {
        seenWp.add(enemy.id);
        let wpMesh = this.weakpointVisuals.get(enemy.id);
        if (!wpMesh) {
          const wpMat = new THREE.MeshBasicMaterial({
            color: '#ffae38', transparent: true, opacity: 0.88,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          wpMesh = new THREE.Mesh(this.wpGeo, wpMat);
          this.scene.add(wpMesh);
          this.weakpointVisuals.set(enemy.id, wpMesh);
        }
        wpMesh.position.set(enemy.weakpoint.x, enemy.weakpoint.y, enemy.weakpoint.z);
        wpMesh.scale.setScalar(Math.max(0.7, enemy.weakpoint.radius * 1.35));
        wpMesh.rotation.y += dt * 2.8;
        wpMesh.rotation.x += dt * 1.6;
      }
    }

    for (const [id, entry] of this.telegraphVisuals.entries()) {
      if (!seenTele.has(id)) {
        this.scene.remove(entry.orb, entry.line);
        entry.orbMat.dispose();
        entry.lineGeo.dispose();
        entry.lineMat.dispose();
        this.telegraphVisuals.delete(id);
      }
    }
    for (const [id, wpMesh] of this.weakpointVisuals.entries()) {
      if (!seenWp.has(id)) {
        this.scene.remove(wpMesh);
        wpMesh.material.dispose();
        this.weakpointVisuals.delete(id);
      }
    }

    // 5. Transient Shockwaves
    for (let i = this.transientEffects.length - 1; i >= 0; i -= 1) {
      const fx = this.transientEffects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.duration);
      fx.update(t);
      if (fx.age >= fx.duration) {
        fx.dispose();
        this.transientEffects.splice(i, 1);
      }
    }
  }

  dispose() {
    this.scene.remove(this.anchorRing, this.casRing);
    this.anchorRing.geometry.dispose();
    this.anchorRingMat.dispose();
    this.casRing.geometry.dispose();
    this.casRingMat.dispose();

    for (const mesh of this.projectileMeshes.values()) {
      this.scene.remove(mesh);
      mesh.material.dispose();
    }
    this.projectileMeshes.clear();

    for (const ring of this.mortarRings.values()) {
      this.scene.remove(ring);
      ring.material.dispose();
    }
    this.mortarRings.clear();

    for (const entry of this.telegraphVisuals.values()) {
      this.scene.remove(entry.orb, entry.line);
      entry.orbMat.dispose();
      entry.lineGeo.dispose();
      entry.lineMat.dispose();
    }
    this.telegraphVisuals.clear();

    for (const wpMesh of this.weakpointVisuals.values()) {
      this.scene.remove(wpMesh);
      wpMesh.material.dispose();
    }
    this.weakpointVisuals.clear();

    for (const fx of this.transientEffects) fx.dispose();
    this.transientEffects.length = 0;

    this.boltGeo.dispose();
    this.orbGeo.dispose();
    this.missileGeo.dispose();
    this.ringGeo.dispose();
    this.wpGeo.dispose();
  }
}
