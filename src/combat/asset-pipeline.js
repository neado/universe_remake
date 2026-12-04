import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Pure clip classifier mapping Mixamo / Blender / Sketchfab animation clip names
 * to standard tactical roles without mutating input.
 */
export function classifyClips(clipNames = []) {
  const list = Array.isArray(clipNames) ? clipNames.filter((n) => typeof n === 'string' && n.trim()) : [];
  const pick = (patterns) => {
    for (const re of patterns) {
      const hit = list.find((n) => re.test(n));
      if (hit) return hit;
    }
    return null;
  };

  return {
    idle: pick([/idle/i, /grip_vgrip/i, /stand/i, /breath/i, /grip/i]),
    walk: pick([/walk/i, /rifle_walk/i, /jog/i]),
    run: pick([/run/i, /sprint/i, /rifle_run/i]),
    aim: pick([/\baim/i, /ads/i, /sight/i, /grip_vgrip/i]),
    fire: pick([/fire|firing/i, /shoot/i, /shot/i, /recoil/i]),
    reload: pick([/reload_m4a1_tactical/i, /reload_ak74_tactical/i, /reload_scarl_tactical/i, /reload.*tactical/i, /reload.*empty/i, /reload/i]),
    reloadSidearm: pick([/reload_p226_tactical/i, /reload_desert_eagle_tactical/i, /reload_m1911_tactical/i, /reload.*pistol/i, /reload.*sidearm/i]),
    dash: pick([/dash/i, /dodge/i, /roll/i, /evade/i]),
  };
}

/**
 * Pure bone/socket matcher for Mixamo, Blender, Unity, and FPS viewmodel rigs.
 */
export function findBoneSockets(nodeNames = []) {
  const list = Array.isArray(nodeNames) ? nodeNames.filter((n) => typeof n === 'string' && n.trim()) : [];
  const pick = (patterns) => {
    for (const re of patterns) {
      const hit = list.find((n) => re.test(n));
      if (hit) return hit;
    }
    return null;
  };

  return {
    root: pick([/^root$/i, /armature/i, /skeleton/i]),
    hips: pick([/hips/i, /pelvis/i]),
    spine: pick([/spine2/i, /spine1/i, /spine/i]),
    chest: pick([/upperchest/i, /chest/i, /spine2/i, /torso/i]),
    head: pick([/\bhead\b/i, /helmet/i]),
    rightHand: pick([/mixamorigrighthand/i, /righthand/i, /hand[._-]?r\b/i, /r[._-]?hand/i, /r[._-]?arm[._-]?\d+/i, /wrist[._-]?r/i]),
    leftHand: pick([/mixamoriglefthand/i, /lefthand/i, /hand[._-]?l\b/i, /l[._-]?hand/i, /l[._-]?arm[._-]?\d+/i, /wrist[._-]?l/i]),
    rightFoot: pick([/rightfoot/i, /foot[._-]?r/i, /r[._-]?foot/i]),
    leftFoot: pick([/leftfoot/i, /foot[._-]?l/i, /l[._-]?foot/i]),
    weaponRoot: pick([/weaponroot/i, /weapon/i, /gun/i, /rifle/i, /muzzle/i]),
  };
}

/**
 * Pure craft binding matcher for EX-27 ORION glTF scenes.
 */
export function findCraftBindings(nodeNames = [], materialNames = []) {
  const nodes = Array.isArray(nodeNames) ? nodeNames : [];
  const mats = Array.isArray(materialNames) ? materialNames : [];
  return {
    radiators: [
      ...nodes.filter((n) => /radiator|louver|heat|thermal|cooling/i.test(n)),
      ...mats.filter((m) => /radiator|louver|heat|thermal|cooling/i.test(m)),
    ],
    sensorDish:
      nodes.find((n) => /gimbal/i.test(n) && /dish|radar|sensor|antenna/i.test(n)) ??
      nodes.find((n) => /dish|radar|sensor|antenna/i.test(n)) ??
      null,
    engines: nodes.filter((n) => /engine|nacelle|thruster|nozzle|exhaust/i.test(n)),
  };
}

function collectStatsAndNodes(root) {
  let meshCount = 0;
  let vertexCount = 0;
  let skinnedMeshCount = 0;
  const boneSet = new Set();
  const nodeNames = [];
  const materialNames = [];
  const nodeByName = new Map();

  root.traverse((obj) => {
    if (obj.name) {
      nodeNames.push(obj.name);
      if (!nodeByName.has(obj.name)) nodeByName.set(obj.name, obj);
    }
    if (obj.isMesh) {
      meshCount += 1;
      const pos = obj.geometry?.getAttribute('position');
      if (pos) vertexCount += pos.count;
      if (obj.isSkinnedMesh) {
        skinnedMeshCount += 1;
        for (const b of obj.skeleton?.bones ?? []) {
          boneSet.add(b.uuid);
          if (b.name && !nodeByName.has(b.name)) nodeByName.set(b.name, b);
        }
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m?.name) materialNames.push(m.name);
      }
    }
    if (obj.isBone) boneSet.add(obj.uuid);
  });

  return {
    meshCount,
    vertexCount,
    skinnedMeshCount,
    boneCount: boneSet.size,
    nodeNames,
    materialNames,
    nodeByName,
  };
}

function enhancePbrMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false; // Prevent skinned meshes from popping out when bones animate
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if ('envMapIntensity' in mat) {
        mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 1.15);
      }
      // Keep deep dark tactical fabrics readable under PBR lighting
      if (mat.color && mat.color.r < 0.04 && mat.color.g < 0.04 && mat.color.b < 0.04) {
        mat.color.setRGB(0.08, 0.085, 0.095);
      }
      mat.needsUpdate = true;
    }
  });
}

function disposeObjectTree(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      list.forEach((m) => materials.add(m));
    }
  });
  for (const m of materials) {
    for (const prop of Object.values(m)) {
      if (prop?.isTexture) textures.add(prop);
    }
    m.dispose();
  }
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
}

function base64ToArrayBuffer(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Manages GLTF/GLB loading (Draco + Meshopt), scale normalization, socket discovery,
 * and safe skeletal cloning for the Combat Module.
 */
export class CombatAssetPipeline {
  constructor({ dracoPath = './draco/' } = {}) {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(dracoPath);
    this.loader = new GLTFLoader();
    this.loader.setDRACOLoader(this.dracoLoader);
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.assets = new Map();
  }

  #buildRecord(slot, name, gltf, overrides = {}) {
    const rawScene = gltf.scene || gltf.scenes?.[0];
    if (!rawScene) throw new Error(`GLB [${name}] contains no scene`);

    const wrapper = new THREE.Group();
    wrapper.name = `asset-${slot}`;
    const modelGroup = new THREE.Group();
    modelGroup.add(rawScene);
    wrapper.add(modelGroup);

    enhancePbrMaterials(rawScene);
    rawScene.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rawScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let autoScale = 1.0;
    if (slot === 'eva') {
      const height = Math.max(0.05, size.y);
      autoScale = 1.80 / height;
      modelGroup.scale.setScalar(autoScale);
      modelGroup.position.set(-center.x * autoScale, -box.min.y * autoScale, -center.z * autoScale);
    } else if (slot === 'ex27') {
      const maxSpan = Math.max(0.05, size.x, size.z);
      autoScale = 5.40 / maxSpan;
      modelGroup.scale.setScalar(autoScale);
      modelGroup.position.set(-center.x * autoScale, -center.y * autoScale, -center.z * autoScale);
    } else if (slot === 'fps') {
      const hasFpsAnchor = Boolean(rawScene.getObjectByName('OpticCenter') || rawScene.getObjectByName('WeaponRoot'));
      if (hasFpsAnchor) {
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 2.2) {
          autoScale = 1.15 / maxDim;
          modelGroup.scale.setScalar(autoScale);
        }
      } else {
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 1.6) {
          autoScale = 1.25 / maxDim;
          modelGroup.scale.setScalar(autoScale);
        }
        modelGroup.position.set(
          -center.x * autoScale,
          -box.max.y * autoScale + 0.08,
          -box.max.z * autoScale + 0.10,
        );
      }
    }

    const yawDeg = Number.isFinite(overrides.yawDeg) ? overrides.yawDeg : 0;
    const scaleMult = Number.isFinite(overrides.scale) ? overrides.scale : 1.0;
    const offsetY = Number.isFinite(overrides.offsetY) ? overrides.offsetY : 0;
    wrapper.rotation.y = THREE.MathUtils.degToRad(yawDeg);
    wrapper.scale.setScalar(scaleMult);
    wrapper.position.y = offsetY;

    wrapper.updateMatrixWorld(true);
    const normBox = new THREE.Box3().setFromObject(wrapper);
    const normSize = new THREE.Vector3();
    const normCenter = new THREE.Vector3();
    normBox.getSize(normSize);
    normBox.getCenter(normCenter);

    let fpsAnchors = null;
    if (slot === 'fps') {
      const invWrapper = new THREE.Matrix4().copy(wrapper.matrixWorld).invert();
      const getLocalAnchor = (nodeName) => {
        const node = rawScene.getObjectByName(nodeName);
        if (!node) return null;
        const p = new THREE.Vector3();
        node.getWorldPosition(p);
        p.applyMatrix4(invWrapper);
        return { x: Number(p.x.toFixed(4)), y: Number(p.y.toFixed(4)), z: Number(p.z.toFixed(4)) };
      };
      const opticLocal = getLocalAnchor('OpticCenter');
      const muzzleLocal = getLocalAnchor('Muzzle') || getLocalAnchor('muzzle-flash');
      fpsAnchors = {
        cameraAligned: Boolean(opticLocal),
        opticLocal,
        muzzleLocal,
        boundsCenter: {
          x: Number(normCenter.x.toFixed(4)),
          y: Number(normCenter.y.toFixed(4)),
          z: Number(normCenter.z.toFixed(4)),
        },
      };
    }

    const info = collectStatsAndNodes(rawScene);
    const animations = Array.isArray(gltf.animations) ? gltf.animations : [];
    const clipNames = animations.map((c) => c.name || 'Clip');

    const record = {
      slot,
      name,
      scene: wrapper,
      rawScene,
      animations,
      autoScale,
      tuning: { yawDeg, scale: scaleMult, offsetY },
      stats: {
        meshCount: info.meshCount,
        vertexCount: info.vertexCount,
        skinnedMeshCount: info.skinnedMeshCount,
        boneCount: info.boneCount,
        clipCount: animations.length,
        clipNames,
        bounds: {
          x: Number(normSize.x.toFixed(2)),
          y: Number(normSize.y.toFixed(2)),
          z: Number(normSize.z.toFixed(2)),
        },
      },
      bindings: {
        clips: classifyClips(clipNames),
        sockets: findBoneSockets(info.nodeNames),
        craft: findCraftBindings(info.nodeNames, info.materialNames),
        fps: fpsAnchors,
      },
      dispose: () => {
        disposeObjectTree(wrapper);
      },
    };

    const prev = this.assets.get(slot);
    if (prev && prev !== record) prev.dispose();
    this.assets.set(slot, record);
    return record;
  }

  async loadFromUrl(slot, url, overrides = {}) {
    const gltf = await this.loader.loadAsync(url);
    const name = url.split('/').pop() || `${slot}.glb`;
    return this.#buildRecord(slot, name, gltf, overrides);
  }

  async loadFromArrayBuffer(slot, name, buffer, overrides = {}) {
    if (!buffer) throw new Error('No buffer provided');
    const gltf = await new Promise((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, reject);
    });
    return this.#buildRecord(slot, name || `${slot}.glb`, gltf, overrides);
  }

  async loadFromFile(slot, file, overrides = {}) {
    if (!file) throw new Error('No file provided');
    const buffer = await file.arrayBuffer();
    return this.loadFromArrayBuffer(slot, file.name, buffer, overrides);
  }

  async loadFromManifest(manifestUrl = './assets/manifest.json', assetBase = './assets/') {
    const loaded = [];
    if (typeof document !== 'undefined') {
      const inlineEl = document.getElementById('atlas-combat-inline-assets');
      if (inlineEl) {
        try {
          const manifest = JSON.parse(inlineEl.textContent || '{}');
          const slots = manifest?.slots ?? {};
          for (const [slot, cfg] of Object.entries(slots)) {
            if (!cfg?.enabled || !cfg?.base64) continue;
            try {
              const buf = base64ToArrayBuffer(cfg.base64);
              const rec = await this.loadFromArrayBuffer(slot, cfg.file || `${slot}.glb`, buf, cfg);
              loaded.push(rec);
            } catch (err) {
              console.warn(`[CombatAssetPipeline] Failed to load inline slot "${slot}":`, err);
            }
          }
          return loaded;
        } catch (err) {
          console.warn('[CombatAssetPipeline] Failed to parse inline assets:', err);
        }
      }
    }
    if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
      return loaded;
    }
    try {
      const res = await fetch(manifestUrl);
      if (!res.ok) return loaded;
      const manifest = await res.json();
      const slots = manifest?.slots ?? {};
      for (const [slot, cfg] of Object.entries(slots)) {
        if (!cfg?.enabled || !cfg?.file) continue;
        try {
          const url = cfg.file.startsWith('http') || cfg.file.startsWith('./') || cfg.file.startsWith('/')
            ? cfg.file
            : `${assetBase}${cfg.file}`;
          const rec = await this.loadFromUrl(slot, url, cfg);
          loaded.push(rec);
        } catch (err) {
          console.warn(`[CombatAssetPipeline] Failed to load manifest slot "${slot}":`, err);
        }
      }
    } catch {
      // Offline file:// or missing manifest: start cleanly with holo proxies
    }
    return loaded;
  }

  getAsset(slot) {
    return this.assets.get(slot) ?? null;
  }

  cloneScene(record) {
    if (!record?.scene) return null;
    const cloned = skeletonClone(record.scene);
    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
      }
    });
    return cloned;
  }

  applyTuning(slot, tuning = {}) {
    const rec = this.assets.get(slot);
    if (!rec) return null;
    const yawDeg = Number.isFinite(tuning.yawDeg) ? tuning.yawDeg : rec.tuning.yawDeg;
    const scale = Number.isFinite(tuning.scale) ? tuning.scale : rec.tuning.scale;
    const offsetY = Number.isFinite(tuning.offsetY) ? tuning.offsetY : rec.tuning.offsetY;
    rec.tuning = { yawDeg, scale, offsetY };
    rec.scene.rotation.y = THREE.MathUtils.degToRad(yawDeg);
    rec.scene.scale.setScalar(scale);
    rec.scene.position.y = offsetY;
    return rec.tuning;
  }

  dispose() {
    for (const rec of this.assets.values()) rec.dispose();
    this.assets.clear();
    this.dracoLoader.dispose();
  }
}
