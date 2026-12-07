/**
 * ELYSANTHEM Multi-Modal Hyper-Futuristic Ring Traffic System.
 * Zero per-frame heap allocations; 100% InstancedMesh with frustumCulled = false.
 *
 * Three synchronized futuristic transportation tiers matching the Pearl-Ivory + Platinum + Champagne-Gold aesthetic:
 *   1. Ring-Hugging Structural Transit (依托环结构):
 *      - Articulated 5-car Maglev Hyper-Rail Trains gliding bi-directionally along elevated ring spines & twin rim rails
 *      - High-speed Axial Vacuum-Tube Capsules darting across the 700 km width inside translucent viaducts
 *      - Elevated Sanctum & Hub Sky-Bridge Trams
 *   2. Multi-Altitude Aerial Traffic (立体空中飞行):
 *      - Swept-wing Pearl-Silk Aero-Shuttles banking smoothly through 3 curved sky-corridor strata
 *      - Twin-nacelle Orbital Dropships / Freighters running 3D parabolic approach & departure arcs to Starport Terminals
 *      - Tapered high-altitude luminous express flow streams
 *   3. Ground / Surface Traffic (地面交通):
 *      - Autonomous Boulevard Cruisers & Glide-Pods flowing along circumferential avenues, axial boulevards,
 *        and circular civic plaza roundabouts flush with the ring surface
 */

import { mergeBufferGeos } from './ring-architecture.js';
import { evalSineRibbonY, RING_BIOSPHERE_SPEC, sampleTerrainAt } from './ring-biosphere-layout.js';

function createSeededRng(seedStart = 54321) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function xform(geo, { tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  if (tx || ty || tz) geo.translate(tx, ty, tz);
  return geo;
}

// ---------------------------------------------------------------------------
// Composite Futuristic Vehicle Geometries (all nose pointing +Z, dorsal +Y)
// ---------------------------------------------------------------------------

/** Sleek aerodynamic Maglev carriage (pearl ceramic shell + champagne/sapphire light strip) */
function createMaglevCarGeometries(THREE) {
  const hull = mergeBufferGeos(THREE, [
    // Tapered bullet fuselage
    xform(new THREE.CapsuleGeometry(0.11, 0.72, 4, 8), { rx: Math.PI / 2, sx: 1.12, sy: 0.78 }),
    // Aerodynamic dorsal fin keel
    xform(new THREE.BoxGeometry(0.05, 0.06, 0.62), { ty: 0.08 }),
    // Underslung maglev skirt fairing
    xform(new THREE.BoxGeometry(0.18, 0.04, 0.78), { ty: -0.065 }),
  ]);
  const glow = mergeBufferGeos(THREE, [
    // Side panoramic warm-gold window strips & magnetic levitation belly glow
    xform(new THREE.BoxGeometry(0.245, 0.028, 0.66), { ty: 0.01 }),
    xform(new THREE.BoxGeometry(0.14, 0.02, 0.74), { ty: -0.088 }),
  ]);
  return { hull, glow };
}

/** High-speed Axial Vacuum Capsule (streamlined torpedo pod with glowing plasma collar) */
function createAxialCapsuleGeometries(THREE) {
  const hull = mergeBufferGeos(THREE, [
    xform(new THREE.CapsuleGeometry(0.115, 0.86, 5, 8), { rx: Math.PI / 2 }),
  ]);
  const glow = mergeBufferGeos(THREE, [
    xform(new THREE.TorusGeometry(0.125, 0.022, 5, 14), { tz: 0.24 }),
    xform(new THREE.TorusGeometry(0.125, 0.022, 5, 14), { tz: -0.24 }),
    xform(new THREE.SphereGeometry(0.09, 8, 6), { tz: 0.44, sz: 1.4 }),
  ]);
  return { hull, glow };
}

/** Starship-echoing Swept-Wing Aero-Shuttle (crescent delta wings + dark cockpit + ion thruster tail) */
function createAeroShuttleGeometries(THREE) {
  // Custom swept delta wing profile extruded thinly
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.48);
  wingShape.lineTo(0.46, -0.24);
  wingShape.lineTo(0.38, -0.34);
  wingShape.lineTo(0.08, -0.20);
  wingShape.lineTo(-0.08, -0.20);
  wingShape.lineTo(-0.38, -0.34);
  wingShape.lineTo(-0.46, -0.24);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.translate(0, 0.02, 0);

  const hull = mergeBufferGeos(THREE, [
    wingGeo,
    // Sculpted central fuselage spine
    xform(new THREE.CapsuleGeometry(0.085, 0.56, 4, 8), { rx: Math.PI / 2, sy: 0.72, ty: 0.03, tz: 0.04 }),
    // Twin subtle canted vertical winglets
    xform(new THREE.BoxGeometry(0.025, 0.11, 0.22), { tx: 0.36, ty: 0.06, tz: -0.22, rz: -0.32 }),
    xform(new THREE.BoxGeometry(0.025, 0.11, 0.22), { tx: -0.36, ty: 0.06, tz: -0.22, rz: 0.32 }),
  ]);

  const glow = mergeBufferGeos(THREE, [
    // Luminous aft ion thruster bar + subtle leading-edge wingtip nav beacons
    xform(new THREE.BoxGeometry(0.24, 0.042, 0.08), { ty: 0.01, tz: -0.26 }),
    xform(new THREE.SphereGeometry(0.035, 6, 6), { tx: 0.43, ty: 0.02, tz: -0.26 }),
    xform(new THREE.SphereGeometry(0.035, 6, 6), { tx: -0.43, ty: 0.02, tz: -0.26 }),
    // Tapered translucent ion wake needle behind craft
    xform(new THREE.ConeGeometry(0.045, 0.65, 6), { rx: -Math.PI / 2, ty: 0.01, tz: -0.62 }),
  ]);
  return { hull, glow };
}

/** Heavy Twin-Nacelle Orbital Dropship / Starport Freighter */
function createDropshipGeometries(THREE) {
  const hull = mergeBufferGeos(THREE, [
    // Main catamaran pearl-ceramic freight hull
    xform(new THREE.CapsuleGeometry(0.18, 0.96, 5, 10), { rx: Math.PI / 2, sx: 1.35, sy: 0.68 }),
    // Twin outboard brushed-platinum engine nacelles
    xform(new THREE.CapsuleGeometry(0.095, 0.68, 4, 8), { rx: Math.PI / 2, tx: 0.42, ty: -0.02, tz: -0.08 }),
    xform(new THREE.CapsuleGeometry(0.095, 0.68, 4, 8), { rx: Math.PI / 2, tx: -0.42, ty: -0.02, tz: -0.08 }),
    // Swept cross-wing bridge connecting hull and nacelles
    xform(new THREE.BoxGeometry(0.92, 0.055, 0.34), { ty: 0.01, tz: -0.06 }),
    // Dorsal bridge fairing
    xform(new THREE.BoxGeometry(0.24, 0.11, 0.36), { ty: 0.12, tz: 0.16 }),
  ]);

  const glow = mergeBufferGeos(THREE, [
    // Twin glowing thruster rings + ventral hover-pad landing glow + bow beacon
    xform(new THREE.CylinderGeometry(0.08, 0.05, 0.22, 8), { rx: Math.PI / 2, tx: 0.42, ty: -0.02, tz: -0.48 }),
    xform(new THREE.CylinderGeometry(0.08, 0.05, 0.22, 8), { rx: Math.PI / 2, tx: -0.42, ty: -0.02, tz: -0.48 }),
    xform(new THREE.BoxGeometry(0.32, 0.025, 0.56), { ty: -0.12, tz: 0.02 }),
    xform(new THREE.BoxGeometry(0.18, 0.035, 0.06), { ty: 0.13, tz: 0.35 }),
  ]);
  return { hull, glow };
}

/** Ocean-Going Pearl-Jade Eco-Cruiser (streamlined yacht hull + warm-gold deck glow + translucent wake) */
function createOceanCruiserGeometries(THREE) {
  const hull = mergeBufferGeos(THREE, [
    xform(new THREE.CapsuleGeometry(0.14, 1.15, 5, 10), { rx: Math.PI / 2, sx: 1.25, sy: 0.55, ty: 0.06 }),
    xform(new THREE.BoxGeometry(0.24, 0.11, 0.72), { ty: 0.14, tz: -0.04 }),
    xform(new THREE.BoxGeometry(0.16, 0.08, 0.34), { ty: 0.22, tz: 0.06 }),
  ]);
  const glow = mergeBufferGeos(THREE, [
    // 暖金甲板舷窗带 + 船尾浅白V形水波尾迹
    xform(new THREE.BoxGeometry(0.255, 0.025, 0.68), { ty: 0.14, tz: -0.04 }),
    xform(new THREE.ConeGeometry(0.22, 1.65, 6), { rx: -Math.PI / 2, sy: 0.08, ty: 0.02, tz: -1.32 }),
  ]);
  return { hull, glow };
}

/** Ground Autonomous Boulevard Cruiser / Hover-Pod */
function createGroundCruiserGeometries(THREE) {
  const hull = mergeBufferGeos(THREE, [
    xform(new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), { rx: Math.PI / 2, sx: 1.15, sy: 0.62 }),
    xform(new THREE.BoxGeometry(0.14, 0.035, 0.22), { ty: 0.035, tz: -0.02 }),
  ]);
  const glow = mergeBufferGeos(THREE, [
    // Warm-white front light bar + amber/gold rear tail strip
    xform(new THREE.BoxGeometry(0.14, 0.024, 0.045), { ty: 0.005, tz: 0.185 }),
    xform(new THREE.BoxGeometry(0.13, 0.022, 0.045), { ty: 0.005, tz: -0.185 }),
    xform(new THREE.BoxGeometry(0.165, 0.016, 0.24), { ty: -0.035 }),
  ]);
  return { hull, glow };
}

// ---------------------------------------------------------------------------
// Pre-allocated Scratch Math Objects (ZERO GC in per-frame update loop)
// ---------------------------------------------------------------------------
let _scratchInitialized = false;
let _pos;
let _fwd;
let _up;
let _right;
let _orthoUp;
let _basis;
let _mat4;
let _scaleVec;
let _quat;
let _p0;
let _p1;

function ensureScratch(THREE) {
  if (_scratchInitialized) return;
  _scratchInitialized = true;
  _pos = new THREE.Vector3();
  _fwd = new THREE.Vector3();
  _up = new THREE.Vector3();
  _right = new THREE.Vector3();
  _orthoUp = new THREE.Vector3();
  _basis = new THREE.Matrix4();
  _mat4 = new THREE.Matrix4();
  _scaleVec = new THREE.Vector3();
  _quat = new THREE.Quaternion();
  _p0 = new THREE.Vector3();
  _p1 = new THREE.Vector3();
}

/**
 * Compose right-handed matrix with vehicle nose (+Z) along `fwd`, dorsal (+Y) aligned with
 * inward radial `up` (plus optional aerodynamic bank `rollRad` around forward axis),
 * placed at `pos` with scale `(sx, sy, sz)`.
 */
function composeVehicleMatrix(pos, fwd, up, rollRad, sx, sy, sz, outMat) {
  _right.crossVectors(up, fwd);
  if (_right.lengthSq() < 1e-6) {
    _right.set(0, 1, 0).cross(fwd);
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  }
  _right.normalize();
  _orthoUp.crossVectors(fwd, _right).normalize();

  if (rollRad !== 0) {
    const cr = Math.cos(rollRad);
    const sr = Math.sin(rollRad);
    const rx = _right.x; const ry = _right.y; const rz = _right.z;
    const ux = _orthoUp.x; const uy = _orthoUp.y; const uz = _orthoUp.z;
    _right.set(rx * cr + ux * sr, ry * cr + uy * sr, rz * cr + uz * sr);
    _orthoUp.set(ux * cr - rx * sr, uy * cr - ry * sr, uz * cr - rz * sr);
  }

  _basis.makeBasis(_right, _orthoUp, fwd);
  _quat.setFromRotationMatrix(_basis);
  _scaleVec.set(sx, sy, sz);
  outMat.compose(pos, _quat, _scaleVec);
}

/**
 * Evaluate a 3D parabolic starport approach/departure flight trajectory in ringRoot space.
 * u in [0, 1]: descends from upper inner airspace -> flares smoothly at starport apron -> climbs out.
 */
function evalDropshipArc(st, u, R_IN, kmToAx, outPos) {
  // u in [0, 0.45]: approach; [0.45, 0.55]: hover/berth flare; [0.55, 1.0]: departure climb
  const s = (u - 0.5) * 2.0; // -1..+1
  const s2 = s * s;
  const elev = 0.85 + st.peakElev * Math.pow(Math.abs(s), 1.65);
  const ang = st.portAng + s * st.arcAngSpan + Math.sin(s * Math.PI) * st.lateralCurve;
  const axKm = st.portAxKm + s * st.axDriftKm + (1.0 - s2) * 0.0;
  const r = R_IN - elev;
  outPos.set(Math.cos(ang) * r, kmToAx(axKm), Math.sin(ang) * r);
}

/**
 * Build and animate the complete multi-modal futuristic transportation network on `ringRoot`.
 */
export function createRingTrafficSystem({
  THREE,
  ringRoot,
  materials,
  R_IN = 1390.0,
  kmToAx,
  spineBandsKm,
  axialViaductAngles,
  starports,
}) {
  ensureScratch(THREE);
  const rnd = createSeededRng(20261206);
  const trafficGroup = new THREE.Group();
  trafficGroup.name = 'Ring_HyperFuture_Traffic';
  const mesoTrafficGroup = new THREE.Group();
  mesoTrafficGroup.name = 'Ring_Traffic_Meso';
  const microTrafficGroup = new THREE.Group();
  microTrafficGroup.name = 'Ring_Traffic_Micro';
  trafficGroup.add(mesoTrafficGroup, microTrafficGroup);
  let lodShowMeso = true;
  let lodShowMicro = true;

  // Shared traffic glow material (per-instance tinted champagne-gold / warm-white / ice-sapphire)
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  const streamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const colChampagne = new THREE.Color(0xffe09a);
  const colWarmIvory = new THREE.Color(0xfff4d6);
  const colIceSapphire = new THREE.Color(0x88dcff);
  const colAmberTail = new THREE.Color(0xffc066);

  // ---------------------------------------------------------------------------
  // 1. RING-HUGGING: Articulated 5-car Maglev Hyper-Rail Trains (48 trains = 240 cars)
  // ---------------------------------------------------------------------------
  const trainCount = 48;
  const carsPerTrain = 5;
  const totalMaglevCars = trainCount * carsPerTrain;
  const maglevGeos = createMaglevCarGeometries(THREE);
  const maglevHullInst = new THREE.InstancedMesh(maglevGeos.hull, materials.pearl, totalMaglevCars);
  const maglevGlowInst = new THREE.InstancedMesh(maglevGeos.glow, glowMat, totalMaglevCars);
  maglevHullInst.frustumCulled = false;
  maglevGlowInst.frustumCulled = false;

  const maglevTrains = [];
  for (let t = 0; t < trainCount; t += 1) {
    // 均匀绑定至中轴脊线 (y = 0) 及双相位正弦主廊 (phase = 0, phase = PI)
    const trackMode = t % 3; // 0: y=0 spine, 1: sine(0), 2: sine(PI)
    const dir = t % 2 === 0 ? 1 : -1;
    // Concentrate extra trains near hero sector (-0.35..+0.35) while spanning full 360 deg
    const baseAng = t < 24
      ? ((t / 24 - 0.5) * 0.68 + (rnd() - 0.5) * 0.02)
      : (rnd() * Math.PI * 2);
    const laneOffset = dir > 0 ? 0.24 : -0.24; // twin track offset along axial Y
    const speed = dir * (0.011 + rnd() * 0.012); // ~15-32 units/sec along R_IN
    const isExpress = t % 3 === 0;
    maglevTrains.push({
      trackMode,
      laneOffset,
      elev: 1.05,
      ang: (baseAng + Math.PI * 2) % (Math.PI * 2),
      speed,
      dir,
      carSpacingAng: 0.00072, // ~1.0 unit center-to-center spacing along R=1390
      scale: isExpress ? 1.18 : 0.98,
    });
    for (let c = 0; c < carsPerTrain; c += 1) {
      const idx = t * carsPerTrain + c;
      maglevGlowInst.setColorAt(idx, c === 0 ? colWarmIvory : (trackMode > 0 ? colChampagne : colIceSapphire));
    }
  }
  if (maglevGlowInst.instanceColor) maglevGlowInst.instanceColor.needsUpdate = true;
  mesoTrafficGroup.add(maglevHullInst, maglevGlowInst);

  // ---------------------------------------------------------------------------
  // 2. RING-HUGGING: Axial Cross-Ring Vacuum-Tube Capsules (72 capsules)
  // ---------------------------------------------------------------------------
  const axialCount = 72;
  const axialGeos = createAxialCapsuleGeometries(THREE);
  const axialHullInst = new THREE.InstancedMesh(axialGeos.hull, materials.platinum, axialCount);
  const axialGlowInst = new THREE.InstancedMesh(axialGeos.glow, glowMat, axialCount);
  axialHullInst.frustumCulled = false;
  axialGlowInst.frustumCulled = false;

  const AX_SPAN = Math.max(32.0, (RING_BIOSPHERE_SPEC.HALF_W || 140.0) - 8.0); // 132.0 across 2,800 km

  const axialCapsules = [];
  for (let i = 0; i < axialCount; i += 1) {
    const ang = axialViaductAngles[i % axialViaductAngles.length];
    const dir = i % 2 === 0 ? 1 : -1;
    axialCapsules.push({
      ang,
      cosA: Math.cos(ang),
      sinA: Math.sin(ang),
      elev: 1.65,
      axY: -32.5 + rnd() * 65.0,
      dir,
      speed: dir * (7.5 + rnd() * 8.5), // crosses central vacuum viaducts briskly
      scale: 0.95 + rnd() * 0.25,
    });
    axialGlowInst.setColorAt(i, i % 3 === 0 ? colChampagne : colIceSapphire);
  }
  if (axialGlowInst.instanceColor) axialGlowInst.instanceColor.needsUpdate = true;
  microTrafficGroup.add(axialHullInst, axialGlowInst);

  // ---------------------------------------------------------------------------
  // 3. AERIAL: Swept-Wing Aero-Shuttles across 3 Curved Sky-Corridor Strata (260 craft)
  // ---------------------------------------------------------------------------
  const aeroCount = 260;
  const aeroGeos = createAeroShuttleGeometries(THREE);
  const aeroHullInst = new THREE.InstancedMesh(aeroGeos.hull, materials.pearl, aeroCount);
  const aeroGlowInst = new THREE.InstancedMesh(aeroGeos.glow, glowMat, aeroCount);
  aeroHullInst.frustumCulled = false;
  aeroGlowInst.frustumCulled = false;

  const aeroShuttles = [];
  const aeroStrata = [
    { elev: 3.1, speedMin: 0.012, speedSpan: 0.010, scMin: 0.72, scSpan: 0.30 },
    { elev: 6.4, speedMin: 0.018, speedSpan: 0.014, scMin: 0.88, scSpan: 0.42 },
    { elev: 11.4, speedMin: 0.026, speedSpan: 0.018, scMin: 1.05, scSpan: 0.55 },
  ];
  for (let i = 0; i < aeroCount; i += 1) {
    const stratumIdx = i % 3;
    const stDef = aeroStrata[stratumIdx];
    const dir = i % 2 === 0 ? 1 : -1;
    const isHeroCorridor = i < 150;
    const isSanctumOrbit = i >= 224; // 36 craft gracefully orbiting Central Sanctum sky-ring!
    const ang = isHeroCorridor
      ? ((rnd() - 0.5) * 0.64 + Math.PI * 2) % (Math.PI * 2)
      : rnd() * Math.PI * 2;
    const baseAxY = isHeroCorridor
      ? (-110.0 + rnd() * 220.0)
      : (-AX_SPAN + rnd() * (AX_SPAN * 2.0));
    aeroShuttles.push({
      isSanctumOrbit,
      orbitRadiusKm: 42.0 + rnd() * 52.0,
      orbitElev: 3.4 + rnd() * 4.8,
      orbitPhase: rnd() * Math.PI * 2,
      orbitSpeed: dir * (0.28 + rnd() * 0.24),
      ang,
      baseAxY,
      elev: stDef.elev + (rnd() - 0.5) * 1.4,
      speed: dir * (stDef.speedMin + rnd() * stDef.speedSpan),
      weaveAmp: 0.8 + rnd() * 2.2,
      weaveFreq: 0.35 + rnd() * 0.45,
      weavePhase: rnd() * Math.PI * 2,
      scale: stDef.scMin + rnd() * stDef.scSpan,
    });
    aeroGlowInst.setColorAt(i, i % 5 < 3 ? colChampagne : colIceSapphire);
  }
  if (aeroGlowInst.instanceColor) aeroGlowInst.instanceColor.needsUpdate = true;
  microTrafficGroup.add(aeroHullInst, aeroGlowInst);

  // ---------------------------------------------------------------------------
  // 4. AERIAL: Twin-Nacelle Orbital Dropships / Freighters (48 heavy vessels)
  // Running graceful 3D parabolic approach & departure trajectories to Starport Terminals!
  // ---------------------------------------------------------------------------
  const dropshipCount = 48;
  const dropshipGeos = createDropshipGeometries(THREE);
  const dropshipHullInst = new THREE.InstancedMesh(dropshipGeos.hull, materials.platinum, dropshipCount);
  const dropshipGlowInst = new THREE.InstancedMesh(dropshipGeos.glow, glowMat, dropshipCount);
  dropshipHullInst.frustumCulled = false;
  dropshipGlowInst.frustumCulled = false;

  const dropships = [];
  for (let i = 0; i < dropshipCount; i += 1) {
    const port = starports[i % starports.length];
    const dir = i % 2 === 0 ? 1 : -1;
    dropships.push({
      portAxKm: port.axKm,
      portAng: port.ang,
      peakElev: 18.0 + rnd() * 24.0,
      arcAngSpan: dir * (0.018 + rnd() * 0.020),
      lateralCurve: (rnd() - 0.5) * 0.008,
      axDriftKm: (rnd() - 0.5) * 44.0,
      phase: rnd(),
      cycleSpeed: 0.032 + rnd() * 0.024, // smooth 18-30s approach/berth/departure cycle
      scale: 0.95 + rnd() * 0.50,
    });
    dropshipGlowInst.setColorAt(i, i % 3 === 0 ? colIceSapphire : colChampagne);
  }
  if (dropshipGlowInst.instanceColor) dropshipGlowInst.instanceColor.needsUpdate = true;
  microTrafficGroup.add(dropshipHullInst, dropshipGlowInst);

  // ---------------------------------------------------------------------------
  // 5. GROUND / SURFACE: Autonomous Boulevard Cruisers & Plaza Glide-Pods (320 vehicles)
  // ---------------------------------------------------------------------------
  const groundCount = 320;
  const groundGeos = createGroundCruiserGeometries(THREE);
  const groundHullInst = new THREE.InstancedMesh(groundGeos.hull, materials.pearl, groundCount);
  const groundGlowInst = new THREE.InstancedMesh(groundGeos.glow, glowMat, groundCount);
  groundHullInst.frustumCulled = false;
  groundGlowInst.frustumCulled = false;

  const groundCruisers = [];
  const avenueBandsKm = [86.3, 139.5, 225.9, 366.8, 511.9, 596.9];
  const roundabouts = [
    { axKm: 225.9, ang: 0.0, rad: 8.6, elev: 0.22 },   // Central Sanctum Grand Plaza Ring
    { axKm: 225.9, ang: 0.0, rad: 12.2, elev: 0.20 },  // Central Sanctum Outer Boulevard Ring
    { axKm: 139.5, ang: 0.0, rad: 4.8, elev: 0.20 },   // Main Starport Terminal Roundabout
    { axKm: 511.9, ang: 0.0, rad: 5.4, elev: 0.20 },   // Secondary Hub Beta Roundabout
    { axKm: 86.3, ang: 0.0, rad: 4.8, elev: 0.20 },    // Secondary Hub Alpha Roundabout
  ];

  for (let i = 0; i < groundCount; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    if (i < 80) {
      // Circular Civic Plaza Roundabouts
      const rb = roundabouts[i % roundabouts.length];
      groundCruisers.push({
        mode: 'roundabout',
        centerAxY: kmToAx(rb.axKm),
        centerAng: rb.ang,
        rad: rb.rad + (dir > 0 ? 0.45 : -0.45),
        elev: rb.elev,
        phase: (i / 80) * Math.PI * 2 + rnd() * 0.4,
        speed: dir * (0.34 + rnd() * 0.22),
        scale: 0.92 + rnd() * 0.28,
      });
    } else if (i < 240) {
      // Circumferential Ground Grand Boulevards (bi-directional inner/outer lanes)
      const bandKm = avenueBandsKm[i % avenueBandsKm.length];
      const laneOffset = dir * (1.2 + (i % 3) * 0.65);
      const nearHero = i < 190;
      groundCruisers.push({
        mode: 'circum',
        axY: kmToAx(bandKm) + laneOffset,
        ang: nearHero ? ((rnd() - 0.5) * 0.24 + Math.PI * 2) % (Math.PI * 2) : rnd() * Math.PI * 2,
        elev: 0.16,
        speed: dir * (0.0032 + rnd() * 0.0028),
        scale: 0.90 + rnd() * 0.30,
      });
    } else {
      // Axial Cross-Ring Ground Boulevards connecting the 700 km bands
      const sectorAng = i < 290
        ? ((i % 9) - 4) * 0.016
        : (rnd() * Math.PI * 2);
      groundCruisers.push({
        mode: 'axial',
        ang: (sectorAng + Math.PI * 2) % (Math.PI * 2),
        laneAngOffset: dir * 0.00055,
        axY: -31.0 + rnd() * 62.0,
        elev: 0.16,
        speed: dir * (2.6 + rnd() * 2.4),
        scale: 0.90 + rnd() * 0.28,
      });
    }
    groundGlowInst.setColorAt(i, i % 4 === 0 ? colWarmIvory : (i % 4 === 1 ? colChampagne : (i % 4 === 2 ? colAmberTail : colIceSapphire)));
  }
  if (groundGlowInst.instanceColor) groundGlowInst.instanceColor.needsUpdate = true;
  microTrafficGroup.add(groundHullInst, groundGlowInst);

  // ---------------------------------------------------------------------------
  // 6. HIGH-ALTITUDE EXPRESS SKY-CORRIDOR LIGHT STREAMS (160 subtle tapered wakes)
  // 绑定至中轴脊线 (y = 0) 及双相位正弦主廊，俯瞰如流动的黄金血脉！
  // ---------------------------------------------------------------------------
  const streamCount = 160;
  const streamGeo = xform(new THREE.BoxGeometry(0.09, 0.038, 2.55), { tz: 0 });
  const streamInst = new THREE.InstancedMesh(streamGeo, streamMat, streamCount);
  streamInst.frustumCulled = false;

  const skyStreams = [];
  for (let i = 0; i < streamCount; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const isAxial = i % 8 === 0;
    const sineTrack = i % 3; // 0: y=0 spine, 1: sine(0), 2: sine(PI)
    skyStreams.push({
      isAxial,
      sineTrack,
      laneOffset: (rnd() - 0.5) * 1.1,
      elev: 2.2 + (i % 4) * 2.2,
      axY: -AX_SPAN + rnd() * (AX_SPAN * 2.0),
      ang: i < 96 ? ((rnd() - 0.5) * 0.65 + Math.PI * 2) % (Math.PI * 2) : rnd() * Math.PI * 2,
      speed: dir * (isAxial ? (16.0 + rnd() * 14.0) : (0.018 + rnd() * 0.022)),
      dir,
      lenScale: 0.9 + rnd() * 1.5,
    });
    streamInst.setColorAt(i, sineTrack === 0 ? colIceSapphire : colChampagne);
  }
  if (streamInst.instanceColor) streamInst.instanceColor.needsUpdate = true;
  mesoTrafficGroup.add(streamInst);

  // ---------------------------------------------------------------------------
  // 7. OCEAN SURFACE: 36 Pearl-Jade Eco-Cruisers sailing across open ocean bays
  // 严格通过 sampleTerrainAt 选定纯海域航线并巡航，绝不冲上陆地，远景随 micro 隐藏
  // ---------------------------------------------------------------------------
  const cruiserTarget = 36;
  const cruiserSeeds = [];
  for (let attempt = 0; attempt < 900 && cruiserSeeds.length < cruiserTarget; attempt += 1) {
    const isHero = cruiserSeeds.length < 18;
    const ang = isHero
      ? ((-0.26 + rnd() * 0.52) + Math.PI * 2) % (Math.PI * 2)
      : (rnd() * Math.PI * 2);
    const axY = -92.0 + rnd() * 184.0;
    const t0 = sampleTerrainAt(ang, axY);
    if (t0.zone !== 'ocean' || (t0.oceanDepth || 0) < 0.16) continue;
    // 确保短航线范围内均为海域，避免船体穿入海岸线
    const radLoop = 2.6 + rnd() * 3.8;
    let allOcean = true;
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const testY = axY + Math.sin(a) * radLoop;
      const testAng = ((ang + (Math.cos(a) * radLoop) / R_IN) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const tk = sampleTerrainAt(testAng, testY);
      if (tk.zone !== 'ocean') {
        allOcean = false;
        break;
      }
    }
    if (!allOcean) continue;
    const dir = cruiserSeeds.length % 2 === 0 ? 1 : -1;
    cruiserSeeds.push({
      centerAng: ang,
      centerAxY: axY,
      radLoop,
      phase: rnd() * Math.PI * 2,
      speed: dir * (0.14 + rnd() * 0.12),
      scale: 0.95 + rnd() * 0.55,
    });
  }
  const oceanCruiserCount = cruiserSeeds.length;
  const cruiserGeos = createOceanCruiserGeometries(THREE);
  const cruiserWakeMat = new THREE.MeshBasicMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const cruiserHullInst = oceanCruiserCount > 0
    ? new THREE.InstancedMesh(cruiserGeos.hull, materials.pearl, oceanCruiserCount)
    : null;
  const cruiserWakeInst = oceanCruiserCount > 0
    ? new THREE.InstancedMesh(cruiserGeos.glow, cruiserWakeMat, oceanCruiserCount)
    : null;
  if (cruiserHullInst && cruiserWakeInst) {
    cruiserHullInst.frustumCulled = false;
    cruiserWakeInst.frustumCulled = false;
    microTrafficGroup.add(cruiserHullInst, cruiserWakeInst);
  }

  ringRoot.add(trafficGroup);

  const evalTrackY = (trackMode, theta, laneOffset = 0) => {
    if (trackMode === 1) return evalSineRibbonY(theta, 0, RING_BIOSPHERE_SPEC.PRIMARY_AMP_Y) + laneOffset;
    if (trackMode === 2) return evalSineRibbonY(theta, Math.PI, RING_BIOSPHERE_SPEC.PRIMARY_AMP_Y) + laneOffset;
    return laneOffset;
  };

  function setLodVisibility(showMeso, showMicro) {
    lodShowMeso = Boolean(showMeso);
    lodShowMicro = Boolean(showMicro);
    mesoTrafficGroup.visible = lodShowMeso;
    microTrafficGroup.visible = lodShowMicro;
    trafficGroup.visible = lodShowMeso || lodShowMicro;
  }

  // ---------------------------------------------------------------------------
  // Zero-GC Per-Frame Update Controller
  // ---------------------------------------------------------------------------
  let elapsed = 0;

  function update(dt) {
    if (!lodShowMeso && !lodShowMicro) return;
    const step = Math.min(Math.max(dt || 0.016, 0.0), 0.1);
    elapsed += step;

    // 1. Update Articulated Maglev Hyper-Rail Trains (bound to y=0 spine & dual-phase sine ribbons)
    if (lodShowMeso) {
      for (let t = 0; t < trainCount; t += 1) {
        const tr = maglevTrains[t];
        tr.ang += tr.speed * step;
        const r = R_IN - tr.elev;
        for (let c = 0; c < carsPerTrain; c += 1) {
          const carAng = tr.ang - tr.dir * c * tr.carSpacingAng;
          const nextAng = carAng + tr.dir * 0.0005;
          const ca = Math.cos(carAng);
          const sa = Math.sin(carAng);
          const y0 = evalTrackY(tr.trackMode, carAng, tr.laneOffset);
          const y1 = evalTrackY(tr.trackMode, nextAng, tr.laneOffset);
          _pos.set(ca * r, y0, sa * r);
          _p1.set(Math.cos(nextAng) * r, y1, Math.sin(nextAng) * r);
          _fwd.subVectors(_p1, _pos).normalize();
          _up.set(-ca, 0, -sa);
          const sc = c === 0 ? tr.scale * 1.06 : tr.scale;
          composeVehicleMatrix(_pos, _fwd, _up, 0, sc, sc, sc, _mat4);
          const idx = t * carsPerTrain + c;
          maglevHullInst.setMatrixAt(idx, _mat4);
          maglevGlowInst.setMatrixAt(idx, _mat4);
        }
      }
      maglevHullInst.instanceMatrix.needsUpdate = true;
      maglevGlowInst.instanceMatrix.needsUpdate = true;
    }

    if (!lodShowMicro) {
      // 中景模式仅刷新高架正弦流光与磁浮列车，跳过不可见微交通节省 CPU
      for (let i = 0; i < streamCount; i += 1) {
        const sk = skyStreams[i];
        if (sk.isAxial) {
          sk.axY += sk.speed * step;
          if (sk.axY > AX_SPAN) sk.axY = -AX_SPAN;
          if (sk.axY < -AX_SPAN) sk.axY = AX_SPAN;
          const r = R_IN - sk.elev;
          const ca = Math.cos(sk.ang);
          const sa = Math.sin(sk.ang);
          _pos.set(ca * r, sk.axY, sa * r);
          _up.set(-ca, 0, -sa);
          _fwd.set(0, sk.dir, 0);
        } else {
          sk.ang += sk.speed * step;
          const nextAng = sk.ang + sk.dir * 0.0008;
          const r = R_IN - sk.elev;
          const ca = Math.cos(sk.ang);
          const sa = Math.sin(sk.ang);
          const y0 = evalTrackY(sk.sineTrack, sk.ang, sk.laneOffset);
          const y1 = evalTrackY(sk.sineTrack, nextAng, sk.laneOffset);
          _pos.set(ca * r, y0, sa * r);
          _p1.set(Math.cos(nextAng) * r, y1, Math.sin(nextAng) * r);
          _fwd.subVectors(_p1, _pos).normalize();
          _up.set(-ca, 0, -sa);
        }
        composeVehicleMatrix(_pos, _fwd, _up, 0, 1.0, 1.0, sk.lenScale, _mat4);
        streamInst.setMatrixAt(i, _mat4);
      }
      streamInst.instanceMatrix.needsUpdate = true;
      return;
    }

    // 2. Update Axial Cross-Ring Vacuum Capsules
    for (let i = 0; i < axialCount; i += 1) {
      const cap = axialCapsules[i];
      cap.axY += cap.speed * step;
      if (cap.axY > 33.2) cap.axY = -33.2;
      if (cap.axY < -33.2) cap.axY = 33.2;
      const r = R_IN - cap.elev;
      _pos.set(cap.cosA * r, cap.axY, cap.sinA * r);
      _up.set(-cap.cosA, 0, -cap.sinA);
      _fwd.set(0, cap.dir, 0);
      composeVehicleMatrix(_pos, _fwd, _up, 0, cap.scale, cap.scale, cap.scale, _mat4);
      axialHullInst.setMatrixAt(i, _mat4);
      axialGlowInst.setMatrixAt(i, _mat4);
    }
    axialHullInst.instanceMatrix.needsUpdate = true;
    axialGlowInst.instanceMatrix.needsUpdate = true;

    // 3. Update Swept-Wing Aero-Shuttles (3 curved sky strata + Sanctum orbital patrol)
    for (let i = 0; i < aeroCount; i += 1) {
      const sh = aeroShuttles[i];
      if (sh.isSanctumOrbit) {
        sh.orbitPhase += sh.orbitSpeed * step;
        const nextPhase = sh.orbitPhase + (sh.orbitSpeed > 0 ? 0.02 : -0.02);
        const rOrbit = R_IN - sh.orbitElev;
        const ax0 = kmToAx(225.9 + Math.cos(sh.orbitPhase) * sh.orbitRadiusKm);
        const ang0 = (Math.sin(sh.orbitPhase) * sh.orbitRadiusKm) / (R_IN * 10.0);
        const ax1 = kmToAx(225.9 + Math.cos(nextPhase) * sh.orbitRadiusKm);
        const ang1 = (Math.sin(nextPhase) * sh.orbitRadiusKm) / (R_IN * 10.0);
        const ca = Math.cos(ang0);
        const sa = Math.sin(ang0);
        _pos.set(ca * rOrbit, ax0, sa * rOrbit);
        _p1.set(Math.cos(ang1) * rOrbit, ax1, Math.sin(ang1) * rOrbit);
        _fwd.subVectors(_p1, _pos).normalize();
        _up.set(-ca, 0, -sa);
        const bank = sh.orbitSpeed > 0 ? 0.34 : -0.34;
        composeVehicleMatrix(_pos, _fwd, _up, bank, sh.scale, sh.scale, sh.scale, _mat4);
      } else {
        sh.ang += sh.speed * step;
        const weave = Math.sin(elapsed * sh.weaveFreq + sh.weavePhase);
        const weaveDeriv = Math.cos(elapsed * sh.weaveFreq + sh.weavePhase) * sh.weaveFreq * sh.weaveAmp;
        const axY = sh.baseAxY + weave * sh.weaveAmp;
        const r = R_IN - sh.elev;
        const ca = Math.cos(sh.ang);
        const sa = Math.sin(sh.ang);
        _pos.set(ca * r, axY, sa * r);
        _up.set(-ca, 0, -sa);
        // Combine circumferential velocity with axial lane-weaving velocity for realistic heading & banking
        const circumSpeed = sh.speed * r;
        _fwd.set(-sa * circumSpeed, weaveDeriv, ca * circumSpeed).normalize();
        const bank = Math.max(-0.42, Math.min(0.42, -weave * 0.24 * Math.sign(sh.speed)));
        composeVehicleMatrix(_pos, _fwd, _up, bank, sh.scale, sh.scale, sh.scale, _mat4);
      }
      aeroHullInst.setMatrixAt(i, _mat4);
      aeroGlowInst.setMatrixAt(i, _mat4);
    }
    aeroHullInst.instanceMatrix.needsUpdate = true;
    aeroGlowInst.instanceMatrix.needsUpdate = true;

    // 4. Update Twin-Nacelle Orbital Dropships (3D parabolic approach & departure trajectories)
    for (let i = 0; i < dropshipCount; i += 1) {
      const ds = dropships[i];
      ds.phase = (ds.phase + ds.cycleSpeed * step) % 1.0;
      const u0 = ds.phase;
      const u1 = Math.min(0.999, u0 + 0.008);
      evalDropshipArc(ds, u0, R_IN, kmToAx, _p0);
      evalDropshipArc(ds, u1, R_IN, kmToAx, _p1);
      _fwd.subVectors(_p1, _p0);
      if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
      else _fwd.normalize();
      const invR = 1.0 / Math.max(1.0, Math.hypot(_p0.x, _p0.z));
      _up.set(-_p0.x * invR, 0, -_p0.z * invR);
      // Smooth slight bank during turn-in
      const bank = Math.sin(u0 * Math.PI * 2) * 0.16;
      composeVehicleMatrix(_p0, _fwd, _up, bank, ds.scale, ds.scale, ds.scale, _mat4);
      dropshipHullInst.setMatrixAt(i, _mat4);
      dropshipGlowInst.setMatrixAt(i, _mat4);
    }
    dropshipHullInst.instanceMatrix.needsUpdate = true;
    dropshipGlowInst.instanceMatrix.needsUpdate = true;

    // 5. Update Ground Autonomous Boulevard Cruisers & Plaza Roundabout Pods
    for (let i = 0; i < groundCount; i += 1) {
      const gc = groundCruisers[i];
      const r = R_IN - gc.elev;
      if (gc.mode === 'roundabout') {
        gc.phase += gc.speed * step;
        const nextP = gc.phase + (gc.speed > 0 ? 0.03 : -0.03);
        const ax0 = gc.centerAxY + Math.cos(gc.phase) * gc.rad;
        const ang0 = gc.centerAng + (Math.sin(gc.phase) * gc.rad) / R_IN;
        const ax1 = gc.centerAxY + Math.cos(nextP) * gc.rad;
        const ang1 = gc.centerAng + (Math.sin(nextP) * gc.rad) / R_IN;
        const ca = Math.cos(ang0);
        const sa = Math.sin(ang0);
        _pos.set(ca * r, ax0, sa * r);
        _p1.set(Math.cos(ang1) * r, ax1, Math.sin(ang1) * r);
        _fwd.subVectors(_p1, _pos).normalize();
        _up.set(-ca, 0, -sa);
      } else if (gc.mode === 'circum') {
        gc.ang += gc.speed * step;
        const ca = Math.cos(gc.ang);
        const sa = Math.sin(gc.ang);
        const dir = gc.speed >= 0 ? 1 : -1;
        _pos.set(ca * r, gc.axY, sa * r);
        _up.set(-ca, 0, -sa);
        _fwd.set(-sa * dir, 0, ca * dir);
      } else {
        gc.axY += gc.speed * step;
        if (gc.axY > 32.0) gc.axY = -32.0;
        if (gc.axY < -32.0) gc.axY = 32.0;
        const ang = gc.ang + gc.laneAngOffset;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const dir = gc.speed >= 0 ? 1 : -1;
        _pos.set(ca * r, gc.axY, sa * r);
        _up.set(-ca, 0, -sa);
        _fwd.set(0, dir, 0);
      }
      composeVehicleMatrix(_pos, _fwd, _up, 0, gc.scale, gc.scale, gc.scale, _mat4);
      groundHullInst.setMatrixAt(i, _mat4);
      groundGlowInst.setMatrixAt(i, _mat4);
    }
    groundHullInst.instanceMatrix.needsUpdate = true;
    groundGlowInst.instanceMatrix.needsUpdate = true;

    // 6. Update High-Altitude Express Sky-Corridor Light Streams (aligned to dual-phase sine ribbons)
    if (lodShowMeso) {
      for (let i = 0; i < streamCount; i += 1) {
        const sk = skyStreams[i];
        if (sk.isAxial) {
          sk.axY += sk.speed * step;
          if (sk.axY > AX_SPAN) sk.axY = -AX_SPAN;
          if (sk.axY < -AX_SPAN) sk.axY = AX_SPAN;
          const r = R_IN - sk.elev;
          const ca = Math.cos(sk.ang);
          const sa = Math.sin(sk.ang);
          _pos.set(ca * r, sk.axY, sa * r);
          _up.set(-ca, 0, -sa);
          _fwd.set(0, sk.dir, 0);
        } else {
          sk.ang += sk.speed * step;
          const nextAng = sk.ang + sk.dir * 0.0008;
          const r = R_IN - sk.elev;
          const ca = Math.cos(sk.ang);
          const sa = Math.sin(sk.ang);
          const y0 = evalTrackY(sk.sineTrack, sk.ang, sk.laneOffset);
          const y1 = evalTrackY(sk.sineTrack, nextAng, sk.laneOffset);
          _pos.set(ca * r, y0, sa * r);
          _p1.set(Math.cos(nextAng) * r, y1, Math.sin(nextAng) * r);
          _fwd.subVectors(_p1, _pos).normalize();
          _up.set(-ca, 0, -sa);
        }
        composeVehicleMatrix(_pos, _fwd, _up, 0, 1.0, 1.0, sk.lenScale, _mat4);
        streamInst.setMatrixAt(i, _mat4);
      }
      streamInst.instanceMatrix.needsUpdate = true;
    }

    // 7. Update Ocean-Going Pearl-Jade Eco-Cruisers
    if (cruiserHullInst && cruiserWakeInst && oceanCruiserCount > 0) {
      const rSea = R_IN - 0.14;
      for (let i = 0; i < oceanCruiserCount; i += 1) {
        const cr = cruiserSeeds[i];
        cr.phase += cr.speed * step;
        const nextP = cr.phase + (cr.speed > 0 ? 0.03 : -0.03);
        const ax0 = cr.centerAxY + Math.sin(cr.phase) * cr.radLoop;
        const ang0 = cr.centerAng + (Math.cos(cr.phase) * cr.radLoop) / R_IN;
        const ax1 = cr.centerAxY + Math.sin(nextP) * cr.radLoop;
        const ang1 = cr.centerAng + (Math.cos(nextP) * cr.radLoop) / R_IN;
        const ca = Math.cos(ang0);
        const sa = Math.sin(ang0);
        _pos.set(ca * rSea, ax0, sa * rSea);
        _p1.set(Math.cos(ang1) * rSea, ax1, Math.sin(ang1) * rSea);
        _fwd.subVectors(_p1, _pos).normalize();
        _up.set(-ca, 0, -sa);
        composeVehicleMatrix(_pos, _fwd, _up, 0, cr.scale, cr.scale, cr.scale, _mat4);
        cruiserHullInst.setMatrixAt(i, _mat4);
        cruiserWakeInst.setMatrixAt(i, _mat4);
      }
      cruiserHullInst.instanceMatrix.needsUpdate = true;
      cruiserWakeInst.instanceMatrix.needsUpdate = true;
    }
  }

  // Run one initial tick immediately so all vehicles sit cleanly in valid positions on frame 0
  update(0.016);

  return {
    group: trafficGroup,
    mesoGroup: mesoTrafficGroup,
    microGroup: microTrafficGroup,
    setLodVisibility,
    update,
    stats: {
      maglevTrains: trainCount,
      maglevCars: totalMaglevCars,
      axialCapsules: axialCount,
      aeroShuttles: aeroCount,
      orbitalDropships: dropshipCount,
      groundCruisers: groundCount,
      skyStreams: streamCount,
      oceanCruisers: oceanCruiserCount,
      totalVehicles: totalMaglevCars + axialCount + aeroCount + dropshipCount + groundCount + streamCount + oceanCruiserCount,
    },
  };
}
