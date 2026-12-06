/**
 * 母港环内 5 处准晶共鸣信标 + localStorage 持久化探索档案
 * 坐标系严格对齐 homeportRingRoot 局部空间：
 *   R_IN = 1390 (1 unit = 10 km), kmToAx(km) = (km - 350) / 10
 */

const R_IN = 1390.0;
const kmToAx = (km) => (km - 350.0) / 10.0;

export const RESONANCE_BEACON_SPECS = [
  {
    id: 'central-sanctum',
    name: '225.9 km 中央准晶圣殿',
    axKm: 225.9,
    theta: 0.0,
    radius: R_IN - 6.5,
    triggerRadius: 24.0,
    desc: 'ELYSANTHEM 三叶丝绸主地标正上方共鸣锚点，与旗舰准晶星核产生同频谐振。',
  },
  {
    id: 'berth-bay',
    name: '139.5 km 内壁港站泊位',
    axKm: 139.5,
    theta: 0.0,
    radius: R_IN - 5.2,
    triggerRadius: 22.0,
    desc: '飞船内壁接驳廊桥上空信标，记录母港主干航道进近坐标。',
  },
  {
    id: 'beta-spire',
    name: '511.9 km 次中心 β 尖塔',
    axKm: 511.9,
    theta: 0.08,
    radius: R_IN - 5.5,
    triggerRadius: 22.0,
    desc: '黄金分割次中心 β 高能核聚变集群与次级三叶尖塔共鸣节点。',
  },
  {
    id: 'azure-oasis',
    name: '碧蓝水景生态环心',
    axKm: 307.9,
    theta: -0.0052,
    radius: R_IN - 4.2,
    triggerRadius: 22.0,
    desc: '225.9 km 主地标北翼大型标志性碧蓝生态湖泊圆环上空共鸣信标。',
  },
  {
    id: 'axial-bearing',
    name: '透明同轴轴承端极',
    axKm: 700.0,
    theta: 0.0,
    radius: 260.0,
    triggerRadius: 42.0,
    desc: '巨环 +Y 端面外侧透明磁悬浮同轴场轴承极点信标。',
  },
];

const DEFAULT_STORAGE_KEY = 'atlas_drift_explore_archive_v1';

/**
 * 安全封装 localStorage 读写，try/catch 兜底离线 file:// 与无 DOM 环境。
 */
export class ExploreArchiveStore {
  constructor(storageKey = DEFAULT_STORAGE_KEY, storageProvider = null) {
    this.storageKey = storageKey;
    this._storage = storageProvider;
    this._memoryFallback = { discoveredWonderIds: [], resonatedBeaconIds: [] };
    this._cache = this.#load();
  }

  #getStorage() {
    if (this._storage) return this._storage;
    try {
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
        return globalThis.localStorage;
      }
    } catch {
      return null;
    }
    return null;
  }

  #load() {
    const store = this.#getStorage();
    if (!store) return { ...this._memoryFallback };
    try {
      const raw = store.getItem(this.storageKey);
      if (!raw) return { discoveredWonderIds: [], resonatedBeaconIds: [] };
      const parsed = JSON.parse(raw);
      return {
        discoveredWonderIds: Array.isArray(parsed?.discoveredWonderIds) ? [...new Set(parsed.discoveredWonderIds)] : [],
        resonatedBeaconIds: Array.isArray(parsed?.resonatedBeaconIds) ? [...new Set(parsed.resonatedBeaconIds)] : [],
      };
    } catch {
      return { ...this._memoryFallback };
    }
  }

  #save() {
    this._memoryFallback = {
      discoveredWonderIds: [...this._cache.discoveredWonderIds],
      resonatedBeaconIds: [...this._cache.resonatedBeaconIds],
    };
    const store = this.#getStorage();
    if (!store) return false;
    try {
      store.setItem(this.storageKey, JSON.stringify(this._cache));
      return true;
    } catch {
      return false;
    }
  }

  getDiscoveredWonders() {
    return [...this._cache.discoveredWonderIds];
  }

  markWonderDiscovered(id) {
    if (!id || this._cache.discoveredWonderIds.includes(id)) return false;
    this._cache.discoveredWonderIds.push(id);
    this.#save();
    return true;
  }

  getResonatedBeacons() {
    return [...this._cache.resonatedBeaconIds];
  }

  markBeaconResonated(id) {
    if (!id || this._cache.resonatedBeaconIds.includes(id)) return false;
    this._cache.resonatedBeaconIds.push(id);
    this.#save();
    return true;
  }

  hasResonatedBeacon(id) {
    return this._cache.resonatedBeaconIds.includes(id);
  }

  getSummary() {
    return {
      discoveredWonders: this._cache.discoveredWonderIds.length,
      resonatedBeacons: this._cache.resonatedBeaconIds.length,
      totalBeacons: RESONANCE_BEACON_SPECS.length,
    };
  }

  clear() {
    this._cache = { discoveredWonderIds: [], resonatedBeaconIds: [] };
    this.#save();
  }
}

/**
 * 在 homeportRingRoot 局部坐标系中创建 5 处香槟金悬浮共鸣信标。
 */
export function buildHomeportResonanceBeacons(THREE, homeportRingRoot, opts = {}) {
  const archive = opts.archive || new ExploreArchiveStore();
  const group = new THREE.Group();
  group.name = 'Homeport_ResonanceBeacons';
  if (homeportRingRoot) homeportRingRoot.add(group);

  const ringGeo = new THREE.TorusGeometry(2.6, 0.085, 8, 36);
  const pulseGeo = new THREE.RingGeometry(1.3, 2.3, 32);
  const upVec = new THREE.Vector3(0, 1, 0);

  const beacons = RESONANCE_BEACON_SPECS.map((spec) => {
    const pos = new THREE.Vector3(
      Math.cos(spec.theta) * spec.radius,
      kmToAx(spec.axKm),
      Math.sin(spec.theta) * spec.radius,
    );
    const isBearing = spec.id === 'axial-bearing';
    const normalDir = isBearing
      ? new THREE.Vector3(0, -1, 0)
      : new THREE.Vector3(-Math.cos(spec.theta), 0, -Math.sin(spec.theta)).normalize();

    const anchor = new THREE.Group();
    anchor.name = `ResonanceBeacon_${spec.id}`;
    anchor.position.copy(pos);
    anchor.quaternion.setFromUnitVectors(upVec, normalDir);

    const alreadyResonated = archive.hasResonatedBeacon(spec.id);
    const ringMat = new THREE.MeshBasicMaterial({
      color: alreadyResonated ? 0xffe49c : 0xf6c96e,
      transparent: true,
      opacity: alreadyResonated ? 0.92 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.5;
    anchor.add(ringMesh);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xffdf8e,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
    pulseMesh.rotation.x = Math.PI * 0.5;
    pulseMesh.visible = false;
    anchor.add(pulseMesh);

    group.add(anchor);
    return {
      ...spec,
      localPos: pos,
      anchor,
      ringMesh,
      ringMat,
      pulseMesh,
      pulseMat,
      resonated: alreadyResonated,
      pulseTimer: -1,
      phase: Math.random() * Math.PI * 2,
    };
  });

  let elapsed = 0;

  function triggerResonance(id) {
    const b = beacons.find((x) => x.id === id);
    if (!b) return null;
    const newlyDiscovered = !b.resonated;
    b.resonated = true;
    b.ringMat.color.setHex(0xffe9a8);
    b.ringMat.opacity = 0.95;
    b.pulseTimer = 0.0;
    b.pulseMesh.visible = true;
    archive.markBeaconResonated(b.id);
    opts.onResonate?.(b, newlyDiscovered);
    return { beacon: b, newlyDiscovered };
  }

  function checkProximity(shipLocalPos) {
    if (!shipLocalPos) return null;
    for (const b of beacons) {
      if (b.resonated) continue;
      if (shipLocalPos.distanceTo(b.localPos) <= b.triggerRadius) {
        return triggerResonance(b.id);
      }
    }
    return null;
  }

  function update(dt = 0.016) {
    elapsed += dt;
    for (const b of beacons) {
      const hover = 1.0 + 0.08 * Math.sin(elapsed * 2.2 + b.phase);
      b.ringMesh.scale.setScalar(b.resonated ? hover * 1.12 : hover);
      b.ringMesh.rotation.z += dt * (b.resonated ? 0.65 : 0.28);

      if (b.pulseTimer >= 0) {
        b.pulseTimer += dt;
        const dur = 1.65;
        const p = Math.min(1.0, b.pulseTimer / dur);
        const sc = 1.0 + p * 8.5;
        b.pulseMesh.scale.setScalar(sc);
        b.pulseMat.opacity = (1.0 - p) * (1.0 - p) * 0.88;
        if (b.pulseTimer >= dur) {
          b.pulseTimer = -1;
          b.pulseMesh.visible = false;
        }
      }
    }
  }

  function getResonanceState() {
    return {
      total: beacons.length,
      resonatedCount: beacons.filter((b) => b.resonated).length,
      beacons: beacons.map((b) => ({ id: b.id, name: b.name, resonated: b.resonated })),
      archive: archive.getSummary(),
    };
  }

  return {
    group,
    beacons,
    archive,
    triggerResonance,
    checkProximity,
    update,
    getResonanceState,
  };
}
