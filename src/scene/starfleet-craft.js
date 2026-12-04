import * as THREE from 'three';
import { createCompositeArmorMaps, createRadiatorLouverMaps } from './pbr-materials.js';

function mk(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function createSideMarkingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e8e0d2';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle composite panel seams & graphite upper border
  ctx.fillStyle = '#333840';
  ctx.fillRect(0, 0, 512, 22);
  ctx.strokeStyle = 'rgba(54, 58, 66, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 24, 504, 100);
  ctx.beginPath();
  ctx.moveTo(156, 24);
  ctx.lineTo(156, 124);
  ctx.moveTo(372, 24);
  ctx.lineTo(372, 124);
  ctx.stroke();

  // Safety orange slash & EX-27 tactical stencil
  ctx.fillStyle = '#e66a20';
  ctx.beginPath();
  ctx.moveTo(28, 86);
  ctx.lineTo(54, 46);
  ctx.lineTo(106, 46);
  ctx.lineTo(80, 86);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#23272d';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('EX-27', 176, 88);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#5c6068';
  ctx.fillText('ORION // EXPLORATION', 178, 112);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build a smooth continuous multi-station chined spacecraft hull via orthographic cross-sections.
 * Stations run from sharp nose (-Z) to tail (+Z); winding produces outward-facing normals.
 */
function buildLoftedHull() {
  const stations = [
    { z: -3.08, yTop: 0.24, yUpper: 0.21, yChine: 0.16, yLower: 0.12, yBot: 0.10, hwDeck: 0.05, hwChine: 0.09, hwKeel: 0.04 },
    { z: -2.62, yTop: 0.34, yUpper: 0.29, yChine: 0.19, yLower: 0.11, yBot: 0.07, hwDeck: 0.16, hwChine: 0.28, hwKeel: 0.16 },
    { z: -1.96, yTop: 0.46, yUpper: 0.39, yChine: 0.22, yLower: 0.08, yBot: 0.03, hwDeck: 0.28, hwChine: 0.46, hwKeel: 0.29 },
    { z: -1.18, yTop: 0.72, yUpper: 0.56, yChine: 0.25, yLower: 0.05, yBot: -0.02, hwDeck: 0.35, hwChine: 0.58, hwKeel: 0.38 },
    { z: -0.32, yTop: 0.76, yUpper: 0.62, yChine: 0.26, yLower: 0.04, yBot: -0.04, hwDeck: 0.39, hwChine: 0.64, hwKeel: 0.44 },
    { z: 0.58, yTop: 0.76, yUpper: 0.63, yChine: 0.26, yLower: 0.04, yBot: -0.04, hwDeck: 0.40, hwChine: 0.64, hwKeel: 0.45 },
    { z: 1.48, yTop: 0.70, yUpper: 0.58, yChine: 0.25, yLower: 0.05, yBot: -0.02, hwDeck: 0.36, hwChine: 0.58, hwKeel: 0.40 },
    { z: 2.18, yTop: 0.54, yUpper: 0.44, yChine: 0.22, yLower: 0.08, yBot: 0.02, hwDeck: 0.26, hwChine: 0.42, hwKeel: 0.28 },
  ];

  const ringPts = (s) => [
    [0, s.yTop, s.z],
    [-s.hwDeck, s.yUpper, s.z],
    [-s.hwChine, s.yChine, s.z],
    [-s.hwKeel, s.yLower, s.z],
    [0, s.yBot, s.z],
    [s.hwKeel, s.yLower, s.z],
    [s.hwChine, s.yChine, s.z],
    [s.hwDeck, s.yUpper, s.z],
  ];

  const rings = stations.map(ringPts);
  const segs = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < rings.length; i++) {
    const vCoord = i / (rings.length - 1);
    for (let j = 0; j < segs; j++) {
      const p = rings[i][j];
      positions.push(p[0], p[1], p[2]);
      uvs.push(j / segs, vCoord * 2.2);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const next = (j + 1) % segs;
      const a = i * segs + j;
      const b = i * segs + next;
      const c = (i + 1) * segs + next;
      const d = (i + 1) * segs + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Front and rear caps
  const frontCenterIdx = positions.length / 3;
  const s0 = stations[0];
  positions.push(0, (s0.yTop + s0.yBot) * 0.5, s0.z - 0.06);
  uvs.push(0.5, 0);
  for (let j = 0; j < segs; j++) {
    const next = (j + 1) % segs;
    indices.push(frontCenterIdx, next, j);
  }

  const backCenterIdx = positions.length / 3;
  const sN = stations[stations.length - 1];
  positions.push(0, (sN.yTop + sN.yBot) * 0.5, sN.z + 0.04);
  uvs.push(0.5, 1);
  const baseBack = (rings.length - 1) * segs;
  for (let j = 0; j < segs; j++) {
    const next = (j + 1) % segs;
    indices.push(backCenterIdx, baseBack + j, baseBack + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * EX-27 ORION // Deep-Space Exploration Craft (14.80m x 13.60m x 4.20m proportions)
 * Sculpted chined lofted fuselage, multi-pane canopy with IBL sheen, physically recessed
 * ribbed wing radiator bays, gimbaled parabolic sensor dish, twin rear electric/ion nacelles,
 * and articulated tricycle landing gear.
 */
export function createStarfleetCraft(detail = 'full', billboardGlow) {
  const ship = new THREE.Group();

  const ivoryMaps = createCompositeArmorMaps({ baseHex: '#ebe4d6', seamHex: '#464a52', wear: 0.30, seed: 27 });
  const graphiteMaps = createCompositeArmorMaps({ baseHex: '#333840', seamHex: '#181b20', wear: 0.25, seed: 91 });
  const radiatorMaps = createRadiatorLouverMaps();
  const sideTex = createSideMarkingTexture();

  const hullIvory = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ivoryMaps.map,
    bumpMap: ivoryMaps.bumpMap,
    bumpScale: 0.014,
    roughnessMap: ivoryMaps.roughnessMap,
    roughness: 0.44,
    metalness: 0.20,
  });
  const hullGraphite = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: graphiteMaps.map,
    bumpMap: graphiteMaps.bumpMap,
    bumpScale: 0.012,
    roughnessMap: graphiteMaps.roughnessMap,
    roughness: 0.42,
    metalness: 0.58,
  });
  const hullAlloy = new THREE.MeshStandardMaterial({
    color: '#959ca6', roughness: 0.28, metalness: 0.72,
  });
  const hullSidePanel = new THREE.MeshStandardMaterial({
    color: '#ffffff', map: sideTex, bumpMap: ivoryMaps.bumpMap, bumpScale: 0.008, roughness: 0.42, metalness: 0.18,
  });
  const safetyOrange = new THREE.MeshStandardMaterial({
    color: '#e66a20', roughness: 0.34, metalness: 0.22,
  });
  const radiatorMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: radiatorMaps.map,
    bumpMap: radiatorMaps.bumpMap,
    bumpScale: 0.018,
    roughnessMap: radiatorMaps.roughnessMap,
    roughness: 0.48,
    metalness: 0.56,
    side: THREE.DoubleSide,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#0e1b26',
    roughness: 0.06,
    metalness: 0.92,
    emissive: '#14384e',
    emissiveIntensity: 0.40,
    envMapIntensity: 1.75,
  });
  const ionCyan = new THREE.MeshBasicMaterial({ color: '#4cf0ff' });
  const ionCore = new THREE.MeshBasicMaterial({ color: '#dffcff' });
  const amberLed = new THREE.MeshBasicMaterial({ color: '#ffae3c' });

  // 1. Continuous Lofted Stealth Fuselage + Cheek EX-27 Markings + Dorsal Spine
  const loftedHull = new THREE.Mesh(buildLoftedHull(), hullIvory);
  ship.add(loftedHull);

  // Dark graphite belly keel & aft engine spine shroud
  const bellyKeel = mk(new THREE.BoxGeometry(0.68, 0.12, 3.85), hullGraphite, 0, 0.01, -0.08);
  const noseChinPod = mk(new THREE.BoxGeometry(0.28, 0.10, 0.78), hullGraphite, 0, 0.11, -2.52);
  const dorsalSpinePlate = mk(new THREE.BoxGeometry(0.46, 0.08, 2.35), hullGraphite, 0, 0.76, 0.44);
  const aftBulkhead = mk(new THREE.BoxGeometry(0.58, 0.42, 0.48), hullGraphite, 0, 0.30, 2.12);
  ship.add(bellyKeel, noseChinPod, dorsalSpinePlate, aftBulkhead);

  // Sculpted Multi-Pane Cockpit Canopy & Structural Frames
  const canopyGlass = mk(new THREE.SphereGeometry(0.38, 24, 16), canopyMat, 0, 0.49, -1.48);
  canopyGlass.scale.set(0.86, 0.54, 1.85);
  const canopyBrow = mk(new THREE.BoxGeometry(0.62, 0.055, 0.09), hullGraphite, 0, 0.66, -1.36);
  const centerMullion = mk(new THREE.BoxGeometry(0.042, 0.05, 0.92), hullGraphite, 0, 0.59, -1.62);
  centerMullion.rotation.x = 0.24;
  ship.add(canopyGlass, canopyBrow, centerMullion);

  for (const side of [-1, 1]) {
    const sideMullion = mk(new THREE.BoxGeometry(0.036, 0.045, 0.84), hullGraphite, side * 0.23, 0.55, -1.58);
    sideMullion.rotation.set(0.22, side * 0.18, 0);
    // EX-27 marked fuselage cheek panel
    const cheek = mk(new THREE.BoxGeometry(0.05, 0.26, 1.32), hullSidePanel, side * 0.54, 0.28, -1.26);
    cheek.rotation.y = side * 0.13;
    const cheekOrange = mk(new THREE.BoxGeometry(0.07, 0.08, 0.36), safetyOrange, side * 0.38, 0.26, -2.14);
    cheekOrange.rotation.y = side * 0.21;
    // Upper side intake louver block
    const flankIntake = mk(new THREE.BoxGeometry(0.16, 0.22, 2.25), hullGraphite, side * 0.56, 0.38, 0.48);
    ship.add(sideMullion, cheek, cheekOrange, flankIntake);
  }

  // 2. Gimbaled Dorsal Parabolic Reconnaissance Sensor Dish
  const dishPedestal = mk(new THREE.CylinderGeometry(0.11, 0.16, 0.26, 12), hullGraphite, 0, 0.89, 0.78);
  const gimbalYoke = mk(new THREE.BoxGeometry(0.32, 0.10, 0.08), hullAlloy, 0, 1.03, 0.78);
  const dishGroup = new THREE.Group();
  dishGroup.position.set(0, 1.08, 0.78);
  dishGroup.rotation.set(0.46, 0.22, 0);
  const bowlPts = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.16, 0.024),
    new THREE.Vector2(0.31, 0.095),
    new THREE.Vector2(0.42, 0.185),
  ];
  const dishBowl = mk(new THREE.LatheGeometry(bowlPts, 32), hullIvory);
  const dishRim = mk(new THREE.TorusGeometry(0.42, 0.022, 10, 32), hullGraphite, 0, 0.185, 0);
  dishRim.rotation.x = Math.PI / 2;
  const feedPin = mk(new THREE.CylinderGeometry(0.015, 0.022, 0.28, 8), hullAlloy, 0, 0.14, 0);
  const feedBeacon = mk(new THREE.SphereGeometry(0.036, 10, 8), amberLed, 0, 0.29, 0);
  dishGroup.add(dishBowl, dishRim, feedPin, feedBeacon);
  ship.add(dishPedestal, gimbalYoke, dishGroup);

  // 3. Swept Anhedral Delta Wings + Recessed Ribbed Radiator Bays + Twin Ion Engine Nacelles
  const engines = [];

  const rightWingShape = new THREE.Shape();
  rightWingShape.moveTo(0.42, -1.35);
  rightWingShape.lineTo(2.48, 0.72);
  rightWingShape.lineTo(2.44, 1.28);
  rightWingShape.lineTo(0.48, 1.38);
  rightWingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(rightWingShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.032,
    bevelSegments: 3,
  });
  wingGeo.rotateX(Math.PI / 2);

  // Physical recessed-look 3D radiator louver bay spanning wing top surface (+Z orientation)
  const radShape = new THREE.Shape();
  radShape.moveTo(0.98, 0.04);
  radShape.lineTo(2.12, 0.86);
  radShape.lineTo(1.98, 1.16);
  radShape.lineTo(0.98, 1.16);
  radShape.closePath();
  const radGeo = new THREE.ExtrudeGeometry(radShape, { depth: 0.024, bevelEnabled: false });
  radGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(0, 0.24, 0.22);
    wingPivot.rotation.z = side * -0.105; // 6° anhedral angle matching Front turnaround view

    const wingMesh = new THREE.Mesh(wingGeo, hullIvory);
    if (side === -1) wingMesh.scale.set(-1, 1, 1);
    wingPivot.add(wingMesh);

    // Wing-root strake fillet blending fuselage cleanly into delta wing
    const strake = mk(new THREE.BoxGeometry(0.28, 0.16, 1.95), hullGraphite, side * 0.56, 0.04, 0.12);
    strake.rotation.z = side * -0.24;
    wingPivot.add(strake);

    const radPanel = new THREE.Mesh(radGeo, radiatorMat);
    radPanel.position.y = 0.056;
    if (side === -1) radPanel.scale.set(-1, 1, 1);
    wingPivot.add(radPanel);

    // Physical metallic divider ribs across the radiator bay
    for (const rZ of [0.56, 0.88]) {
      const ribLen = rZ === 0.56 ? 0.68 : 0.96;
      const rib = mk(new THREE.BoxGeometry(ribLen, 0.026, 0.032), hullAlloy, side * (0.98 + ribLen * 0.5), 0.060, rZ);
      wingPivot.add(rib);
    }

    // Safety-orange chevron band & wingtip pod
    const midStripe = mk(new THREE.BoxGeometry(0.46, 0.16, 0.17), safetyOrange, side * 1.48, -0.04, -0.10);
    midStripe.rotation.y = side * -0.78;
    const tipPod = mk(new THREE.BoxGeometry(0.16, 0.14, 0.66), hullGraphite, side * 2.46, -0.05, 0.98);
    const tipOrange = mk(new THREE.BoxGeometry(0.18, 0.15, 0.15), safetyOrange, side * 2.46, -0.05, 0.78);
    const navLight = mk(
      new THREE.SphereGeometry(0.048, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? '#ff5544' : '#4dff9f' }),
      side * 2.52, -0.03, 0.96,
    );
    wingPivot.add(midStripe, tipPod, tipOrange, navLight);
    ship.add(wingPivot);

    // Twin Rear Electric/Ion Engine Nacelles (multi-stage tapered housings)
    const nx = side * 0.78;
    const ny = 0.24;
    const nz = 1.45;
    const nacelleMain = mk(new THREE.CylinderGeometry(0.32, 0.35, 1.55, 20), hullGraphite, nx, ny, nz);
    nacelleMain.rotation.x = Math.PI / 2;
    const nacelleShroud = mk(
      new THREE.CylinderGeometry(0.355, 0.355, 0.92, 20, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      hullIvory, nx, ny + 0.02, nz - 0.10,
    );
    nacelleShroud.rotation.x = Math.PI / 2;
    const nacelleStripe = mk(new THREE.BoxGeometry(0.12, 0.08, 0.44), safetyOrange, nx + side * 0.29, ny + 0.14, nz - 0.18);

    // Forward circular cyan intake ring + metallic cowling
    const intakeCowling = mk(new THREE.TorusGeometry(0.25, 0.05, 10, 24), hullAlloy, nx, ny, nz - 0.80);
    const intakeRing = mk(new THREE.TorusGeometry(0.16, 0.024, 8, 20), ionCyan, nx, ny, nz - 0.81);
    const intakeCenter = mk(new THREE.CircleGeometry(0.19, 20), new THREE.MeshStandardMaterial({ color: '#102430', roughness: 0.2, metalness: 0.8 }), nx, ny, nz - 0.79);
    intakeCenter.rotation.y = Math.PI;

    // Rear heat-tinted metallic exhaust bell + nested glowing ion rings
    const nozzleBell = mk(new THREE.CylinderGeometry(0.30, 0.24, 0.34, 24), hullAlloy, nx, ny, nz + 0.88);
    nozzleBell.rotation.x = Math.PI / 2;
    const nozzleOuterRing = mk(new THREE.TorusGeometry(0.21, 0.036, 10, 24), ionCyan, nx, ny, nz + 1.04);
    const nozzleInnerRing = mk(new THREE.TorusGeometry(0.12, 0.022, 8, 20), ionCore, nx, ny, nz + 1.05);
    const nozzleCore = mk(new THREE.CircleGeometry(0.18, 20), ionCore, nx, ny, nz + 1.02);

    ship.add(
      nacelleMain, nacelleShroud, nacelleStripe,
      intakeCowling, intakeRing, intakeCenter,
      nozzleBell, nozzleOuterRing, nozzleInnerRing, nozzleCore,
    );

    if (typeof billboardGlow === 'function') {
      const ionPlume = billboardGlow('#44eeff', 2.05, 1.48, 0.88);
      ionPlume.position.set(nx, ny, nz + 1.28);
      ionPlume.visible = false;
      engines.push(ionPlume);
      ship.add(ionPlume);
    }

    // Articulated Aft Tricycle Landing Gear (detailed strut + scissor brace + twin skid pad)
    if (detail === 'full') {
      const strut = mk(new THREE.CylinderGeometry(0.045, 0.040, 0.52, 10), hullGraphite, side * 1.18, -0.18, 0.88);
      strut.rotation.z = side * 0.14;
      const piston = mk(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 10), hullAlloy, side * 1.22, -0.40, 0.88);
      piston.rotation.z = side * 0.14;
      const dragBrace = mk(new THREE.BoxGeometry(0.045, 0.44, 0.045), hullAlloy, side * 1.02, -0.16, 0.88);
      dragBrace.rotation.z = side * -0.44;
      const skidPad = mk(new THREE.BoxGeometry(0.32, 0.075, 0.46), hullGraphite, side * 1.25, -0.54, 0.88);
      const gearDoor = mk(new THREE.BoxGeometry(0.04, 0.26, 0.48), hullIvory, side * 0.92, -0.08, 0.88);
      gearDoor.rotation.z = side * -0.35;
      ship.add(strut, piston, dragBrace, skidPad, gearDoor);
    }
  }

  // Forward Tricycle Nose Landing Gear
  if (detail === 'full') {
    const noseStrut = mk(new THREE.CylinderGeometry(0.042, 0.036, 0.46, 10), hullGraphite, 0, -0.18, -1.65);
    noseStrut.rotation.x = -0.10;
    const nosePiston = mk(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 10), hullAlloy, 0, -0.40, -1.67);
    nosePiston.rotation.x = -0.10;
    const noseSkid = mk(new THREE.BoxGeometry(0.28, 0.07, 0.40), hullGraphite, 0, -0.54, -1.68);
    ship.add(noseStrut, nosePiston, noseSkid);
  }

  ship.userData.engines = engines;
  return ship;
}
