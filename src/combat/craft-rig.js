import * as THREE from 'three';

function createIonPlume(color = '#44eeff') {
  const geo = new THREE.ConeGeometry(0.32, 1.9, 10, 1, true);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, 0.95);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Clean minimalist EX-27 ORION delta-wing blueprint wireframe silhouette (5.4m span)
 * used ONLY before the user imports their real ex27-orion.glb asset.
 * Zero legacy starfleet-craft.js blocks.
 */
export function createHoloProxyOrion() {
  const root = new THREE.Group();
  root.name = 'holo-proxy-orion';

  const wireMat = new THREE.MeshBasicMaterial({
    color: '#54ecff',
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  });
  const solidMat = new THREE.MeshBasicMaterial({
    color: '#183242',
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
  });
  const orangeMat = new THREE.MeshBasicMaterial({
    color: '#e66a20',
    transparent: true,
    opacity: 0.85,
  });

  // Swept delta wing outline matching 14.8m x 13.6m EX-27 ORION proportions
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -2.7);
  wingShape.lineTo(0.45, -1.3);
  wingShape.lineTo(2.55, 1.0);
  wingShape.lineTo(2.45, 1.85);
  wingShape.lineTo(0.65, 2.2);
  wingShape.lineTo(0, 2.45);
  wingShape.lineTo(-0.65, 2.2);
  wingShape.lineTo(-2.45, 1.85);
  wingShape.lineTo(-2.55, 1.0);
  wingShape.lineTo(-0.45, -1.3);
  wingShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.24, bevelEnabled: false });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.12, 0);
  root.add(new THREE.Mesh(hullGeo, wireMat), new THREE.Mesh(hullGeo, solidMat));

  // Dorsal radar dish proxy
  const dish = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 20), orangeMat);
  dish.position.set(0, 0.65, 0.4);
  dish.rotation.x = 0.55;
  root.add(dish);
  root.userData.dish = dish;

  // Wing radiator heat strips (glow orange-red as heat builds)
  const radMats = [];
  for (const side of [-1, 1]) {
    const radMat = new THREE.MeshStandardMaterial({
      color: '#2a3440',
      emissive: '#ff5a18',
      emissiveIntensity: 0.1,
      roughness: 0.4,
      metalness: 0.5,
    });
    const rad = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 1.25), radMat);
    rad.position.set(side * 1.28, 0.16, 0.92);
    rad.rotation.y = side * -0.42;
    root.add(rad);
    radMats.push(radMat);
  }
  root.userData.radiatorMaterials = radMats;
  return root;
}

/**
 * Wraps either a loaded ex27-orion.glb (via SkeletonUtils.clone) or the holo proxy.
 * Automatically drives radiator thermal emissive glow, dorsal sensor dish tracking,
 * and twin rear ion engine plumes.
 */
export class OrionCraftRig {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'orion-craft-rig';
    this.mount = new THREE.Group();
    this.root.add(this.mount);

    this.asset = null;
    this.radiatorMaterials = [];
    this.dishNode = null;
    this.plumes = [];

    for (const side of [-1, 1]) {
      const plume = createIonPlume('#44eeff');
      plume.position.set(side * 0.75, 0.02, 2.35);
      this.root.add(plume);
      this.plumes.push(plume);
    }

    const proxy = createHoloProxyOrion();
    this.mount.add(proxy);
    this.radiatorMaterials = proxy.userData.radiatorMaterials ?? [];
    this.dishNode = proxy.userData.dish ?? null;
  }

  setAsset(assetRecord, pipeline = null) {
    this.#clear();
    this.asset = assetRecord;
    if (!assetRecord) {
      const proxy = createHoloProxyOrion();
      this.mount.add(proxy);
      this.radiatorMaterials = proxy.userData.radiatorMaterials ?? [];
      this.dishNode = proxy.userData.dish ?? null;
      return;
    }

    const cloned = pipeline ? pipeline.cloneScene(assetRecord) : assetRecord.scene;
    this.mount.add(cloned);

    // Bind radiator materials by name or fallback to wing thermal glow strips
    const radNames = new Set(assetRecord.bindings?.craft?.radiators ?? []);
    cloned.traverse((obj) => {
      if (obj.isMesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const clonedMats = mats.map((m) => {
          const match = radNames.has(obj.name) || radNames.has(m?.name);
          if (match && m) {
            const cMat = m.clone();
            this.radiatorMaterials.push(cMat);
            return cMat;
          }
          return m;
        });
        obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
      }
    });

    const dishName = assetRecord.bindings?.craft?.sensorDish;
    this.dishNode = dishName ? cloned.getObjectByName(dishName) : null;
  }

  setTuning(tuning) {
    if (!this.asset || !this.mount.children[0]) return;
    const obj = this.mount.children[0];
    if (Number.isFinite(tuning.yawDeg)) obj.rotation.y = THREE.MathUtils.degToRad(tuning.yawDeg);
    if (Number.isFinite(tuning.scale)) obj.scale.setScalar(tuning.scale);
    if (Number.isFinite(tuning.offsetY)) obj.position.y = tuning.offsetY;
  }

  #clear() {
    this.radiatorMaterials = [];
    this.dishNode = null;
    while (this.mount.children.length > 0) {
      const child = this.mount.children[0];
      this.mount.remove(child);
      if (child.name === 'holo-proxy-orion') {
        child.traverse((o) => {
          o.geometry?.dispose?.();
          o.material?.dispose?.();
        });
      }
    }
  }

  update({ heat = 0, overheated = false, throttle = 25, boosting = false, lockedYaw = null, time = 0 } = {}) {
    const heatNorm = THREE.MathUtils.clamp(heat / 100, 0, 1);
    const pulse = overheated ? (0.7 + 0.3 * Math.sin(time * 18)) : 1;
    for (const mat of this.radiatorMaterials) {
      if (mat.emissive) {
        mat.emissive.setHex(overheated ? 0xff2810 : 0xff5a18);
        mat.emissiveIntensity = Math.pow(heatNorm, 1.3) * 2.5 * pulse;
      }
    }
    if (this.dishNode) {
      this.dishNode.rotation.y = lockedYaw !== null ? lockedYaw : Math.sin(time * 1.4) * 0.65;
    }
    const plumeScale = 0.55 + THREE.MathUtils.clamp(throttle / 100, 0, 1) * 0.65 + (boosting ? 0.45 : 0);
    for (const plume of this.plumes) {
      plume.scale.set(1, 1, plumeScale * (0.92 + Math.sin(time * 36) * 0.08));
      plume.material.opacity = THREE.MathUtils.clamp(0.45 + plumeScale * 0.35, 0, 0.95);
    }
  }

  dispose() {
    this.#clear();
    for (const p of this.plumes) {
      p.geometry.dispose();
      p.material.dispose();
    }
    this.plumes.length = 0;
  }
}
