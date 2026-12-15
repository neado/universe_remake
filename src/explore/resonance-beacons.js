import { guideStrokes } from './elysanthem-transit.js';
import { collectorArc, collectorMaterial, portColor } from './elysanthem-design.js';
import { EXPLORE_ARCHIVE_KEY, HOMEPORT_COLONY_ID, sanitizeExploreArchive } from '../save-bridge.js';
import { projectExploreArchive, serviceSupplyDock } from './explore-save.js';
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
    name: '225.9 km 双弧交通中心',
    axKm: 225.9,
    theta: 0.0,
    radius: R_IN - 6.5,
    triggerRadius: 24.0,
    desc: 'ELYSANTHEM 双弧廊桥正上方共鸣锚点，与旗舰准晶星核产生同频谐振。',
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


/**
 * 安全封装 localStorage 读写，try/catch 兜底离线 file:// 与无 DOM 环境。
 */
export class ExploreArchiveStore {
  constructor(storageKey = EXPLORE_ARCHIVE_KEY, storageProvider = null, ledger = null) {
    this.storageKey = storageKey;
    this.ledger = ledger;
    this._storage = ledger ? ledger.storage : storageProvider;
    this._cache = this.#load();
    if (ledger) this.#project();
  }

  #getStorage() {
    if (this.ledger || this._storage) return this._storage;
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
    try {
      return sanitizeExploreArchive(JSON.parse(store?.getItem(this.storageKey) ?? 'null')).archive;
    } catch {
      return sanitizeExploreArchive(null).archive;
    }
  }

  #project() {
    this._cache = projectExploreArchive(this.ledger, this._cache, this.storageKey);
  }

  #save() {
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

  markWonderDiscovered(id, name = id) {
    if (!id || this._cache.discoveredWonderIds.includes(id)) return false;
    if (this.ledger) {
      this.ledger.visit('explore:' + id);
      const added = this.ledger.discover({ id: 'explore-wonder:' + id, name, kind: '奇观',
        context: { source: 'explore-archive', wonderId: id } });
      this.#project();
      return added;
    }
    this._cache.discoveredWonderIds.push(id);
    this.#save();
    return true;
  }

  getResonatedBeacons() {
    return [...this._cache.resonatedBeaconIds];
  }

  markBeaconResonated(id) {
    if (!id || this._cache.resonatedBeaconIds.includes(id)) return false;
    if (this.ledger) {
      this.ledger.recordColonyProgress(HOMEPORT_COLONY_ID, { resonanceBeacons: [id], reputationDelta: 15 });
      this.#project();
      return this.hasResonatedBeacon(id);
    }
    this._cache.resonatedBeaconIds.push(id);
    this.#save();
    return true;
  }

  hasResonatedBeacon(id) {
    return this._cache.resonatedBeaconIds.includes(id);
  }

  serviceDock(port) {
    if (this.ledger) {
      const result = serviceSupplyDock(this.ledger, port);
      if (result) this.#project();
      return result;
    }
    const state = this._cache.delivery;
    if (port === 'twin-arc' && state === 'available') this._cache.delivery = 'loaded';
    if (port === 'homeport' && state === 'loaded') this._cache.delivery = 'delivered';
    if (state === this._cache.delivery) return null;
    return { delivery: this._cache.delivery, saved: this.#save() };
  }

  getSummary() {
    const supplies = this.ledger?.state.supplies;
    return {
      completedCount: supplies?.completedCount ?? 0,
      credits: supplies?.credits ?? 0,
      persistent: this.ledger?.persistent,
      delivery: this._cache.delivery,
      discoveredWonders: this._cache.discoveredWonderIds.length,
      resonatedBeacons: this._cache.resonatedBeaconIds.length,
      totalBeacons: RESONANCE_BEACON_SPECS.length,
    };
  }

  clear() {
    // Clearing the compatibility key must never reset the shared ledger.
    if (this.ledger) return false;
    this._cache = { discoveredWonderIds: [], resonatedBeaconIds: [], delivery: 'available' };
    const store = this.#getStorage();
    if (!store?.removeItem) return this.#save();
    try { store.removeItem(this.storageKey); return true; } catch { return false; }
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

  const shell = collectorMaterial();
  const arc = collectorArc(2.6, Math.PI * .83, .28, .11, 36);
  // 内侧光标与略宽深蓝凹边同轴随动，最大外缘 2.162 * 1.055 = 2.28 < 接收翼内缘 2.32，绝不穿模
  const ringGeo = guideStrokes(2.06, 2.06, 1.68, .052);
  const ringBackingGeo = guideStrokes(2.08, 2.08, 1.68, .082);
  const ringBackingMat = new THREE.MeshBasicMaterial({
    color: 0x071526,
    transparent: true,
    opacity: 0.92,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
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

    for (const side of [-1, 1]) {
      const receiver = new THREE.Mesh(arc, shell);
      receiver.rotation.set(Math.PI / 2, 0, side * Math.PI / 2 - Math.PI * .415);
      receiver.position.y = side * .12;
      anchor.add(receiver);
    }
    const alreadyResonated = archive.hasResonatedBeacon(spec.id);
    // 使用常规混合配深海蓝凹边衬托，避免 AdditiveBlending 在强白地面光斑前归零消失
    const ringMat = new THREE.MeshBasicMaterial({
      color: portColor(alreadyResonated ? 'CoreGlow' : 'GoldFrame'),
      transparent: true,
      opacity: alreadyResonated ? 0.98 : 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.set(Math.PI / 2, 0, alreadyResonated ? Math.PI / 2 : 0);
    ringMesh.renderOrder = 2;
    // ringMesh 绕 X 旋转 +90° 后，局部 +Z 指向地面强光侧、-Z 指向来船侧，深蓝凹边衬底置于 +Z 背侧遮光不遮挡前景弧
    const ringBacking = new THREE.Mesh(ringBackingGeo, ringBackingMat);
    ringBacking.position.z = 0.032;
    ringBacking.renderOrder = 1;
    ringMesh.add(ringBacking);
    anchor.add(ringMesh);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: portColor('CoreGlow'),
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
    b.ringMat.color.copy(portColor('CoreGlow'));
    b.ringMat.opacity = 0.98;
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
      // Once acquired, settle beneath the receivers. Max radius stays below 2.32.
      b.ringMesh.rotation.z = b.resonated ? Math.PI / 2 : .22 * Math.sin(elapsed + b.phase);
      b.ringMesh.scale.setScalar(b.resonated ? 1.055 : 1);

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
