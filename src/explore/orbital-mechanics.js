/**
 * 开放宇宙 5+ 态轨道力学引擎（纯数学无外部强依赖，兼容 Node 单测与 Three.js 运行时）
 * 状态流转：
 *   FREE <-> LAUNCH_ASCENT -> PARKING_ORBIT -> ESCAPE_BURN -> TRANSFER_CRUISE
 *                                                              ├── GRAVITY_SLINGSHOT -> TRANSFER_CRUISE
 *                                                              └── METRIC_SURF       -> TRANSFER_CRUISE
 *                                                              └── (SOI 捕获)        -> PARKING_ORBIT
 */

export const ORBITAL_STATES = {
  FREE: 'FREE',
  LAUNCH_ASCENT: 'LAUNCH_ASCENT',
  PARKING_ORBIT: 'PARKING_ORBIT',
  ESCAPE_BURN: 'ESCAPE_BURN',
  TRANSFER_CRUISE: 'TRANSFER_CRUISE',
  GRAVITY_SLINGSHOT: 'GRAVITY_SLINGSHOT',
  METRIC_SURF: 'METRIC_SURF',
};

export const STATE_LABELS = {
  [ORBITAL_STATES.FREE]: '自由巡航',
  [ORBITAL_STATES.LAUNCH_ASCENT]: '离星入轨',
  [ORBITAL_STATES.PARKING_ORBIT]: '环绕停泊',
  [ORBITAL_STATES.ESCAPE_BURN]: '点火脱轨',
  [ORBITAL_STATES.TRANSFER_CRUISE]: '转移巡航',
  [ORBITAL_STATES.GRAVITY_SLINGSHOT]: '引力弹弓',
  [ORBITAL_STATES.METRIC_SURF]: '曲率滑降',
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const finiteOr = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

const v3 = (x = 0, y = 0, z = 0) => ({ x: finiteOr(x), y: finiteOr(y), z: finiteOr(z) });
const vAdd = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const vSub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const vScale = (a, s) => v3(a.x * s, a.y * s, a.z * s);
const vDot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const vCross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const vLen = (a) => Math.hypot(a.x, a.y, a.z);
const vNorm = (a, fallback = v3(0, 0, 1)) => {
  const l = vLen(a);
  return l > 1e-6 ? v3(a.x / l, a.y / l, a.z / l) : { ...fallback };
};
const vLerp = (a, b, t) => v3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));

function writeVec(target, src) {
  if (!target) return;
  if (typeof target.set === 'function') {
    target.set(finiteOr(src.x), finiteOr(src.y), finiteOr(src.z));
  } else {
    target.x = finiteOr(src.x);
    target.y = finiteOr(src.y);
    target.z = finiteOr(src.z);
  }
}

function readVec(src, fallback = v3()) {
  if (!src) return { ...fallback };
  return v3(src.x, src.y, src.z);
}

function evalCubicBezier(p0, p1, p2, p3, t) {
  const u = clamp(t, 0, 1);
  const iu = 1 - u;
  const b0 = iu * iu * iu;
  const b1 = 3 * iu * iu * u;
  const b2 = 3 * iu * u * u;
  const b3 = u * u * u;
  return v3(
    b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
    b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
    b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z,
  );
}

function evalCubicBezierTangent(p0, p1, p2, p3, t) {
  const u = clamp(t, 0, 1);
  const iu = 1 - u;
  const t0 = vScale(vSub(p1, p0), 3 * iu * iu);
  const t1 = vScale(vSub(p2, p1), 6 * iu * u);
  const t2 = vScale(vSub(p3, p2), 3 * u * u);
  return vNorm(vAdd(vAdd(t0, t1), t2), v3(0, 0, -1));
}

function estimateMass(b) {
  if (Number.isFinite(b.mass) && b.mass > 0) return b.mass;
  const r = Math.max(2, finiteOr(b.radius, 12));
  if (b.isBlackHole) return Math.pow(r, 1.8) * 18.0;
  if (b.isStarAnchor || b.isPulsar) return Math.pow(r, 1.7) * 12.0;
  if (b.planetType === 'gas' || b.planetType === 'iceGiant') return Math.pow(r, 1.55) * 4.5;
  if (['terrestrial', 'ocean', 'biosphere', 'city'].includes(b.planetType)) return Math.pow(r, 1.45) * 2.8;
  return Math.pow(r, 1.4) * 1.8;
}

export class OrbitalMechanicsController {
  constructor() {
    this.bodies = [];
    this.state = ORBITAL_STATES.FREE;
    this.hostBody = null;
    this.targetBody = null;
    this.slingshotBody = null;
    this.metricBody = null;

    this.altitudeRatio = 1.13;
    this.targetAltitudeRatio = 1.13;
    this.orbitAngle = 0;
    this.orbitNormal = v3(0, 1, 0);
    this.orbitU = v3(1, 0, 0);
    this.orbitV = v3(0, 0, 1);
    this.eccentricity = 0;
    this.speed = 0;

    this.launchTimer = 0;
    this.launchDur = 2.0;
    this.launchStartPos = v3();

    this.burnProgress = 0;
    this.burnDuration = 3.0;
    this.burnStartPos = v3();
    this.burnStartDir = v3(0, 0, -1);

    this.transferProgress = 0;
    this.transferDuration = 11.0;
    this.transferCtrl = null; // { p0, p1, p2, p3 }
    this.transferPoints = [];
    this.burnArcPoints = [];
    this.targetOrbitPoints = [];
    this.periapsisPoint = null;

    this.slingshotActiveTimer = 0;
    this.slingshotDur = 2.2;
    this.slingshotPhase = 0;
    this.slingshotUsed = false;

    this.metricTimer = 0;
    this.metricDur = 2.4;
    this.metricUsed = false;
    this.timeDilation = 1.0;
    this.dopplerShift = 0.0;

    this.overviewFactor = 0;
    this._pendingArrived = null;
  }

  setBodies(bodies = []) {
    this.bodies = (Array.isArray(bodies) ? bodies : [])
      .filter((b) => b && b.id)
      .map((b) => {
        const radius = Math.max(2.0, finiteOr(b.radius, 12.0));
        const mass = estimateMass({ ...b, radius });
        const mu = Math.max(60.0, mass * 0.95);
        return {
          id: String(b.id),
          name: b.name || String(b.id),
          pos: readVec(b.pos),
          radius,
          mass,
          mu,
          soiRadius: Math.max(radius * 2.8, Math.min(320, radius * 3.6)),
          isStarAnchor: Boolean(b.isStarAnchor),
          isBlackHole: Boolean(b.isBlackHole),
          isPulsar: Boolean(b.isPulsar),
          planetType: b.planetType || null,
          ring: Boolean(b.ring),
        };
      });
    // Reset active host/target references to fresh objects if present
    if (this.hostBody) this.hostBody = this.#findBody(this.hostBody.id);
    if (this.targetBody) this.targetBody = this.#findBody(this.targetBody.id);
    if (this.slingshotBody) this.slingshotBody = this.#findBody(this.slingshotBody.id);
    if (this.metricBody) this.metricBody = this.#findBody(this.metricBody.id);
    return this.bodies.length;
  }

  #findBody(id) {
    return this.bodies.find((b) => b.id === id) || null;
  }

  #buildOrbitBasis(host, shipPos, shipVel) {
    const radial = vNorm(vSub(shipPos, host.pos), v3(1, 0, 0));
    let normal = vCross(radial, shipVel);
    if (vLen(normal) < 1e-4) {
      normal = vCross(radial, v3(0, 1, 0));
      if (vLen(normal) < 1e-4) normal = v3(0, 1, 0);
    }
    this.orbitNormal = vNorm(normal, v3(0, 1, 0));
    this.orbitU = radial;
    this.orbitV = vNorm(vCross(this.orbitNormal, this.orbitU), v3(0, 0, 1));
    this.orbitAngle = 0;
  }

  #keplerSpeed(body, ratio) {
    const r = Math.max(body.radius * 1.05, body.radius * ratio);
    // Scaled visual-physical Kepler speed so large planets feel majestic
    return Math.sqrt(body.mu / r) * 0.65;
  }

  launchFromPlanet(bodyId, shipState) {
    const host = this.#findBody(bodyId) || this.bodies[0];
    if (!host) return null;
    this.hostBody = host;
    this.state = ORBITAL_STATES.LAUNCH_ASCENT;
    this.launchTimer = 0;
    this.eccentricity = 0.08;
    this.altitudeRatio = 1.06;
    this.targetAltitudeRatio = 1.13;
    const pos = readVec(shipState?.position, vAdd(host.pos, v3(host.radius * 1.06, 0, 0)));
    const vel = readVec(shipState?.velocity, v3(0, 0, -1));
    this.#buildOrbitBasis(host, pos, vel);
    const dist = vLen(vSub(pos, host.pos));
    if (dist > host.soiRadius * 1.8 || dist < host.radius * 0.9) {
      this.launchStartPos = vAdd(host.pos, vScale(this.orbitU, host.radius * 1.06));
    } else {
      this.launchStartPos = pos;
      this.altitudeRatio = clamp(dist / host.radius, 1.05, 1.8);
    }
    this.speed = Math.max(6, this.#keplerSpeed(host, this.targetAltitudeRatio) * 0.72);
    return this.getTelemetry(shipState);
  }

  enterParkingOrbit(bodyId, shipState, options = {}) {
    const host = this.#findBody(bodyId) || this.hostBody || this.bodies[0];
    if (!host) return null;
    this.hostBody = host;
    this.state = ORBITAL_STATES.PARKING_ORBIT;
    const ratio = clamp(options.altitudeRatio ?? 1.13, 1.08, 2.40);
    this.altitudeRatio = ratio;
    this.targetAltitudeRatio = ratio;
    this.eccentricity = 0.0;
    this.burnProgress = 0;
    this.slingshotUsed = false;
    this.metricUsed = false;
    this.timeDilation = 1.0;
    this.dopplerShift = 0.0;

    const pos = readVec(shipState?.position, vAdd(host.pos, v3(host.radius * ratio, 0, 0)));
    const vel = readVec(shipState?.velocity, v3(0, 0, -1));
    this.#buildOrbitBasis(host, pos, vel);

    const r = host.radius * ratio;
    const orbitPos = vAdd(host.pos, vScale(this.orbitU, r));
    const keplerSpd = Math.max(6.0, this.#keplerSpeed(host, ratio));
    this.speed = keplerSpd;
    const tangent = this.orbitV;

    if (shipState) {
      writeVec(shipState.position, orbitPos);
      writeVec(shipState.velocity, vScale(tangent, keplerSpd));
      shipState.yaw = Math.atan2(-tangent.x, -tangent.z);
      shipState.pitch = Math.asin(clamp(tangent.y, -0.85, 0.85));
      shipState.roll = -0.14;
    }
    return this.getTelemetry(shipState);
  }

  adjustOrbitAltitude(delta) {
    if (this.state !== ORBITAL_STATES.PARKING_ORBIT) return this.altitudeRatio;
    this.targetAltitudeRatio = clamp(this.targetAltitudeRatio + finiteOr(delta, 0), 1.08, 2.40);
    return this.targetAltitudeRatio;
  }

  #findGravityAssistAndMetricNodes(origin, dest, hostId, targetId) {
    const seg = vSub(dest, origin);
    const segLenSq = Math.max(1e-4, vDot(seg, seg));
    let bestSlingshot = null;
    let bestSlingshotScore = -Infinity;
    let bestMetric = null;
    let bestMetricMass = -Infinity;

    for (const b of this.bodies) {
      if (b.id === hostId || b.id === targetId) continue;
      const toB = vSub(b.pos, origin);
      const tProj = clamp(vDot(toB, seg) / segLenSq, 0.12, 0.88);
      const closest = vAdd(origin, vScale(seg, tProj));
      const perpDist = vLen(vSub(b.pos, closest));
      const score = b.mass / (1.0 + perpDist * 0.08);
      if (score > bestSlingshotScore) {
        bestSlingshotScore = score;
        bestSlingshot = b;
      }
      if (b.mass > bestMetricMass) {
        bestMetricMass = b.mass;
        bestMetric = b;
      }
    }
    if (!bestMetric) bestMetric = bestSlingshot || this.targetBody || this.hostBody;
    return { slingshotBody: bestSlingshot, metricBody: bestMetric };
  }

  planTransfer(targetBodyId, shipState) {
    const target = this.#findBody(targetBodyId);
    if (!target) return null;
    this.targetBody = target;

    const shipPos = readVec(shipState?.position, this.hostBody ? vAdd(this.hostBody.pos, v3(this.hostBody.radius * 1.2, 0, 0)) : v3());
    const startDir = vLen(readVec(shipState?.velocity)) > 0.5
      ? vNorm(readVec(shipState.velocity))
      : vNorm(vSub(target.pos, shipPos), v3(0, 0, -1));

    const toTarget = vSub(target.pos, shipPos);
    const dist = Math.max(10, vLen(toTarget));
    const dirToTarget = vNorm(toTarget, v3(0, 0, -1));
    const captureRadius = target.radius * 1.15;
    const captureOffset = vNorm(vCross(dirToTarget, v3(0, 1, 0)), v3(1, 0, 0));
    const capturePoint = vAdd(target.pos, vScale(captureOffset, captureRadius));

    const { slingshotBody, metricBody } = this.#findGravityAssistAndMetricNodes(
      shipPos,
      capturePoint,
      this.hostBody?.id,
      target.id,
    );
    this.slingshotBody = slingshotBody;
    this.metricBody = metricBody;

    // Build curved 3D transfer spline (passing near slingshot periapsis if available)
    let midBend = vLerp(shipPos, capturePoint, 0.5);
    this.periapsisPoint = null;
    if (slingshotBody) {
      const fromBody = vNorm(vSub(midBend, slingshotBody.pos), v3(0, 1, 0));
      const peDist = slingshotBody.radius * 1.38 + 8.0;
      const pe = vAdd(slingshotBody.pos, vScale(fromBody, peDist));
      this.periapsisPoint = pe;
      midBend = vLerp(midBend, pe, 0.55);
    } else {
      midBend = vAdd(midBend, vScale(captureOffset, dist * 0.14));
    }

    const p0 = shipPos;
    const p1 = vAdd(shipPos, vScale(startDir, dist * 0.28));
    const p2 = vLerp(midBend, capturePoint, 0.35);
    const p3 = capturePoint;
    this.transferCtrl = { p0, p1, p2, p3 };

    this.transferPoints = [];
    for (let i = 0; i <= 48; i += 1) {
      this.transferPoints.push(evalCubicBezier(p0, p1, p2, p3, i / 48));
    }
    this.burnArcPoints = [];
    for (let i = 0; i <= 16; i += 1) {
      this.burnArcPoints.push(evalCubicBezier(p0, p1, p2, p3, (i / 16) * 0.18));
    }
    this.targetOrbitPoints = this.#sampleRingPoints(target.pos, v3(0, 1, 0), captureRadius, 36);

    return {
      targetBody: target,
      transferCurvePoints: this.transferPoints,
      burnArcPoints: this.burnArcPoints,
      periapsisPoint: this.periapsisPoint,
      targetOrbitPoints: this.targetOrbitPoints,
      slingshotBody: this.slingshotBody,
      metricBody: this.metricBody,
      deltaVTotal: Math.round(dist * 0.42),
    };
  }

  startEscapeBurn(targetBodyId, shipState) {
    const plan = this.planTransfer(targetBodyId, shipState);
    if (!plan) return null;
    this.state = ORBITAL_STATES.ESCAPE_BURN;
    this.burnProgress = 0;
    this.transferProgress = 0;
    this.slingshotUsed = false;
    this.metricUsed = false;
    this.burnStartPos = readVec(shipState?.position, this.transferCtrl.p0);
    this.burnStartDir = vNorm(readVec(shipState?.velocity), v3(0, 0, -1));
    this.eccentricity = 0.05;
    return this.getTelemetry(shipState);
  }

  triggerGravitySlingshot() {
    if (![ORBITAL_STATES.TRANSFER_CRUISE, ORBITAL_STATES.ESCAPE_BURN, ORBITAL_STATES.METRIC_SURF].includes(this.state)) {
      return false;
    }
    const anchor = this.slingshotBody || this.metricBody || this.targetBody;
    if (!anchor) return false;
    this.slingshotBody = anchor;
    if (!this.periapsisPoint) {
      this.periapsisPoint = vAdd(anchor.pos, v3(anchor.radius * 1.38 + 8.0, 0, 0));
    }
    this.state = ORBITAL_STATES.GRAVITY_SLINGSHOT;
    this.slingshotActiveTimer = 0;
    this.slingshotUsed = true;
    this.speed = Math.max(45, this.speed * 3.1);
    return true;
  }

  triggerMetricSurf() {
    if (![ORBITAL_STATES.TRANSFER_CRUISE, ORBITAL_STATES.GRAVITY_SLINGSHOT, ORBITAL_STATES.ESCAPE_BURN].includes(this.state)) {
      return false;
    }
    const anchor = this.metricBody || this.slingshotBody || this.targetBody || this.hostBody;
    if (!anchor) return false;
    this.metricBody = anchor;
    this.state = ORBITAL_STATES.METRIC_SURF;
    this.metricTimer = 0;
    this.metricUsed = true;
    this.timeDilation = 0.48;
    this.dopplerShift = 0.65;
    this.speed = Math.max(52, this.speed * 2.8);
    return true;
  }

  disengage() {
    this.state = ORBITAL_STATES.FREE;
    this.burnProgress = 0;
    this.timeDilation = 1.0;
    this.dopplerShift = 0.0;
    this.overviewFactor = 0;
  }

  #sampleRingPoints(center, normal, radius, segs = 48) {
    const n = vNorm(normal, v3(0, 1, 0));
    const ref = Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
    const u = vNorm(vCross(ref, n));
    const v = vNorm(vCross(n, u));
    const pts = [];
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(vAdd(center, vAdd(vScale(u, Math.cos(a) * radius), vScale(v, Math.sin(a) * radius))));
    }
    return pts;
  }

  #computeOrbitCurvePoints() {
    if (!this.hostBody) return [];
    const r = this.hostBody.radius * this.altitudeRatio;
    const pts = [];
    const segs = 48;
    const e = this.state === ORBITAL_STATES.ESCAPE_BURN ? this.eccentricity : 0;
    for (let i = 0; i <= segs; i += 1) {
      const a = this.orbitAngle + (i / segs) * Math.PI * 2;
      const stretch = 1.0 + e * 0.85 * Math.pow(Math.sin(i / segs * Math.PI), 2);
      const radDir = vAdd(vScale(this.orbitU, Math.cos(a)), vScale(this.orbitV, Math.sin(a)));
      pts.push(vAdd(this.hostBody.pos, vScale(radDir, r * stretch)));
    }
    return pts;
  }

  step(dtRaw, shipState, _inputAxes = {}) {
    const dt = clamp(finiteOr(dtRaw, 0.016), 0.0, 0.1);
    const shipPos = readVec(shipState?.position);

    if (this.state === ORBITAL_STATES.LAUNCH_ASCENT && this.hostBody) {
      this.launchTimer += dt;
      const p = clamp(this.launchTimer / this.launchDur, 0, 1);
      const ease = smoothstep(p, 0, 1);
      this.altitudeRatio = lerp(1.06, this.targetAltitudeRatio, ease);
      this.orbitAngle += dt * 0.42;
      const r = this.hostBody.radius * this.altitudeRatio;
      const radDir = vAdd(vScale(this.orbitU, Math.cos(this.orbitAngle)), vScale(this.orbitV, Math.sin(this.orbitAngle)));
      const tanDir = vNorm(vCross(this.orbitNormal, radDir));
      const desired = vAdd(this.hostBody.pos, vScale(radDir, r));
      const newPos = vLerp(this.launchStartPos, desired, ease);
      this.speed = lerp(this.#keplerSpeed(this.hostBody, 1.06) * 0.72, this.#keplerSpeed(this.hostBody, this.targetAltitudeRatio), ease);
      if (shipState) {
        writeVec(shipState.position, newPos);
        writeVec(shipState.velocity, vScale(tanDir, this.speed));
        shipState.yaw = Math.atan2(-tanDir.x, -tanDir.z);
        shipState.pitch = Math.asin(clamp(tanDir.y, -0.85, 0.85));
        shipState.roll = lerp(-0.22, -0.14, ease);
      }
      if (p >= 1.0) {
        this.state = ORBITAL_STATES.PARKING_ORBIT;
        this.eccentricity = 0.0;
      }
    } else if (this.state === ORBITAL_STATES.PARKING_ORBIT && this.hostBody) {
      this.altitudeRatio = lerp(this.altitudeRatio, this.targetAltitudeRatio, 1 - Math.exp(-dt * 4.5));
      const r = this.hostBody.radius * this.altitudeRatio;
      const keplerSpd = Math.max(6.0, this.#keplerSpeed(this.hostBody, this.altitudeRatio));
      this.speed = keplerSpd;
      const omega = keplerSpd / Math.max(4.0, r);
      this.orbitAngle += omega * dt;
      const radDir = vAdd(vScale(this.orbitU, Math.cos(this.orbitAngle)), vScale(this.orbitV, Math.sin(this.orbitAngle)));
      const tanDir = vNorm(vCross(this.orbitNormal, radDir));
      const newPos = vAdd(this.hostBody.pos, vScale(radDir, r));
      if (shipState) {
        writeVec(shipState.position, newPos);
        writeVec(shipState.velocity, vScale(tanDir, keplerSpd));
        shipState.yaw = Math.atan2(-tanDir.x, -tanDir.z);
        shipState.pitch = Math.asin(clamp(tanDir.y, -0.85, 0.85));
        shipState.roll = -0.14;
      }
    } else if (this.state === ORBITAL_STATES.ESCAPE_BURN && this.transferCtrl) {
      this.burnProgress = clamp(this.burnProgress + dt / this.burnDuration, 0, 1);
      const ease = smoothstep(this.burnProgress, 0, 1);
      this.eccentricity = lerp(0.02, 1.06, Math.pow(this.burnProgress, 1.15));
      const u = ease * 0.18;
      const { p0, p1, p2, p3 } = this.transferCtrl;
      const pos = evalCubicBezier(p0, p1, p2, p3, u);
      const tan = evalCubicBezierTangent(p0, p1, p2, p3, u);
      this.speed = lerp(18.0, 68.0, ease);
      if (shipState) {
        writeVec(shipState.position, pos);
        writeVec(shipState.velocity, vScale(tan, this.speed));
        shipState.yaw = Math.atan2(-tan.x, -tan.z);
        shipState.pitch = Math.asin(clamp(tan.y, -0.85, 0.85));
        shipState.roll = Math.sin(this.burnProgress * Math.PI) * 0.18;
      }
      if (this.burnProgress >= 1.0) {
        this.state = ORBITAL_STATES.TRANSFER_CRUISE;
        this.transferProgress = 0.18;
      }
    } else if (this.state === ORBITAL_STATES.TRANSFER_CRUISE && this.transferCtrl && this.targetBody) {
      this.transferProgress = clamp(this.transferProgress + dt / this.transferDuration, 0, 1);
      const { p0, p1, p2, p3 } = this.transferCtrl;
      const pos = evalCubicBezier(p0, p1, p2, p3, this.transferProgress);
      const tan = evalCubicBezierTangent(p0, p1, p2, p3, this.transferProgress);
      const baseSpeed = this.slingshotUsed ? 118.0 : (this.metricUsed ? 104.0 : 58.0);
      this.speed = lerp(baseSpeed, 32.0, smoothstep(this.transferProgress, 0.82, 1.0));
      if (shipState) {
        writeVec(shipState.position, pos);
        writeVec(shipState.velocity, vScale(tan, this.speed));
        shipState.yaw = Math.atan2(-tan.x, -tan.z);
        shipState.pitch = Math.asin(clamp(tan.y, -0.85, 0.85));
        shipState.roll = 0;
      }
      const distToTarget = vLen(vSub(pos, this.targetBody.pos));
      if (this.transferProgress >= 0.995 || (this.transferProgress > 0.72 && distToTarget <= Math.max(this.targetBody.radius * 1.35, this.targetBody.soiRadius * 0.42))) {
        const arrivedBody = this.targetBody;
        this.enterParkingOrbit(arrivedBody.id, shipState, { altitudeRatio: 1.13 });
        this._pendingArrived = { bodyId: arrivedBody.id, bodyName: arrivedBody.name };
      }
    } else if (this.state === ORBITAL_STATES.GRAVITY_SLINGSHOT && this.transferCtrl) {
      this.slingshotActiveTimer += dt;
      const p = clamp(this.slingshotActiveTimer / this.slingshotDur, 0, 1);
      const anchor = this.slingshotBody || this.targetBody;
      const pe = this.periapsisPoint || vAdd(anchor.pos, v3(anchor.radius * 1.4, 0, 0));
      const { p0, p1, p2, p3 } = this.transferCtrl;
      const basePos = evalCubicBezier(p0, p1, p2, p3, clamp(this.transferProgress + p * 0.24, 0, 0.94));
      const pos = vLerp(basePos, pe, Math.sin(p * Math.PI) * 0.65);
      const tan = evalCubicBezierTangent(p0, p1, p2, p3, clamp(this.transferProgress + p * 0.24, 0, 0.94));
      this.speed = lerp(64.0, 178.0, Math.sin(p * Math.PI * 0.5));
      this.eccentricity = 1.42;
      if (shipState) {
        writeVec(shipState.position, pos);
        writeVec(shipState.velocity, vScale(tan, this.speed));
        shipState.yaw = Math.atan2(-tan.x, -tan.z);
        shipState.pitch = Math.asin(clamp(tan.y, -0.85, 0.85));
        shipState.roll = Math.sin(p * Math.PI) * 0.42;
      }
      if (p >= 1.0) {
        this.transferProgress = clamp(this.transferProgress + 0.24, 0.25, 0.88);
        this.state = ORBITAL_STATES.TRANSFER_CRUISE;
      }
    } else if (this.state === ORBITAL_STATES.METRIC_SURF && this.transferCtrl) {
      this.metricTimer += dt;
      const p = clamp(this.metricTimer / this.metricDur, 0, 1);
      const { p0, p1, p2, p3 } = this.transferCtrl;
      const nextU = clamp(this.transferProgress + p * 0.28, 0, 0.94);
      const pos = evalCubicBezier(p0, p1, p2, p3, nextU);
      const tan = evalCubicBezierTangent(p0, p1, p2, p3, nextU);
      this.timeDilation = lerp(0.82, 0.34, Math.sin(p * Math.PI));
      this.dopplerShift = Math.cos(p * Math.PI) * 0.85;
      this.speed = lerp(70.0, 165.0, Math.sin(p * Math.PI * 0.5));
      if (shipState) {
        writeVec(shipState.position, pos);
        writeVec(shipState.velocity, vScale(tan, this.speed));
        shipState.yaw = Math.atan2(-tan.x, -tan.z);
        shipState.pitch = Math.asin(clamp(tan.y, -0.85, 0.85));
        shipState.roll = -Math.sin(p * Math.PI) * 0.26;
      }
      if (p >= 1.0) {
        this.transferProgress = clamp(this.transferProgress + 0.28, 0.28, 0.90);
        this.timeDilation = 1.0;
        this.dopplerShift = 0.0;
        this.state = ORBITAL_STATES.TRANSFER_CRUISE;
      }
    } else {
      // FREE state: update telemetry passively
      this.speed = vLen(readVec(shipState?.velocity));
    }

    const targetOverview = (this.state === ORBITAL_STATES.PARKING_ORBIT && this.altitudeRatio <= 1.48)
      ? clamp(1.0 - (this.altitudeRatio - 1.08) / 0.42, 0.25, 1.0)
      : 0.0;
    this.overviewFactor = lerp(this.overviewFactor, targetOverview, 1 - Math.exp(-dt * 4.0));

    return this.getTelemetry(shipState);
  }

  getTelemetry(shipState) {
    const pos = readVec(shipState?.position);
    const activeBody = this.hostBody || this.targetBody;
    const dist = activeBody ? vLen(vSub(pos, activeBody.pos)) : 0;
    const altitude = activeBody ? Math.max(0, dist - activeBody.radius) : 0;
    const altitudeRatio = activeBody ? Math.max(1.0, dist / Math.max(1.0, activeBody.radius)) : 1.0;

    const slingshotReady = Boolean(
      this.state === ORBITAL_STATES.TRANSFER_CRUISE
      && this.slingshotBody
      && !this.slingshotUsed,
    );
    const metricSurfReady = Boolean(
      this.state === ORBITAL_STATES.TRANSFER_CRUISE
      && this.metricBody
      && !this.metricUsed,
    );

    const arrivedEvent = this._pendingArrived;
    this._pendingArrived = null;

    return {
      state: this.state,
      stateLabel: STATE_LABELS[this.state] || '自由巡航',
      hostBody: this.hostBody,
      targetBody: this.targetBody,
      altitude: Number(finiteOr(altitude).toFixed(2)),
      altitudeRatio: Number(finiteOr(altitudeRatio, 1.0).toFixed(3)),
      speed: Number(finiteOr(this.speed).toFixed(2)),
      speedKmS: Number((finiteOr(this.speed) * 1.45).toFixed(1)),
      eccentricity: Number(finiteOr(this.eccentricity).toFixed(3)),
      burnProgress: Number(finiteOr(this.burnProgress).toFixed(3)),
      deltaVRemaining: this.state === ORBITAL_STATES.ESCAPE_BURN
        ? Math.max(0, Math.round((1.0 - this.burnProgress) * 420))
        : 0,
      slingshotReady,
      slingshotBody: this.slingshotBody,
      metricSurfReady,
      metricBody: this.metricBody,
      timeDilation: Number(finiteOr(this.timeDilation, 1.0).toFixed(3)),
      dopplerShift: Number(finiteOr(this.dopplerShift).toFixed(3)),
      overviewFactor: Number(finiteOr(this.overviewFactor).toFixed(3)),
      orbitCurvePoints: this.hostBody && (this.state === ORBITAL_STATES.PARKING_ORBIT || this.state === ORBITAL_STATES.ESCAPE_BURN || this.state === ORBITAL_STATES.LAUNCH_ASCENT)
        ? this.#computeOrbitCurvePoints()
        : [],
      transferCurvePoints: this.transferPoints || [],
      burnArcPoints: this.burnArcPoints || [],
      periapsisPoint: this.periapsisPoint,
      targetOrbitPoints: this.targetOrbitPoints || [],
      arrivedEvent,
    };
  }
}
