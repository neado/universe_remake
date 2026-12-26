import { resetSport, coast, startTraverse, stepTraverse, stepWall, forecastLanding, sportContact } from './traveller-sports.js';

// Camera-relative movement, SI scene units. Terrain is sampled at both ends
// of a step so jumping preserves world height on slopes.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const damp = (v, goal, speed, dt) => v + (goal - v) * (1 - Math.exp(-speed * dt));
const decay = (v, dt) => Math.max(0, v - dt);

// Redirect existing momentum in the ground plane, independent of frame rate.
// Positive cross points from forward (-Z) to right (+X).
function steer(m, dx, dz, limit) {
  const { vx, vz } = m;
  const turn = clamp(Math.atan2(vx * dz - vz * dx, vx * dx + vz * dz), -limit, limit);
  const c = Math.cos(turn), s = Math.sin(turn);
  m.vx = vx * c - vz * s;
  m.vz = vx * s + vz * c;
}

const LOW_G_IDS = new Set([
  'mercury', 'moon', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto',
  'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus',
  'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'proteus', 'triton', 'nereid',
]);

// Surface gravity ratios, not a full spacesuit or thrust model. Generated
// worlds can supply their own value; other moons keep the legacy preset.
// https://science.nasa.gov/moon/facts/
// https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/mars/
function localField(body,isMoon=body?.isMoon) {
  if (!body || body.procedural || (body.systemId ?? 'sol') !== 'sol') return null;
  if (body.id==='moon' && isMoon) return 'lunar';
  return body.id==='mars' && !isMoon ? 'martian' : null;
}
export function surfaceGravity(target, isMoon = false) {
  if (Number.isFinite(target.gravityEarth)) return target.gravityEarth;
  if (Number.isFinite(target.gravityG)) return target.gravityG;
  if (localField(target,isMoon) === 'lunar') return .165;
  if (target.id === 'mars') return .38;
  if (target.id === 'earth') return 1;
  return isMoon || LOW_G_IDS.has(target.id) ? .28 : .92;
}

// One full left/right gait cycle in metres. Keep the phase locked to travel
// so that supporting feet advance backwards at the ground velocity.
export const cycleLength = (sprint, indoor = false) => indoor ? 1.6 + .48 * sprint : 3.36 + 1.20 * sprint;
export function createMotion() {
  const m = {
    vx: 0, vz: 0, speed: 0, forward: 0, strafe: 0, sprint: 0, slide: 0, dash: 0, landing: 0, impactPeak: 0,
    dashLeft: 0, slideLeft: 0, requestDash: false, slideQueue: 0, jumpQueue: 0,
    grace: .095, canKick: true, liftHeld: 0, momentum: 0,
    energy: 100, airborne: false, mode: '就绪', distance: 0, stride: 0, runToggle: false,
    blocked: false, slope: 0, outdoor:null,
  };
  resetSport(m);
  return m;
}

export function queueMove(m, code) {
  if (code === 'Space') m.jumpQueue = .14;
  if (code === 'KeyZ' || code === 'ControlLeft' || code === 'ControlRight') {
    if (m.outdoor && m.airborne && m.skating) m.grab = Math.max(.53,m.grab);
    else if (m.outdoor && m.airborne) m.rollQueue = .42;
    else if (!m.outdoor || code === 'KeyZ' || m.speed > 4) m.slideQueue = .22;
    m.requestDash = false;
  }
  if (code === 'KeyR') {
    m.slideQueue = 0;
    m.requestDash = true;
  }
}

export function cancelMove(m) {
  if (!m) return;
  resetSport(m);
  m.vx = m.vz = m.speed = m.dashLeft = m.slideLeft = m.momentum = 0;
  m.jumpQueue = m.slideQueue = m.liftHeld = m.dash = m.slide = m.sprint = 0;
  m.requestDash = false;
}

// Circles near the outer edge of the outpost form a run of jump pads.
// Platforms are one-way. The capsule may jump up through a lip and land on top.
export const PADS = [
  [-10, -4, .76, 1.83], [-14.6, -7.6, 1.88, 1.66],
  [-19.5, -11.5, 2.88, 1.6], [-20.2, -18.8, 4.1, 1.92],
  [-15.5, -24, 5.1, 1.78], [-8.8, -25.4, 6.12, 2.09],
];
export function placePads(ground) {
  const base = ground(0, 0);
  return PADS.map(([x,z,h,r]) => ({ x, z, y: base + h, r }));
}
// Shared by the contact solver and the projected footprint in the scene.
export function padBelow(x, z, feet, floor, pads) {
  let hit = null;
  for (const pad of pads) {
    if (pad.y > (hit?.y ?? floor) && feet >= pad.y - .07 &&
        (x - pad.x) ** 2 + (z - pad.z) ** 2 <= pad.r ** 2) hit = pad;
  }
  return hit;
}

export const PLAYER_COLLISION_RADIUS = 0.44;
const PLAYER_COLLISION_HEIGHT = 1.78;
const MAX_WALKABLE_SLOPE = 0.82; // 约 39.4° 陡崖门槛

/**
 * 构建地表建筑、天线塔、中枢与停泊降落艇的水平圆柱障碍物列表（单位：米）。
 * 主楼下方 3 根承重墩独立分柱碰撞，保留中部拱廊通透穿行；低矮设施允许跳跃/喷气越过。
 */
export function createSurfaceObstacles(ground, { stationAnchor = null, stationObstacles = null, sites = null, shipDocked = true } = {}) {
  const list = [];
  const sampleY = (x, z) => (typeof ground === 'function' ? ground(x, z) : 0);
  if (Array.isArray(stationObstacles) && stationObstacles.length > 0) {
    for (const o of stationObstacles) {
      if (o && Number.isFinite(o.x) && Number.isFinite(o.z) && Number.isFinite(o.r) && o.r > 0) {
        list.push({
          x: o.x,
          z: o.z,
          r: o.r,
          yMin: Number.isFinite(o.yMin) ? o.yMin : sampleY(o.x, o.z) - 0.5,
          yMax: Number.isFinite(o.yMax) ? o.yMax : sampleY(o.x, o.z) + 6,
          kind: o.kind || 'structure',
        });
      }
    }
  } else if (stationAnchor && Number.isFinite(stationAnchor.x) && Number.isFinite(stationAnchor.z)) {
    const yaw = -0.39;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (const a of [Math.PI / 3, Math.PI, -Math.PI / 3]) {
      const lx = Math.sin(a) * 4.05, lz = Math.cos(a) * 4.05 * 0.83;
      const wx = stationAnchor.x + lx * cy + lz * sy;
      const wz = stationAnchor.z - lx * sy + lz * cy;
      const gy = sampleY(wx, wz);
      list.push({ x: wx, z: wz, r: 0.92, yMin: gy - 0.5, yMax: gy + 3.8, kind: 'station-pier' });
    }
  }
  if (Array.isArray(sites)) {
    const padSite = sites.find((s) => s?.type === 'ship');
    if (shipDocked && padSite && Number.isFinite(padSite.x) && Number.isFinite(padSite.z)) {
      const gy = sampleY(padSite.x, padSite.z);
      list.push({ x: padSite.x, z: padSite.z, r: 1.55, yMin: gy + 0.15, yMax: gy + 2.8, kind: 'skiff-hull' });
    }
    const relaySite = sites.find((s) => s?.type === 'relay');
    if (relaySite && Number.isFinite(relaySite.x) && Number.isFinite(relaySite.z)) {
      const gy = sampleY(relaySite.x, relaySite.z);
      list.push({ x: relaySite.x, z: relaySite.z, r: 0.95, yMin: gy - 0.3, yMax: gy + 3.6, kind: 'relay-core' });
    }
  }
  return list;
}

/**
 * 解析水平圆柱障碍物碰撞：将玩家平稳推离实心边界，并把朝向障碍物的法向速度投影至切线，
 * 避免卡墙、穿模或高速滑铲穿柱。
 */
export function resolveHorizontalObstacles(player, m, feetY, obstacles, radius = PLAYER_COLLISION_RADIUS) {
  if (!Array.isArray(obstacles) || obstacles.length === 0) return false;
  let hitAny = false;
  const headY = feetY + PLAYER_COLLISION_HEIGHT;
  for (let pass = 0; pass < 2; pass += 1) {
    let passHit = false;
    for (let i = 0; i < obstacles.length; i += 1) {
      const o = obstacles[i];
      if (!o || headY <= o.yMin || feetY >= o.yMax) continue;
      const dx = player.x - o.x;
      const dz = player.z - o.z;
      const minDist = o.r + radius;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDist * minDist) continue;
      const dist = Math.sqrt(distSq);
      const nx = dist > 1e-5 ? dx / dist : 1;
      const nz = dist > 1e-5 ? dz / dist : 0;
      const push = minDist - dist;
      player.x = clamp(player.x + nx * push, -320, 320);
      player.z = clamp(player.z + nz * push, -320, 320);
      // 消除指向障碍物内部的法向分量，保留切向顺滑擦边速度
      const vn = m.vx * nx + m.vz * nz;
      if (vn < 0) {
        m.vx -= nx * vn;
        m.vz -= nz * vn;
      }
      hitAny = true;
      passHit = true;
    }
    if (!passHit) break;
  }
  return hitAny;
}

export function advanceMotion(player, m, held, seconds, gravity, companion, ground, pads, guided = false, onStep = null, obstacles = null, surface = null, indoor = false) {
  m.impactPeak = 0;
  m.blocked = false;
  if (seconds <= 0) return;
  const x = Number(held.has('KeyD')) - Number(held.has('KeyA'));
  const f = Number(held.has('KeyW')) - Number(held.has('KeyS'));
  const jumpHeld = held.has('Space');
  const run = held.has('ShiftLeft') || held.has('ShiftRight') || m.runToggle;
  const len = Math.hypot(x, f);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const dx = len ? (x * cos - f * sin) / len : -sin;
  const dz = len ? (-x * sin - f * cos) / len : -cos;
  const frame = Math.min(seconds, .25);
  const count = Math.ceil(frame * 120);
  const dt = frame / count;
  // The timed obstacle course keeps its tuned jumps. Free EVA uses local
  // gravitational acceleration, with intentionally playable boot impulses,
  // suit assistance and speed. Identity, not gravity alone, selects this.
  const local = localField(surface);
  const roaming = local && !pads?.length && !guided;
  const trialG = local === 'lunar' ? .28 : gravity;
  const g = roaming ? 9.81 * gravity : 24 * clamp(.74 + trialG * .26, .76, 1.16);
  const pace = indoor ? .32 : !roaming ? 1 : local === 'lunar' ? .64 : .54;
  let terrain = ground(player.x, player.z);
  let y = terrain + player.jetpackHeight;
  if (guided) cancelMove(m);
  for (let i = 0; i < count; i++) {
    if (!m.airborne) m.grace = .095;
    const onFoot = !m.airborne;
    const sport = m.outdoor && !guided;
    m.noteTime = decay(m.noteTime,dt);
    const grabbing = m.airborne && m.skating && (held.has('KeyZ') || held.has('ControlLeft') || held.has('ControlRight'));
    m.grab = damp(m.grab,grabbing ? 1 : 0,18,dt);
    if (grabbing && m.grab>.72) m.trick=true;
    if (m.airborne && sport) m.hang+=dt;
    m.airKick = decay(m.airKick, dt * 3.8);
    m.pushOff = decay(m.pushOff, dt * 5);
    m.rollQueue = decay(m.rollQueue, dt);
    m.rollLeft = decay(m.rollLeft, dt);
    m.roll = m.rollLeft > 0 ? 1 - m.rollLeft/.51 : 0;
    m.duck = !!sport && onFoot && !m.skating && (held.has('ControlLeft') || held.has('ControlRight'));
    m.crouch = damp(m.crouch, m.duck && !m.slideLeft ? 1 : 0, 16, dt);
    m.ski = damp(m.ski,m.skating ? 1 : 0,15,dt);
    m.glide = damp(m.glide,m.wing ? 1 : 0,13,dt);
    m.braking = false;
    if (sport && len && m.jumpQueue > 0) startTraverse(player,m,y,ground,dx,dz,pads,obstacles);
    if (m.traverse) {
      y = stepTraverse(player,m,dt,ground);
      terrain = ground(player.x,player.z);
      m.jumpQueue = m.slideQueue = 0;
      m.requestDash = false;
      continue;
    }
    if (sport) stepWall(player,m,m.outdoor.wall,y,dt,held);
    if (!m.wallLeft) m.wall = damp(m.wall,0,12,dt);
    if (m.requestDash || m.slideQueue > 0) {
      m.skating = m.wing = false;
      m.wallLeft = m.rollLeft = 0;
    }
    if (m.slideQueue > 0 && onFoot) {
      m.slideQueue = 0;
      m.slideLeft = .56;
      m.dashLeft = m.dash = m.momentum = 0;
      m.vx = dx * 15;
      m.vz = dz * 15;
    }
    if (m.jumpQueue > 0 && (m.grace > 0 || m.canKick)) {
      const double = m.grace <= 0;
      m.wing = false;
      m.pushOff = 1;
      m.rollLeft = 0;
      if (m.slideLeft > 0 || m.dashLeft > 0) m.momentum = .38;
      player.jetpackVel = roaming ? (double ? 1.92 : m.slideLeft > 0 ? 2.23 : 2.10)
        : double ? 8.6 : m.slideLeft > 0 ? 9.3 : 8.9;
      if (double) m.canKick = false;
      m.airborne = true;
      m.grace = m.jumpQueue = m.liftHeld = m.slideLeft = m.slideQueue = 0;
      m.landing = 0;
    }
    if (m.requestDash) {
      m.dashLeft = .177;
      m.slideLeft = m.slide = m.momentum = 0;
      m.vx = dx * 23.5;
      m.vz = dz * 23.5;
    }
    m.requestDash = false;
    // Opposite input plants the brakes. Resolve it before choosing this
    // substep's velocity, so there is no extra frame of sliding on reversal.
    if (m.slideLeft > 0 && len && m.vx * dx + m.vz * dz < -.72 * Math.hypot(m.vx, m.vz)) {
      m.slideLeft = 0;
    }
    const sliding = m.slideLeft > 0;
    const dashing = m.dashLeft > 0;
    const coasting = m.skating || m.wing;
    if (!coasting) m.carve = damp(m.carve,0,12,dt);
    if (coasting) {
      if (onFoot || m.wing) coast(player,m,held,dt,ground,m.wing);
    } else if (m.rollLeft || m.wallLeft) {
      // Preserve the launch tangent. The wall solver owns horizontal speed.
      if (m.rollLeft) { m.vx *= Math.exp(-dt*1.18); m.vz *= Math.exp(-dt*1.18); }
    } else if (sliding && !dashing) {
      if (len) steer(m, dx, dz, 2.6 * dt);
      const traction = Math.exp(-dt * 1.48);
      m.vx *= traction;
      m.vz *= traction;
    } else if (!dashing && !guided) {
      const speed = len ? (m.duck ? 2.45 : run ? 10.6 : 6.4) * pace * (f < 0 ? .86 : 1) : 0;
      if (!m.airborne) {
        // No acceleration, braking, sprint warm-up or turn delay on foot.
        m.vx = dx * speed;
        m.vz = dz * speed;
      } else {
        // Air control can bend a slide jump without erasing the launch boost.
        // Deliberate counter-steering still brakes along the original vector.
        if (m.momentum > 0 && len && m.vx * dx + m.vz * dz >= 0) steer(m, dx, dz, 1.65 * dt);
        const control = m.momentum > 0 ? 2.4 : (len ? 15 : 4.8);
        m.vx = damp(m.vx, dx * speed, control, dt);
        m.vz = damp(m.vz, dz * speed, control, dt);
      }
    }
    if (!guided) {
      const prevX = player.x;
      const prevZ = player.z;
      const nextX = clamp(prevX + m.vx * dt, -320, 320);
      const nextZ = clamp(prevZ + m.vz * dt, -320, 320);
      const stepDist = Math.hypot(nextX - prevX, nextZ - prevZ);
      let nextSlope = 0;
      if (!m.airborne && stepDist > 1e-5) {
        const currentPad = padBelow(prevX, prevZ, y, terrain, pads);
        if (!currentPad) {
          const sampledNext = ground(nextX, nextZ);
          nextSlope = (sampledNext - terrain) / stepDist;
          if (nextSlope > MAX_WALKABLE_SLOPE) {
            // 极陡悬崖（>39°）防硬穿与脚部滑步：平滑抑制正向攀爬速度
            const climbFactor = clamp(1 - (nextSlope - MAX_WALKABLE_SLOPE) * 2.2, 0.08, 1);
            player.x = clamp(prevX + (nextX - prevX) * climbFactor, -320, 320);
            player.z = clamp(prevZ + (nextZ - prevZ) * climbFactor, -320, 320);
            m.vx *= climbFactor;
            m.vz *= climbFactor;
            m.blocked = true;
          } else {
            player.x = nextX;
            player.z = nextZ;
          }
        } else {
          player.x = nextX;
          player.z = nextZ;
        }
      } else {
        player.x = nextX;
        player.z = nextZ;
      }
      m.slope = nextSlope;
      if (obstacles && resolveHorizontalObstacles(player, m, y, obstacles)) {
        m.blocked = true;
      }
    }
    const floor = ground(player.x, player.z);
    const pad = padBelow(player.x, player.z, y, floor, pads);
    const supportY = pad?.y ?? floor;
    m.liftHeld = jumpHeld ? m.liftHeld + dt : 0;
    const jet = m.airborne && !m.wallLeft && !m.wing && !m.skating && m.liftHeld > .22 && m.energy > .5;
    player.jetpacking = jet;
    if (jet) {
      player.jetpackVel = Math.min(roaming ? 4.4 : 11, player.jetpackVel + (roaming ? 8 : 33) * dt);
      m.energy = Math.max(0, m.energy - dt * (companion ? 6.5 : 13));
    } else if (m.airborne && !m.wing) {
      player.jetpackVel = Math.max(-33, player.jetpackVel - g * dt);
    }
    y += player.jetpackVel * dt;
    const ceiling = gravity < .45 ? 24 : 16;
    if (y > floor + ceiling) {
      y = floor + ceiling;
      player.jetpackVel = Math.min(0, player.jetpackVel);
    }
    if ((!m.airborne && y - supportY < .13) || (y <= supportY && player.jetpackVel <= 0)) {
      if (m.airborne) {
        m.wing = false;
        m.touchdown = -player.jetpackVel;
        m.landing = clamp(m.touchdown * .09, .1, 1);
        if (sport && m.rollQueue > 0 && !m.skating && m.touchdown > 3) {
          const speed = Math.hypot(m.vx,m.vz);
          m.vx = (speed > 1 ? m.vx/speed : dx) * clamp(speed,6,13);
          m.vz = (speed > 1 ? m.vz/speed : dz) * clamp(speed,6,13);
          m.rollLeft = .51;
          m.landing *= .35;
        }
        if (sport) sportContact(m,pad);
        m.rollQueue = m.wallLeft = 0;
        m.impactPeak = Math.max(m.impactPeak, m.landing);
      }
      m.airborne = false;
      m.canKick = true;
      y = supportY;
      player.jetpackVel = 0;
      player.jetpacking = false;
      m.energy = Math.min(100, m.energy + 21 * dt);
    } else m.airborne = true;
    terrain = floor;
    const prior = m.speed;
    m.speed = Math.hypot(m.vx, m.vz);
    m.brake = Math.max(decay(m.brake,dt*4),m.braking ? .8 : clamp((prior-m.speed)/7,0,1));
    // A single slow frame can include touchdown and running off the far lip.
    onStep?.(dt, m.airborne ? null : pad, m.airborne || m.speed > .12);
    m.distance += m.speed * dt;
    m.sprint = clamp((m.speed / pace - 6.4) / 4.2, 0, 1);
    if (!m.airborne && !sliding && !dashing && !m.skating && !m.rollLeft) {
      m.stride += 2 * Math.PI * m.speed * dt / cycleLength(m.sprint, indoor);
    }
    const denom = Math.max(1, m.speed);
    m.forward = -(m.vx * sin + m.vz * cos) / denom;
    m.strafe = (m.vx * cos - m.vz * sin) / denom;
    m.slide = damp(m.slide, sliding ? 1 : 0, 23, dt);
    m.dash = damp(m.dash, dashing ? 1 : 0, dashing ? 36 : 16, dt);
    m.landing = decay(m.landing, dt * 5.5);
    m.slideLeft = decay(m.slideLeft, dt);
    m.slideQueue = decay(m.slideQueue, dt);
    m.dashLeft = decay(m.dashLeft, dt);
    m.jumpQueue = decay(m.jumpQueue, dt);
    m.grace = decay(m.grace, dt);
    m.momentum = decay(m.momentum, dt);
  }
  player.jetpackHeight = Math.max(0, y - terrain);
  m.forecast = m.outdoor && !guided ? forecastLanding(player,m,ground,pads,obstacles,g) : null;
  m.mode = guided ? '引导' : m.traverse ? (m.traverse.kind === 'vault' ? '撑越' : '攀上')
    : m.wallLeft ? '蹬墙跑' : m.airKick > .4 ? '蹬离' : m.rollLeft ? '受身翻滚' : m.wing ? '滑翔'
    : m.skating ? (m.airborne ? m.grab>.35 ? '抓板' : '腾板' : m.braking ? '刹滑' : Math.abs(m.carve)>.22 ? '刻滑' : '滑行')
    : m.duck && !m.slideLeft ? '蹲行' : m.dashLeft > 0 || m.dash > .22 ? '闪移' : m.slideLeft > 0 ? '滑铲' :
    player.jetpacking ? '推进' : m.airborne ? (!m.canKick ? '二段跳' : player.jetpackVel > 0 ? '跃起' : '下落')
    : m.landing > .35 ? '落地' : m.speed > 7.2 * pace ? '疾跑' : m.speed > .2 ? '移动' : '就绪';
}
