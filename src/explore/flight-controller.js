/**
 * ATLAS DRIFT 全星系尺度自适应 6-DoF 飞船控制核心模块（零 DOM 依赖，支持 Node 单元测试）。
 *
 * 核心特性：
 * 1. 智能尺度自适应巡航速度（Scale-Adaptive Cruise）：
 *    - 距最近天体表面或母港内壁 0–30 单位（近景靠泊/穿塔）：倍率 0.25x..1.0x，丝滑微操不冲头；
 *    - 30–220 单位（环内空腔/行星近轨）：平滑拉升至 1.0x..4.5x；
 *    - 220–1600+ 单位（星际开阔深空）：自动升至 4.5x..16.5x 亚光速巡航，告别跨星系龟速。
 * 2. 平滑六自由度惯性阻尼（6-DoF Smooth Dampening）与自然协调滚转（Coordinated Bank）：
 *    - W/S 前进倒车、A/D 侧移、Space/Z 垂直升降、方向键/鼠标拖拽俯仰偏航、R/Y 滚转压坡；
 *    - 偏航转向自动叠加自然协调滚转 Bank，松键后按物理阻尼优雅刹停与回正，[K] 紧急惯性制动。
 * 3. 星系级目标锁定与自动对齐飞近（Autopilot / Approach Assist）：
 *    - 一键对齐任意全星系奇观航向并按剩余距离动态调度速度平滑飞近，任何手动输入无缝接管。
 * 4. 与外部巡航视角（cruise）和内部全景控制视角（bridge）100% 共享同一套运动学状态。
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * 将角度归一到 [-PI, PI]
 * @param {number} a
 * @returns {number}
 */
export function wrapAngle(a) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

/**
 * 根据距最近天体/母港内壁的净空距离，计算目标尺度自适应倍率与巡航区间。
 * @param {number} clearance 距最近障碍/天体表面/内壁的有效距离（世界单位，1 unit = 10 km）
 * @returns {{ scale: number, regime: 'precision' | 'orbital' | 'interplanetary' }}
 */
export function computeAdaptiveSpeedScale(clearance) {
  if (!Number.isFinite(clearance) || clearance < 0) {
    return { scale: 1.0, regime: 'orbital' };
  }
  // 0..30 单位：近景靠泊/穿塔微操区（0.28x .. 1.0x）
  if (clearance <= 30) {
    const t = smoothstep(0, 30, clearance);
    return { scale: lerp(0.28, 1.0, t), regime: 'precision' };
  }
  // 30..240 单位：环内空腔/行星近轨游弋区（1.0x .. 4.5x）
  if (clearance <= 240) {
    const t = smoothstep(30, 240, clearance);
    return { scale: lerp(1.0, 4.5, t), regime: 'orbital' };
  }
  // 240..1800+ 单位：星际开阔深空亚光速巡航区（4.5x .. 16.5x）
  const t = smoothstep(240, 1800, clearance);
  return { scale: lerp(4.5, 16.5, t), regime: 'interplanetary' };
}

/**
 * 由 YXZ 欧拉角（pitch, yaw, roll）构造正交局部基向量（right, up, forward）。
 * 与 Three.js `Euler(pitch, yaw, roll, 'YXZ')` 和飞船前向 `(0, 0, -1)` 100% 数学等价。
 * @param {number} pitch
 * @param {number} yaw
 * @param {number} roll
 */
export function basisFromYXZ(pitch, yaw, roll) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  // R = Ry(yaw) * Rx(pitch) * Rz(roll)
  const right = {
    x: cy * cr + sy * sp * sr,
    y: cp * sr,
    z: -sy * cr + cy * sp * sr,
  };
  const up = {
    x: -cy * sr + sy * sp * cr,
    y: cp * cr,
    z: sy * sr + cy * sp * cr,
  };
  // forward = R * (0, 0, -1)
  const forward = {
    x: -sy * cp,
    y: sp,
    z: -cy * cp,
  };
  return { right, up, forward };
}

export class FlightController {
  /**
   * @param {object} [options]
   * @param {number[]} [options.baseImpulseSpeeds] 基础冲量档位速度（世界单位/秒）
   * @param {number} [options.fixedDt] 固定物理步长（秒），默认 1/120
   * @param {number} [options.maxBankRad] 转向自然协调滚转最大倾角（弧度）
   */
  constructor({
    baseImpulseSpeeds = [0, 8, 18, 34],
    fixedDt = 1 / 120,
    maxBankRad = 0.34,
  } = {}) {
    this.baseImpulseSpeeds = [...baseImpulseSpeeds];
    this.fixedDt = fixedDt;
    this.maxBankRad = maxBankRad;

    this.impulseLevel = 0;
    this.adaptiveScale = 1.0;
    this.targetAdaptiveScale = 1.0;
    this.cruiseRegime = 'orbital';
    this.nearestClearance = 120;
    this.nearestReferenceName = null;

    // 6-DoF 角速率与协调滚转状态
    this.yawRate = 0;
    this.pitchRate = 0;
    this.rollRate = 0;
    this.coordBank = 0;
    this.steerBankImpulse = 0;

    // 固定步长插值残差
    this.remainder = 0;

    // 自动对齐飞近（Autopilot / Approach Assist）状态
    this.autopilot = {
      active: false,
      targetId: null,
      targetName: null,
      targetPos: { x: 0, y: 0, z: 0 },
      standOff: 45,
      arrived: false,
      distance: 0,
    };
  }

  /**
   * 同步设置冲量档位（0..3）。
   * @param {number} level
   */
  setImpulseLevel(level) {
    this.impulseLevel = clamp(Math.round(level || 0), 0, this.baseImpulseSpeeds.length - 1);
    return this.impulseLevel;
  }

  /**
   * 清除角速率（窗口失焦、过场切换或停泊时调用）。
   */
  clearSteeringRates() {
    this.yawRate = 0;
    this.pitchRate = 0;
    this.rollRate = 0;
    this.steerBankImpulse = 0;
  }

  /**
   * 鼠标拖拽微操转向时注入协调滚转提示，使外部/内部视角手感一致。
   * @param {number} dx 水平像素增量
   * @param {number} dy 垂直像素增量
   * @param {{ yaw: number, pitch: number }} attitude 当前姿态引用
   * @param {number} [sensitivity=0.004]
   */
  applyPointerSteer(dx, dy, attitude, sensitivity = 0.004) {
    this.disengageApproach();
    attitude.yaw -= dx * sensitivity;
    attitude.pitch = clamp(attitude.pitch - dy * sensitivity, -1.52, 1.52);
    this.steerBankImpulse = clamp(this.steerBankImpulse + dx * 0.0045, -this.maxBankRad, this.maxBankRad);
  }

  /**
   * 启动星系级目标自动对齐与平滑巡航飞近（Autopilot / Approach Assist）。
   * @param {object} target
   * @param {string} target.id
   * @param {string} target.name
   * @param {{ x: number, y: number, z: number }} target.position
   * @param {number} [target.radius=16]
   * @param {number} [target.standOff]
   */
  engageApproach(target) {
    if (!target || !target.position) return false;
    const radius = Math.max(2, target.radius ?? 16);
    const standOff = Math.max(radius + 5, target.standOff ?? (radius * 1.55 + 10));
    this.autopilot = {
      active: true,
      targetId: target.id ?? 'target',
      targetName: target.name ?? '未知目标',
      targetPos: {
        x: target.position.x,
        y: target.position.y,
        z: target.position.z,
      },
      standOff,
      arrived: false,
      distance: 0,
    };
    return true;
  }

  /**
   * 解除自动驾驶，无缝交还玩家手动控制。
   */
  disengageApproach() {
    if (!this.autopilot.active) return false;
    this.autopilot.active = false;
    this.autopilot.arrived = false;
    return true;
  }

  /**
   * 更新自动驾驶目标动态位置（例如正在开普勒公转的行星）。
   * @param {{ x: number, y: number, z: number }} pos
   */
  updateApproachTargetPosition(pos) {
    if (!this.autopilot.active || !pos) return;
    this.autopilot.targetPos.x = pos.x;
    this.autopilot.targetPos.y = pos.y;
    this.autopilot.targetPos.z = pos.z;
  }

  /**
   * 结合当前环境（附近天体列表 + 母港内壁距离）计算有效净空距离。
   * @param {{ x: number, y: number, z: number }} shipPos
   * @param {object} [env]
   * @param {Array<{ name?: string, x: number, y: number, z: number, radius?: number }>} [env.bodies]
   * @param {number | null} [env.homeportWallDist] 若飞船位于或靠近母港巨环，传入距内壁/结构的有效距离
   * @param {string | null} [env.homeportLabel]
   */
  sampleEnvironmentClearance(shipPos, env = {}) {
    let minClearance = Infinity;
    let nearestName = null;

    if (typeof env.homeportWallDist === 'number' && Number.isFinite(env.homeportWallDist)) {
      const d = Math.max(0, env.homeportWallDist);
      if (d < minClearance) {
        minClearance = d;
        nearestName = env.homeportLabel || '28,000 km 巨环内壁';
      }
    }

    if (Array.isArray(env.bodies)) {
      for (let i = 0; i < env.bodies.length; i += 1) {
        const b = env.bodies[i];
        const dx = shipPos.x - b.x;
        const dy = shipPos.y - b.y;
        const dz = shipPos.z - b.z;
        const dist = Math.hypot(dx, dy, dz) - (b.radius ?? 0);
        const clearance = Math.max(0, dist);
        if (clearance < minClearance) {
          minClearance = clearance;
          nearestName = b.name || null;
        }
      }
    }

    if (!Number.isFinite(minClearance)) {
      minClearance = 600;
    }

    this.nearestClearance = minClearance;
    this.nearestReferenceName = nearestName;
    const { scale, regime } = computeAdaptiveSpeedScale(minClearance);
    this.targetAdaptiveScale = scale;
    this.cruiseRegime = regime;
    return { clearance: minClearance, scale, regime, nearestName };
  }

  /**
   * 固定步长推进 6-DoF 飞船运动学（位置、速度、欧拉姿态与协调滚转）。
   *
   * @param {number} elapsed 帧间隔（秒）
   * @param {object} state 飞船可变状态对象
   * @param {{ x: number, y: number, z: number }} state.position
   * @param {{ x: number, y: number, z: number }} state.velocity
   * @param {number} state.yaw
   * @param {number} state.pitch
   * @param {number} state.roll 手动滚转分量（或总滚转角）
   * @param {object} [axes] 归一化输入轴
   * @param {number} [axes.yaw=0]
   * @param {number} [axes.pitch=0]
   * @param {number} [axes.roll=0]
   * @param {number} [axes.forward=0]
   * @param {number} [axes.right=0]
   * @param {number} [axes.up=0]
   * @param {boolean} [axes.braking=false]
   * @param {boolean} [axes.fine=false]
   * @param {boolean} [axes.shuttleMode=false]
   * @param {object} [env] 环境净空采样信息
   * @returns {{
   *   speed: number,
   *   maxSpeed: number,
   *   adaptiveScale: number,
   *   cruiseRegime: 'precision' | 'orbital' | 'interplanetary',
   *   visualRoll: number,
   *   forward: { x: number, y: number, z: number },
   *   autopilotArrived: boolean,
   *   prevPosition: { x: number, y: number, z: number },
   *   alpha: number,
   * }}
   */
  step(elapsed, state, axes = {}, env = {}) {
    const dt = this.fixedDt;
    const clampedElapsed = Math.min(0.2, Math.max(0, elapsed || 0));
    const prevPos = { x: state.position.x, y: state.position.y, z: state.position.z };

    const yawIn = axes.yaw ?? 0;
    const pitchIn = axes.pitch ?? 0;
    const rollIn = axes.roll ?? 0;
    const fwdIn = axes.forward ?? 0;
    const rightIn = axes.right ?? 0;
    const upIn = axes.up ?? 0;
    const braking = Boolean(axes.braking);
    const fine = Boolean(axes.fine);
    const shuttleMode = Boolean(axes.shuttleMode);

    const hasManualInput = Boolean(yawIn || pitchIn || rollIn || fwdIn || rightIn || upIn || braking);
    if (hasManualInput && this.autopilot.active) {
      this.disengageApproach();
    }
    if (braking && this.impulseLevel > 0) {
      this.impulseLevel = 0;
    }

    // 采样环境净空并平滑更新尺度自适应倍率
    this.sampleEnvironmentClearance(state.position, env);

    let autopilotArrived = false;
    this.remainder += clampedElapsed;
    let steps = 0;

    while (this.remainder + 1e-10 >= dt && steps < 32) {
      prevPos.x = state.position.x;
      prevPos.y = state.position.y;
      prevPos.z = state.position.z;

      // 平滑过渡自适应倍率，避免穿越天体边缘速度阶跃
      const scaleRate = fine || shuttleMode ? 12.0 : 3.6;
      // A luminous veil or ring's bounding sphere can enclose the whole
      // flyby. Preserve the fine controls and the port wall slowdown.
      const skim = env.passage && !fine && !shuttleMode && !(env.homeportWallDist < 20 && env.homeportWallDist != null);
      const travelScale = skim ? Math.max(1.04,this.targetAdaptiveScale) : this.targetAdaptiveScale;
      const effTargetScale = shuttleMode ? Math.min(0.7, travelScale) : (fine ? Math.min(0.45, travelScale) : travelScale);
      this.adaptiveScale = lerp(this.adaptiveScale, effTargetScale, 1 - Math.exp(-dt * scaleRate));

      const baseCruise = this.baseImpulseSpeeds[this.impulseLevel] ?? 0;
      const baseMax = Math.max(14, baseCruise);
      const maxSpeed = shuttleMode
        ? (fine ? 2.2 : 16.0)
        : (fine ? 4.5 : baseMax * this.adaptiveScale);

      let cmdLocalX = 0;
      let cmdLocalY = 0;
      let cmdLocalZ = 0;

      if (this.autopilot.active) {
        // 自动驾驶：平滑航向对齐 + 距离自适应巡航速度
        const toX = this.autopilot.targetPos.x - state.position.x;
        const toY = this.autopilot.targetPos.y - state.position.y;
        const toZ = this.autopilot.targetPos.z - state.position.z;
        const dist = Math.hypot(toX, toY, toZ);
        this.autopilot.distance = dist;
        const remain = Math.max(0, dist - this.autopilot.standOff);

        if (dist > 1e-4) {
          const desiredYaw = Math.atan2(-toX, -toZ);
          const horiz = Math.hypot(toX, toZ);
          const desiredPitch = clamp(Math.atan2(toY, Math.max(1e-4, horiz)), -1.42, 1.42);
          const yawErr = wrapAngle(desiredYaw - state.yaw);
          const pitchErr = desiredPitch - state.pitch;

          const turnRate = 1 - Math.exp(-dt * 4.2);
          const nextYawStep = clamp(yawErr * 3.4, -2.2, 2.2);
          const nextPitchStep = clamp(pitchErr * 3.0, -1.7, 1.7);
          this.yawRate = lerp(this.yawRate, nextYawStep, turnRate);
          this.pitchRate = lerp(this.pitchRate, nextPitchStep, turnRate);
          state.yaw += this.yawRate * dt;
          state.pitch = clamp(state.pitch + this.pitchRate * dt, -1.52, 1.52);

          // 自动驾驶期间轻柔回正手动滚转，并附加自然协调滚转
          state.roll = lerp(state.roll, 0, 1 - Math.exp(-dt * 4.5));
          const targetBank = clamp(-this.yawRate * 0.16, -this.maxBankRad, this.maxBankRad);
          this.coordBank = lerp(this.coordBank, targetBank, 1 - Math.exp(-dt * 6.0));

          const alignCos = Math.max(0.12, Math.cos(Math.min(Math.PI, Math.abs(yawErr))));
          const approachSpeedCap = clamp(remain * 0.95, 0, Math.max(36, 34 * this.adaptiveScale));
          const desiredFwd = approachSpeedCap * alignCos;
          cmdLocalZ = -desiredFwd;

          if (remain <= 2.2 && Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z) < 6.0) {
            this.autopilot.active = false;
            this.autopilot.arrived = true;
            autopilotArrived = true;
            this.impulseLevel = 0;
            cmdLocalZ = 0;
          }
        }
      } else {
        // 手动 6-DoF 丝滑角速率阻尼
        const angularScale = fine ? 0.36 : 1.0;
        const diagScale = (yawIn && pitchIn) ? Math.SQRT1_2 : 1.0;
        const accelResp = 1 - Math.exp(-dt * 12.0);
        const dampResp = 1 - Math.exp(-dt * 15.0);

        const targetYawRate = yawIn * 1.85 * angularScale * diagScale;
        const targetPitchRate = pitchIn * 1.50 * angularScale * diagScale;
        const targetRollRate = rollIn * 1.55 * angularScale;

        this.yawRate = lerp(this.yawRate, targetYawRate, yawIn ? accelResp : dampResp);
        this.pitchRate = lerp(this.pitchRate, targetPitchRate, pitchIn ? accelResp : dampResp);
        this.rollRate = lerp(this.rollRate, targetRollRate, rollIn ? accelResp : dampResp);

        if (!yawIn && Math.abs(this.yawRate) < 1e-4) this.yawRate = 0;
        if (!pitchIn && Math.abs(this.pitchRate) < 1e-4) this.pitchRate = 0;
        if (!rollIn && Math.abs(this.rollRate) < 1e-4) this.rollRate = 0;

        state.yaw += this.yawRate * dt;
        state.pitch = clamp(state.pitch + this.pitchRate * dt, -1.52, 1.52);
        state.roll += this.rollRate * dt;
        if (braking && !rollIn) {
          state.roll = lerp(state.roll, 0, 1 - Math.exp(-dt * 5.0));
        }

        // 自然协调滚转（转向自动压坡，低速微操减弱，松键平滑回正）
        this.steerBankImpulse = lerp(this.steerBankImpulse, 0, 1 - Math.exp(-dt * 6.5));
        const curSpd = Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);
        const bankWeight = fine ? 0.22 : clamp(0.35 + (curSpd / Math.max(12, maxSpeed)) * 0.65, 0.35, 1.0);
        const desiredCoordBank = rollIn
          ? 0
          : clamp((-this.yawRate * 0.19 - this.steerBankImpulse) * bankWeight, -this.maxBankRad, this.maxBankRad);
        this.coordBank = lerp(this.coordBank, desiredCoordBank, 1 - Math.exp(-dt * 6.8));

        // 6-DoF 线速度命令（按尺度自适应缩放）
        // 悬停微调、倒车和登陆艇沿用原来的速度曲线。深空侧推跟随前进上限。
        const maneuverLimit = Math.min(maxSpeed, Math.max(9, 9.5 * Math.sqrt(this.adaptiveScale)));
        const lateralLimit = fine || shuttleMode ? maneuverLimit : Math.max(maneuverLimit, maxSpeed * 0.83);
        const cruiseSpeed = baseCruise * this.adaptiveScale;
        // 协调滚转只用于视觉；平移始终按飞船实际手动姿态计算，避免压坡改变横移方向。
        const curBasis = basisFromYXZ(state.pitch, state.yaw, state.roll);
        const curFwdSpeed = state.velocity.x * curBasis.forward.x
          + state.velocity.y * curBasis.forward.y
          + state.velocity.z * curBasis.forward.z;
        let softBrake = false;
        let longitudinal = 0;
        if (fwdIn > 0) {
          longitudinal = Math.max(cruiseSpeed, maxSpeed);
        } else if (fwdIn < 0) {
          // 向前飞行中按 [S] 先平顺减速至悬停，不直接猛然倒飞；停稳后再按才柔和低速微调倒车
          if (curFwdSpeed > 0.6) {
            longitudinal = 0;
            softBrake = true;
          } else {
            longitudinal = -maneuverLimit * 0.45;
          }
        } else {
          longitudinal = cruiseSpeed;
        }

        // 左右与升降共用一个圆形限幅，斜向输入不会在两个轴上各自取满速度。
        const lateralSpeed = lateralLimit / Math.max(1, Math.hypot(rightIn, upIn));
        const thrust = braking ? 0 : softBrake ? 0.5 : 1;
        cmdLocalX = rightIn * lateralSpeed * thrust;
        cmdLocalY = upIn * lateralSpeed * thrust;
        cmdLocalZ = braking || softBrake ? 0 : -longitudinal;

        // 矢量限幅，防止斜向叠加超速
        const cmdLen = Math.hypot(cmdLocalX, cmdLocalY, cmdLocalZ);
        if (cmdLen > maxSpeed && cmdLen > 1e-6) {
          const s = maxSpeed / cmdLen;
          cmdLocalX *= s;
          cmdLocalY *= s;
          cmdLocalZ *= s;
        }
      }

      // 将局部命令速度变换至世界坐标系并执行指数惯性阻尼
      const basis = basisFromYXZ(state.pitch, state.yaw, state.roll);
      const worldCmdX = basis.right.x * cmdLocalX + basis.up.x * cmdLocalY - basis.forward.x * cmdLocalZ;
      const worldCmdY = basis.right.y * cmdLocalX + basis.up.y * cmdLocalY - basis.forward.y * cmdLocalZ;
      const worldCmdZ = basis.right.z * cmdLocalX + basis.up.z * cmdLocalY - basis.forward.z * cmdLocalZ;

      const isZeroCmd = Math.hypot(worldCmdX, worldCmdY, worldCmdZ) < 1e-4;
      const velDamp = braking ? 16.0 : ((fwdIn < 0 && isZeroCmd) ? 13.5 : (isZeroCmd ? (skim ? 1.05 : 6.5) : 7.8));
      const velBlend = 1 - Math.exp(-dt * velDamp);

      state.velocity.x = lerp(state.velocity.x, worldCmdX, velBlend);
      state.velocity.y = lerp(state.velocity.y, worldCmdY, velBlend);
      state.velocity.z = lerp(state.velocity.z, worldCmdZ, velBlend);

      if (isZeroCmd && (state.velocity.x ** 2 + state.velocity.y ** 2 + state.velocity.z ** 2) < 0.0025) {
        state.velocity.x = 0;
        state.velocity.y = 0;
        state.velocity.z = 0;
      }

      state.position.x += state.velocity.x * dt;
      state.position.y += state.velocity.y * dt;
      state.position.z += state.velocity.z * dt;

      this.remainder = Math.max(0, this.remainder - dt);
      steps += 1;
    }

    const visualRoll = state.roll + this.coordBank;
    const finalBasis = basisFromYXZ(state.pitch, state.yaw, visualRoll);
    const speed = Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);
    const maxSpeedNow = Math.max(14, this.baseImpulseSpeeds[this.impulseLevel] ?? 0) * this.adaptiveScale;

    return {
      speed,
      maxSpeed: maxSpeedNow,
      adaptiveScale: Number(this.adaptiveScale.toFixed(3)),
      cruiseRegime: this.cruiseRegime,
      nearestClearance: Number(this.nearestClearance.toFixed(1)),
      nearestReferenceName: this.nearestReferenceName,
      visualRoll,
      forward: finalBasis.forward,
      autopilotArrived,
      prevPosition: prevPos,
      alpha: 1 - this.remainder / dt,
    };
  }

  /**
   * 导出紧凑飞控遥测摘要，供 HUD 与验收探针读取。
   */
  getTelemetry() {
    return {
      impulseLevel: this.impulseLevel,
      adaptiveScale: Number(this.adaptiveScale.toFixed(2)),
      cruiseRegime: this.cruiseRegime,
      nearestClearance: Number(this.nearestClearance.toFixed(1)),
      nearestReferenceName: this.nearestReferenceName,
      coordBankDeg: Number(((this.coordBank * 180) / Math.PI).toFixed(1)),
      autopilotActive: this.autopilot.active,
      autopilotTargetId: this.autopilot.active ? this.autopilot.targetId : null,
      autopilotTargetName: this.autopilot.active ? this.autopilot.targetName : null,
      autopilotDistance: this.autopilot.active ? Number(this.autopilot.distance.toFixed(1)) : null,
    };
  }
}

export function createFlightController(options = {}) {
  return new FlightController(options);
}
