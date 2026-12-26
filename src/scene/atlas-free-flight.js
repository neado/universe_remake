import * as THREE from 'three';
import { chartRigScale } from './flight-framing.js';
import { shipProfile } from '../data/ship-catalog.js';

/**
 * ATLAS DRIFT 主图谱 6-DoF 星舰自由驾驶控制器
 * 适用于：05 银河系 / 5B(10) 猎户臂 / 06 太阳邻域 / 07 恒星系 / 08 太阳系
 *
 * 核心能力：
 * - 尺度自适应速度曲线（太阳系巡航 ~24 u/s、加力 ~75 u/s；更高尺度自适应倍率）
 * - 6-DoF 阻尼飞行积分、自动压坡滚转与鼠标微调航向俯仰
 * - 防穿模热盾：靠近恒星或气态巨星核心时平滑切向滑离，严禁穿入内部
 * - 行星大气捕获与连续降落判定（approachCandidate -> triggerLanding）
 * - 弹性追尾相机解算与速度联动 FOV（52° -> 68°），热路径 0 每帧 GC
 */

const WORLD_UP = new THREE.Vector3(0, 1, 0);

// 模块级预分配临时变量（严格保证 update / computeCameraPose 0 每帧堆分配）
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _accel = new THREE.Vector3();
const _toShip = new THREE.Vector3();
const _skimNormal = new THREE.Vector3();
const _skimForward = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _priorPosition = new THREE.Vector3();
const _defaultCamPosOut = new THREE.Vector3();
const _defaultCamLookOut = new THREE.Vector3();

/** 各宇宙尺度速度基准表（cruise: 巡航速度 u/s，boost: 加力速度 u/s） */
const SCALE_SPEED_PROFILES = Object.freeze({
  0: { cruise: 65, boost: 210, damping: 3.2 },
  1: { cruise: 60, boost: 195, damping: 3.2 },
  2: { cruise: 56, boost: 180, damping: 3.2 },
  3: { cruise: 52, boost: 165, damping: 3.3 },
  4: { cruise: 48, boost: 155, damping: 3.3 },
  5: { cruise: 45, boost: 145, damping: 3.4 },
  6: { cruise: 22, boost: 68, damping: 3.8 },
  7: { cruise: 18, boost: 58, damping: 4.0 },
  8: { cruise: 24, boost: 75, damping: 3.8 },
  9: { cruise: 14, boost: 42, damping: 4.2 },
  10: { cruise: 32, boost: 102, damping: 3.6 },
});

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function normalizeScaleId(scaleId) {
  if (scaleId === '5B' || scaleId === '5b') return 10;
  const n = Number(scaleId);
  if (Number.isInteger(n) && n >= 0 && n <= 10) return n;
  return 8;
}

function readVec3Into(src, fallbackX, fallbackY, fallbackZ, out) {
  if (src && typeof src.x === 'number' && typeof src.y === 'number' && typeof src.z === 'number') {
    if (Number.isFinite(src.x) && Number.isFinite(src.y) && Number.isFinite(src.z)) {
      out.set(src.x, src.y, src.z);
      return true;
    }
  }
  out.set(fallbackX, fallbackY, fallbackZ);
  return false;
}

/**
 * 创建主图谱 6-DoF 星舰自由驾驶控制器
 * @param {object} [options]
 * @param {number} [options.speedMultiplier=1] - 全局速度系数
 * @param {number} [options.chaseDistance=6.2] - 追尾相机基础距离
 * @param {number} [options.chaseHeight=1.95] - 追尾相机基础抬高
 * @param {number} [options.lookAhead=9.5] - 追尾相机前瞻距离
 */
export function createAtlasFreeFlight(options = {}) {
  const speedMultiplier = typeof options.speedMultiplier === 'number' && Number.isFinite(options.speedMultiplier)
    ? Math.max(0.1, options.speedMultiplier)
    : 1.0;
  const chaseDistance = typeof options.chaseDistance === 'number' && Number.isFinite(options.chaseDistance)
    ? Math.max(1.2, options.chaseDistance)
    : 6.2;
  const chaseHeight = typeof options.chaseHeight === 'number' && Number.isFinite(options.chaseHeight)
    ? options.chaseHeight
    : 1.95;
  const lookAheadDist = typeof options.lookAhead === 'number' && Number.isFinite(options.lookAhead)
    ? Math.max(1.5, options.lookAhead)
    : 9.5;

  // 核心飞行物理状态（全部内部持有，通过只读 state 视图暴露）
  let active = false;
  let currentScaleId = 8;
  const position = new THREE.Vector3(0, 10, 40);
  const velocity = new THREE.Vector3(0, 0, 0);
  const quaternion = new THREE.Quaternion();

  let yaw = 0;
  let pitch = 0;
  let bankAngle = 0;
  let yawRate = 0;
  let speed = 0;
  let boost = 0;
  let altitudeHint = '深空巡航';
  let entryProgress = 0;
  let entryRequested = false;

  // 弹性追尾相机状态（平滑跟随，0 每帧分配）
  const camCurrentPos = new THREE.Vector3(0, 12, 46);
  const camCurrentLook = new THREE.Vector3(0, 10, 30);
  let camCurrentFov = 52;
  let cameraInitialized = false;
  let rigScale = 1, cameraBank = 0, arrivalFlight = false;
  let steeringPause = 0;
  let chaseScale = 1;

  // 预分配最近天体与捕获候选只读缓冲对象
  let hasNearestBody = false;
  const nearestBodyBuf = {
    id: '',
    name: '',
    distToSurface: Infinity,
    altitudeRatio: Infinity,
    radius: 0,
    landable: false,
  };

  let hasApproachCandidate = false;
  const approachCandidateBuf = {
    id: '',
    name: '',
    altitudeRatio: Infinity,
    distToSurface: Infinity,
  };

  // 预分配返回事件缓冲（仅在触发降落时复用或更新字段）
  const landingPayloadBuf = {
    id: '',
    name: '',
    entrySpeed: 0,
  };
  const landingEventBuf = {
    triggerLanding: landingPayloadBuf,
  };

  // 按键与鼠标输入状态
  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    port: false, starboard: false,
    up: false,
    down: false,
    boost: false,
  };
  let lookDeltaX = 0;
  let lookDeltaY = 0;

  // 对外只读状态视图
  const state = {};
  Object.defineProperties(state, {
    active: { get: () => active, enumerable: true },
    fromArrival: { get: () => active && arrivalFlight },
    rigScale: { get: () => rigScale },
    chaseScale: { get: () => chaseScale },
    cameraBank: { get: () => cameraBank },
    position: { get: () => position, enumerable: true },
    velocity: { get: () => velocity, enumerable: true },
    quaternion: { get: () => quaternion, enumerable: true },
    speed: { get: () => speed, enumerable: true },
    boost: { get: () => boost, enumerable: true },
    altitudeHint: { get: () => altitudeHint, enumerable: true },
    nearestBody: { get: () => (hasNearestBody ? nearestBodyBuf : null), enumerable: true },
    approachCandidate: { get: () => (hasApproachCandidate ? approachCandidateBuf : null), enumerable: true },
    entryProgress: { get: () => entryProgress, enumerable: true },
  });

  function clearInputs() {
    keys.forward = false;
    keys.backward = false;
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.port = keys.starboard = false;
    keys.down = false;
    keys.boost = false;
    lookDeltaX = 0;
    lookDeltaY = 0;
    yawRate = 0;
  }

  function syncOrientationFromAngles() {
    _euler.set(pitch, yaw, bankAngle, 'YXZ');
    quaternion.setFromEuler(_euler);
  }

  /**
   * 激活自由驾驶模式并匹配当前尺度速度参数
   */
  function activate(params = {}) {
    active = true;
    currentScaleId = normalizeScaleId(params.scaleId);
    readVec3Into(params.position, 0, 12, 42, position);
    velocity.set(0, 0, 0);
    speed = 0;
    boost = 0;
    bankAngle = 0;
    yawRate = 0;
    entryProgress = 0;
    entryRequested = false;
    hasNearestBody = false;
    hasApproachCandidate = false;
    altitudeHint = '自由巡航就绪';
    clearInputs();

    if (params.targetPos && readVec3Into(params.targetPos, 0, 0, 0, _camGoalLook)) {
      if (_camGoalLook.distanceToSquared(position) > 1e-6) {
        _lookMat.lookAt(position, _camGoalLook, WORLD_UP);
        quaternion.setFromRotationMatrix(_lookMat);
        _euler.setFromQuaternion(quaternion, 'YXZ');
        yaw = _euler.y;
        pitch = clamp(_euler.x, -1.42, 1.42);
        bankAngle = 0;
        syncOrientationFromAngles();
      }
    } else {
      yaw = 0;
      pitch = 0;
      syncOrientationFromAngles();
    }

    // 同步初始化追尾相机起点，防止首帧位置跳变
    _forward.set(0, 0, -1).applyQuaternion(quaternion);
    _up.set(0, 1, 0).applyQuaternion(quaternion);
    camCurrentPos
      .copy(position)
      .addScaledVector(_forward, -chaseDistance)
      .addScaledVector(_up, chaseHeight);
    camCurrentLook.copy(position).addScaledVector(_forward, lookAheadDist);
    camCurrentFov = 52;
    const pilot = params.takeover;
    arrivalFlight = Boolean(pilot);
    steeringPause = 0;
    chaseScale = rigScale = pilot?.scale ?? 1;
    cameraBank = pilot?.bank ?? 0;
    if (pilot) {
      position.copy(pilot.position);
      velocity.copy(pilot.velocity);
      speed = velocity.length();
      quaternion.copy(pilot.attitude);
      _euler.setFromQuaternion(quaternion,'YXZ');
      yaw = _euler.y;
      pitch = _euler.x;
      bankAngle = _euler.z;
      camCurrentPos.copy(params.camera.position);
      camCurrentLook.subVectors(params.targetPos,camCurrentPos)
        .setLength((chaseDistance+lookAheadDist)*rigScale).add(camCurrentPos);
      camCurrentFov = params.camera.fov;
    }
    cameraInitialized = true;
  }

  function deactivate() {
    active = false;
    velocity.set(0, 0, 0);
    speed = 0;
    boost = 0;
    bankAngle = 0;
    entryProgress = 0;
    entryRequested = false;
    hasNearestBody = false;
    hasApproachCandidate = false;
    altitudeHint = '待命';
    clearInputs();
  }

  function followAnchor(delta) {
    position.add(delta);
    camCurrentPos.add(delta);
    camCurrentLook.add(delta);
  }

  function setKey(code, pressed) {
    const down = Boolean(pressed);
    if (code === 'KeyW' || code === 'ArrowUp') keys.forward = down;
    else if (code === 'KeyS' || code === 'ArrowDown') keys.backward = down;
    else if (code === 'KeyA' || code === 'ArrowLeft') keys.left = down;
    else if (code === 'KeyD' || code === 'ArrowRight') keys.right = down;
    else if (code === 'KeyQ') keys.port = down;
    else if (code === 'KeyE') keys.starboard = down;
    else if (code === 'Space') keys.up = down;
    else if (code === 'KeyZ' || code === 'KeyC') keys.down = down;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') keys.boost = down;
  }

  function addLookDelta(dx, dy) {
    if (typeof dx === 'number' && Number.isFinite(dx)) {
      lookDeltaX += dx;
    }
    if (typeof dy === 'number' && Number.isFinite(dy)) {
      lookDeltaY += dy;
    }
  }

  function requestEntry() {
    if (active && hasApproachCandidate) {
      entryRequested = true;
    }
  }

  /**
   * 通用防穿模热盾球体排斥（0 GC）：禁止穿入恒星或行星核心，并保留切向滑移速度
   */
  function applyThermalShieldSphere(centerX, centerY, centerZ, safeRadius, bufferRadius, safeDt) {
    _toShip.set(position.x - centerX, position.y - centerY, position.z - centerZ);
    const distSq = _toShip.lengthSq();
    if (distSq < 1e-10) {
      _toShip.set(0, 1, 0);
    } else {
      _toShip.divideScalar(Math.sqrt(distSq));
    }
    const dist = Math.sqrt(distSq);

    if (dist < bufferRadius) {
      const radialSpeed = velocity.dot(_toShip);
      // 在缓冲层内施加渐进外推斥力
      const penRatio = clamp((bufferRadius - dist) / Math.max(bufferRadius - safeRadius, 1e-4), 0, 1.5);
      if (radialSpeed < 0) {
        // 渐进消解向心俯冲分量，保留切向滑离感
        const dampFactor = clamp(penRatio * 0.92 + safeDt * 12, 0, 1);
        velocity.addScaledVector(_toShip, -radialSpeed * dampFactor);
      }
      velocity.addScaledVector(_toShip, penRatio * 18.0 * safeDt);

      // 硬碰撞安全壳：绝不允许进入安全半径以内
      if (dist < safeRadius) {
        position.set(
          centerX + _toShip.x * safeRadius,
          centerY + _toShip.y * safeRadius,
          centerZ + _toShip.z * safeRadius
        );
        const inward = velocity.dot(_toShip);
        if (inward < 0) {
          velocity.addScaledVector(_toShip, -inward * 1.05);
        }
      }
      return true;
    }
    return false;
  }

  /**
   * 每帧 6-DoF 物理积分、热盾防护与行星大气捕获判定（0 每帧堆分配）
   */
  function update(dt, context) {
    if (!active) return null;

    const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0.0001, 0.1) : 0.016;
    if (context && context.scaleId !== undefined) {
      currentScaleId = normalizeScaleId(context.scaleId);
    }
    const profile = SCALE_SPEED_PROFILES[currentScaleId] || SCALE_SPEED_PROFILES[8];
    const tuning = shipProfile(context?.shipId);
    const bodies = context?.bodies;
    _priorPosition.copy(position);
    // Chart propulsion keeps its own time compression. Reduce the travel per
    // step near a body, without tying the helm to the much smaller camera arm.
    if (!arrivalFlight && (currentScaleId === 7 || currentScaleId === 8)) {
      let distance = context?.starRadius > 0 ? position.length() : Infinity;
      for (let i = 0; i < (bodies?.length ?? 0); i++) {
        const centre = bodies[i]?.position;
        if (!centre) continue;
        const d = position.distanceTo(centre);
        if (d < distance) distance = d;
      }
      rigScale = clamp(.10 * distance, .001, 1);
    }
    const cruiseSpeed = tuning.speed * profile.cruise * speedMultiplier * rigScale;
    const boostSpeed = tuning.speed * profile.boost * speedMultiplier * rigScale;
    const dampingRate = profile.damping;

    // 1. 姿态与航向积分（鼠标微调 + A/D 偏航与协调压坡滚转）
    const turnDir = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    const steering = keys.port || keys.starboard || turnDir || lookDeltaX || lookDeltaY || keys.up || keys.down || keys.boost;
    steeringPause = steering ? .72 : Math.max(0, steeringPause-safeDt);
    const targetYawRate = turnDir * 1.45 * tuning.turn;
    yawRate += (targetYawRate - yawRate) * (1 - Math.exp(-8.5 * safeDt));
    yaw += yawRate * safeDt - lookDeltaX * 0.0032;
    pitch = clamp(pitch - lookDeltaY * 0.0028, -1.42, 1.42);
    lookDeltaX = 0;
    lookDeltaY = 0;

    // 转向时自动压坡，松键后平稳回正
    const targetBank = turnDir * 0.38;
    bankAngle += (targetBank - bankAngle) * (1 - Math.exp(-6.5 * safeDt));
    syncOrientationFromAngles();

    // 2. 局部坐标基与 6-DoF 推力积分
    _forward.set(0, 0, -1).applyQuaternion(quaternion).normalize();
    // Transport the heading around the local horizon on a shallow W pass.
    // Retain the pilot's altitude and let a deliberate climb escape the arc.
    if (arrivalFlight && context?.skimBody && !steeringPause && keys.forward && !keys.backward) {
      const globe = context.bodies?.find(b=>b.id===context.skimBody);
      if (globe) {
        const r = _skimNormal.subVectors(position,globe.position).length();
        if (r>0 && r<globe.radius*2.25) {
          _skimNormal.divideScalar(r);
          const slope = _forward.dot(_skimNormal);
          if (slope>-.58 && slope<.26) {
            const tangent = _skimForward.copy(_forward).addScaledVector(_skimNormal,-slope).normalize();
            const clearance = globe.landable ? 1.085 : 1.46;
            const descent = clamp((clearance-r/globe.radius)*.68,-.23,.14);
            const lead = Math.min(.105,.23*speed/r);
            tangent.addScaledVector(_skimNormal,descent-lead).normalize();
            _forward.lerp(tangent,1-Math.exp(-safeDt*4.2)).normalize();
            yaw = Math.atan2(-_forward.x,-_forward.z);
            pitch = Math.asin(clamp(_forward.y,-1,1));
            syncOrientationFromAngles();
          }
        }
      }
    }
    _right.set(1, 0, 0).applyQuaternion(quaternion).normalize();
    _up.set(0, 1, 0).applyQuaternion(quaternion).normalize();

    const thrustFwd = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
    const thrustSide = Number(keys.starboard) - Number(keys.port);
    const thrustVert = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const targetBoost = keys.boost && (thrustFwd !== 0 || thrustVert !== 0 || thrustSide !== 0 || velocity.lengthSq() > 0.25) ? 1 : 0;
    boost += (targetBoost - boost) * (1 - Math.exp(-6.0 * safeDt));

    const activeMaxSpeed = cruiseSpeed + (boostSpeed - cruiseSpeed) * boost;
    const accelMag = activeMaxSpeed * 4.8;

    _accel.set(0, 0, 0);
    if (thrustFwd !== 0) {
      _accel.addScaledVector(_forward, thrustFwd * accelMag);
    }
    if (thrustSide) _accel.addScaledVector(_right, thrustSide * accelMag * .78 * tuning.strafe / tuning.speed);
    if (thrustVert !== 0) {
      _accel.addScaledVector(_up, thrustVert * accelMag * .72 * tuning.climb / tuning.speed);
    }
    // 转向时提供轻微向内侧滑协调推力，增强星舰飞行流线手感
    if (turnDir !== 0 && thrustFwd > 0) {
      _accel.addScaledVector(_right, -turnDir * accelMag * 0.14);
    }

    velocity.addScaledVector(_accel, safeDt);

    // 空间阻尼（无输入时更快平稳收束，加速中保持推力惯性）
    const hasInput = thrustFwd !== 0 || thrustVert !== 0 || thrustSide !== 0;
    const effDamping = hasInput ? dampingRate * 0.45 : (arrivalFlight ? 1.2 : dampingRate);
    velocity.multiplyScalar(Math.exp(-effDamping * safeDt));

    const currentLen = velocity.length();
    if (currentLen > activeMaxSpeed) {
      velocity.multiplyScalar(activeMaxSpeed / currentLen);
    } else if (!hasInput && currentLen < 0.002) {
      velocity.set(0, 0, 0);
    }

    position.addScaledVector(velocity, safeDt);

    // 3. 主恒星防穿模热盾
    let shieldTriggered = false;
    const starRadius = context && typeof context.starRadius === 'number' && Number.isFinite(context.starRadius)
      ? Math.max(0, context.starRadius)
      : 0;
    if (starRadius > 0) {
      const hitStar = applyThermalShieldSphere(0, 0, 0, starRadius * 1.18, starRadius * 1.42, safeDt);
      if (hitStar) shieldTriggered = true;
    }

    // 4. 遍历天体：防穿模护盾 + 最近天体高度 + 大气捕获 & 连续降落触发
    hasNearestBody = false;
    hasApproachCandidate = false;
    let bestNearestDist = Infinity;
    let bestCandidateDist = Infinity;
    let shouldTriggerLanding = false;

    if (bodies) {
      for (let i = 0; i < bodies.length; i += 1) {
        const body = bodies[i];
        if (!body || !body.position) continue;
        const bx = body.position.x;
        const by = body.position.y;
        const bz = body.position.z;
        const bRadius = typeof body.radius === 'number' && Number.isFinite(body.radius) ? Math.max(.00001, body.radius) : 1.0;
        if (!Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)) continue;

        const isLandable = Boolean(body.landable);
        // 气态巨星/不可着陆天体设厚外推热盾；可着陆行星仅在极近地表面 (<1.06R) 设防穿模底线，避免干扰 0.48R 大气再入速度
        const safeR = isLandable ? bRadius * 1.02 : bRadius * 1.22;
        const bufR = isLandable ? bRadius * 1.06 : bRadius * 1.44;
        const preShieldSpeed = velocity.length();
        const hitBody = applyThermalShieldSphere(bx, by, bz, safeR, bufR, safeDt);
        if (hitBody && !isLandable) shieldTriggered = true;

        const dx = position.x - bx;
        const dy = position.y - by;
        const dz = position.z - bz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const distToSurface = dist - bRadius;
        const altitudeRatio = distToSurface / bRadius;

        if (distToSurface < bestNearestDist) {
          bestNearestDist = distToSurface;
          hasNearestBody = true;
          nearestBodyBuf.id = String(body.id ?? '');
          nearestBodyBuf.name = String(body.name ?? body.id ?? '');
          nearestBodyBuf.distToSurface = distToSurface;
          nearestBodyBuf.altitudeRatio = altitudeRatio;
          nearestBodyBuf.radius = bRadius;
          nearestBodyBuf.landable = isLandable;
        }

        if (isLandable && distToSurface < bRadius * 2.6 && distToSurface < bestCandidateDist) {
          bestCandidateDist = distToSurface;
          hasApproachCandidate = true;
          approachCandidateBuf.id = String(body.id ?? '');
          approachCandidateBuf.name = String(body.name ?? body.id ?? '');
          approachCandidateBuf.altitudeRatio = altitudeRatio;
          approachCandidateBuf.distToSurface = distToSurface;
          landingPayloadBuf.entrySpeed = Math.max(preShieldSpeed, velocity.length());
        }
      }
    }

    speed = velocity.length();

    // 更新大气进近进度与状态提示
    if (hasApproachCandidate) {
      const ratio = approachCandidateBuf.altitudeRatio;
      entryProgress = clamp((2.6 - ratio) / (2.6 - 0.48), 0, 1);
      // A post-warp skim can touch the thermal shield for several seconds.
      // Keep the helm until the pilot explicitly requests entry with L.
      if ((!arrivalFlight && ratio < .48) || entryRequested) {
        shouldTriggerLanding = true;
        entryProgress = 1.0;
        altitudeHint = `大气再入 · ${approachCandidateBuf.name}`;
      } else if (ratio < 1.2) {
        altitudeHint = `近轨捕获 · ${approachCandidateBuf.name}`;
      } else {
        altitudeHint = `引力进近 · ${approachCandidateBuf.name}`;
      }
    } else {
      entryProgress = 0;
      entryRequested = false;
      if (shieldTriggered) {
        altitudeHint = '热盾滑移规避中';
      } else if (hasNearestBody && nearestBodyBuf.altitudeRatio < 3.0) {
        altitudeHint = `飞掠 · ${nearestBodyBuf.name}`;
      } else if (boost > 0.35) {
        altitudeHint = '曲速加力巡航';
      } else {
        altitudeHint = '深空自由巡航';
      }
    }

    // 5. 平滑追尾相机步进（确保独立调用 computeCameraPose 时也与当前状态同步）
    const speedRatio = clamp(speed / Math.max(boostSpeed, 1e-4), 0, 1);
    const targetFov = arrivalFlight
      ? 51 + 9*clamp(speed/Math.max(cruiseSpeed,1e-4),0,1) + 8*boost
      : 52 + (68 - 52) * speedRatio;
    const centreDistance = Math.min(starRadius > 0 ? position.length() : Infinity,
      hasNearestBody ? nearestBodyBuf.distToSurface + nearestBodyBuf.radius : Infinity);
    const oldScale = chaseScale;
    if (arrivalFlight) {
      const targetScale = chartRigScale(Math.min(centreDistance, position.length()));
      rigScale += (Math.max(.012,targetScale)-rigScale)*(1-Math.exp(-safeDt*2.5));
      cameraBank *= Math.exp(-safeDt*3.8);
      chaseScale = rigScale;
    } else {
      chaseScale = (currentScaleId === 7 || currentScaleId === 8) ? chartRigScale(centreDistance) : 1;
    }
    // Dampen the orientation and thrust response in the moving frame.
    // Lagging the absolute position by even one frame dwarfs a small moon.
    const ratio = chaseScale / oldScale;
    camCurrentPos.sub(_priorPosition).multiplyScalar(ratio).add(position);
    camCurrentLook.sub(_priorPosition).multiplyScalar(ratio).add(position);
    const dynDist = chaseDistance * chaseScale * (1.0 + boost * 0.22 + speedRatio * 0.10);
    const dynHeight = chaseHeight * chaseScale * (1.0 + boost * 0.10);

    _camGoalPos
      .copy(position)
      .addScaledVector(_forward, -dynDist)
      .addScaledVector(_up, dynHeight);
    _camGoalLook
      .copy(position)
      .addScaledVector(_forward, lookAheadDist * chaseScale * (1.0 + speedRatio * 0.35));

    if (!cameraInitialized) {
      camCurrentPos.copy(_camGoalPos);
      camCurrentLook.copy(_camGoalLook);
      camCurrentFov = targetFov;
      cameraInitialized = true;
    } else {
      const posBlend = 1 - Math.exp(-11.0 * safeDt);
      const lookBlend = 1 - Math.exp(-14.0 * safeDt);
      const fovBlend = 1 - Math.exp(-7.5 * safeDt);
      camCurrentPos.lerp(_camGoalPos, posBlend);
      camCurrentLook.lerp(_camGoalLook, lookBlend);
      camCurrentFov += (targetFov - camCurrentFov) * fovBlend;
    }

    if (shouldTriggerLanding) {
      entryRequested = false;
      landingPayloadBuf.id = approachCandidateBuf.id;
      landingPayloadBuf.name = approachCandidateBuf.name;
      if (landingPayloadBuf.entrySpeed <= 0) {
        landingPayloadBuf.entrySpeed = speed;
      }
      return landingEventBuf;
    }
    return null;
  }

  /**
   * 写入弹性追尾相机位置、前瞻落点与速度联动 FOV（52° -> 68°），0 每帧 GC
   */
  function computeCameraPose(outPos, outLookAt, outFov) {
    const posTarget = outPos && typeof outPos.copy === 'function' ? outPos : _defaultCamPosOut;
    const lookTarget = outLookAt && typeof outLookAt.copy === 'function' ? outLookAt : _defaultCamLookOut;

    if (!cameraInitialized) {
      _forward.set(0, 0, -1).applyQuaternion(quaternion).normalize();
      _up.set(0, 1, 0).applyQuaternion(quaternion).normalize();
      camCurrentPos
        .copy(position)
        .addScaledVector(_forward, -chaseDistance)
        .addScaledVector(_up, chaseHeight);
      camCurrentLook.copy(position).addScaledVector(_forward, lookAheadDist);
    }

    posTarget.copy(camCurrentPos);
    lookTarget.copy(camCurrentLook);
    const fov = clamp(camCurrentFov, arrivalFlight ? 34 : 52, 68);
    if (outFov && typeof outFov === 'object') {
      outFov.value = fov;
    }
    return fov;
  }

  return {
    state,
    activate,
    deactivate,
    setKey,
    followAnchor,
    addLookDelta,
    clearInputs,
    requestEntry,
    update,
    computeCameraPose,
  };
}
