/**
 * 旅行者号式（Voyager Grand Tour）全星系引力弹弓大巡礼引擎
 *
 * 核心能力：
 *   1. 自动解析当前星系（systemConfig / wonderMeshes / bodies）：
 *      从中心恒星出发 → 按距恒星由近及远遍历每一颗行星 → 若行星带伴生卫星（parentId / moons）
 *      则依次绕行其卫星 → 在离开当前行星时执行可视化引力弹弓加速变轨（沿近拱点双曲弧线加速、
 *      点亮前方弹弓预测弧）→ 飞往下一颗行星及其卫星 → 直至串联游览完整个星系。
 *   2. 完整状态机与平滑电影运镜/航迹计算（start / stop / skipLeg / pause / resume / update / getState），
 *      全程复用预分配 THREE.Vector3 / Quaternion，每帧零 GC。
 *   3. 动态分段 3D 轨道弧线可视化（仅显示身后一段渐隐轨道流光 + 前方引力弹弓预测弧 + 近拱点脉冲环）。
 *
 * 同时从同目录 re-export WarpCinemaDirector，方便单点引入。
 */

import * as DEFAULT_THREE from 'three';
import {
  WarpCinemaDirector,
  WarpCoordinateModal,
  WARP_PHASES,
  WARP_PHASE_LABELS,
} from './warp-cinema.js';

export { WarpCinemaDirector, WarpCoordinateModal, WARP_PHASES, WARP_PHASE_LABELS };

export const TOUR_PHASES = Object.freeze({
  IDLE: 'idle',
  DEPARTURE: 'departure',
  TRANSIT: 'transit',
  PLANET_FLYBY: 'planet_flyby',
  MOON_ORBIT: 'moon_orbit',
  SLINGSHOT: 'slingshot',
  COMPLETE: 'complete',
});

export const PHASE_LABELS = Object.freeze({
  idle: '巡礼待机',
  departure: '恒星起航',
  transit: '星际滑翔',
  planet_flyby: '行星飞掠',
  moon_orbit: '卫星绕行',
  slingshot: '引力弹弓变轨',
  complete: '全系巡礼完成',
});

const TRAIL_POINTS = 64;
const FORECAST_POINTS = 48;

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function smoothstep01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function smootherstep01(t) {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * 归一化提取天体位置到目标 Vector3（兼容 mesh / THREE.Vector3 / [x,y,z] / {x,y,z}）
 */
function readBodyPosition(node, out) {
  if (node && node.mesh) {
    if (node.mesh.parent) {
      node.mesh.getWorldPosition(out);
    } else {
      out.copy(node.mesh.position);
    }
    return out;
  }
  const raw = node ? (node.pos ?? node.position) : null;
  if (Array.isArray(raw) && raw.length >= 3) {
    out.set(Number(raw[0]) || 0, Number(raw[1]) || 0, Number(raw[2]) || 0);
    return out;
  }
  if (raw && typeof raw.x === 'number') {
    out.set(Number(raw.x) || 0, Number(raw.y) || 0, Number(raw.z) || 0);
    return out;
  }
  out.set(0, 0, 0);
  return out;
}

/**
 * 判断天体是否属于中心恒星/奇点锚点
 */
function isCentralStarSpec(spec) {
  if (!spec) return false;
  return Boolean(
    spec.isStarAnchor
    || spec.isDysonAnchor
    || spec.isPulsar
    || spec.isBlackHole
    || spec.id === 'bh-core'
  );
}

/**
 * 计算安全飞掠半径（兼顾带环巨行星与超大型行星）
 */
function computeSafeFlybyRadius(node) {
  const r = Math.max(2.5, Number(node.radius) || 12);
  if (node.isStar) {
    return Math.max(r * 2.15 + 48, 220);
  }
  if (node.isMoon) {
    return Math.max(r * 3.4, 14.5);
  }
  if (node.hasRing) {
    return Math.max(r * 3.35, 78);
  }
  if (node.isStation || node.isGate || node.isElysanthem) {
    return Math.max(r * 2.25, 36);
  }
  return Math.max(r * 2.65, 28);
}

/**
 * 归一化原始天体列表（同时支持 wonderMeshes: [{spec, mesh}], systemConfig.wonders, 或自定义 bodies）
 */
function normalizeBodies(systemConfig, bodies, tmpStarPos, tmpPos) {
  const rawList = Array.isArray(bodies) && bodies.length
    ? bodies
    : (Array.isArray(systemConfig?.wonders) ? systemConfig.wonders : []);

  const nodes = [];
  const byId = new Map();

  const pushEntry = (raw, forcedParentId = null) => {
    if (!raw) return;
    const spec = raw.spec ? raw.spec : raw;
    const mesh = raw.mesh || null;
    if (!spec || spec.isAsteroidBelt) return;

    const id = spec.id || `body-${nodes.length}`;
    if (byId.has(id)) return;

    const isStar = isCentralStarSpec(spec);
    const parentId = forcedParentId || spec.parentId || null;
    const isMoon = Boolean(parentId || spec.planetType === 'moon');

    const node = {
      id,
      name: spec.name || id,
      kind: spec.kind || (isStar ? '中心恒星' : (isMoon ? '伴生卫星' : '行星')),
      radius: Math.max(2.0, Number(spec.radius) || 12),
      color: spec.color ?? 0x7dd3fc,
      pos: spec.pos ?? spec.position ?? [0, 0, 0],
      mesh,
      spec,
      isStar,
      isMoon,
      parentId,
      hasRing: Boolean(spec.ring),
      isStation: Boolean(spec.isStation),
      isGate: Boolean(spec.isGate),
      isElysanthem: Boolean(spec.isElysanthem),
      isComet: Boolean(spec.isComet),
      distFromStar: 0,
      moons: [],
    };
    nodes.push(node);
    byId.set(id, node);

    // 兼容嵌套 moons 数组写法
    if (Array.isArray(spec.moons)) {
      for (let m = 0; m < spec.moons.length; m += 1) {
        pushEntry(spec.moons[m], id);
      }
    }
  };

  for (let i = 0; i < rawList.length; i += 1) {
    pushEntry(rawList[i], null);
  }

  // 定位中心恒星节点
  let starNode = nodes.find((n) => n.isStar) || null;
  if (!starNode) {
    const sPos = Array.isArray(systemConfig?.starPos)
      ? systemConfig.starPos
      : [0, 0, -260];
    starNode = {
      id: `${systemConfig?.id || 'sys'}-star`,
      name: systemConfig?.name ? `${systemConfig.name} · 主星` : '中心恒星',
      kind: systemConfig?.spectral || '中心恒星',
      radius: Math.max(60, Number(systemConfig?.starRadius) || 180),
      color: systemConfig?.starColor ?? 0xfff2dc,
      pos: sPos,
      mesh: null,
      spec: null,
      isStar: true,
      isMoon: false,
      parentId: null,
      hasRing: false,
      isStation: false,
      isGate: false,
      isElysanthem: false,
      isComet: false,
      distFromStar: 0,
      moons: [],
    };
  }
  readBodyPosition(starNode, tmpStarPos);

  // 将卫星挂接到母行星，并计算每个顶层天体距恒星的距离
  const primaries = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (n === starNode || n.isStar) continue;
    readBodyPosition(n, tmpPos);
    n.distFromStar = tmpPos.distanceTo(tmpStarPos);

    if (n.parentId && byId.has(n.parentId) && byId.get(n.parentId) !== starNode) {
      byId.get(n.parentId).moons.push(n);
    } else {
      primaries.push(n);
    }
  }

  // 顶层行星按距中心恒星由近及远排序
  primaries.sort((a, b) => a.distFromStar - b.distFromStar);

  // 每颗母行星下的卫星按距母行星由近及远排序
  const parentPos = tmpPos.clone();
  const moonPos = tmpPos.clone();
  for (let i = 0; i < primaries.length; i += 1) {
    const p = primaries[i];
    if (p.moons.length > 1) {
      readBodyPosition(p, parentPos);
      p.moons.sort((ma, mb) => {
        const da = readBodyPosition(ma, moonPos).distanceTo(parentPos);
        const db = readBodyPosition(mb, moonPos).distanceTo(parentPos);
        return da - db;
      });
    }
  }

  return { starNode, primaries };
}

export class VoyagerGrandTour {
  /**
   * @param {typeof DEFAULT_THREE | object} [threeOrOpts] 可传 THREE 实例或配置对象
   * @param {object} [maybeOpts]
   */
  constructor(threeOrOpts = DEFAULT_THREE, maybeOpts = {}) {
    const isThree = Boolean(threeOrOpts && threeOrOpts.Vector3 && threeOrOpts.Group);
    const THREE = isThree ? threeOrOpts : DEFAULT_THREE;
    const opts = isThree ? (maybeOpts || {}) : (threeOrOpts || {});

    this.THREE = THREE;
    this.speedScale = clamp(Number(opts.speedScale) || 1.0, 0.25, 4.0);
    this._onPhaseChange = typeof opts.onPhaseChange === 'function' ? opts.onPhaseChange : null;
    this._onLegChange = typeof opts.onLegChange === 'function' ? opts.onLegChange : null;
    this._onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;

    this._scene = null;
    this.visualGroup = new THREE.Group();
    this.visualGroup.name = 'VoyagerGrandTourVisuals';
    this.visualGroup.visible = false;

    // ── 运行时巡礼序列 ──
    this._active = false;
    this._paused = false;
    this._systemId = '';
    this._systemName = '';
    this._starNode = null;
    this._legs = [];
    this._legIndex = 0;
    this._legTime = 0;
    this._totalDuration = 1;
    this._elapsedTotal = 0;
    this._lastPhase = TOUR_PHASES.IDLE;
    this._trailCount = 0;
    this._trailSampleAccum = 0;

    // ── 预分配零 GC 数学对象 ──
    this._vStar = new THREE.Vector3();
    this._vFrom = new THREE.Vector3();
    this._vTo = new THREE.Vector3();
    this._vNext = new THREE.Vector3();
    this._vCtrl1 = new THREE.Vector3();
    this._vCtrl2 = new THREE.Vector3();
    this._vPos = new THREE.Vector3();
    this._vPosNext = new THREE.Vector3();
    this._vTan = new THREE.Vector3(0, 0, -1);
    this._vDirIn = new THREE.Vector3();
    this._vDirOut = new THREE.Vector3();
    this._vSide = new THREE.Vector3();
    this._vUp = new THREE.Vector3(0, 1, 0);
    this._vCamPos = new THREE.Vector3();
    this._vCamLook = new THREE.Vector3();
    this._vSmoothCamPos = new THREE.Vector3();
    this._vSmoothCamLook = new THREE.Vector3();
    this._vSmoothTan = new THREE.Vector3(0, 0, -1);
    this._vWorldUp = new THREE.Vector3(0, 1, 0);
    this._vBasisRight = new THREE.Vector3(1, 0, 0);
    this._vBasisUp = new THREE.Vector3(0, 1, 0);
    this._vTmpA = new THREE.Vector3();
    this._vTmpB = new THREE.Vector3();
    this._vTmpC = new THREE.Vector3();
    this._vTmpD = new THREE.Vector3();
    this._mRot = new THREE.Matrix4();
    this._qShip = new THREE.Quaternion();
    this._qRoll = new THREE.Quaternion();
    this._camInit = false;

    // ── 复用每帧输出对象（零 GC）──
    this._frameOut = {
      active: false,
      paused: false,
      phase: TOUR_PHASES.IDLE,
      phaseLabel: PHASE_LABELS.idle,
      systemId: '',
      systemName: '',
      targetId: null,
      targetName: '',
      targetKind: '',
      nextTargetName: '',
      legIndex: 0,
      totalLegs: 0,
      legProgress: 0,
      overallProgress: 0,
      speedMultiplier: 1.0,
      slingshotBoost: 0,
      shipPos: this._vPos,
      shipForward: this._vSmoothTan,
      shipQuaternion: this._qShip,
      shipYaw: 0,
      shipPitch: 0,
      shipRoll: 0,
      cameraPos: this._vSmoothCamPos,
      cameraLookAt: this._vSmoothCamLook,
      cameraFov: 48,
      phaseChanged: false,
      legChanged: false,
      completedJustNow: false,
    };

    this._buildTrajectoryVisuals();
  }

  /**
   * 构造 3D 动态分段轨道弧线 Mesh（身后渐隐轨道流光 + 前方弹弓预测弧 + 近拱点脉冲环）
   */
  _buildTrajectoryVisuals() {
    const THREE = this.THREE;

    // 1. 身后渐隐轨道流光（固定 TRAIL_POINTS 顶点，头部炽亮冰蓝金 → 尾部透明渐隐）
    this._trailPositions = new Float32Array(TRAIL_POINTS * 3);
    this._trailColors = new Float32Array(TRAIL_POINTS * 3);
    this._trailGeo = new THREE.BufferGeometry();
    this._trailGeo.setAttribute('position', new THREE.BufferAttribute(this._trailPositions, 3));
    this._trailGeo.setAttribute('color', new THREE.BufferAttribute(this._trailColors, 3));
    this._trailGeo.setDrawRange(0, 0);
    this._trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._trailLine = new THREE.Line(this._trailGeo, this._trailMat);
    this._trailLine.frustumCulled = false;
    this._trailLine.renderOrder = 14;
    this.visualGroup.add(this._trailLine);

    // 2. 前方引力弹弓预测弧（固定 FORECAST_POINTS 顶点，香槟金→冰青渐变）
    this._forecastPositions = new Float32Array(FORECAST_POINTS * 3);
    this._forecastColors = new Float32Array(FORECAST_POINTS * 3);
    this._forecastGeo = new THREE.BufferGeometry();
    this._forecastGeo.setAttribute('position', new THREE.BufferAttribute(this._forecastPositions, 3));
    this._forecastGeo.setAttribute('color', new THREE.BufferAttribute(this._forecastColors, 3));
    this._forecastGeo.setDrawRange(0, 0);
    this._forecastMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._forecastLine = new THREE.Line(this._forecastGeo, this._forecastMat);
    this._forecastLine.frustumCulled = false;
    this._forecastLine.renderOrder = 15;
    this.visualGroup.add(this._forecastLine);

    // 3. 引力弹弓近拱点脉冲环（Periapsis Marker）
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 48);
    this._periapsisMat = new THREE.MeshBasicMaterial({
      color: 0xf5d694,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._periapsisRing = new THREE.Mesh(ringGeo, this._periapsisMat);
    this._periapsisRing.visible = false;
    this._periapsisRing.renderOrder = 16;
    this.visualGroup.add(this._periapsisRing);
  }

  /**
   * 挂载轨迹可视化组到 Three.js 场景
   */
  attach(scene) {
    if (!scene || this._scene === scene) return this;
    if (this._scene) this._scene.remove(this.visualGroup);
    this._scene = scene;
    scene.add(this.visualGroup);
    return this;
  }

  detach() {
    if (this._scene) {
      this._scene.remove(this.visualGroup);
      this._scene = null;
    }
    return this;
  }

  getVisualGroup() {
    return this.visualGroup;
  }

  /**
   * 启动全星系旅行者号引力弹弓大巡礼
   * @param {object | null} systemConfig 当前星系配置（STAR_SYSTEMS 项）
   * @param {Array} bodies wonderMeshes ([{spec, mesh}]) 或 wonders/bodies 数组
   * @param {object} [options] 可选：{ speedScale, onPhaseChange, onLegChange, onComplete }
   */
  start(systemConfig, bodies, options = {}) {
    if (typeof options.speedScale === 'number') {
      this.speedScale = clamp(options.speedScale, 0.25, 4.0);
    }
    if (typeof options.onPhaseChange === 'function') this._onPhaseChange = options.onPhaseChange;
    if (typeof options.onLegChange === 'function') this._onLegChange = options.onLegChange;
    if (typeof options.onComplete === 'function') this._onComplete = options.onComplete;

    const { starNode, primaries } = normalizeBodies(systemConfig, bodies, this._vStar, this._vTmpA);
    this._systemId = systemConfig?.id || '';
    this._systemName = systemConfig?.name || '深空星系';
    this._starNode = starNode;
    this._legs = this._buildTourLegs(starNode, primaries);

    if (this._legs.length === 0) {
      this.stop();
      return this.getState();
    }

    let totalDur = 0;
    for (let i = 0; i < this._legs.length; i += 1) {
      this._legs[i].startTime = totalDur;
      totalDur += this._legs[i].duration;
    }
    this._totalDuration = Math.max(1, totalDur);
    this._elapsedTotal = 0;
    this._legIndex = 0;
    this._legTime = 0;
    this._active = true;
    this._paused = false;
    this._camInit = false;
    this._trailCount = 0;
    this._trailSampleAccum = 0;
    this._trailGeo.setDrawRange(0, 0);
    this._forecastGeo.setDrawRange(0, 0);
    this._periapsisRing.visible = false;
    this.visualGroup.visible = true;

    const firstLeg = this._legs[0];
    this._lastPhase = firstLeg.phase;
    this._syncStateFields(firstLeg, 0, 1.0, 0, true, true, false);

    if (this._onPhaseChange) this._onPhaseChange(firstLeg.phase, this.getState());
    if (this._onLegChange) this._onLegChange(0, this._legs.length, this.getState());

    return this.getState();
  }

  /**
   * 构建全星系巡礼航段序列：
   * 恒星起航 → [ 滑翔接近 → 行星飞掠 → (依次绕行全部卫星) → 引力弹弓变轨 ]* → 全系巡礼完成
   */
  _buildTourLegs(starNode, primaries) {
    const legs = [];
    const firstTarget = primaries[0] || null;

    // 1. 恒星起航段
    legs.push({
      phase: TOUR_PHASES.DEPARTURE,
      fromNode: starNode,
      targetNode: starNode,
      nextNode: firstTarget,
      duration: 5.5,
      safeR: computeSafeFlybyRadius(starNode),
      orbitSign: 1,
      tiltAngle: 0.22,
      startTime: 0,
    });

    // 2. 逐颗行星（由近及远）串联巡礼
    for (let i = 0; i < primaries.length; i += 1) {
      const planet = primaries[i];
      const prevAnchor = i === 0 ? starNode : primaries[i - 1];
      const nextPlanet = primaries[i + 1] || null;
      const orbitSign = i % 2 === 0 ? 1 : -1;
      const safeR = computeSafeFlybyRadius(planet);

      // 计算估算间距，动态调节滑翔时长（3.8s .. 7.8s）
      readBodyPosition(prevAnchor, this._vTmpA);
      readBodyPosition(planet, this._vTmpB);
      const dist = this._vTmpA.distanceTo(this._vTmpB);
      const transitDur = clamp(3.4 + Math.log10(Math.max(40, dist)) * 1.25, 3.8, 7.6);

      // 2a. 深空滑翔接近当前行星
      legs.push({
        phase: TOUR_PHASES.TRANSIT,
        fromNode: prevAnchor,
        targetNode: planet,
        nextNode: planet.moons[0] || nextPlanet,
        duration: transitDur,
        safeR,
        orbitSign,
        tiltAngle: planet.hasRing ? 0.34 : 0.16,
        startTime: 0,
      });

      // 2b. 行星近拱受光侧飞掠
      legs.push({
        phase: TOUR_PHASES.PLANET_FLYBY,
        fromNode: prevAnchor,
        targetNode: planet,
        nextNode: planet.moons[0] || nextPlanet,
        duration: planet.hasRing ? 7.8 : 6.4,
        safeR,
        orbitSign,
        tiltAngle: planet.hasRing ? 0.36 : 0.18,
        startTime: 0,
      });

      // 2c. 依次绕行该行星的全部伴生卫星
      for (let m = 0; m < planet.moons.length; m += 1) {
        const moon = planet.moons[m];
        const nextAfterMoon = planet.moons[m + 1] || nextPlanet;
        legs.push({
          phase: TOUR_PHASES.MOON_ORBIT,
          fromNode: planet,
          targetNode: moon,
          hostPlanet: planet,
          nextNode: nextAfterMoon,
          duration: 5.4,
          safeR: computeSafeFlybyRadius(moon),
          orbitSign: m % 2 === 0 ? orbitSign : -orbitSign,
          tiltAngle: 0.24,
          startTime: 0,
        });
      }

      // 2d. 若还有下一颗行星，则借当前行星引力井执行「引力弹弓加速变轨」
      if (nextPlanet) {
        legs.push({
          phase: TOUR_PHASES.SLINGSHOT,
          fromNode: prevAnchor,
          targetNode: planet,
          nextNode: nextPlanet,
          duration: 5.2,
          safeR: safeR * 0.92, // 略微更贴近近拱点以获得震撼引力加速感
          orbitSign,
          tiltAngle: planet.hasRing ? 0.32 : 0.14,
          startTime: 0,
        });
      }
    }

    // 3. 全系巡礼完成：宏大拉远回望收尾段
    const lastNode = primaries.length ? primaries[primaries.length - 1] : starNode;
    legs.push({
      phase: TOUR_PHASES.COMPLETE,
      fromNode: lastNode,
      targetNode: lastNode,
      nextNode: starNode,
      duration: 5.0,
      safeR: computeSafeFlybyRadius(lastNode) * 1.45,
      orbitSign: 1,
      tiltAngle: 0.28,
      startTime: 0,
    });

    return legs;
  }

  stop() {
    this._active = false;
    this._paused = false;
    this._legs = [];
    this._legIndex = 0;
    this._legTime = 0;
    this._lastPhase = TOUR_PHASES.IDLE;
    this._trailCount = 0;
    this._trailGeo.setDrawRange(0, 0);
    this._forecastGeo.setDrawRange(0, 0);
    this._periapsisRing.visible = false;
    this.visualGroup.visible = false;

    const o = this._frameOut;
    o.active = false;
    o.paused = false;
    o.phase = TOUR_PHASES.IDLE;
    o.phaseLabel = PHASE_LABELS.idle;
    o.targetId = null;
    o.targetName = '';
    o.targetKind = '';
    o.nextTargetName = '';
    o.legIndex = 0;
    o.totalLegs = 0;
    o.legProgress = 0;
    o.overallProgress = 0;
    o.speedMultiplier = 1.0;
    o.slingshotBoost = 0;
    o.phaseChanged = false;
    o.legChanged = false;
    o.completedJustNow = false;
    return this.getState();
  }

  pause() {
    if (!this._active) return false;
    this._paused = true;
    this._frameOut.paused = true;
    return true;
  }

  resume() {
    if (!this._active) return false;
    this._paused = false;
    this._frameOut.paused = false;
    return true;
  }

  togglePause() {
    if (!this._active) return false;
    this._paused = !this._paused;
    this._frameOut.paused = this._paused;
    return this._paused;
  }

  setSpeedScale(scale) {
    this.speedScale = clamp(Number(scale) || 1.0, 0.25, 4.0);
    return this.speedScale;
  }

  /**
   * 跳到下一个航段（便于玩家快速切换下一颗行星或弹弓段）
   */
  skipLeg() {
    if (!this._active || !this._legs.length) return this.getState();
    if (this._legIndex + 1 >= this._legs.length) {
      this.stop();
      return this.getState();
    }
    this._legIndex += 1;
    this._legTime = 0;
    this._elapsedTotal = this._legs[this._legIndex].startTime;
    // 清空拖尾防止跨天体跳切时拉出横贯全星系的直线
    this._trailCount = 0;
    this._trailGeo.setDrawRange(0, 0);
    this._camInit = false;

    const leg = this._legs[this._legIndex];
    const phaseChanged = leg.phase !== this._lastPhase;
    this._lastPhase = leg.phase;
    this._syncStateFields(leg, 0, 1.0, 0, phaseChanged, true, false);

    if (phaseChanged && this._onPhaseChange) this._onPhaseChange(leg.phase, this.getState());
    if (this._onLegChange) this._onLegChange(this._legIndex, this._legs.length, this.getState());
    return this.getState();
  }

  isActive() {
    return this._active;
  }

  /**
   * 返回 UI 安全的纯数据状态快照
   */
  getState() {
    const o = this._frameOut;
    return {
      active: o.active,
      paused: o.paused,
      phase: o.phase,
      phaseLabel: o.phaseLabel,
      systemId: o.systemId,
      systemName: o.systemName,
      targetId: o.targetId,
      targetName: o.targetName,
      targetKind: o.targetKind,
      nextTargetName: o.nextTargetName,
      legIndex: o.legIndex,
      totalLegs: o.totalLegs,
      legProgress: o.legProgress,
      overallProgress: o.overallProgress,
      speedMultiplier: o.speedMultiplier,
      slingshotBoost: o.slingshotBoost,
      cameraFov: o.cameraFov,
    };
  }

  /**
   * 在不产生 GC 的前提下求值指定航段在进度 u ∈ [0,1] 处的 3D 飞船位置
   */
  _evalLegPosition(leg, u, outPos) {
    readBodyPosition(this._starNode, this._vStar);
    readBodyPosition(leg.fromNode, this._vFrom);
    readBodyPosition(leg.targetNode, this._vTo);
    if (leg.nextNode) {
      readBodyPosition(leg.nextNode, this._vNext);
    } else {
      this._vNext.copy(this._vTo).sub(this._vStar);
      if (this._vNext.lengthSq() < 1e-4) this._vNext.set(0, 0, -1);
      this._vNext.normalize().multiplyScalar(600).add(this._vTo);
    }

    const rSafe = leg.safeR;
    const sign = leg.orbitSign || 1;
    const tilt = leg.tiltAngle || 0.18;

    // 构造以目标天体为中心的受光参考正交基：dirToStar（朝向恒星）、side（切向）、up（倾角法向）
    if (leg.phase === TOUR_PHASES.DEPARTURE) {
      this._vDirOut.subVectors(this._vNext, this._vStar);
      if (this._vDirOut.lengthSq() < 1e-4) this._vDirOut.set(0, 0, -1);
      this._vDirOut.normalize();
      this._vSide.crossVectors(this._vWorldUp, this._vDirOut);
      if (this._vSide.lengthSq() < 1e-4) this._vSide.set(1, 0, 0);
      this._vSide.normalize().multiplyScalar(sign);
      this._vUp.crossVectors(this._vDirOut, this._vSide).normalize();

      // 从恒星日冕切向螺旋拉起并加速进入首段航道
      const angle = -Math.PI * 0.42 + smoothstep01(u) * Math.PI * 0.42;
      const rad = rSafe * (1.0 + u * 0.45);
      outPos.copy(this._vStar)
        .addScaledVector(this._vDirOut, Math.cos(angle) * rad)
        .addScaledVector(this._vSide, Math.sin(angle) * rad)
        .addScaledVector(this._vUp, rSafe * (0.18 + u * 0.14));
      return outPos;
    }

    if (leg.phase === TOUR_PHASES.TRANSIT) {
      // 从起点侧切线出发，沿宏大三次贝塞尔弧线高速滑翔至目标行星受光侧入轨点
      this._vDirIn.subVectors(this._vTo, this._vFrom);
      const dist = Math.max(1, this._vDirIn.length());
      this._vDirIn.divideScalar(dist);

      this._vSide.crossVectors(this._vWorldUp, this._vDirIn);
      if (this._vSide.lengthSq() < 1e-4) this._vSide.set(1, 0, 0);
      this._vSide.normalize().multiplyScalar(sign);
      this._vUp.crossVectors(this._vDirIn, this._vSide).normalize();

      // 起点（从上一个天体安全距离偏出）
      const startOff = leg.fromNode.isStar
        ? computeSafeFlybyRadius(leg.fromNode) * 1.45
        : computeSafeFlybyRadius(leg.fromNode) * 1.15;
      this._vTmpA.copy(this._vFrom).addScaledVector(this._vDirIn, startOff);

      // 终点（目标行星受光侧入轨点）
      this._computeSunlitBasis(this._vTo, this._vStar, sign, this._vDirOut, this._vBasisRight, this._vBasisUp);
      this._vTmpB.copy(this._vTo)
        .addScaledVector(this._vDirOut, rSafe * 0.82)
        .addScaledVector(this._vBasisRight, -rSafe * 1.15)
        .addScaledVector(this._vBasisUp, rSafe * Math.sin(tilt));

      // 两个控制点形成优雅 S/弓形太空转移弧
      const bow = Math.min(dist * 0.22, 340);
      this._vCtrl1.copy(this._vTmpA)
        .lerp(this._vTmpB, 0.32)
        .addScaledVector(this._vSide, bow)
        .addScaledVector(this._vUp, bow * 0.24);
      this._vCtrl2.copy(this._vTmpA)
        .lerp(this._vTmpB, 0.72)
        .addScaledVector(this._vSide, bow * 0.55)
        .addScaledVector(this._vUp, bow * 0.16);

      const t = smootherstep01(u);
      this._evalCubicBezier(this._vTmpA, this._vCtrl1, this._vCtrl2, this._vTmpB, t, outPos);
      return outPos;
    }

    if (leg.phase === TOUR_PHASES.PLANET_FLYBY) {
      // 围绕目标行星受光侧划过 ~165° 电影级低轨掠影弧线（带环行星自动抬高倾角越环俯瞰）
      this._computeSunlitBasis(this._vTo, this._vStar, sign, this._vDirOut, this._vBasisRight, this._vBasisUp);
      const startAng = -Math.PI * 0.38;
      const endAng = Math.PI * 0.54;
      const ang = startAng + (endAng - startAng) * smoothstep01(u);
      // 中段最贴近行星（近拱点），两端略微舒展
      const rad = rSafe * (1.22 - 0.24 * Math.sin(u * Math.PI));
      const elev = Math.sin(tilt + Math.sin(u * Math.PI) * 0.16) * rad;

      outPos.copy(this._vTo)
        .addScaledVector(this._vDirOut, Math.cos(ang) * rad)
        .addScaledVector(this._vBasisRight, Math.sin(ang) * rad)
        .addScaledVector(this._vBasisUp, elev);
      return outPos;
    }

    if (leg.phase === TOUR_PHASES.MOON_ORBIT) {
      // 以卫星为焦点划过 220° 优雅绕行弧线，同时自然框入母行星大背景
      this._computeSunlitBasis(this._vTo, this._vStar, sign, this._vDirOut, this._vBasisRight, this._vBasisUp);
      const startAng = -Math.PI * 0.55;
      const endAng = Math.PI * 0.68;
      const ang = startAng + (endAng - startAng) * smoothstep01(u);
      const rad = rSafe * (1.15 - 0.16 * Math.sin(u * Math.PI));
      const elev = Math.sin(tilt * 1.15) * rad * Math.cos(u * Math.PI * 0.7);

      outPos.copy(this._vTo)
        .addScaledVector(this._vDirOut, Math.cos(ang) * rad)
        .addScaledVector(this._vBasisRight, Math.sin(ang) * rad)
        .addScaledVector(this._vBasisUp, elev);
      return outPos;
    }

    if (leg.phase === TOUR_PHASES.SLINGSHOT) {
      // 真实双曲线引力弹弓变轨：从当前行星侧翼高速切入近拱点 → 受引力偏折急剧加速 → 沿指向下一行星的渐近线弹射！
      this._vDirOut.subVectors(this._vNext, this._vTo);
      if (this._vDirOut.lengthSq() < 1e-4) this._vDirOut.set(0, 0, -1);
      this._vDirOut.normalize();

      this._vSide.crossVectors(this._vWorldUp, this._vDirOut);
      if (this._vSide.lengthSq() < 1e-4) this._vSide.set(1, 0, 0);
      this._vSide.normalize().multiplyScalar(sign);
      this._vUp.crossVectors(this._vDirOut, this._vSide).normalize();

      // 双曲参数映射：s ∈ [-1.25, +1.55]，s = 0 为近拱点（Periapsis）
      // 使用非线性加速映射，使飞船在近拱点处切向速度瞬间拉升（引力弹弓加速感）
      const accelU = Math.pow(clamp01(u), 1.18);
      const s = -1.22 + accelU * 2.82;
      // 双曲线：r_perp = rSafe * (1 + 0.55 * s^2) 向行星外侧弯曲，近拱点贴近 rSafe
      const periDirX = -0.35; // 略微偏向入轨后方使转向角更明显
      const along = s * rSafe * 1.55 + Math.max(0, s) * Math.max(0, s) * rSafe * 0.65;
      const radial = rSafe * (1.0 + 0.42 * s * s);
      const elev = rSafe * Math.sin(tilt) * (1.0 - 0.45 * clamp01(u));

      // 组合沿出射轴与近拱法向的双曲位置
      outPos.copy(this._vTo)
        .addScaledVector(this._vDirOut, along + periDirX * rSafe)
        .addScaledVector(this._vSide, radial)
        .addScaledVector(this._vUp, elev);
      return outPos;
    }

    // TOUR_PHASES.COMPLETE：从最后一颗行星优雅拉远并微旋回望整个星系
    this._computeSunlitBasis(this._vTo, this._vStar, sign, this._vDirOut, this._vBasisRight, this._vBasisUp);
    const pull = rSafe * (1.1 + smoothstep01(u) * 1.65);
    const ang = Math.PI * 0.28 + smoothstep01(u) * 0.48;
    outPos.copy(this._vTo)
      .addScaledVector(this._vDirOut, Math.cos(ang) * pull)
      .addScaledVector(this._vBasisRight, Math.sin(ang) * pull)
      .addScaledVector(this._vBasisUp, pull * 0.34);
    return outPos;
  }

  _computeSunlitBasis(bodyPos, starPos, sign, outToStar, outRight, outUp) {
    outToStar.subVectors(starPos, bodyPos);
    if (outToStar.lengthSq() < 1e-4) outToStar.set(0, 0, 1);
    outToStar.normalize();
    outRight.crossVectors(this._vWorldUp, outToStar);
    if (outRight.lengthSq() < 1e-4) outRight.set(1, 0, 0);
    outRight.normalize().multiplyScalar(sign);
    outUp.crossVectors(outToStar, outRight).normalize();
  }

  _evalCubicBezier(p0, p1, p2, p3, t, out) {
    const it = 1 - t;
    const b0 = it * it * it;
    const b1 = 3 * it * it * t;
    const b2 = 3 * it * t * t;
    const b3 = t * t * t;
    out.set(
      p0.x * b0 + p1.x * b1 + p2.x * b2 + p3.x * b3,
      p0.y * b0 + p1.y * b1 + p2.y * b2 + p3.y * b3,
      p0.z * b0 + p1.z * b1 + p2.z * b2 + p3.z * b3,
    );
    return out;
  }

  /**
   * 每帧推进巡礼状态机、计算电影运镜与刷新 3D 分段流光轨迹（零 GC）
   * @param {number} dt 帧间隔秒数
   * @param {object} [ctx] 可选：{ camera, shipGroup, shipPos, applyToShip, applyToCamera, timeScale }
   */
  update(dt, ctx = null) {
    const out = this._frameOut;
    out.phaseChanged = false;
    out.legChanged = false;
    out.completedJustNow = false;

    if (!this._active || !this._legs.length) {
      out.active = false;
      return out;
    }

    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    const stepDt = this._paused ? 0 : safeDt * this.speedScale * (ctx && Number(ctx.timeScale) > 0 ? Number(ctx.timeScale) : 1);

    let legChanged = false;
    let phaseChanged = false;
    let completedJustNow = false;

    if (!this._paused) {
      this._legTime += stepDt;
      this._elapsedTotal += stepDt;
      while (this._legIndex < this._legs.length && this._legTime >= this._legs[this._legIndex].duration) {
        this._legTime -= this._legs[this._legIndex].duration;
        if (this._legIndex + 1 < this._legs.length) {
          this._legIndex += 1;
          legChanged = true;
        } else {
          // 全系巡礼完成：停留在最后帧并标记完成
          this._legTime = this._legs[this._legIndex].duration;
          completedJustNow = true;
          break;
        }
      }
    }

    const leg = this._legs[this._legIndex];
    const u = clamp01(this._legTime / Math.max(0.01, leg.duration));

    if (leg.phase !== this._lastPhase) {
      this._lastPhase = leg.phase;
      phaseChanged = true;
    }

    // 1. 求值当前位置与前向切线
    this._evalLegPosition(leg, u, this._vPos);
    const eps = 0.008;
    const uNext = Math.min(1.0, u + eps);
    if (uNext > u + 1e-5) {
      this._evalLegPosition(leg, uNext, this._vPosNext);
      this._vTan.subVectors(this._vPosNext, this._vPos);
    } else {
      this._evalLegPosition(leg, Math.max(0, u - eps), this._vPosNext);
      this._vTan.subVectors(this._vPos, this._vPosNext);
    }
    if (this._vTan.lengthSq() < 1e-6) this._vTan.set(0, 0, -1);
    this._vTan.normalize();

    if (!this._camInit) {
      this._vSmoothTan.copy(this._vTan);
    } else {
      const tanLerp = 1 - Math.exp(-safeDt * 6.5);
      this._vSmoothTan.lerp(this._vTan, tanLerp).normalize();
    }

    // 2. 计算当前速度倍数与引力弹弓脉冲强度
    let speedMul = 1.0;
    let slingshotBoost = 0;
    if (leg.phase === TOUR_PHASES.DEPARTURE) {
      speedMul = 0.8 + smoothstep01(u) * 1.4;
    } else if (leg.phase === TOUR_PHASES.TRANSIT) {
      speedMul = 1.8 + Math.sin(u * Math.PI) * 2.2;
    } else if (leg.phase === TOUR_PHASES.PLANET_FLYBY) {
      speedMul = 0.95 + 0.35 * Math.sin(u * Math.PI);
    } else if (leg.phase === TOUR_PHASES.MOON_ORBIT) {
      speedMul = 0.85 + 0.25 * Math.sin(u * Math.PI);
    } else if (leg.phase === TOUR_PHASES.SLINGSHOT) {
      // 近拱点处（u ≈ 0.42）触发强烈引力弹弓加速脉冲
      const periPeak = Math.exp(-Math.pow((u - 0.44) / 0.24, 2));
      slingshotBoost = clamp01(periPeak * 0.95 + Math.max(0, u - 0.35) * 0.65);
      speedMul = 1.6 + periPeak * 3.8 + smoothstep01(u) * 1.1;
    } else if (leg.phase === TOUR_PHASES.COMPLETE) {
      speedMul = 1.1 - smoothstep01(u) * 0.7;
    }

    // 3. 计算飞船欧拉角与四元数（含弹弓与绕行压坡 Bank）
    const yaw = Math.atan2(-this._vSmoothTan.x, -this._vSmoothTan.z);
    const pitch = Math.asin(clamp(this._vSmoothTan.y, -0.82, 0.82));
    const bankMag = leg.phase === TOUR_PHASES.SLINGSHOT
      ? (0.34 * slingshotBoost)
      : (leg.phase === TOUR_PHASES.PLANET_FLYBY || leg.phase === TOUR_PHASES.MOON_ORBIT ? 0.16 : 0.08);
    const roll = (leg.orbitSign || 1) * bankMag * Math.sin(u * Math.PI);

    // 用标准右手法则构造飞船四元数（-Z 朝向前进方向）
    this._vTmpA.copy(this._vSmoothTan).negate(); // +Z 轴指向船尾
    this._vTmpB.crossVectors(this._vWorldUp, this._vTmpA);
    if (this._vTmpB.lengthSq() < 1e-5) this._vTmpB.set(1, 0, 0);
    this._vTmpB.normalize();
    this._vTmpC.crossVectors(this._vTmpA, this._vTmpB).normalize();
    this._mRot.makeBasis(this._vTmpB, this._vTmpC, this._vTmpA);
    this._qShip.setFromRotationMatrix(this._mRot);
    if (Math.abs(roll) > 1e-4) {
      this._qRoll.setFromAxisAngle(this._vSmoothTan, roll);
      this._qShip.premultiply(this._qRoll);
    }

    // 4. 电影级动态运镜（飞掠/绕行时将行星/卫星与飞船同框三分法构图；弹弓时后拉广角）
    const camDist = leg.phase === TOUR_PHASES.SLINGSHOT
      ? (18.5 + slingshotBoost * 10.5)
      : (leg.phase === TOUR_PHASES.TRANSIT ? 16.5 : 15.0);
    const sideOff = leg.phase === TOUR_PHASES.PLANET_FLYBY || leg.phase === TOUR_PHASES.MOON_ORBIT
      ? (leg.orbitSign || 1) * 5.2
      : (leg.orbitSign || 1) * 2.4;

    this._vCamPos.copy(this._vPos)
      .addScaledVector(this._vSmoothTan, -camDist)
      .addScaledVector(this._vTmpB, sideOff)
      .addScaledVector(this._vWorldUp, leg.phase === TOUR_PHASES.SLINGSHOT ? 3.2 : 2.6);

    // 视线焦点：飞掠/绕行时优雅偏向天体核心，滑翔/弹弓时看向飞船前方航道与目标
    readBodyPosition(leg.targetNode, this._vTmpD);
    if (leg.phase === TOUR_PHASES.PLANET_FLYBY || leg.phase === TOUR_PHASES.MOON_ORBIT) {
      this._vCamLook.copy(this._vPos).addScaledVector(this._vSmoothTan, 18.0).lerp(this._vTmpD, 0.56);
    } else if (leg.phase === TOUR_PHASES.COMPLETE) {
      this._vCamLook.copy(this._vStar).lerp(this._vTmpD, 0.45);
    } else {
      this._vCamLook.copy(this._vPos).addScaledVector(this._vSmoothTan, 68.0).lerp(this._vTmpD, 0.18);
    }

    if (!this._camInit) {
      this._vSmoothCamPos.copy(this._vCamPos);
      this._vSmoothCamLook.copy(this._vCamLook);
      this._camInit = true;
    } else {
      const camBlend = 1 - Math.exp(-safeDt * 5.2);
      this._vSmoothCamPos.lerp(this._vCamPos, camBlend);
      this._vSmoothCamLook.lerp(this._vCamLook, camBlend);
    }

    const targetFov = leg.phase === TOUR_PHASES.SLINGSHOT
      ? (48 + slingshotBoost * 18)
      : (leg.phase === TOUR_PHASES.TRANSIT ? (48 + Math.sin(u * Math.PI) * 9) : 46);

    // 5. 更新 3D 动态分段轨道弧线（身后流光 + 前方弹弓预测弧）
    this._updateTrailBuffer(safeDt);
    this._updateForecastArc(leg, u, slingshotBoost);

    // 6. 写入输出快照
    out.shipYaw = yaw;
    out.shipPitch = pitch;
    out.shipRoll = roll;
    out.cameraFov = targetFov;
    this._syncStateFields(leg, u, speedMul, slingshotBoost, phaseChanged, legChanged, completedJustNow);

    // 7. 若调用方传入了 shipGroup / camera 并允许直接应用，则同步到位
    if (ctx) {
      if (ctx.shipPos && typeof ctx.shipPos.copy === 'function') {
        ctx.shipPos.copy(this._vPos);
      }
      if (ctx.shipGroup && ctx.applyToShip !== false) {
        ctx.shipGroup.position.copy(this._vPos);
        ctx.shipGroup.quaternion.copy(this._qShip);
      }
      if (ctx.camera && ctx.applyToCamera) {
        ctx.camera.position.copy(this._vSmoothCamPos);
        ctx.camera.lookAt(this._vSmoothCamLook);
        ctx.camera.fov = ctx.camera.fov + (targetFov - ctx.camera.fov) * (1 - Math.exp(-safeDt * 6.0));
        ctx.camera.updateProjectionMatrix();
      }
    }

    if (phaseChanged && this._onPhaseChange) {
      this._onPhaseChange(leg.phase, this.getState());
    }
    if (legChanged && this._onLegChange) {
      this._onLegChange(this._legIndex, this._legs.length, this.getState());
    }
    if (completedJustNow) {
      if (this._onComplete) this._onComplete(this.getState());
      this._paused = true;
      out.paused = true;
    }

    return out;
  }

  _syncStateFields(leg, u, speedMul, slingshotBoost, phaseChanged, legChanged, completedJustNow) {
    const o = this._frameOut;
    o.active = this._active;
    o.paused = this._paused;
    o.phase = leg.phase;
    o.phaseLabel = PHASE_LABELS[leg.phase] || '';
    o.systemId = this._systemId;
    o.systemName = this._systemName;
    o.targetId = leg.targetNode ? leg.targetNode.id : null;
    o.targetName = leg.targetNode ? leg.targetNode.name : '';
    o.targetKind = leg.targetNode ? leg.targetNode.kind : '';
    o.nextTargetName = leg.nextNode ? leg.nextNode.name : '';
    o.legIndex = this._legIndex;
    o.totalLegs = this._legs.length;
    o.legProgress = clamp01(u);
    o.overallProgress = clamp01(this._elapsedTotal / this._totalDuration);
    o.speedMultiplier = Math.round(speedMul * 100) / 100;
    o.slingshotBoost = clamp01(slingshotBoost);
    o.phaseChanged = phaseChanged;
    o.legChanged = legChanged;
    o.completedJustNow = completedJustNow;
  }

  /**
   * 更新飞船身后渐隐轨道流光（固定长度环形移位，零 GC）
   */
  _updateTrailBuffer(dt) {
    if (this._paused) return;
    this._trailSampleAccum += dt;
    const sampleInterval = 0.045;
    const posArr = this._trailPositions;
    const colArr = this._trailColors;

    if (this._trailCount === 0 || this._trailSampleAccum >= sampleInterval) {
      this._trailSampleAccum = 0;
      const maxShift = Math.min(this._trailCount, TRAIL_POINTS - 1);
      for (let i = maxShift; i > 0; i -= 1) {
        posArr[i * 3] = posArr[(i - 1) * 3];
        posArr[i * 3 + 1] = posArr[(i - 1) * 3 + 1];
        posArr[i * 3 + 2] = posArr[(i - 1) * 3 + 2];
      }
      posArr[0] = this._vPos.x;
      posArr[1] = this._vPos.y;
      posArr[2] = this._vPos.z;
      if (this._trailCount < TRAIL_POINTS) this._trailCount += 1;
    } else {
      // 头部顶点始终紧贴飞船实时位置
      posArr[0] = this._vPos.x;
      posArr[1] = this._vPos.y;
      posArr[2] = this._vPos.z;
    }

    // 渐变顶点色：船尾炽亮冰蓝/香槟金 → 尾端自然淡出至黑（AdditiveBlending 下完全透明）
    const boost = this._frameOut.slingshotBoost;
    for (let i = 0; i < this._trailCount; i += 1) {
      const fade = Math.pow(1 - i / Math.max(1, this._trailCount - 1), 1.85);
      // 弹弓加速时偏香槟金，常规巡航偏冰蓝
      const r = (0.42 + boost * 0.54) * fade;
      const g = (0.82 + boost * 0.06) * fade;
      const b = (1.0 - boost * 0.36) * fade;
      colArr[i * 3] = r;
      colArr[i * 3 + 1] = g;
      colArr[i * 3 + 2] = b;
    }

    this._trailGeo.setDrawRange(0, this._trailCount);
    this._trailGeo.attributes.position.needsUpdate = true;
    this._trailGeo.attributes.color.needsUpdate = true;
  }

  /**
   * 更新前方弹弓预测弧与近拱点脉冲环（仅在接近弹弓或执行弹弓时显著点亮）
   */
  _updateForecastArc(leg, u, slingshotBoost) {
    const posArr = this._forecastPositions;
    const colArr = this._forecastColors;

    const isSlingshot = leg.phase === TOUR_PHASES.SLINGSHOT;
    const isPreSlingshot = (leg.phase === TOUR_PHASES.PLANET_FLYBY || leg.phase === TOUR_PHASES.MOON_ORBIT)
      && this._legIndex + 1 < this._legs.length
      && this._legs[this._legIndex + 1].phase === TOUR_PHASES.SLINGSHOT;

    if (!isSlingshot && !isPreSlingshot && leg.phase !== TOUR_PHASES.TRANSIT) {
      this._forecastGeo.setDrawRange(0, 0);
      this._periapsisRing.visible = false;
      return;
    }

    // 采样前方弧线
    const span = isSlingshot ? (1.0 - u) : 0.38;
    const baseOpacity = isSlingshot ? (0.68 + slingshotBoost * 0.32) : (isPreSlingshot ? 0.42 : 0.28);
    this._forecastMat.opacity = baseOpacity;

    for (let i = 0; i < FORECAST_POINTS; i += 1) {
      const f = i / (FORECAST_POINTS - 1);
      const sampleU = Math.min(1.0, u + f * span);
      this._evalLegPosition(leg, sampleU, this._vTmpA);
      posArr[i * 3] = this._vTmpA.x;
      posArr[i * 3 + 1] = this._vTmpA.y;
      posArr[i * 3 + 2] = this._vTmpA.z;

      const fade = Math.sin(f * Math.PI) * 0.85 + (1 - f) * 0.15;
      // 香槟金向冰青渐变
      colArr[i * 3] = (0.96 - f * 0.52) * fade;
      colArr[i * 3 + 1] = (0.82 + f * 0.08) * fade;
      colArr[i * 3 + 2] = (0.48 + f * 0.50) * fade;
    }
    this._forecastGeo.setDrawRange(0, FORECAST_POINTS);
    this._forecastGeo.attributes.position.needsUpdate = true;
    this._forecastGeo.attributes.color.needsUpdate = true;

    // 弹弓阶段在近拱点（u = 0.44）放置脉冲标记环
    if (isSlingshot) {
      this._evalLegPosition(leg, 0.44, this._vTmpA);
      this._periapsisRing.visible = true;
      this._periapsisRing.position.copy(this._vTmpA);
      this._periapsisRing.lookAt(this._vSmoothCamPos);
      const pulse = 1.0 + 0.18 * Math.sin(this._elapsedTotal * 7.5);
      const ringRadius = Math.max(4.5, Math.min(18, leg.safeR * 0.16));
      this._periapsisRing.scale.setScalar(ringRadius * pulse);
      this._periapsisMat.opacity = clamp01(0.32 + slingshotBoost * 0.55) * (1 - smoothstep01((u - 0.72) / 0.28));
    } else {
      this._periapsisRing.visible = false;
    }
  }

  /**
   * 释放 GPU 资源
   */
  dispose() {
    this.stop();
    this.detach();
    this._trailGeo.dispose();
    this._trailMat.dispose();
    this._forecastGeo.dispose();
    this._forecastMat.dispose();
    this._periapsisRing.geometry.dispose();
    this._periapsisMat.dispose();
  }
}

export default VoyagerGrandTour;
