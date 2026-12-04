import * as THREE from 'three';

/**
 * Standalone sci-fi PBR tactical weapon props matching EVA Explorer concept palette
 * (desert tan shroud, graphite alloy receiver, safety-orange markings, cyan/amber optics).
 * Zero legacy module imports.
 */
export function createTacticalWeaponSet({ scale = 1 } = {}) {
  const group = new THREE.Group();
  group.name = 'eva-tactical-weapons';
  group.scale.setScalar(scale);

  const ownedGeos = [];
  const ownedMats = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };

  const matTan = trackMat(new THREE.MeshStandardMaterial({ color: '#bfa27a', roughness: 0.58, metalness: 0.24 }));
  const matGraphite = trackMat(new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.40, metalness: 0.72 }));
  const matDark = trackMat(new THREE.MeshStandardMaterial({ color: '#181c22', roughness: 0.48, metalness: 0.55 }));
  const matOrange = trackMat(new THREE.MeshStandardMaterial({ color: '#e67324', roughness: 0.44, metalness: 0.22 }));
  const matCyanGlow = trackMat(new THREE.MeshStandardMaterial({
    color: '#58f2ff',
    emissive: '#32d4ff',
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.1,
  }));
  const matAmberGlow = trackMat(new THREE.MeshStandardMaterial({
    color: '#ffae38',
    emissive: '#ff8f1f',
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.1,
  }));
  const matFlash = trackMat(new THREE.MeshBasicMaterial({
    color: '#8ff6ff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  const addBox = (parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // --- 1. M4-EX Pulse Carbine (~0.78m long along -Z) ---
  const carbine = new THREE.Group();
  carbine.name = 'weapon-pulse-carbine';

  // Main receiver & tan upper shroud
  addBox(carbine, 0.058, 0.088, 0.44, matGraphite, 0, 0.015, -0.06);
  addBox(carbine, 0.064, 0.044, 0.36, matTan, 0, 0.056, -0.08);
  addBox(carbine, 0.066, 0.018, 0.09, matOrange, 0, 0.058, -0.18);

  // Extended cheek stock (+Z)
  addBox(carbine, 0.046, 0.078, 0.22, matGraphite, 0, 0.005, 0.23);
  addBox(carbine, 0.052, 0.046, 0.16, matTan, 0, 0.032, 0.20, -0.08, 0, 0);
  addBox(carbine, 0.054, 0.092, 0.025, matDark, 0, -0.006, 0.33);

  // Shrouded twin barrel + muzzle brake (-Z)
  addBox(carbine, 0.046, 0.058, 0.28, matDark, 0, 0.022, -0.36);
  addBox(carbine, 0.050, 0.032, 0.18, matTan, 0, 0.048, -0.33);
  addBox(carbine, 0.034, 0.038, 0.07, matGraphite, 0, 0.026, -0.49);

  // Glowing cyan energy rails (top & flanks)
  addBox(carbine, 0.062, 0.012, 0.22, matCyanGlow, 0, 0.030, -0.22);
  addBox(carbine, 0.016, 0.012, 0.26, matCyanGlow, 0, 0.079, -0.16);

  // Pistol grip, angled curved mag, vertical foregrip
  addBox(carbine, 0.038, 0.115, 0.052, matDark, 0, -0.072, 0.09, 0.24, 0, 0);
  addBox(carbine, 0.034, 0.140, 0.056, matGraphite, 0, -0.090, -0.06, -0.18, 0, 0);
  addBox(carbine, 0.038, 0.022, 0.058, matOrange, 0, -0.155, -0.075, -0.18, 0, 0);
  addBox(carbine, 0.032, 0.090, 0.040, matTan, 0, -0.060, -0.26, 0.12, 0, 0);

  // Open holographic optic aligned cleanly on center x=0, y≈0.115
  const optic = new THREE.Group();
  optic.position.set(0, 0.096, -0.06);
  addBox(optic, 0.044, 0.014, 0.088, matGraphite, 0, 0, 0);
  addBox(optic, 0.008, 0.042, 0.052, matDark, -0.020, 0.026, 0);
  addBox(optic, 0.008, 0.042, 0.052, matDark, 0.020, 0.026, 0);
  addBox(optic, 0.048, 0.008, 0.052, matTan, 0, 0.047, 0);
  const reticleRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.0085, 0.011, 20)), matCyanGlow);
  reticleRing.position.set(0, 0.026, -0.005);
  const reticleDot = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.0024, 12)), matCyanGlow);
  reticleDot.position.set(0, 0.026, -0.005);
  optic.add(reticleRing, reticleDot);
  carbine.add(optic);

  const muzzleCarbine = new THREE.Object3D();
  muzzleCarbine.name = 'muzzle-carbine';
  muzzleCarbine.position.set(0, 0.028, -0.53);
  carbine.add(muzzleCarbine);

  // --- 2. ARC-9 Arc Sidearm (~0.34m long along -Z) ---
  const sidearm = new THREE.Group();
  sidearm.name = 'weapon-arc-sidearm';
  sidearm.visible = false;

  addBox(sidearm, 0.040, 0.050, 0.26, matGraphite, 0, 0.022, -0.07);
  addBox(sidearm, 0.044, 0.032, 0.22, matTan, 0, 0.044, -0.08);
  addBox(sidearm, 0.045, 0.014, 0.07, matOrange, 0, 0.046, -0.14);
  addBox(sidearm, 0.034, 0.105, 0.048, matDark, 0, -0.048, 0.02, 0.22, 0, 0);
  // Signature glowing amber capacitor bar along side frame
  addBox(sidearm, 0.048, 0.014, 0.14, matAmberGlow, 0, 0.018, -0.10);
  // Micro-dot sight
  addBox(sidearm, 0.026, 0.018, 0.038, matDark, 0, 0.068, -0.02);
  const sideDot = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.0026, 12)), matAmberGlow);
  sideDot.position.set(0, 0.076, -0.02);
  sidearm.add(sideDot);

  const muzzleSidearm = new THREE.Object3D();
  muzzleSidearm.name = 'muzzle-sidearm';
  muzzleSidearm.position.set(0, 0.032, -0.22);
  sidearm.add(muzzleSidearm);

  // --- 3. Star Muzzle Flash ---
  const flashMesh = new THREE.Group();
  flashMesh.name = 'weapon-muzzle-flash';
  const flashGeo = trackGeo(new THREE.PlaneGeometry(0.18, 0.18));
  for (let i = 0; i < 3; i += 1) {
    const p = new THREE.Mesh(flashGeo, matFlash);
    p.rotation.z = (i * Math.PI) / 3;
    flashMesh.add(p);
  }
  const flashCore = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.11, 0.24)), matFlash);
  flashCore.rotation.y = Math.PI / 2;
  flashMesh.add(flashCore);
  flashMesh.visible = false;
  muzzleCarbine.add(flashMesh);

  group.add(carbine, sidearm);

  let currentWeapon = 'pulse-carbine';

  return {
    group,
    setWeapon(weaponId) {
      const next = weaponId === 'arc-sidearm' ? 'arc-sidearm' : 'pulse-carbine';
      if (next === currentWeapon) return;
      currentWeapon = next;
      const isSidearm = next === 'arc-sidearm';
      carbine.visible = !isSidearm;
      sidearm.visible = isSidearm;
      matFlash.color.set(isSidearm ? '#ffbe55' : '#8ff6ff');
      const targetMuzzle = isSidearm ? muzzleSidearm : muzzleCarbine;
      targetMuzzle.add(flashMesh);
    },
    getMuzzleNode() {
      return currentWeapon === 'arc-sidearm' ? muzzleSidearm : muzzleCarbine;
    },
    setRecoilFlash(recoil = 0) {
      const active = recoil > 0.32;
      flashMesh.visible = active;
      if (active) {
        const s = 0.65 + Math.min(1, (recoil - 0.32) * 1.8) * 0.75;
        flashMesh.scale.setScalar(s);
        flashMesh.rotation.z += 1.15;
        matFlash.opacity = Math.min(0.95, (recoil - 0.32) * 2.2);
      } else {
        matFlash.opacity = 0;
      }
    },
    dispose() {
      group.removeFromParent();
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}
