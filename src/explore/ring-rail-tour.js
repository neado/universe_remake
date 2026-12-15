/**
 * 生态母港巨环轨道观光与低空巡飞系统（Ring Rail Tour & Low-Altitude Cruise Controller）
 *
 * 沿 28,000 × 2,800 km 活体生态母港巨环提供 3 条特色游览线路与 2 种载具模式：
 *   - 线路（ROUTES）：
 *     1. 'equator-express'（默认）：中轴直线贯通干线（y = 0，正前方大地直卷天穹）
 *     2. 'harmonic-sine'：双正弦山海景观环线（y = evalSineRibbonY(theta, 0)）
 *     3. 'rim-skyway'：北缘护盾天际云廊线（y = 114, r = 1381，俯瞰全景与冰蓝护盾壁）
 *   - 载具模式（craftMode）：
 *     1. 'train'：三舱全景磁浮列车
 *     2. 'ship'：直接驾驶/巡航玩家的 ELYSANTHEM 三叶准晶星舰低空自动巡飞（含弯道柔和压坡）
 *
 * 性能铁律：
 *   - 观光列车采用单条连续曲面，按珠白、玻璃、金边分三批绘制
 *   - update(dt, homeportRingRoot) 全程复用预分配数学对象，每帧严格 0 GC 分配
 */

import {
  RING_BIOSPHERE_SPEC,
  evalSineRibbonY,
  sampleTerrainAt,
} from './ring-biosphere-layout.js';
import { buildMaglevTrainGroup } from './elysanthem-transit.js';
import { RING_LANDMARKS } from './ring-wonders-phenomena.js';

const TAU = Math.PI * 2;
const VIEW_MODES = ['front', 'window', 'aerial', 'sky-dome'];
export const VIEW_MODE_LABELS = {
  front: '车头全景',
  window: '侧窗观景',
  aerial: '追尾俯瞰',
  'sky-dome': '穹顶仰望',
};
const CRAFT_MODES = ['train', 'ship'];
const RAIL_RADIUS_OFFSET = 2.6;
const SHIP_ALTITUDE_LIFT = 8.5; // 飞船巡飞模式相对轨道向环心抬升高度
const BASE_ANGULAR_SPEED = 0.011; // rad/s，1× 整环约 9.5 分钟，5× 约 1.9 分钟
const SKY_DOME_PITCH = 0.46; // 穹顶仰望基准仰角 (rad)
const SKY_DOME_COS = Math.cos(SKY_DOME_PITCH);
const SKY_DOME_SIN = Math.sin(SKY_DOME_PITCH);

export const TIME_OF_DAY_PRESETS = [
  { id: 'noon', name: '正午晴空', keyColor: 0xfff1d6, keyIntensity: 1.55, rimColor: 0xffcb78, rimIntensity: 0.92, bounceColor: 0x4b94e0, bounceIntensity: 0.52, auroraBoost: 1.0, fogTint: 0x94c5f5 },
  { id: 'dawn', name: '晨曦金光', keyColor: 0xffcf94, keyIntensity: 1.38, rimColor: 0xff9e5e, rimIntensity: 1.18, bounceColor: 0x5c7ec8, bounceIntensity: 0.48, auroraBoost: 1.15, fogTint: 0xf0b884 },
  { id: 'sunset', name: '暮色流霞', keyColor: 0xff9d6c, keyIntensity: 1.24, rimColor: 0xe86c88, rimIntensity: 1.28, bounceColor: 0x3b4d8a, bounceIntensity: 0.44, auroraBoost: 1.45, fogTint: 0xd98478 },
  { id: 'aurora', name: '极光星夜', keyColor: 0x7cb8ff, keyIntensity: 0.68, rimColor: 0x5eead4, rimIntensity: 1.05, bounceColor: 0x1e3a6e, bounceIntensity: 0.58, auroraBoost: 2.35, fogTint: 0x26486e },
];

const TIME_OF_DAY_MAP = new Map(TIME_OF_DAY_PRESETS.map((p) => [p.id, p]));

const LANDMARK_DESCS = {
  'mass-driver': '绵延百公里的白玉电磁质量投射导轨，通过香槟金脉冲加速环将星际物资与穿梭艇无工质弹射至轨道深空。',
  'coriolis-condenser': '利用巨环自转科里奥利力驱动的三联白玉冷凝塔，持续在环内生成涡旋云盘与微光人工降雨，滋养万里生态。',
  'solar-mirror-array': '高悬内壁上空的七面六边形白玉金边采光折射镜阵，将恒星光芒精准导引至生态环带，洒下香槟金丁达尔神光柱。',
  'antigrav-archipelago': '依托反旋磁约束金环悬浮于半空的三座白玉翡翠浮空岛群，冰蓝光瀑从岛底倾泻入下方碧蓝内海。',
  'space-elevator-tether': '直通环心零重力枢纽的碳纳米管太空电梯缆索，双磁力攀爬轿厢沿激光传能光柱昼夜往返。',
  'magnetosphere-aurora': '双联对称白玉磁极塔在高空编织出保护大气的人造磁场，激发出绵延千里的翡翠绿与冰蓝极光帷幕。',
};

export const ROUTES = [
  {
    id: 'equator-express',
    name: '中轴直线贯通干线',
    subtitle: '沿环正中 y = 0 笔直贯通，正前方大地直卷万里天穹',
    evalY: () => 0,
    evalDyDTheta: () => 0,
    evalBank: (_th, elapsed) => Math.sin(elapsed * 0.55) * 0.025,
    radius: RING_BIOSPHERE_SPEC.R_IN - RAIL_RADIUS_OFFSET,
  },
  {
    id: 'harmonic-sine',
    name: '双正弦山海景观环线',
    subtitle: '沿双正弦金丝景观带蜿蜒穿行峡湾、雪峰与林海',
    evalY: (th) => evalSineRibbonY(th, 0),
    evalDyDTheta: (th) =>
      RING_BIOSPHERE_SPEC.PRIMARY_AMP_Y *
      RING_BIOSPHERE_SPEC.WAVE_CYCLES *
      Math.cos(th * RING_BIOSPHERE_SPEC.WAVE_CYCLES),
    evalBank: (th) => -Math.sin(th * RING_BIOSPHERE_SPEC.WAVE_CYCLES) * 0.24,
    radius: RING_BIOSPHERE_SPEC.R_IN - RAIL_RADIUS_OFFSET,
  },
  {
    id: 'rim-skyway',
    name: '北缘护盾天际云廊线',
    subtitle: '沿北缘高空俯瞰 2,800 km 宽幅生态内壁与冰蓝护盾壁',
    evalY: () => 114,
    evalDyDTheta: () => 0,
    evalBank: (_th, elapsed) => -0.1 + Math.sin(elapsed * 0.45) * 0.02,
    radius: 1381,
  },
  {
    id: 'aurora-zenith',
    name: '天穹极光云海线',
    subtitle: '穿行低空丝绸云海与人工极光帷幕之间，俯瞰 2,800 km 宽幅山海大地',
    evalY: (th) => Math.sin(th * 4) * 58,
    evalDyDTheta: (th) => 4 * 58 * Math.cos(th * 4),
    evalBank: (th) => -Math.sin(th * 4) * 0.14,
    radius: 1364,
  },
];

const ROUTE_MAP = new Map(ROUTES.map((r) => [r.id, r]));

const ZONE_LABELS = {
  ocean: '碧蓝内海',
  river: '蜿蜒河谷',
  snow: '冰川雪峰',
  mountain: '高山脊线',
  forest: '原始林海',
  city: '白玉聚落',
  farmland: '野花原野',
  rim: '冰蓝护盾边岸',
};

function wrapTheta(theta) {
  const m = theta % TAU;
  return m < 0 ? m + TAU : m;
}

function angularDist(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d);
}

export class RingRailTourController {
  constructor(THREE) {
    this.THREE = THREE;
    this.active = false;
    this.paused = false;
    this.theta = 0;
    this.routeId = 'equator-express';
    this.craftMode = 'train';
    this.viewMode = 'front';
    this.timeOfDay = 'noon';
    this.speedMul = 1;
    this.baseAngularSpeed = BASE_ANGULAR_SPEED;
    this._elapsed = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.zoomScale = 1.0;

    // 景点追踪锁景状态
    this._focusingLandmark = false;
    this._focusLandmark = null;
    this._focusTargetZoom = 0.72;

    this.trainGroup = null;

    // 预分配临时数学对象，确保 update() 每帧严格 0 GC 分配
    this._localPos = new THREE.Vector3();
    this._localShipPos = new THREE.Vector3();
    this._localTan = new THREE.Vector3();
    this._localUp = new THREE.Vector3();
    this._localRight = new THREE.Vector3();
    this._localOrthoUp = new THREE.Vector3();
    this._bankedUp = new THREE.Vector3();
    this._bankedRight = new THREE.Vector3();
    this._camPosLocal = new THREE.Vector3();
    this._camLookLocal = new THREE.Vector3();
    this._freeDir = new THREE.Vector3();
    this._freeRight = new THREE.Vector3();
    this._freeOffset = new THREE.Vector3();
    this._focusTargetPos = new THREE.Vector3();
    this._focusBaseDir = new THREE.Vector3();
    this._focusGoalDir = new THREE.Vector3();
    this._focusBaseH = new THREE.Vector3();
    this._focusGoalH = new THREE.Vector3();
    this._focusBaseLeft = new THREE.Vector3();
    this._basisMat = new THREE.Matrix4();

    // 世界空间飞船姿态临时向量
    this._shipFwdWorld = new THREE.Vector3();
    this._shipUpWorld = new THREE.Vector3();
    this._shipRightWorld = new THREE.Vector3();
    this._shipBackWorld = new THREE.Vector3();
    this._shipBasisMat = new THREE.Matrix4();

    // 复用的返回对象（避免每帧创建对象）
    this._cameraResult = {
      camPos: new THREE.Vector3(),
      camLook: new THREE.Vector3(),
      camUp: new THREE.Vector3(),
      fov: 66,
      shipWorldPos: new THREE.Vector3(),
      shipWorldQuat: new THREE.Quaternion(),
      craftMode: 'train',
    };
  }

  attachToRing(homeportRingRoot) {
    if (!this.trainGroup) {
      this.trainGroup = buildMaglevTrainGroup();
    }
    if (homeportRingRoot && this.trainGroup.parent !== homeportRingRoot) {
      homeportRingRoot.add(this.trainGroup);
    }
    this.trainGroup.visible = this.active && this.craftMode === 'train';
    return this.trainGroup;
  }

  start({
    routeId = 'equator-express',
    craftMode = 'train',
    viewMode = 'front',
    speedMul = 1,
    theta = 0,
  } = {}) {
    this.setRoute(routeId);
    this.setCraftMode(craftMode);
    this.setViewMode(viewMode);
    this.setSpeedMul(speedMul);
    this.theta = wrapTheta(Number.isFinite(theta) ? theta : 0);
    this.active = true;
    this.paused = false;
    this.resetLook();
    if (this.trainGroup) {
      this.trainGroup.visible = this.craftMode === 'train';
    }
  }

  stop() {
    this.active = false;
    this.paused = false;
    this._focusingLandmark = false;
    this._focusLandmark = null;
    if (this.trainGroup) {
      this.trainGroup.visible = false;
    }
  }

  setTimeOfDay(id) {
    if (TIME_OF_DAY_MAP.has(id)) {
      this.timeOfDay = id;
    }
    return this.timeOfDay;
  }

  cycleTimeOfDay() {
    const idx = TIME_OF_DAY_PRESETS.findIndex((p) => p.id === this.timeOfDay);
    const next = TIME_OF_DAY_PRESETS[(idx + 1) % TIME_OF_DAY_PRESETS.length];
    this.timeOfDay = next.id;
    return this.timeOfDay;
  }

  getTimeOfDaySpec() {
    return TIME_OF_DAY_MAP.get(this.timeOfDay) || TIME_OF_DAY_PRESETS[0];
  }

  setRoute(routeId) {
    if (ROUTE_MAP.has(routeId)) {
      this.routeId = routeId;
    }
    return this.routeId;
  }

  cycleRoute() {
    const idx = ROUTES.findIndex((r) => r.id === this.routeId);
    const next = ROUTES[(idx + 1) % ROUTES.length];
    this.routeId = next.id;
    return this.routeId;
  }

  setCraftMode(mode) {
    if (CRAFT_MODES.includes(mode)) {
      this.craftMode = mode;
      if (this.trainGroup) {
        this.trainGroup.visible = this.active && this.craftMode === 'train';
      }
    }
    return this.craftMode;
  }

  toggleCraftMode() {
    const next = this.craftMode === 'train' ? 'ship' : 'train';
    return this.setCraftMode(next);
  }

  setViewMode(mode) {
    if (VIEW_MODES.includes(mode)) {
      this.viewMode = mode;
      this.resetLook();
    }
    return this.viewMode;
  }

  cycleViewMode() {
    const idx = VIEW_MODES.indexOf(this.viewMode);
    this.viewMode = VIEW_MODES[(idx + 1) % VIEW_MODES.length];
    this.resetLook();
    return this.viewMode;
  }

  resetLook() {
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.zoomScale = 1.0;
    this._focusingLandmark = false;
    this._focusLandmark = null;
  }

  handleLookDrag(dx, dy) {
    // 玩家手动拖拽时立即清除景点追踪锁景，交还完全自由控制
    this._focusingLandmark = false;
    this._focusLandmark = null;
    // 全 360° 水平自由环顾 + 上下大幅仰俯观测（-81° 低头俯瞰大地 ~ +83° 仰望万里对岸天穹）
    this.lookYaw -= dx * 0.0052;
    if (this.lookYaw > Math.PI) this.lookYaw -= TAU;
    else if (this.lookYaw < -Math.PI) this.lookYaw += TAU;
    const pitchSign = this.viewMode === 'aerial' ? 1 : -1;
    const minPitch = this.viewMode === 'aerial' ? -1.25 : -1.42;
    const maxPitch = this.viewMode === 'aerial' ? 1.42 : 1.45;
    this.lookPitch = this.THREE.MathUtils.clamp(this.lookPitch + pitchSign * dy * 0.0046, minPitch, maxPitch);
  }

  handleZoom(deltaY) {
    const factor = deltaY > 0 ? 1.08 : 0.92;
    const minZ = this.viewMode === 'aerial' ? 0.52 : 0.55;
    const maxZ = this.viewMode === 'aerial' ? 2.6 : 1.35;
    this.zoomScale = this.THREE.MathUtils.clamp(this.zoomScale * factor, minZ, maxZ);
  }

  _findNearestLandmark(th) {
    let nearest = RING_LANDMARKS[0];
    let bestDist = Infinity;
    for (let i = 0; i < RING_LANDMARKS.length; i += 1) {
      const d = angularDist(th, RING_LANDMARKS[i].theta);
      if (d < bestDist) {
        bestDist = d;
        nearest = RING_LANDMARKS[i];
      }
    }
    return nearest;
  }

  focusCurrentLandmark() {
    const th = wrapTheta(this.theta);
    const nearest = this._findNearestLandmark(th);
    this._focusingLandmark = true;
    this._focusLandmark = nearest;
    this._focusTargetZoom = 0.72;
    const route = this._getCurrentRoute();
    const desc = LANDMARK_DESCS[nearest.id] || `${nearest.subtitle}（${nearest.phenomenon}）` || route.subtitle;
    return {
      id: nearest.id,
      title: nearest.title,
      subtitle: nearest.subtitle,
      phenomenon: nearest.phenomenon,
      theta: nearest.theta,
      y: nearest.y,
      desc,
    };
  }

  setSpeedMul(mul) {
    const v = Number(mul);
    if (Number.isFinite(v) && v > 0) {
      this.speedMul = v;
    }
    return this.speedMul;
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  jumpNextLandmark() {
    const cur = wrapTheta(this.theta);
    const eps = 0.045;
    let next = RING_LANDMARKS[0];
    for (let i = 0; i < RING_LANDMARKS.length; i += 1) {
      if (RING_LANDMARKS[i].theta > cur + eps) {
        next = RING_LANDMARKS[i];
        break;
      }
    }
    // 略微前置 0.016 rad（约 22 单位），跃迁瞬间即可正面欣赏奇观全貌
    this.theta = wrapTheta(next.theta - 0.016);
    return next;
  }

  _getCurrentRoute() {
    return ROUTE_MAP.get(this.routeId) || ROUTES[0];
  }

  update(dt, homeportRingRoot) {
    if (!this.active || !homeportRingRoot) return null;

    const safeDt = Math.min(Math.max(dt || 0, 0), 0.12);
    this._elapsed += safeDt;
    if (!this.paused) {
      this.theta = wrapTheta(this.theta + safeDt * this.baseAngularSpeed * this.speedMul);
    }

    const route = this._getCurrentRoute();
    const r = route.radius;
    const th = this.theta;
    const cosT = Math.cos(th);
    const sinT = Math.sin(th);
    const y = route.evalY(th);
    const dyDTheta = route.evalDyDTheta(th);

    // 1. 局部轨道位置：x = r*cos(theta), y = route.evalY(theta), z = r*sin(theta)
    this._localPos.set(r * cosT, y, r * sinT);

    // 2. 局部轨道切向（dP/dtheta）
    this._localTan.set(-r * sinT, dyDTheta, r * cosT).normalize();

    // 3. 严格指向环心的局部径向向内向量
    this._localUp.set(-cosT, 0, -sinT).normalize();

    // 4. 构造右手正交基 (Right, OrthoUp, Forward)
    this._localRight.crossVectors(this._localUp, this._localTan).normalize();
    this._localOrthoUp.crossVectors(this._localTan, this._localRight).normalize();

    // 5. 更新白玉金丝观光列车位姿
    if (this.trainGroup) {
      const showTrain = this.craftMode === 'train';
      this.trainGroup.visible = showTrain;
      if (showTrain) {
        this.trainGroup.position.copy(this._localPos);
        this._basisMat.makeBasis(this._localRight, this._localOrthoUp, this._localTan);
        this.trainGroup.quaternion.setFromRotationMatrix(this._basisMat);
      }
    }

    // 6. 计算飞船低空巡飞位姿（始终准确计算，供 explore-scene 在 craftMode === 'ship' 时直接驱动玩家飞船）
    //    高度向环心抬升 SHIP_ALTITUDE_LIFT (8.5 单位)，带弯道柔和压坡 bankAngle
    const rShip = r - SHIP_ALTITUDE_LIFT;
    this._localShipPos.set(rShip * cosT, y, rShip * sinT);

    const bankAngle = route.evalBank(th, this._elapsed);
    const cosB = Math.cos(bankAngle);
    const sinB = Math.sin(bankAngle);
    this._bankedUp
      .copy(this._localOrthoUp)
      .multiplyScalar(cosB)
      .addScaledVector(this._localRight, sinB)
      .normalize();
    this._bankedRight.crossVectors(this._bankedUp, this._localTan).normalize();

    const mw = homeportRingRoot.matrixWorld;
    this._cameraResult.shipWorldPos.copy(this._localShipPos).applyMatrix4(mw);

    // 玩家飞船 shipGroup 局部约定：机头前向 = -Z，机背上方 = +Y，右翼 = +X
    this._shipFwdWorld.copy(this._localTan).transformDirection(mw).normalize();
    this._shipUpWorld.copy(this._bankedUp).transformDirection(mw).normalize();
    this._shipRightWorld.crossVectors(this._shipFwdWorld, this._shipUpWorld).normalize();
    this._shipBackWorld.copy(this._shipFwdWorld).negate();
    this._shipUpWorld.crossVectors(this._shipBackWorld, this._shipRightWorld).normalize();
    this._shipBasisMat.makeBasis(this._shipRightWorld, this._shipUpWorld, this._shipBackWorld);
    this._cameraResult.shipWorldQuat.setFromRotationMatrix(this._shipBasisMat);

    // 7. 根据载具模式与机位计算局部相机位置与注视点
    let fov = 66;
    if (this.craftMode === 'ship') {
      if (this.viewMode === 'window') {
        // 右舷伴飞观景视角：近距离同框三叶准晶星舰侧影与巨环生态地貌
        this._camPosLocal
          .copy(this._localShipPos)
          .addScaledVector(this._bankedRight, 9.5)
          .addScaledVector(this._bankedUp, 2.4)
          .addScaledVector(this._localTan, -4.2);

        this._camLookLocal
          .copy(this._localShipPos)
          .addScaledVector(this._localTan, 22.0)
          .addScaledVector(this._localOrthoUp, 2.2);
        fov = 58;
      } else if (this.viewMode === 'aerial') {
        // 电影追尾巡飞视角：近距离稳固锁定三叶准晶星舰后上方，主角舰清晰醒目
        this._camPosLocal
          .copy(this._localShipPos)
          .addScaledVector(this._localTan, -10.5)
          .addScaledVector(this._localOrthoUp, 3.2)
          .addScaledVector(this._localRight, 1.4);

        this._camLookLocal
          .copy(this._localShipPos)
          .addScaledVector(this._localTan, 22.0)
          .addScaledVector(this._localOrthoUp, 1.2);
        fov = 52;
      } else if (this.viewMode === 'sky-dome') {
        // 'sky-dome' 星舰上方宽广穹顶仰望位：仰望对岸 28,000 km 倒挂大地与人造极光
        this._camPosLocal
          .copy(this._localShipPos)
          .addScaledVector(this._bankedUp, 3.6)
          .addScaledVector(this._localTan, -1.8);

        this._camLookLocal
          .copy(this._camPosLocal)
          .addScaledVector(this._localTan, 32.0 * SKY_DOME_COS)
          .addScaledVector(this._localOrthoUp, 32.0 * SKY_DOME_SIN);
        fov = 74;
      } else {
        // 'front' 舰首全景前瞻视野
        this._camPosLocal
          .copy(this._localShipPos)
          .addScaledVector(this._localTan, 4.2)
          .addScaledVector(this._bankedUp, 1.35);

        this._camLookLocal
          .copy(this._localShipPos)
          .addScaledVector(this._localTan, 34.0)
          .addScaledVector(this._localOrthoUp, 4.8);
        fov = 68;
      }
    } else {
      // 'train' 观光磁浮列车机位
      if (this.viewMode === 'window') {
        // 车侧全景窗：略微外望沿途山海奇观与对面倒悬环壁
        this._camPosLocal
          .copy(this._localPos)
          .addScaledVector(this._localRight, 0.82)
          .addScaledVector(this._localOrthoUp, 0.56)
          .addScaledVector(this._localTan, 0.45);

        this._camLookLocal
          .copy(this._localPos)
          .addScaledVector(this._localTan, 15.0)
          .addScaledVector(this._localRight, 22.0)
          .addScaledVector(this._localOrthoUp, 4.2);
        fov = 58;
      } else if (this.viewMode === 'aerial') {
        // 列车后上方跟随视角：车尾留出底栏空间，前方保留倒悬环壁
        this._camPosLocal
          .copy(this._localPos)
          .addScaledVector(this._localTan, -9.2)
          .addScaledVector(this._localOrthoUp, 3.55)
          .addScaledVector(this._localRight, 2.3);

        this._camLookLocal
          .copy(this._localPos)
          .addScaledVector(this._localTan, 6.0)
          .addScaledVector(this._localOrthoUp, -0.15);
        fov = 54;
      } else if (this.viewMode === 'sky-dome') {
        // 'sky-dome' 车厢玻璃穹顶内上方仰望位：朝前上方 +0.46 rad 仰望倒挂大地与人造极光
        this._camPosLocal
          .copy(this._localPos)
          .addScaledVector(this._localOrthoUp, 0.92)
          .addScaledVector(this._localTan, 0.35);

        this._camLookLocal
          .copy(this._camPosLocal)
          .addScaledVector(this._localTan, 30.0 * SKY_DOME_COS)
          .addScaledVector(this._localOrthoUp, 30.0 * SKY_DOME_SIN);
        fov = 74;
      } else {
        // 'front' 车头全景窗：视野最开阔，正前方大地直卷天穹
        this._camPosLocal
          .copy(this._localPos)
          .addScaledVector(this._localTan, 3.15)
          .addScaledVector(this._localOrthoUp, 0.62);

        this._camLookLocal
          .copy(this._localPos)
          .addScaledVector(this._localTan, 30.0)
          .addScaledVector(this._localOrthoUp, 4.8);
        fov = 66;
      }
    }

    // 7.2 若处于「景点追踪锁景」模式，每帧平滑计算目标 lookYaw / lookPitch / zoomScale（0 GC）
    if (this._focusingLandmark && this._focusLandmark) {
      const lm = this._focusLandmark;
      const lmR = RING_BIOSPHERE_SPEC.R_IN - 6.0;
      this._focusTargetPos.set(lmR * Math.cos(lm.theta), lm.y, lmR * Math.sin(lm.theta));

      const pivot = this.craftMode === 'ship' ? this._localShipPos : this._localPos;
      if (this.viewMode === 'aerial') {
        // 追尾模式：将相机绕载具旋转至背向奇观一侧，让载具与奇观同框
        this._focusBaseDir.copy(pivot).sub(this._camPosLocal);
        this._focusGoalDir.copy(this._focusTargetPos).sub(pivot);
      } else {
        this._focusBaseDir.copy(this._camLookLocal).sub(this._camPosLocal);
        this._focusGoalDir.copy(this._focusTargetPos).sub(this._camPosLocal);
      }

      if (this._focusBaseDir.lengthSq() > 1e-6 && this._focusGoalDir.lengthSq() > 1e-6) {
        this._focusBaseDir.normalize();
        this._focusGoalDir.normalize();

        const baseUpDot = this.THREE.MathUtils.clamp(this._focusBaseDir.dot(this._localOrthoUp), -0.98, 0.98);
        const goalUpDot = this.THREE.MathUtils.clamp(this._focusGoalDir.dot(this._localOrthoUp), -0.98, 0.98);

        this._focusBaseH.copy(this._focusBaseDir).addScaledVector(this._localOrthoUp, -baseUpDot);
        this._focusGoalH.copy(this._focusGoalDir).addScaledVector(this._localOrthoUp, -goalUpDot);

        let targetYaw = this.lookYaw;
        if (this._focusBaseH.lengthSq() > 1e-6 && this._focusGoalH.lengthSq() > 1e-6) {
          this._focusBaseH.normalize();
          this._focusGoalH.normalize();
          this._focusBaseLeft.crossVectors(this._localOrthoUp, this._focusBaseH);
          const cosY = this._focusGoalH.dot(this._focusBaseH);
          const sinY = this._focusGoalH.dot(this._focusBaseLeft);
          targetYaw = Math.atan2(sinY, cosY);
        }

        const rawPitch = Math.asin(goalUpDot) - Math.asin(baseUpDot);
        const minPitch = this.viewMode === 'aerial' ? -1.25 : -1.42;
        const maxPitch = this.viewMode === 'aerial' ? 1.42 : 1.45;
        const targetPitch = this.THREE.MathUtils.clamp(
          this.viewMode === 'aerial' ? -rawPitch * 0.65 : rawPitch,
          minPitch,
          maxPitch
        );

        let dYaw = targetYaw - this.lookYaw;
        if (dYaw > Math.PI) dYaw -= TAU;
        else if (dYaw < -Math.PI) dYaw += TAU;

        const alpha = 1 - Math.exp(-safeDt * 6.5);
        this.lookYaw += dYaw * alpha;
        if (this.lookYaw > Math.PI) this.lookYaw -= TAU;
        else if (this.lookYaw < -Math.PI) this.lookYaw += TAU;
        this.lookPitch += (targetPitch - this.lookPitch) * alpha;
        this.zoomScale += (this._focusTargetZoom - this.zoomScale) * alpha;
      }
    }

    // 7.5 应用玩家鼠标拖拽的 360° 全自由上下左右观测与滚轮缩放（0 GC）
    const hasFreeLook = Math.abs(this.lookYaw) > 1e-4 || Math.abs(this.lookPitch) > 1e-4 || Math.abs(this.zoomScale - 1.0) > 1e-4;
    if (hasFreeLook) {
      if (this.viewMode === 'aerial') {
        const pivot = this.craftMode === 'ship' ? this._localShipPos : this._localPos;
        this._freeOffset.copy(this._camPosLocal).sub(pivot);
        if (Math.abs(this.lookYaw) > 1e-4) {
          this._freeOffset.applyAxisAngle(this._localOrthoUp, this.lookYaw);
        }
        if (Math.abs(this.lookPitch) > 1e-4) {
          this._freeRight.crossVectors(this._freeOffset, this._localOrthoUp);
          if (this._freeRight.lengthSq() > 1e-6) {
            this._freeRight.normalize();
            this._freeOffset.applyAxisAngle(this._freeRight, this.lookPitch);
          }
        }
        this._freeOffset.multiplyScalar(this.zoomScale);
        this._camPosLocal.copy(pivot).add(this._freeOffset);
        // 环绕观察时稳稳聚焦载具本体 + 柔和仰角，任意角度都能将列车/飞船与万里环壁尽收眼底
        this._camLookLocal.copy(pivot).addScaledVector(this._localOrthoUp, 1.2);
      } else {
        // 车头全景 / 侧窗观景：以人眼相机为原点，水平 360° 自由转身 + 上下 -81°~+83° 仰望天穹/俯视大地
        this._freeDir.copy(this._camLookLocal).sub(this._camPosLocal);
        const lookLen = Math.max(10.0, this._freeDir.length());
        this._freeDir.divideScalar(lookLen);
        if (Math.abs(this.lookYaw) > 1e-4) {
          this._freeDir.applyAxisAngle(this._localOrthoUp, this.lookYaw);
        }
        if (Math.abs(this.lookPitch) > 1e-4) {
          this._freeRight.crossVectors(this._freeDir, this._localOrthoUp);
          if (this._freeRight.lengthSq() > 1e-6) {
            this._freeRight.normalize();
            this._freeDir.applyAxisAngle(this._freeRight, this.lookPitch);
          }
        }
        this._freeDir.normalize();
        this._camLookLocal.copy(this._camPosLocal).addScaledVector(this._freeDir, lookLen);
        fov = this.THREE.MathUtils.clamp(fov * this.zoomScale, 28, 84);
      }
    }

    // 8. 变换至世界坐标系（camUp 严格取径向向内方向经 matrixWorld 旋转变换）
    this._cameraResult.camPos.copy(this._camPosLocal).applyMatrix4(mw);
    this._cameraResult.camLook.copy(this._camLookLocal).applyMatrix4(mw);
    this._cameraResult.camUp.copy(this._localUp).transformDirection(mw).normalize();
    this._cameraResult.fov = fov;
    this._cameraResult.craftMode = this.craftMode;

    return this._cameraResult;
  }

  getState() {
    const th = wrapTheta(this.theta);
    const thetaDeg = (th * 180) / Math.PI;
    const progressPct = (th / TAU) * 100;
    const route = this._getCurrentRoute();

    // 匹配最近的 6 大奇观站点
    const nearest = this._findNearestLandmark(th);

    // 结合实时地形采样补充沿途地貌描述
    const y = route.evalY(th);
    const sample = sampleTerrainAt(th, y);
    const zoneName = ZONE_LABELS[sample?.zone] || '生态绿廊';
    const timeSpec = this.getTimeOfDaySpec();
    const landmarkDesc = LANDMARK_DESCS[nearest.id] || route.subtitle;

    return {
      active: this.active,
      routeId: route.id,
      routeName: route.name,
      craftMode: this.craftMode,
      viewMode: this.viewMode,
      viewModeName: VIEW_MODE_LABELS[this.viewMode] || this.viewMode,
      speedMul: this.speedMul,
      paused: this.paused,
      thetaDeg: Math.round(thetaDeg * 10) / 10,
      progressPct: Math.round(progressPct * 10) / 10,
      landmarkId: nearest.id,
      landmarkTitle: nearest.title,
      landmarkSubtitle: `${nearest.subtitle} · ${zoneName}`,
      landmarkDesc,
      timeOfDay: timeSpec.id,
      timeOfDayName: timeSpec.name,
      timeOfDaySpec: timeSpec,
      focusingLandmark: this._focusingLandmark,
    };
  }
}
