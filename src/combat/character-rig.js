import * as THREE from 'three';
import { createTacticalWeaponSet } from './weapon-props.js';

/**
 * Clean minimalist blueprint holographic silhouette (1.80m EVA scale) shown ONLY
 * before the user imports their real eva-explorer.glb asset. Zero legacy primitive blocks.
 */
export function createHoloProxyEva() {
  const root = new THREE.Group();
  root.name = 'holo-proxy-eva';

  const wireMat = new THREE.MeshBasicMaterial({
    color: '#54ecff',
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });
  const solidMat = new THREE.MeshBasicMaterial({
    color: '#133040',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const accentMat = new THREE.MeshBasicMaterial({
    color: '#ffae38',
    transparent: true,
    opacity: 0.85,
  });

  // Ground plinth ring + forward direction arrow
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.48, 32), accentMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.02;
  const dirCone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), accentMat);
  dirCone.rotation.x = -Math.PI / 2;
  dirCone.position.set(0, 0.04, -0.58);
  root.add(baseRing, dirCone);

  // Clean anatomical bounding silhouette (1.80m total height)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.62, 12, 2), wireMat);
  torso.position.y = 1.15;
  const torsoFill = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.60, 12), solidMat);
  torsoFill.position.y = 1.15;

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.145, 1), wireMat);
  head.position.y = 1.66;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), accentMat);
  visor.position.set(0, 1.67, -0.13);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.12), wireMat);
  pack.position.set(0, 1.20, 0.21);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.84, 8), wireMat);
    leg.position.set(side * 0.12, 0.42, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.62, 8), wireMat);
    arm.position.set(side * 0.28, 1.12, -0.06);
    arm.rotation.x = 0.22;
    root.add(leg, arm);
  }

  root.add(torso, torsoFill, head, visor, pack);

  // Backpack 3x air-cartridge status pips
  const cartridgeLeds = [];
  for (let i = -1; i <= 1; i += 1) {
    const pip = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.10, 0.025),
      new THREE.MeshBasicMaterial({ color: '#58f2ff' }),
    );
    pip.position.set(i * 0.07, 1.16, 0.28);
    root.add(pip);
    cartridgeLeds.push(pip);
  }
  root.userData.cartridgeLeds = cartridgeLeds;
  return root;
}

/**
 * First-person weapon rig shown by default when no custom fps-viewmodel.glb is loaded.
 * Uses the EVA-palette M4-EX Pulse Carbine & ARC-9 Sidearm with ADS reticle alignment,
 * walking sway, recoil kickback, reload tilt, and muzzle flash.
 */
export function createHoloProxyFps() {
  const root = new THREE.Group();
  root.name = 'holo-proxy-fps';
  const weaponSet = createTacticalWeaponSet({ scale: 0.76 });
  weaponSet.group.position.set(0.24, -0.22, -0.46);
  root.add(weaponSet.group);

  let recoilOffset = 0;
  return {
    object: root,
    update({ aiming = false, reloadProgress = 0, weaponId = 'pulse-carbine', recoil = 0, gait = 0, dt = 0, visible = true } = {}) {
      root.visible = Boolean(visible);
      if (!root.visible) return;
      const safeDt = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
      weaponSet.setWeapon(weaponId);
      weaponSet.setRecoilFlash(recoil);

      recoilOffset = Math.max(recoilOffset, recoil || 0);
      recoilOffset *= Math.exp(-safeDt * 11);

      const aim = aiming ? 1 : 0;
      const isSidearm = weaponId === 'arc-sidearm';
      const hipX = isSidearm ? 0.21 : 0.24;
      const hipY = isSidearm ? -0.21 : -0.225;
      const hipZ = isSidearm ? -0.42 : -0.46;
      const adsY = isSidearm ? -0.076 * 0.76 : -0.122 * 0.76;
      const adsZ = isSidearm ? -0.34 : -0.36;

      const swayScale = aim ? 0.22 : 1.0;
      const bobX = Math.cos(gait * 1.45) * 0.011 * swayScale;
      const bobY = Math.abs(Math.sin(gait * 1.45)) * 0.010 * swayScale;
      const reloadArc = reloadProgress > 0 && reloadProgress < 1 ? Math.sin(reloadProgress * Math.PI) : 0;

      weaponSet.group.position.set(
        THREE.MathUtils.lerp(hipX, 0, aim) + bobX,
        THREE.MathUtils.lerp(hipY, adsY, aim) - bobY - reloadArc * 0.14,
        THREE.MathUtils.lerp(hipZ, adsZ, aim) + recoilOffset * 0.055,
      );
      weaponSet.group.rotation.set(
        recoilOffset * 0.11 - reloadArc * 0.55,
        THREE.MathUtils.lerp(-0.04, 0, aim) + reloadArc * 0.25,
        reloadArc * 0.38,
      );
    },
    dispose() {
      weaponSet.dispose();
      root.removeFromParent();
    },
  };
}

/**
 * Third-person EVA Explorer rig wrapping either a loaded GLB (with AnimationMixer
 * state machine & bone socket attachment) or the holo blueprint proxy.
 */
export class EvaCharacterRig {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'eva-character-rig';
    this.modelContainer = new THREE.Group();
    this.root.add(this.modelContainer);

    this.asset = null;
    this.modelNode = null;
    this.mixer = null;
    this.actions = new Map();
    this.activeAction = null;
    this.activeClipName = null;
    this.previewClip = null;
    this.rightHandNode = null;
    this.inspectorMode = false;
    this.procTime = 0;

    this.weaponMount = new THREE.Group();
    this.weaponMount.name = 'eva-weapon-mount';
    this.weaponMount.position.set(0.32, 1.08, -0.26);
    this.weaponSet = createTacticalWeaponSet({ scale: 1.0 });
    this.weaponMount.add(this.weaponSet.group);
    this.modelContainer.add(this.weaponMount);

    this.cartridgeBarGroup = new THREE.Group();
    this.cartridgeLeds = [];

    const pipGeo = new THREE.BoxGeometry(0.042, 0.020, 0.020);
    for (let i = -1; i <= 1; i += 1) {
      const pip = new THREE.Mesh(pipGeo, new THREE.MeshBasicMaterial({ color: '#58f2ff' }));
      pip.position.set(i * 0.065, 1.38, 0.25);
      this.cartridgeBarGroup.add(pip);
      this.cartridgeLeds.push(pip);
    }
    this.root.add(this.cartridgeBarGroup);

    this.holoProxy = createHoloProxyEva();
    this.modelNode = this.holoProxy;
    this.modelContainer.add(this.holoProxy);
  }

  setInspectorMode(enabled) {
    this.inspectorMode = Boolean(enabled);
    this.weaponMount.visible = !this.inspectorMode;
    this.cartridgeBarGroup.visible = !this.inspectorMode && Boolean(this.asset);
    if (this.inspectorMode) {
      this.modelContainer.position.set(0, 0, 0);
      this.modelContainer.rotation.set(0, 0, 0);
    }
  }

  setAsset(assetRecord, pipeline = null) {
    this.#clearCurrentModel();
    this.asset = assetRecord;
    this.modelContainer.position.set(0, 0, 0);
    this.modelContainer.rotation.set(0, 0, 0);
    if (!assetRecord) {
      this.holoProxy = createHoloProxyEva();
      this.modelNode = this.holoProxy;
      this.modelContainer.add(this.holoProxy);
      this.weaponMount.position.set(0.32, 1.08, -0.26);
      this.modelContainer.add(this.weaponMount);
      this.cartridgeBarGroup.visible = false;
      return;
    }

    this.cartridgeBarGroup.visible = !this.inspectorMode;
    const sceneObj = pipeline ? pipeline.cloneScene(assetRecord) : assetRecord.scene;
    this.modelNode = sceneObj;
    this.modelContainer.add(sceneObj);

    const rhName = assetRecord.bindings?.sockets?.rightHand;
    this.rightHandNode = rhName ? sceneObj.getObjectByName(rhName) : null;
    if (this.rightHandNode) {
      this.weaponMount.position.set(0, 0, 0);
      this.rightHandNode.add(this.weaponMount);
    } else {
      this.weaponMount.position.set(0.32, 1.08, -0.26);
      this.modelContainer.add(this.weaponMount);
    }
    this.weaponMount.visible = !this.inspectorMode;

    if (assetRecord.animations?.length > 0) {
      this.mixer = new THREE.AnimationMixer(sceneObj);
      this.actions.clear();
      for (const clip of assetRecord.animations) {
        const action = this.mixer.clipAction(clip);
        this.actions.set(clip.name, action);
      }
      const initial = assetRecord.bindings?.clips?.idle ?? assetRecord.animations[0]?.name;
      if (initial) this.#crossfadeTo(initial, 0);
    }
  }

  setTuning(tuning) {
    if (!this.asset || !this.modelNode) return;
    const obj = this.modelNode;
    if (Number.isFinite(tuning.yawDeg)) obj.rotation.y = THREE.MathUtils.degToRad(tuning.yawDeg);
    if (Number.isFinite(tuning.scale)) obj.scale.setScalar(tuning.scale);
    if (Number.isFinite(tuning.offsetY)) obj.position.y = tuning.offsetY;
  }

  playPreviewClip(clipName) {
    this.previewClip = clipName || null;
    if (this.previewClip) this.#crossfadeTo(this.previewClip, 0.18);
  }

  #crossfadeTo(clipName, fade = 0.16) {
    if (!this.mixer || !clipName || this.activeClipName === clipName) return;
    const nextAction = this.actions.get(clipName);
    if (!nextAction) return;
    const prevAction = this.activeAction;
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(fade);
    }
    nextAction.reset();
    nextAction.enabled = true;
    // Reset effective weight & timescale so clips faded out earlier always fade back in cleanly
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    if (fade > 0 && prevAction && prevAction !== nextAction) {
      nextAction.fadeIn(fade).play();
    } else {
      nextAction.play();
    }
    this.activeAction = nextAction;
    this.activeClipName = clipName;
  }

  getDiagnosticState() {
    const lt = this.modelNode?.getObjectByName?.('LeftThigh');
    const rt = this.modelNode?.getObjectByName?.('RightThigh');
    const qArr = (node) => (node ? node.quaternion.toArray().map((v) => Number(v.toFixed(4))) : null);
    return {
      ready: Boolean(this.mixer && this.asset),
      activeClipName: this.activeClipName,
      clipNames: Array.from(this.actions.keys()),
      activeWeight: this.activeAction ? Number(this.activeAction.getEffectiveWeight().toFixed(4)) : 0,
      activeTime: this.activeAction ? Number(this.activeAction.time.toFixed(4)) : 0,
      leftThighQ: qArr(lt),
      rightThighQ: qArr(rt),
    };
  }

  #clearCurrentModel() {
    if (this.weaponMount.parent && this.weaponMount.parent !== this.root) {
      this.root.add(this.weaponMount);
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    this.actions.clear();
    this.activeAction = null;
    this.activeClipName = null;
    this.rightHandNode = null;
    this.modelNode = null;
    while (this.modelContainer.children.length > 0) {
      const child = this.modelContainer.children[0];
      this.modelContainer.remove(child);
      if (child === this.holoProxy) {
        child.traverse((o) => {
          o.geometry?.dispose?.();
          o.material?.dispose?.();
        });
        this.holoProxy = null;
      }
    }
  }

  update({
    speed = 0,
    stride = 0,
    strafe = 0,
    airborne = false,
    dashing = false,
    reloading = false,
    reloadProgress = 0,
    aiming = false,
    aimPitch = 0,
    weaponId = 'pulse-carbine',
    airCartridges = 3,
    recoil = 0,
    time = null,
  } = {}, dt = 0) {
    const leds = this.holoProxy?.userData?.cartridgeLeds ?? this.cartridgeLeds;
    for (let i = 0; i < leds.length; i += 1) {
      leds[i].material.color.setHex(i < airCartridges ? 0x58f2ff : 0x22262b);
    }

    const safeDt = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    this.procTime = Number.isFinite(time) ? time : (this.procTime + safeDt);

    if (this.mixer) {
      if (!this.previewClip && this.asset?.bindings?.clips) {
        const c = this.asset.bindings.clips;
        let desired = c.idle;
        if (dashing && c.dash) desired = c.dash;
        else if (reloading && c.reload) desired = c.reload;
        else if (speed > 6.2 && c.run) desired = c.run;
        else if (speed > 0.4 && (c.walk || c.run)) desired = c.walk ?? c.run;
        else if (aiming && c.aim) desired = c.aim;
        if (desired) this.#crossfadeTo(desired, 0.15);
        if (this.activeAction) {
          if (desired === c.walk) {
            this.activeAction.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 5.2, 0.8, 1.35));
          } else if (desired === c.run) {
            this.activeAction.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 8.0, 0.85, 1.35));
          } else {
            this.activeAction.setEffectiveTimeScale(1);
          }
        }
      }
      this.mixer.update(safeDt);
    }

    if (this.inspectorMode) {
      this.modelContainer.position.set(0, 0, 0);
      this.modelContainer.rotation.set(0, 0, 0);
      return;
    }

    const moveBlend = THREE.MathUtils.clamp(speed / 5.5, 0, 1);
    const sprintBlend = THREE.MathUtils.clamp((speed - 5.5) / 4.5, 0, 1);
    const k = 1 - Math.exp((safeDt || 0.016) * -14);

    if (!this.mixer) {
      const t = this.procTime;
      const targetPosY = airborne
        ? Math.sin(t * 6.0) * 0.045
        : moveBlend > 0.05
          ? Math.abs(Math.sin(stride * 1.45)) * (0.065 + sprintBlend * 0.035) * moveBlend
          : Math.sin(t * 2.2) * 0.014;
      const targetRotX = (dashing
        ? 0.34
        : airborne
          ? 0.14
          : moveBlend * (0.10 + sprintBlend * 0.08)) - recoil * 0.11 + (reloading ? 0.07 : 0);
      const targetRotZ = (moveBlend > 0.05
        ? Math.sin(stride * 1.45) * 0.065 * moveBlend
        : Math.sin(t * 1.1) * 0.016) - THREE.MathUtils.clamp(strafe / 8.5, -1, 1) * 0.10;
      const targetRotY = moveBlend > 0.05 ? Math.cos(stride * 1.45) * 0.075 * moveBlend : 0;

      this.modelContainer.position.y = THREE.MathUtils.lerp(this.modelContainer.position.y, targetPosY, k);
      this.modelContainer.rotation.x = THREE.MathUtils.lerp(this.modelContainer.rotation.x, targetRotX, k);
      this.modelContainer.rotation.y = THREE.MathUtils.lerp(this.modelContainer.rotation.y, targetRotY, k);
      this.modelContainer.rotation.z = THREE.MathUtils.lerp(this.modelContainer.rotation.z, targetRotZ, k);
    } else {
      this.modelContainer.position.y = 0;
      this.modelContainer.rotation.set(dashing ? 0.22 : (speed > 0.4 ? 0.04 : 0) - recoil * 0.04, 0, 0);
    }

    if (this.weaponSet) {
      this.weaponMount.visible = true;
      this.weaponSet.setWeapon(weaponId);
      this.weaponSet.setRecoilFlash(recoil);
      const reloadArc = reloading ? Math.sin(THREE.MathUtils.clamp(reloadProgress, 0, 1) * Math.PI) : 0;
      const clampedPitch = THREE.MathUtils.clamp(aimPitch, -0.55, 0.55);
      if (!this.rightHandNode) {
        const aimX = aiming ? 0.23 : 0.32;
        const aimY = aiming ? 1.16 : 1.08;
        const aimZ = aiming ? -0.34 : -0.26;
        this.weaponMount.position.set(aimX, aimY - reloadArc * 0.12, aimZ + recoil * 0.05);
        this.weaponMount.rotation.set(
          clampedPitch + recoil * 0.12 - reloadArc * 0.6,
          aiming ? 0.03 : 0.06,
          reloadArc * 0.35,
        );
      } else {
        this.weaponMount.rotation.set(recoil * 0.08 - reloadArc * 0.45, 0, 0);
      }
    }
  }

  getMuzzleWorldPosition(outVec = new THREE.Vector3()) {
    if (this.weaponSet && this.weaponMount.visible) {
      const muzzle = this.weaponSet.getMuzzleNode();
      muzzle.updateWorldMatrix(true, false);
      muzzle.getWorldPosition(outVec);
      return outVec;
    }
    if (this.rightHandNode) {
      this.rightHandNode.updateWorldMatrix(true, false);
      this.rightHandNode.getWorldPosition(outVec);
      return outVec;
    }
    this.root.updateWorldMatrix(true, false);
    outVec.set(0.28, 1.38, -0.72).applyMatrix4(this.root.matrixWorld);
    return outVec;
  }

  dispose() {
    this.#clearCurrentModel();
    this.weaponSet?.dispose();
    this.weaponMount.removeFromParent();
    for (const p of this.cartridgeLeds) {
      p.geometry.dispose();
      p.material.dispose();
    }
    this.cartridgeLeds.length = 0;
  }
}

/**
 * First-person GLB rig controller supporting embedded skeletal reload clips
 * (e.g., animated-reload-arms.glb or user fps-viewmodel.glb) with clean holo fallback.
 */
export class FpsRigController {
  constructor() {
    this.object = new THREE.Group();
    this.object.name = 'fps-rig-controller';
    this.mount = new THREE.Group();
    this.object.add(this.mount);

    this.asset = null;
    this.mixer = null;
    this.actions = new Map();
    this.activeAction = null;
    this.activeClipName = null;
    this.previewClip = null;
    this.inspectorMode = false;
    this.holoProxy = createHoloProxyFps();
    this.mount.add(this.holoProxy.object);
    this.recoilKick = 0;
    this.aimWeight = 0;
    this.wasReloading = false;
    this.wasFiring = false;
    this.fireAnimTimer = 0;
  }

  setInspectorMode(enabled) {
    this.inspectorMode = Boolean(enabled);
    if (this.inspectorMode) {
      const c = this.asset?.bindings?.fps?.boundsCenter;
      if (c) {
        this.mount.position.set(-c.x, -c.y, -c.z);
      } else {
        this.mount.position.set(0, 0, 0);
      }
      this.mount.rotation.set(0, 0, 0);
    }
  }

  setAsset(assetRecord) {
    this.#clear();
    this.asset = assetRecord;
    if (!assetRecord) {
      this.holoProxy = createHoloProxyFps();
      this.mount.add(this.holoProxy.object);
      return;
    }

    // Use the asset scene directly for FPS viewmodel
    this.mount.add(assetRecord.scene);
    if (assetRecord.animations?.length > 0) {
      this.mixer = new THREE.AnimationMixer(assetRecord.scene);
      this.actions.clear();
      for (const clip of assetRecord.animations) {
        const act = this.mixer.clipAction(clip);
        this.actions.set(clip.name, act);
      }
      const idle = assetRecord.bindings?.clips?.idle ?? assetRecord.animations[0]?.name;
      if (idle) this.#playClip(idle, true);
    }
    if (this.inspectorMode) this.setInspectorMode(true);
  }

  setTuning(tuning) {
    if (!this.asset) return;
    if (Number.isFinite(tuning.yawDeg)) this.asset.scene.rotation.y = THREE.MathUtils.degToRad(tuning.yawDeg);
    if (Number.isFinite(tuning.scale)) this.asset.scene.scale.setScalar(tuning.scale);
    if (Number.isFinite(tuning.offsetY)) this.asset.scene.position.y = tuning.offsetY;
  }

  playPreviewClip(clipName) {
    this.previewClip = clipName || null;
    if (this.previewClip) this.#playClip(this.previewClip, true);
  }

  #playClip(name, loop = true, fade = 0.12) {
    if (!this.mixer || !name) return;
    const action = this.actions.get(name);
    if (!action) return;
    if (this.activeAction && this.activeAction !== action) {
      this.activeAction.fadeOut(fade);
    }
    action.reset();
    action.enabled = true;
    action.setEffectiveTimeScale(1);
    action.setEffectiveWeight(1);
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(fade).play();
    this.activeAction = action;
    this.activeClipName = name;
  }

  #clear() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    this.actions.clear();
    this.activeAction = null;
    this.activeClipName = null;
    while (this.mount.children.length > 0) {
      this.mount.remove(this.mount.children[0]);
    }
    if (this.holoProxy) {
      this.holoProxy.dispose();
      this.holoProxy = null;
    }
  }

  update({ aiming = false, reloadProgress = 0, weaponId = 'pulse-carbine', recoil = 0, gait = 0, dt = 0, visible = true } = {}) {
    this.object.visible = Boolean(visible);
    if (!this.object.visible) return;

    const safeDt = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    if (this.holoProxy) {
      this.holoProxy.update({ aiming, reloadProgress, weaponId, recoil, gait, dt: safeDt, visible });
      return;
    }

    if (this.inspectorMode) {
      if (this.mixer) this.mixer.update(safeDt);
      return;
    }

    this.recoilKick = Math.max(this.recoilKick, recoil || 0);
    this.recoilKick *= Math.exp(-safeDt * 10);
    const aimBlend = 1 - Math.exp(-safeDt * 14);
    this.aimWeight = THREE.MathUtils.lerp(this.aimWeight, aiming ? 1 : 0, aimBlend);

    const bobX = Math.cos(gait) * 0.008 * (1 - 0.75 * this.aimWeight);
    const bobY = Math.sin(gait * 2) * 0.006 * (1 - 0.75 * this.aimWeight);

    const fpsMeta = this.asset?.bindings?.fps;
    if (fpsMeta?.cameraAligned && fpsMeta.opticLocal) {
      const optic = fpsMeta.opticLocal;
      const hipX = 0.22;
      const hipY = -0.195;
      const hipZ = -0.44;
      const adsX = -optic.x;
      const adsY = -optic.y;
      const adsZ = -0.30;
      this.mount.position.set(
        THREE.MathUtils.lerp(hipX, adsX, this.aimWeight) + bobX,
        THREE.MathUtils.lerp(hipY, adsY, this.aimWeight) + bobY,
        THREE.MathUtils.lerp(hipZ, adsZ, this.aimWeight) + this.recoilKick * 0.036,
      );
      this.mount.rotation.set(
        this.recoilKick * 0.055,
        THREE.MathUtils.lerp(0.03, 0, this.aimWeight),
        0,
      );
    } else {
      this.mount.position.set(
        THREE.MathUtils.lerp(0.0, -0.06, this.aimWeight) + bobX,
        THREE.MathUtils.lerp(-0.18, -0.14, this.aimWeight) + bobY,
        THREE.MathUtils.lerp(-0.15, -0.22, this.aimWeight) + this.recoilKick * 0.04,
      );
      this.mount.rotation.x = this.recoilKick * 0.06;
    }

    const reloading = reloadProgress > 0 && reloadProgress < 1;
    const firingNow = (recoil || 0) > 0.55;
    if (this.fireAnimTimer > 0) this.fireAnimTimer = Math.max(0, this.fireAnimTimer - safeDt);

    if (this.mixer) {
      let scrubbingReload = false;
      if (!this.previewClip && this.asset?.bindings?.clips) {
        const c = this.asset.bindings.clips;
        const reloadClip = weaponId === 'arc-sidearm' ? (c.reloadSidearm ?? c.reload) : (c.reload ?? c.reloadSidearm);
        if (reloading && reloadClip) {
          if (!this.wasReloading) {
            this.#playClip(reloadClip, false, 0.06);
          }
          const reloadAct = this.actions.get(reloadClip);
          if (reloadAct) {
            const dur = Math.max(0.01, reloadAct.getClip()?.duration || 2.0);
            reloadAct.timeScale = 0;
            reloadAct.time = THREE.MathUtils.clamp(reloadProgress, 0, 0.995) * dur;
            scrubbingReload = true;
          }
        } else if (!reloading && this.wasReloading) {
          if (reloadClip) {
            const reloadAct = this.actions.get(reloadClip);
            if (reloadAct) reloadAct.timeScale = 1;
          }
          const restClip = (aiming && c.aim) ? c.aim : (c.idle ?? this.asset.animations[0]?.name);
          if (restClip) this.#playClip(restClip, true, 0.12);
        } else if (!reloading && firingNow && !this.wasFiring && c.fire) {
          this.#playClip(c.fire, false, 0.04);
          this.fireAnimTimer = 0.24;
        } else if (!reloading && this.fireAnimTimer <= 0) {
          const desiredRest = (aiming && c.aim) ? c.aim : (c.idle ?? this.asset.animations[0]?.name);
          if (desiredRest && this.activeClipName !== desiredRest && (this.activeClipName === c.idle || this.activeClipName === c.aim || this.activeClipName === c.fire)) {
            this.#playClip(desiredRest, true, 0.12);
          }
        }
      }
      this.wasReloading = reloading;
      this.wasFiring = firingNow;
      this.mixer.update(scrubbingReload ? 0 : safeDt);
    }
  }

  dispose() {
    this.#clear();
  }
}
