import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * First-person explorer viewmodel. Camera local convention: -Z forward.
 * Starts immediately with the procedural viewmodel (required for standalone file://
 * offline HTML and zero-latency first frame), and on HTTP/HTTPS chunked web builds
 * seamlessly upgrades to the high-precision Blender GLB (`assets/combat/fps-viewmodel.glb`).
 * `gait` is a continuous stride phase in radians, so callers may pass an unbounded finite phase.
 */
export function createFPSViewModel(THREE) {
  const root = new THREE.Group();
  root.name = 'fps-viewmodel';
  const proceduralRoot = new THREE.Group();
  proceduralRoot.name = 'fps-viewmodel-procedural';
  root.add(proceduralRoot);

  const ownedGeometries = new Set();
  const ownedMaterials = new Set();
  const mat = (color, roughness = 0.58, metalness = 0.16, emissive = null) => {
    const options = { color, roughness, metalness };
    if (emissive) { options.emissive = emissive; options.emissiveIntensity = 1.1; }
    const material = new THREE.MeshStandardMaterial(options);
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
  const cyan = mat('#65edff', 0.22, 0.28, '#167a8e');
  const lensMat = new THREE.MeshBasicMaterial({ color: '#83f4ff', transparent: true, opacity: 0.6, depthWrite: false });
  const flashMat = new THREE.MeshBasicMaterial({ color: '#8cf5ff', transparent: true, opacity: 0.88, depthWrite: false });
  ownedMaterials.add(lensMat); ownedMaterials.add(flashMat);

  const armorPlate = (parent, size, position, material, rotation = [0, 0, 0]) => {
    const item = box(parent, material, size, position);
    item.rotation.set(...rotation);
    return item;
  };

  function mesh(geometry, material, parent, position, scale) {
    ownedGeometries.add(geometry);
    const item = new THREE.Mesh(geometry, material);
    if (position) item.position.set(...position);
    if (scale) item.scale.set(...scale);
    item.castShadow = false;
    item.receiveShadow = false;
    parent.add(item);
    return item;
  }
  const box = (parent, material, size, pos, scale) => mesh(new THREE.BoxGeometry(...size), material, parent, pos, scale);
  const ellipsoid = (parent, material, radius, pos, scale) => mesh(new THREE.SphereGeometry(radius, 18, 12), material, parent, pos, scale);
  const capsule = (parent, material, radius, length, pos, rotZ = 0) => {
    const item = mesh(new THREE.CapsuleGeometry(radius, length, 5, 12), material, parent, pos);
    item.rotation.z = rotZ;
    return item;
  };

  // Slim sleeves enter at the bottom corners; the flattened gloves sit on the
  // pistol grip and handguard rather than presenting spherical fists to camera.
  const leftArm = new THREE.Group(); leftArm.name = 'left-forearm';
  const rightArm = new THREE.Group(); rightArm.name = 'right-forearm';
  proceduralRoot.add(leftArm, rightArm);
  const armSleeves = [];
  for (const [index, arm] of [leftArm, rightArm].entries()) {
    const forearm = capsule(arm, sleeve, 1, 1, [0, 0, 0]);
    armSleeves.push(forearm);
    const side = index === 0 ? -1 : 1;
    // The hand anchor is at the weapon grip, so keep armor here at wrist scale;
    // a shoulder pauldron at this point reads as a pair of oversized blobs.
    armorPlate(arm, [0.052, 0.046, 0.030], [side * 0.004, 0.010, -0.004], tan);
    armorPlate(arm, [0.040, 0.012, 0.018], [side * 0.004, 0.036, -0.009], graphite);
    armorPlate(arm, [0.026, 0.007, 0.010], [side * 0.004, 0.044, -0.009], orange);
    capsule(arm, graphite, 0.035, 0.036, [0, -0.032, 0.048]);
    // Slim raised vambrace and close-fitting pressure seal follow the sleeve.
    armorPlate(arm, [0.052, 0.064, 0.028], [side * -0.004, -0.006, 0.004], tan, [side * 0.10, 0, side * 0.025]);
    armorPlate(arm, [0.043, 0.009, 0.012], [side * -0.004, 0.025, -0.001], graphite, [0, 0, side * 0.04]);
    for (let rib = 0; rib < 3; rib++) {
      const seal = mesh(new THREE.TorusGeometry(0.032, 0.004, 5, 16), graphite, arm, [0, -0.038 - rib * 0.016, 0.044]);
      seal.scale.set(1.12, 1, 1);
    }
    const glove = armorPlate(arm, [0.048, 0.038, 0.052], [side * 0.004, 0.002, -0.030], gloveMat, [-0.16, 0, 0]);
    glove.scale.set(0.94, 1, 1);
    armorPlate(arm, [0.032, 0.008, 0.027], [side * 0.004, 0.023, -0.035], tanLight);
    armorPlate(arm, [0.020, 0.005, 0.009], [side * 0.004, 0.028, -0.024], orange);
    // Segmented fingers wrap around the forward grip plane.
    for (let finger = 0; finger < 3; finger++) {
      capsule(arm, gloveMat, 0.011, 0.030, [-0.027 + finger * 0.027, -0.004, -0.076], Math.PI / 2);
    }
    ellipsoid(arm, gloveMat, 1, [side * 0.045, 0.012, -0.034], [0.017, 0.025, 0.032]);
  }

  // Compact explorer pulse carbine, held low-right in hip fire.
  const weaponPivot = new THREE.Group(); weaponPivot.name = 'pulse-carbine';
  weaponPivot.position.set(0.25, -0.28, -0.94);
  weaponPivot.scale.setScalar(0.8);
  proceduralRoot.add(weaponPivot);
  const weapon = new THREE.Group();
  weaponPivot.add(weapon);
  const receiver = capsule(weapon, graphite, 0.053, 0.24, [0, -0.01, -0.02]);
  receiver.rotation.x = Math.PI / 2;
  box(weapon, tan, [0.098, 0.025, 0.25], [0, 0.048, -0.045]);
  ellipsoid(weapon, graphite, 1, [0, -0.028, 0.20], [0.038, 0.047, 0.10]);
  const grip = capsule(weapon, graphite, 0.024, 0.085, [0.018, -0.115, 0.065]);
  grip.rotation.x = -0.24;
  box(weapon, tanLight, [0.018, 0.07, 0.055], [0.050, -0.012, -0.025]);
  const magazine = new THREE.Group(); magazine.name = 'magazine';
  magazine.position.set(0.025, -0.115, -0.015);
  weapon.add(magazine);
  box(magazine, orange, [0.055, 0.115, 0.075], [0, -0.045, 0]);
  box(magazine, graphite, [0.060, 0.018, 0.080], [0, 0.02, 0]);
  // Barrel and two short rail details, all kept below the center reticle.
  const barrel = capsule(weapon, steel, 0.023, 0.22, [0, 0.008, -0.30]);
  barrel.rotation.x = Math.PI / 2;
  const muzzle = capsule(weapon, graphite, 0.033, 0.035, [0, 0.008, -0.46]);
  muzzle.rotation.x = Math.PI / 2;
  box(weapon, tan, [0.080, 0.042, 0.15], [0, -0.040, -0.20]);
  box(weapon, cyan, [0.012, 0.010, 0.22], [0, 0.039, -0.28]);
  box(weapon, cyan, [0.005, 0.025, 0.095], [0.055, -0.005, -0.08]);

  // Open reflex ring: no filled faces across the sight line. The optic origin is
  // the sight axis and must project to camera center at rest in ADS.
  const optic = new THREE.Group(); optic.name = 'optic';
  optic.position.set(0, 0.16, -0.13);
  weapon.add(optic);
  mesh(new THREE.TorusGeometry(0.036, 0.004, 8, 32), graphite, optic);
  const lens = mesh(new THREE.TorusGeometry(0.030, 0.0012, 6, 32), lensMat, optic, [0, 0, -0.005]);
  lens.name = 'optic-lens';
  box(optic, steel, [0.007, 0.057, 0.018], [-0.026, -0.058, 0]);
  box(optic, steel, [0.007, 0.057, 0.018], [0.026, -0.058, 0]);
  box(optic, graphite, [0.075, 0.013, 0.043], [0, -0.090, 0]);

  const flash = new THREE.Group(); flash.name = 'muzzle-flash';
  flash.position.set(0, 0.008, -0.51);
  weapon.add(flash);
  const flashCore = mesh(new THREE.IcosahedronGeometry(0.07, 1), flashMat, flash, [0, 0, -0.055], [0.72, 0.72, 1.65]);
  const flashGlow = mesh(new THREE.SphereGeometry(0.095, 12, 8), flashMat, flash, [0, 0, -0.035], [1, 0.78, 1.4]);
  flash.visible = false;

  const base = {
    weaponPos: weaponPivot.position.clone(), weaponRot: weaponPivot.rotation.clone(),
  };
  const armAxis = new THREE.Vector3(0, 1, 0);
  const wrist = new THREE.Vector3();
  const shoulder = new THREE.Vector3();
  const direction = new THREE.Vector3();
  function placeArm(arm, index, point, bob, reach) {
    arm.position.copy(point);
    arm.position.y += bob;
    arm.rotation.set(index === 0 ? -0.25 * reach : 0, 0, index === 0 ? 0.18 * reach : 0);
    // Stretch only the sleeve between the moving wrist and a fixed bottom corner.
    // The glove retains its compact proportions throughout reload and ADS.
    wrist.set(0, -0.035, 0.065);
    shoulder.set(index === 0 ? -0.27 : 0.39, -0.63, -0.43).sub(arm.position);
    shoulder.applyQuaternion(arm.quaternion.clone().invert());
    direction.copy(shoulder).sub(wrist);
    const length = direction.length();
    const forearm = armSleeves[index];
    forearm.position.copy(wrist).add(shoulder).multiplyScalar(0.5);
    forearm.quaternion.setFromUnitVectors(armAxis, direction.normalize());
    forearm.scale.set(0.036, length / 3, 0.041);
  }
  const handPoint = new THREE.Vector3();
  let recoilOffset = 0;
  let flashTimer = 0;
  let disposed = false;

  // Optional Blender GLB upgrade state (HTTP/HTTPS chunked build)
  let glbMount = null;
  let glbScene = null;
  let glbMixer = null;
  let glbActions = new Map();
  let glbActiveAction = null;
  let glbActiveClipName = null;
  let glbOpticLocal = { x: 0, y: 0.098, z: -0.024 };
  let glbClips = { idle: null, aim: null, fire: null, reload: null };
  let glbAimWeight = 0;
  let glbWasReloading = false;
  let glbWasFiring = false;
  let glbFireTimer = 0;

  function playGlbClip(name, loop = true, fade = 0.10) {
    if (!glbMixer || !name) return;
    const action = glbActions.get(name);
    if (!action) return;
    if (glbActiveAction && glbActiveAction !== action) {
      glbActiveAction.fadeOut(fade);
    }
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(fade).play();
    glbActiveAction = action;
    glbActiveClipName = name;
  }

  if (typeof window !== 'undefined' && window.location?.protocol !== 'file:') {
    const loader = new GLTFLoader();
    loader.loadAsync('./assets/combat/fps-viewmodel.glb').then((gltf) => {
      if (disposed || !gltf?.scene) return;
      glbMount = new THREE.Group();
      glbMount.name = 'fps-viewmodel-glb-mount';
      glbScene = gltf.scene;
      glbScene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          obj.frustumCulled = false;
        }
      });
      glbMount.add(glbScene);
      glbMount.updateMatrixWorld(true);

      const opticNode = glbScene.getObjectByName('OpticCenter');
      if (opticNode) {
        const p = new THREE.Vector3();
        opticNode.getWorldPosition(p);
        glbOpticLocal = { x: p.x, y: p.y, z: p.z };
      }

      // Re-parent muzzle-flash onto the GLB Muzzle socket so scene.js laser origin stays accurate
      const muzzleNode = glbScene.getObjectByName('Muzzle') || glbScene.getObjectByName('muzzle-flash');
      if (muzzleNode) {
        muzzleNode.add(flash);
        flash.position.set(0, 0, 0);
      }

      const anims = Array.isArray(gltf.animations) ? gltf.animations : [];
      if (anims.length > 0) {
        glbMixer = new THREE.AnimationMixer(glbScene);
        for (const clip of anims) {
          glbActions.set(clip.name, glbMixer.clipAction(clip));
        }
        const names = anims.map((c) => c.name);
        glbClips = {
          idle: names.find((n) => /idle/i.test(n)) ?? names[0],
          aim: names.find((n) => /\baim/i.test(n)) ?? null,
          fire: names.find((n) => /fire/i.test(n)) ?? null,
          reload: names.find((n) => /reload/i.test(n)) ?? null,
        };
        if (glbClips.idle) playGlbClip(glbClips.idle, true, 0);
      }

      proceduralRoot.visible = false;
      root.add(glbMount);
    }).catch(() => {
      // Missing GLB or offline environment: keep procedural viewmodel silently
    });
  }

  const smooth = (a, b, t) => {
    const x = THREE.MathUtils.clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const number = (value) => Number.isFinite(value) ? value : 0;

  function update({ aiming = false, reloadProgress = 0, recoil = 0, gait = 0, turn = 0, dt = 0, visible = true } = {}) {
    if (disposed) return;
    dt = THREE.MathUtils.clamp(number(dt), 0, 0.1);
    const aim = aiming ? 1 : 0;
    const reload = THREE.MathUtils.clamp(number(reloadProgress), 0, 1);
    gait = number(gait);
    turn = THREE.MathUtils.clamp(number(turn), -1, 1);
    recoil = THREE.MathUtils.clamp(number(recoil), 0, 1);
    root.visible = visible !== false;

    // Exponential time-step response provides stable recoil independent of frame rate.
    recoilOffset = Math.max(recoilOffset, recoil);
    recoilOffset *= Math.exp(-dt * 9.5);
    if (recoil > 0.01) flashTimer = Math.max(flashTimer, 0.075);
    else flashTimer = Math.max(0, flashTimer - dt);
    flash.visible = flashTimer > 0;
    const flashScale = 0.72 + Math.max(0, flashTimer / 0.075) * 0.44;
    flashCore.scale.set(0.72 * flashScale, 0.72 * flashScale, 1.65 * flashScale);
    flashGlow.scale.set(flashScale, 0.78 * flashScale, 1.4 * flashScale);

    if (glbMount) {
      const aimBlend = 1 - Math.exp(-dt * 14);
      glbAimWeight = THREE.MathUtils.lerp(glbAimWeight, aim, aimBlend);
      const bobX = Math.cos(gait) * 0.006 * (1 - 0.75 * glbAimWeight);
      const bobY = Math.sin(gait * 2) * 0.005 * (1 - 0.75 * glbAimWeight);
      glbMount.position.set(
        THREE.MathUtils.lerp(0.22, -glbOpticLocal.x, glbAimWeight) + bobX,
        THREE.MathUtils.lerp(-0.195, -glbOpticLocal.y, glbAimWeight) + bobY,
        THREE.MathUtils.lerp(-0.44, -0.30, glbAimWeight) + 0.036 * recoilOffset,
      );
      glbMount.rotation.set(
        0.055 * recoilOffset,
        THREE.MathUtils.lerp(0.03, 0, glbAimWeight) - 0.025 * turn,
        0.018 * turn,
      );

      const reloading = reload > 0 && reload < 1;
      const firingNow = recoil > 0.55;
      if (glbFireTimer > 0) glbFireTimer = Math.max(0, glbFireTimer - dt);
      if (glbMixer) {
        let scrubbingReload = false;
        if (reloading && glbClips.reload) {
          if (!glbWasReloading) playGlbClip(glbClips.reload, false, 0.06);
          const rAct = glbActions.get(glbClips.reload);
          if (rAct) {
            const dur = Math.max(0.01, rAct.getClip()?.duration || 2.0);
            rAct.timeScale = 0;
            rAct.time = THREE.MathUtils.clamp(reload, 0, 0.995) * dur;
            scrubbingReload = true;
          }
        } else if (!reloading && glbWasReloading) {
          if (glbClips.reload) {
            const rAct = glbActions.get(glbClips.reload);
            if (rAct) rAct.timeScale = 1;
          }
          const rest = (aiming && glbClips.aim) ? glbClips.aim : glbClips.idle;
          if (rest) playGlbClip(rest, true, 0.12);
        } else if (!reloading && firingNow && !glbWasFiring && glbClips.fire) {
          playGlbClip(glbClips.fire, false, 0.04);
          glbFireTimer = 0.24;
        } else if (!reloading && glbFireTimer <= 0) {
          const desired = (aiming && glbClips.aim) ? glbClips.aim : glbClips.idle;
          if (desired && glbActiveClipName !== desired) {
            playGlbClip(desired, true, 0.12);
          }
        }
        glbWasReloading = reloading;
        glbWasFiring = firingNow;
        glbMixer.update(scrubbingReload ? 0 : dt);
      }
      return;
    }

    const reloadReach = smooth(0.08, 0.34, reload) * (1 - smooth(0.74, 0.97, reload));
    const magOut = smooth(0.17, 0.34, reload) * (1 - smooth(0.48, 0.62, reload));
    magazine.position.set(0.025, -0.115 - 0.20 * magOut, -0.015 + 0.04 * magOut);
    magazine.rotation.x = 0.34 * magOut;

    // Aim pulls the complete assembly inward and upward; the optic is kept modest in frame.
    weaponPivot.position.set(
      THREE.MathUtils.lerp(base.weaponPos.x, 0, aim),
      THREE.MathUtils.lerp(base.weaponPos.y, -0.128, aim),
      THREE.MathUtils.lerp(base.weaponPos.z, -0.96, aim) + 0.045 * recoilOffset,
    );
    // Keep the optic axis unrotated at rest in ADS, exactly over the camera center.
    weaponPivot.rotation.set(-0.08 * recoilOffset, -0.035 * turn, 0.025 * turn);
    weapon.rotation.x = -0.06 * recoilOffset;
    weapon.rotation.z = -0.035 * recoilOffset;

    const strideBob = Math.sin(gait) * 0.005 * (1 - 0.8 * aim);
    const alternatingBob = Math.cos(gait) * 0.003 * (1 - 0.8 * aim);
    weaponPivot.updateMatrix();
    weapon.updateMatrix();
    handPoint.set(0.018, -0.125, 0.065).applyMatrix4(weapon.matrix).applyMatrix4(weaponPivot.matrix);
    placeArm(rightArm, 1, handPoint, -strideBob + alternatingBob, 0);
    handPoint.set(
      THREE.MathUtils.lerp(-0.010, 0.025, reloadReach),
      THREE.MathUtils.lerp(-0.085, -0.19 - 0.20 * magOut, reloadReach),
      THREE.MathUtils.lerp(-0.215, -0.015 + 0.04 * magOut, reloadReach),
    ).applyMatrix4(weapon.matrix).applyMatrix4(weaponPivot.matrix);
    placeArm(leftArm, 0, handPoint, strideBob + alternatingBob, reloadReach);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (glbMixer) {
      glbMixer.stopAllAction();
      glbMixer = null;
    }
    if (glbScene) {
      const glbGeos = new Set();
      const glbMats = new Set();
      const glbTex = new Set();
      glbScene.traverse((o) => {
        if (o.geometry) glbGeos.add(o.geometry);
        if (o.material) {
          const list = Array.isArray(o.material) ? o.material : [o.material];
          list.forEach((m) => glbMats.add(m));
        }
      });
      for (const m of glbMats) {
        for (const prop of Object.values(m)) {
          if (prop?.isTexture) glbTex.add(prop);
        }
        m.dispose();
      }
      glbGeos.forEach((g) => g.dispose());
      glbTex.forEach((t) => t.dispose());
      glbScene = null;
    }
    root.removeFromParent();
    for (const geometry of ownedGeometries) geometry.dispose();
    for (const material of ownedMaterials) material.dispose();
    ownedGeometries.clear(); ownedMaterials.clear();
  }

  update({ visible: true });
  return { object: root, update, dispose };
}
