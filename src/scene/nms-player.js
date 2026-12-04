import * as THREE from 'three';
import { createCompositeArmorMaps, createUndersuitFabricMaps } from './pbr-materials.js';

function mk(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function createTerrainScannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#15120e';
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = 'rgba(242, 152, 34, 0.24)';
  ctx.lineWidth = 1.5;
  for (let x = 24; x < 256; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 178);
    ctx.stroke();
  }
  for (let y = 24; y < 192; y += 24) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(242, y);
    ctx.stroke();
  }

  const drawRidge = (offsetY, amp, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 18; x <= 238; x += 8) {
      const t = (x - 18) / 220;
      const peak = Math.sin(t * Math.PI) * amp * (0.55 + 0.45 * Math.sin(t * 14.0 + offsetY));
      const y = offsetY - Math.abs(peak);
      if (x === 18) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawRidge(124, 68, '#ffbe48');
  drawRidge(142, 46, '#e66c22');
  ctx.fillStyle = '#ffb84d';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('TOPO SCAN // OK', 20, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBackpackLogoTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c4ac89';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#383b40';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  // Corner bolts
  ctx.fillStyle = '#484c54';
  for (const bx of [22, 234]) {
    for (const by of [22, 234]) {
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bold safety-orange mountain expedition emblem
  ctx.fillStyle = '#e56b22';
  ctx.beginPath();
  ctx.moveTo(44, 184);
  ctx.lineTo(116, 72);
  ctx.lineTo(152, 124);
  ctx.lineTo(176, 92);
  ctx.lineTo(216, 184);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-Craft Desert-Tan Planetary Combat Explorer (Front / Side / Back turnaround concept):
 * - Smooth contoured CapsuleGeometry limbs wrapped in paneled composite PBR armor (bump + roughness + IBL)
 * - Glossy polarized amber-gold visor, chin respirator grille, dual ribbed corrugated breathing hoses
 * - Chest-mounted topographic terrain scanner, left-hip 3x sealed sample canisters & drop-leg holster
 * - Rugged life-support backpack with mountain emblem, 3x glossy metallic air cartridges & amber sensor mast
 * - Chunky high-traction magnetic grip-sole boots + sculpted tactical pulse rifle
 */
export function createTravellerModel(accent = '#e26b20', equipment = '') {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // One shared expedition suit palette for player and crew; role color only
  // marks small equipment accents so the silhouettes read as one team.
  const primaryHex = '#b9a17f';
  const armorMaps = createCompositeArmorMaps({ baseHex: primaryHex, seamHex: '#393631', wear: 0.22, seed: 42 });
  const darkMaps = createCompositeArmorMaps({ baseHex: '#35383e', seamHex: '#181a1f', wear: 0.25, seed: 73 });
  const suitMaps = createUndersuitFabricMaps();

  const undersuit = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: suitMaps.map,
    bumpMap: suitMaps.bumpMap,
    bumpScale: 0.014,
    roughness: 0.80,
    metalness: 0.14,
  });
  const armorTan = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: armorMaps.map,
    bumpMap: armorMaps.bumpMap,
    bumpScale: 0.012,
    roughnessMap: armorMaps.roughnessMap,
    roughness: 0.44,
    metalness: 0.20,
  });
  const armorDark = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: darkMaps.map,
    bumpMap: darkMaps.bumpMap,
    bumpScale: 0.010,
    roughness: 0.46,
    metalness: 0.40,
  });
  const armorAlloy = new THREE.MeshStandardMaterial({
    color: '#adb3bc', roughness: 0.22, metalness: 0.82, envMapIntensity: 1.4,
  });
  const safetyOrange = new THREE.MeshStandardMaterial({
    color: '#e2762b', roughness: 0.42, metalness: 0.12,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#f29c20',
    roughness: 0.06,
    metalness: 0.84,
    emissive: equipment === 'navigator' ? '#7a5a14' : '#944a08',
    emissiveIntensity: 0.56,
    envMapIntensity: 1.85,
  });
  const scannerScreenMat = new THREE.MeshBasicMaterial({ map: createTerrainScannerTexture() });
  const packLogoMat = new THREE.MeshStandardMaterial({
    map: createBackpackLogoTexture(),
    bumpMap: armorMaps.bumpMap,
    bumpScale: 0.008,
    roughness: 0.44,
    metalness: 0.20,
  });
  const canisterGlass = new THREE.MeshStandardMaterial({
    color: '#dce8f0', roughness: 0.10, metalness: 0.24, transparent: true, opacity: 0.48,
  });
  const amberGlow = new THREE.MeshBasicMaterial({ color: '#ffae38' });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: '#5ceeff' });
  const fabricRib = new THREE.MeshStandardMaterial({ color: '#25272a', roughness: 0.92, metalness: 0.04 });

  // 1. Sculpted Sealed Helmet, Polarized Visor & Chin Respirator
  const head = new THREE.Group();
  head.position.set(0, 1.58, 0);

  const helmShell = mk(new THREE.SphereGeometry(0.18, 22, 16), armorTan, 0, 0.04, 0.01);
  helmShell.scale.set(0.94, 1.02, 1.08);
  const crownStripe = mk(new THREE.BoxGeometry(0.068, 0.036, 0.25), safetyOrange, 0, 0.205, 0.02);
  crownStripe.rotation.x = 0.14;
  const browVisorHood = mk(new THREE.BoxGeometry(0.24, 0.042, 0.12), armorTan, 0, 0.125, -0.12);
  browVisorHood.rotation.x = 0.18;

  const visorShield = mk(
    new THREE.SphereGeometry(0.165, 22, 14, Math.PI * 0.60, Math.PI * 0.80, Math.PI * 0.26, Math.PI * 0.42),
    visorMat,
    0, 0.038, -0.028,
  );
  visorShield.scale.set(1.18, 1.20, 0.92);
  const respiratorMask = mk(new THREE.CylinderGeometry(0.068, 0.082, 0.11, 12), armorDark, 0, -0.055, -0.115);
  respiratorMask.rotation.x = Math.PI * 0.42;
  const respGrille = mk(new THREE.CylinderGeometry(0.048, 0.048, 0.028, 12), armorAlloy, 0, -0.064, -0.172);
  respGrille.rotation.x = Math.PI / 2;

  for (const side of [-1, 1]) {
    const cheekGuard = mk(new THREE.BoxGeometry(0.056, 0.09, 0.16), armorTan, side * 0.132, -0.015, -0.025);
    cheekGuard.rotation.y = side * -0.22;
    const earPod = mk(new THREE.CylinderGeometry(0.046, 0.046, 0.042, 14), armorDark, side * 0.172, 0.032, 0.02);
    earPod.rotation.z = Math.PI / 2;
    const earRing = mk(new THREE.TorusGeometry(0.042, 0.008, 6, 16), armorAlloy, side * 0.194, 0.032, 0.02);
    earRing.rotation.y = Math.PI / 2;
    head.add(cheekGuard, earPod, earRing);
  }
  const helmetAntenna = mk(new THREE.CylinderGeometry(0.006, 0.009, 0.21, 8), armorDark, 0.178, 0.14, 0.03);
  const dustCollar = mk(new THREE.TorusGeometry(0.145, 0.034, 10, 20), armorDark, 0, -0.12, 0);
  dustCollar.rotation.x = Math.PI / 2;

  head.add(helmShell, crownStripe, browVisorHood, visorShield, respiratorMask, respGrille, helmetAntenna, dustCollar);
  bodyPivot.add(head);

  // 2. Contoured Torso, Chest Terrain Scanner & Hip Sample Canisters
  const torso = new THREE.Group();
  torso.position.set(0, 1.10, 0);

  const spineSuit = mk(new THREE.CapsuleGeometry(0.155, 0.26, 8, 16), undersuit, 0, 0.02, 0);
  spineSuit.scale.set(1.16, 1.0, 0.78);
  torso.add(spineSuit);

  for (const side of [-1, 1]) {
    const chestPlate = mk(new THREE.BoxGeometry(0.195, 0.23, 0.105), armorTan, side * 0.105, 0.12, -0.10);
    chestPlate.rotation.set(-0.12, side * 0.20, side * -0.06);
    const shoulderStrap = mk(new THREE.BoxGeometry(0.075, 0.068, 0.24), armorDark, side * 0.135, 0.255, 0);

    // Corrugated breathing hoses with sculpted rib rings
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.085, 0.34, -0.10),
      new THREE.Vector3(side * 0.17, 0.31, -0.02),
      new THREE.Vector3(side * 0.175, 0.25, 0.11),
      new THREE.Vector3(side * 0.115, 0.18, 0.17),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 16, 0.022, 10, false), armorDark);
    torso.add(chestPlate, shoulderStrap, hose);
    for (let r = 1; r <= 6; r++) {
      const t = r / 7;
      const pt = hoseCurve.getPointAt(t);
      const tan = hoseCurve.getTangentAt(t);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12), armorAlloy);
      rib.position.copy(pt);
      rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      torso.add(rib);
    }
  }

  // Chest-mounted Terrain Scanner with recessed bezel & high-res amber topo waveform
  const scannerBezel = mk(new THREE.BoxGeometry(0.205, 0.145, 0.065), armorDark, 0, 0.11, -0.155);
  scannerBezel.rotation.x = -0.14;
  const scannerScreen = mk(new THREE.PlaneGeometry(0.165, 0.108), scannerScreenMat, 0, 0.113, -0.189);
  scannerScreen.rotation.x = -0.14;
  scannerScreen.rotation.y = Math.PI;
  // Compact expedition crest below the scanner, matching the reference suit.
  const crest = mk(new THREE.ConeGeometry(0.047, 0.07, 3), safetyOrange, 0, -0.018, -0.16);
  crest.rotation.z = Math.PI;
  const crestBase = mk(new THREE.BoxGeometry(0.12, 0.027, 0.018), armorDark, 0, -0.055, -0.151);

  const abUpper = mk(new THREE.BoxGeometry(0.24, 0.075, 0.18), armorDark, 0, -0.08, -0.03);
  const abLower = mk(new THREE.BoxGeometry(0.22, 0.07, 0.17), armorTan, 0, -0.15, -0.02);
  const belt = mk(new THREE.CylinderGeometry(0.19, 0.19, 0.072, 16), armorDark, 0, -0.22, 0);
  belt.scale.set(1.12, 1.0, 0.86);
  const buckle = mk(new THREE.BoxGeometry(0.078, 0.078, 0.048), armorAlloy, 0, -0.22, -0.162);
  const rearCarabiner = mk(new THREE.TorusGeometry(0.034, 0.009, 8, 16), amberGlow, 0, -0.25, 0.168);

  // 3x Sealed Sample Canisters on left front belt
  const sampleCores = ['#c2522c', '#6e7278', '#b8945c'];
  for (let c = 0; c < 3; c++) {
    const cx = -0.095 - c * 0.048;
    const cz = -0.145 + c * 0.028;
    const tube = mk(new THREE.CylinderGeometry(0.022, 0.022, 0.098, 12), canisterGlass, cx, -0.22, cz);
    const core = mk(
      new THREE.CylinderGeometry(0.015, 0.015, 0.068, 10),
      new THREE.MeshStandardMaterial({ color: sampleCores[c], roughness: 0.72 }),
      cx, -0.225, cz,
    );
    const capTop = mk(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 12), armorAlloy, cx, -0.17, cz);
    const capBot = mk(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 12), armorDark, cx, -0.268, cz);
    torso.add(tube, core, capTop, capBot);
  }
  for (const side of [-1, 1]) {
    const hipPouch = mk(new THREE.BoxGeometry(0.072, 0.105, 0.115), armorTan, side * 0.21, -0.22, 0.02);
    torso.add(hipPouch);
  }
  const pelvisBlock = mk(new THREE.CylinderGeometry(0.155, 0.135, 0.14, 14), undersuit, 0, -0.30, 0);
  pelvisBlock.scale.set(1.06, 1.0, 0.82);

  torso.add(scannerBezel, scannerScreen, crest, crestBase, abUpper, abLower, belt, buckle, rearCarabiner, pelvisBlock);

  // 3. Detailed Life-Support Backpack (Mountain Emblem + 3 Glossy Metallic Air Cartridges + Sensor Mast)
  const plss = new THREE.Group();
  plss.position.set(0, 0.06, 0.175);
    const packFrame = mk(new THREE.BoxGeometry(0.34, 0.43, 0.17), armorDark, 0, 0.02, 0);
  const packLogoPlate = mk(new THREE.BoxGeometry(0.24, 0.17, 0.042), packLogoMat, 0, 0.125, 0.068);
  const packBar = mk(new THREE.BoxGeometry(0.18, 0.022, 0.025), amberGlow, 0, 0.015, 0.08);
  const bayFrame = mk(new THREE.BoxGeometry(0.24, 0.17, 0.04), armorDark, 0, -0.09, 0.062);

  for (let i = -1; i <= 1; i++) {
    const cart = mk(new THREE.CylinderGeometry(0.028, 0.028, 0.138, 16), armorAlloy, i * 0.068, -0.09, 0.075);
    const valve = mk(new THREE.CylinderGeometry(0.014, 0.022, 0.022, 12), armorDark, i * 0.068, -0.015, 0.075);
    const band = mk(new THREE.CylinderGeometry(0.030, 0.030, 0.024, 16), safetyOrange, i * 0.068, -0.065, 0.075);
    plss.add(cart, valve, band);
  }

  const sensorPod = new THREE.Group();
  sensorPod.position.set(0.12, 0.25, 0.02);
  const mast = mk(new THREE.CylinderGeometry(0.008, 0.011, 0.22, 8), armorDark, 0, 0.09, 0);
  const beaconBox = mk(new THREE.BoxGeometry(0.034, 0.044, 0.034), amberGlow, 0, 0.21, 0);
  sensorPod.add(mast, beaconBox);

  const jetFlames = [];
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: '#46e2ff', transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: '#ffffff', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const nozzle = mk(new THREE.CylinderGeometry(0.036, 0.048, 0.08, 12), armorAlloy, side * 0.11, -0.20, 0.02);
    const flameGroup = new THREE.Group();
    flameGroup.position.set(side * 0.11, -0.24, 0.02);
    const outerGeo = new THREE.ConeGeometry(0.058, 0.56, 12, 1, true);
    outerGeo.rotateX(Math.PI);
    outerGeo.translate(0, -0.28, 0);
    const innerGeo = new THREE.ConeGeometry(0.028, 0.32, 10, 1, true);
    innerGeo.rotateX(Math.PI);
    innerGeo.translate(0, -0.16, 0);
    flameGroup.add(new THREE.Mesh(outerGeo, outerFlameMat), new THREE.Mesh(innerGeo, innerFlameMat));
    flameGroup.visible = false;
    jetFlames.push(flameGroup);
    plss.add(nozzle, flameGroup);
  }

  plss.add(packFrame, packLogoPlate, packBar, bayFrame, sensorPod);
  torso.add(plss);
  bodyPivot.add(torso);

  // 4. Smooth Capsule Limbs, Contoured Armor Plates & Magnetic Grip-Sole Boots
  const limbs = { legs: [], knees: [], arms: [], elbows: [] };
  let rifleGroup = null;

  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.155, 0.81, 0);
    hip.rotation.z = side * -0.04;

    const thighSuit = mk(new THREE.CapsuleGeometry(0.076, 0.20, 6, 14), undersuit, 0, -0.18, 0);
    const thighHarness = mk(new THREE.CylinderGeometry(0.084, 0.082, 0.036, 14), armorTan, 0, -0.17, 0);
    const thighPocket = mk(new THREE.BoxGeometry(0.045, 0.14, 0.10), armorTan, side * 0.072, -0.18, 0);
    hip.add(thighSuit, thighHarness, thighPocket);

    if (side === -1) {
      const holster = mk(new THREE.BoxGeometry(0.06, 0.16, 0.09), armorDark, -0.082, -0.17, -0.02);
      const holsterLed = mk(new THREE.BoxGeometry(0.015, 0.08, 0.018), amberGlow, -0.114, -0.17, -0.04);
      hip.add(holster, holsterLed);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    const kneePad = mk(new THREE.SphereGeometry(0.072, 14, 10), armorTan, 0, 0.01, -0.055);
    kneePad.scale.set(0.92, 1.08, 0.65);
    const kneeStrap = mk(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 14), armorDark, 0, 0, 0);
    const shinSuit = mk(new THREE.CapsuleGeometry(0.064, 0.19, 6, 14), undersuit, 0, -0.18, 0.01);
    const shinGreave = mk(new THREE.CylinderGeometry(0.074, 0.062, 0.25, 12, 1, false, Math.PI * 0.65, Math.PI * 0.70), armorTan, 0, -0.18, -0.024);
    const shinStripe = mk(new THREE.BoxGeometry(0.022, 0.16, 0.02), safetyOrange, 0, -0.18, -0.092);

    // Chunky Magnetic Grip-Sole Boots with Lugged Tread Blocks
    const bootUpper = mk(new THREE.BoxGeometry(0.135, 0.11, 0.23), armorDark, 0, -0.36, -0.032);
    const bootToe = mk(new THREE.BoxGeometry(0.128, 0.08, 0.12), armorTan, 0, -0.375, -0.12);
    bootToe.rotation.x = 0.14;
    const toeOrange = mk(new THREE.BoxGeometry(0.06, 0.025, 0.05), safetyOrange, 0, -0.34, -0.12);
    const gripSole = mk(new THREE.BoxGeometry(0.15, 0.036, 0.28), armorDark, 0, -0.418, -0.045);
    knee.add(kneePad, kneeStrap, shinSuit, shinGreave, shinStripe, bootUpper, bootToe, toeOrange, gripSole);
    for (let lugZ = -0.15; lugZ <= 0.07; lugZ += 0.07) {
      knee.add(mk(new THREE.BoxGeometry(0.156, 0.018, 0.038), armorAlloy, 0, -0.440, lugZ));
    }

    hip.add(knee);
    bodyPivot.add(hip);
    limbs.legs.push(hip);
    limbs.knees.push(knee);

    // Thick ribbed charcoal sleeves + close-hugging beveled shoulder armor plates (no spherical balls)
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 1.32, 0);
    shoulder.rotation.z = side * -0.12;

    const pauldronMain = mk(new THREE.BoxGeometry(0.17, 0.18, 0.20), armorTan, side * 0.025, -0.015, 0);
    pauldronMain.rotation.z = side * -0.22;
    const pauldronCap = mk(new THREE.BoxGeometry(0.115, 0.045, 0.165), armorDark, side * 0.012, 0.062, 0);
    pauldronCap.rotation.z = side * -0.14;
    const badge = mk(new THREE.OctahedronGeometry(0.026, 0), safetyOrange, side * 0.095, -0.01, 0);
    badge.scale.set(0.32, 1.0, 1.0);
    const bicepSuit = mk(new THREE.CapsuleGeometry(0.078, 0.16, 6, 12), undersuit, 0, -0.14, 0);
    const elbowPad = mk(new THREE.BoxGeometry(0.088, 0.075, 0.092), armorDark, 0, -0.25, 0.014);
    const shoulderSeal = mk(new THREE.TorusGeometry(0.074, 0.012, 7, 20), fabricRib, 0, -0.25, 0);
    shoulderSeal.rotation.x = Math.PI / 2;
    shoulder.add(pauldronMain, pauldronCap, badge, bicepSuit, elbowPad, shoulderSeal);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    const forearmSuit = mk(new THREE.CapsuleGeometry(0.058, 0.14, 6, 12), undersuit, 0, -0.12, 0);
    const vambrace = mk(new THREE.BoxGeometry(0.12, 0.22, 0.13), armorTan, 0, -0.12, -0.008);
    const vamStripe = mk(new THREE.BoxGeometry(0.124, 0.032, 0.108), safetyOrange, 0, -0.11, -0.012);
    vamStripe.rotation.z = side * 0.36;
    const wristSeal = mk(new THREE.TorusGeometry(0.052, 0.011, 7, 18), fabricRib, 0, -0.225, -0.018);
    wristSeal.rotation.x = Math.PI / 2;
    const glove = mk(new THREE.CapsuleGeometry(0.044, 0.048, 5, 10), armorDark, 0, -0.252, -0.035);
    glove.rotation.x = -0.18;
    const dorsalGuard = mk(new THREE.BoxGeometry(0.065, 0.027, 0.061), armorTan, 0, -0.245, -0.067);
    const gloveStripe = mk(new THREE.BoxGeometry(0.041, 0.009, 0.018), safetyOrange, 0, -0.234, -0.101);
    elbow.add(forearmSuit, vambrace, vamStripe, wristSeal, glove, dorsalGuard, gloveStripe);

    // Short corrugated suit seals bridge the moving elbow and wrist joints.
    for (const y of [-0.055, -0.079, -0.103]) {
      const rib = mk(new THREE.TorusGeometry(0.060, 0.006, 5, 16), fabricRib, 0, y, 0.002);
      rib.rotation.x = Math.PI / 2;
      elbow.add(rib);
    }

    if (side === 1 && !equipment) {
      const rifle = new THREE.Group();
      rifle.position.set(0.0, -0.22, -0.22);
      const receiver = mk(new THREE.BoxGeometry(0.068, 0.115, 0.42), armorDark, 0, 0.01, 0.02);
      const shroudTop = mk(new THREE.BoxGeometry(0.074, 0.045, 0.36), armorTan, 0, 0.065, -0.02);
      const stock = mk(new THREE.BoxGeometry(0.058, 0.095, 0.18), armorTan, 0, -0.01, 0.26);
      const mag = mk(new THREE.BoxGeometry(0.046, 0.13, 0.075), safetyOrange, 0, -0.085, -0.04);
      mag.rotation.x = 0.24;
      mag.userData.reloadBasePosition = mag.position.clone();
      mag.userData.reloadBaseRotationX = mag.rotation.x;
      const optic = mk(new THREE.BoxGeometry(0.044, 0.048, 0.11), armorAlloy, 0, 0.105, 0.02);
      const opticLens = mk(new THREE.BoxGeometry(0.032, 0.026, 0.015), amberGlow, 0, 0.108, -0.036);
      const railUpper = mk(new THREE.BoxGeometry(0.038, 0.024, 0.30), armorAlloy, 0, 0.052, -0.31);
      const railLower = mk(new THREE.BoxGeometry(0.038, 0.024, 0.28), armorAlloy, 0, 0.005, -0.30);
      const plasmaCore = mk(new THREE.BoxGeometry(0.026, 0.022, 0.44), cyanGlow, 0, 0.028, -0.21);
      const muzzleFlash = mk(new THREE.OctahedronGeometry(0.075, 0), cyanGlow, 0, 0.028, -0.48);
      muzzleFlash.scale.set(0.8, 0.8, 2.2);
      muzzleFlash.visible = false;

      rifle.add(receiver, shroudTop, stock, mag, optic, opticLens, railUpper, railLower, plasmaCore, muzzleFlash);
      rifle.userData.muzzleFlash = muzzleFlash;
      rifle.userData.magazine = mag;
      elbow.add(rifle);
      rifleGroup = rifle;
    }

    shoulder.add(elbow);
    bodyPivot.add(shoulder);
    limbs.arms.push(shoulder);
    limbs.elbows.push(elbow);
  }

  if (equipment === 'navigator') {
    plss.add(mk(new THREE.CylinderGeometry(0.010, 0.014, 0.44, 8), armorAlloy, -0.14, 0.34, 0));
    plss.add(mk(new THREE.OctahedronGeometry(0.038, 0), cyanGlow, -0.14, 0.56, 0));
  } else if (equipment === 'engineer') {
    plss.add(mk(new THREE.BoxGeometry(0.11, 0.18, 0.09), safetyOrange, -0.16, 0.20, 0.02));
  }

  root.userData.limbs = limbs;
  root.userData.head = head;
  root.userData.torso = torso;
  root.userData.bodyPivot = bodyPivot;
  root.userData.jetFlames = jetFlames;
  root.userData.scannerPod = sensorPod;
  root.userData.rifle = rifleGroup;
  root.userData.reloadMagazine = rifleGroup?.userData.magazine ?? null;
  root.userData.recoil = 0;
  return root;
}
