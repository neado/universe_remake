import {frontPass} from '../celestial-observers/ori-gas/flight.mjs';
import { wakeTrack } from '../celestial-observers/bet-hotjup/trajectory.mjs';
import {basinLeg as arrMoonBasinLeg} from '../celestial-observers/arr-moon/passage.mjs';
import {arrival as arrakisCometArrival} from '../celestial-observers/arr-comet/camera.mjs';
import {stormSurvey} from '../celestial-observers/arr-gas/trajectory.mjs';
import {flyby as velaCapFlyby} from '../celestial-observers/vela-icegiant/geometry.mjs';
import {canyonPass} from '../celestial-observers/arr-desert/passage.mjs';
import {quarryPass} from '../celestial-observers/arr-belt/camera.mjs';
import {basinPass} from '../celestial-observers/ori-moon/navigation.mjs';
import {cometPass as binaryCometPass} from '../celestial-observers/bin-comet/camera.mjs';
import {cometFlight as orionCometFlight} from '../celestial-observers/ori-comet/camera.mjs';
import {fractureTrack} from '../celestial-observers/ori-ice/trajectory.mjs';
import { sampleOceanicaPose } from '../celestial-observers/kep-gas-moon/native.mjs';
import {exact as isDarkDeposit, pose as darkDepositPose} from '../celestial-observers/dys-ice/model.js';
import {exact as isCryoVeil, pose as cryoVeilPose, PARENT as CRYO_VEIL_PARENT} from '../celestial-observers/dys-gas-moon/model.js';
import { exact as isDustFan, pose as sampleDustFan } from '../celestial-observers/dys-belt/model.js';
import { exact as isTwinTransit, pose as sampleTwinTransit } from '../celestial-observers/bin-belt/model.js';
import {exact as isMesaLights,META as MESA_META,pose as sampleMesa} from '../celestial-observers/bin-desert/model.js';
import {exact as isOuterShape, pose as sampleOuterShape} from '../celestial-observers/bh-outer-belt/model.js';
import {exact as isUmbraRing,pose as umbraPose} from '../celestial-observers/bh-gas/model.js';
import {exact as isRiftLake, META as RIFT_LAKE_META, pose as sampleRiftLake} from '../celestial-observers/dys-lava/model.js';
import {exact as isImperialBelt, META as BELT_META, pose as sampleImperialBelt} from '../celestial-observers/imp-belt/model.js';
import {exact as isIronBasin,pose as sampleIronBasin} from '../celestial-observers/car-desert-far/model.mjs';
import {exact as isCarinaWedge, META as CARINA_WEDGE_META, PARENT as CARINA_WEDGE_PARENT, wedgePose} from '../celestial-observers/car-ice-moon/model.js';
import {exact as isAshIsland, pose as sampleAshIsland, axes as ashAxes} from '../celestial-observers/bin-lava/model.js';
import {exact as isHephaistos, META as HEPHAISTOS_META, pose as sampleHephaistos} from '../celestial-observers/imp-inner-lava/model.js';
import {exact as isRedSand,pose as sampleRedSand} from '../celestial-observers/imp-desert/model.mjs';
import { exact as isPaleMoon, pose as paleMoonPose } from '../celestial-observers/imp-moon/model.js';
import { exact as isFrostRebound, pose as frostReboundPose, PARENT as FROST_REBOUND_PARENT } from '../celestial-observers/dys-moon/model.js';
import { exact as isHeliosSpokes, pose as heliosSpokesPose } from '../celestial-observers/dys-gas/model.js';
import { exact as isSlideRunout, pose as slideRunoutPose } from '../celestial-observers/dys-desert/model.js';
import { exact as isMareBreach, pose as mareBreachPose, PARENT as MARE_BREACH_PARENT } from '../celestial-observers/bin-moon/model.js';
import { exact as isTidalOffset, pose as tidalOffsetPose, PARENT as TIDAL_OFFSET_PARENT } from '../celestial-observers/bh-moon/model.js';
import { exact as isCassiniAsh, pose as cassiniAshPose, PARENT as CASSINI_PARENT } from '../celestial-observers/car-rock-moon/model.js';
import {exact as isCarinaRing,pose as sampleCarinaRing} from '../celestial-observers/car-gas/model.js';
import {exact as isOlympus,pose as sampleOlympus} from '../celestial-observers/imp-gas/model.js';
import {exact as isOlympusTerraces, META as OLYMPUS_META, PARENT as OLYMPUS_PARENT, olympusPose} from '../celestial-observers/imp-gas-moon/model.js';
import {exact as isDysonComet, pose as sampleDysonComet} from '../celestial-observers/dys-comet/model.js';
import {exact as isPilgrimComet, pose as samplePilgrimComet} from '../celestial-observers/imp-comet/model.js';
import {exact as isOuterAzure, pose as sampleOuterAzure} from '../celestial-observers/imp-icegiant/model.js';
import {exact as isBinaryFront, pose as binaryFrontPose} from '../celestial-observers/bin-toxic/model.js';
import {exact as isAmberClouds,pose as amberPose} from '../celestial-observers/bh-toxic-far/model.js';
import {exact as isCloudRelief, pose as sampleCloudRelief} from '../celestial-observers/dys-icegiant/model.js';
import {exact as isCarinaPolar, pose as sampleCarinaPolar} from '../celestial-observers/car-icegiant/model.js';
/**
 * 全星系电影级导演俯冲 & 全天体「环式探索视角」样条引擎（C2 连续向心 Catmull-Rom 样条）
 * 1) 完整覆盖 8 大星系的默认奇观电影俯冲航线：
 *    - imperial-core: 天穹俯冲 2.0 (母港 4 航线)
 *    - gargantua-bh: blackhole-skim (克尔黑洞吸积盘低掠)
 *    - dyson-horizon: dyson-weave (戴森白玉环缝穿越)
 *    - carina-pillars: ringed-giant-skim (卡西尼冰环掠影)
 *    - ancient-gate: stargate-transit (双生圣门虫洞穿越)
 *    - cygnus-binary: binary-bridge-skim (红蓝双星吸积桥穿掠)
 *    - arrakis-dune: dune-canyon-skim (阿拉基斯沙丘环缝低掠)
 *    - vela-pulsar: pulsar-jet-spiral (中子脉冲喷流螺旋掠影)
 * 2) 通用全天体探索视角引擎 sampleBodyShowcase(spec, uRaw, ctx)：
 *    为任意星系的每一颗恒星、行星、卫星、彗星、小行星带、空间站、科研前哨与巨构实时生成
 *    依托其当前公转位置、恒星光照方向与母行星背景的 16~18 秒环式电影探索航线，
 *    将每颗天体的 Solar-Atlas 天文奇观（火山硫羽、冰泉喷流、等离子环、极光冠、瑞利晨昏线等）
 *    以最佳构图呈现给探索者。
 */

export const DIVE_MODES = {
  // 母港专属 4 航线元信息（供统一调度与查询）
  'high-to-low': { id: 'high-to-low', systemId: 'imperial-core', name: '天穹俯冲 2.0', dur: 24.0, isHomeport: true },
  'portal-entry': { id: 'portal-entry', systemId: 'imperial-core', name: '穿盾破界', dur: 16.0, isHomeport: true },
  'canyon-skim': { id: 'canyon-skim', systemId: 'imperial-core', name: '峡谷蛇形掠影', dur: 16.0, isHomeport: true },
  'spire-ascent': { id: 'spire-ascent', systemId: 'imperial-core', name: '圣殿螺旋升空', dur: 16.0, isHomeport: true },

  // 全星系奇观专属 7 航线（加上母港实现 8/8 星系 100% 覆盖）
  'blackhole-skim': {
    id: 'blackhole-skim',
    systemId: 'gargantua-bh',
    name: '视界吸积盘低掠',
    dur: 17.0,
    fovRange: [54, 72],
    isHomeport: false,
  },
  'dyson-weave': {
    id: 'dyson-weave',
    systemId: 'dyson-horizon',
    name: '戴森白玉环缝穿越',
    dur: 18.0,
    fovRange: [56, 74],
    isHomeport: false,
  },
  'ringed-giant-skim': {
    id: 'ringed-giant-skim',
    systemId: 'carina-pillars',
    name: '卡西尼冰环掠影',
    dur: 16.0,
    fovRange: [52, 68],
    isHomeport: false,
  },
  'stargate-transit': {
    id: 'stargate-transit',
    systemId: 'ancient-gate',
    name: '双生圣门虫洞穿越',
    dur: 15.0,
    fovRange: [50, 70],
    isHomeport: false,
  },
  'binary-bridge-skim': {
    id: 'binary-bridge-skim',
    systemId: 'cygnus-binary',
    name: '红蓝双星吸积桥穿掠',
    dur: 17.5,
    fovRange: [54, 72],
    isHomeport: false,
  },
  'dune-canyon-skim': {
    id: 'dune-canyon-skim',
    systemId: 'arrakis-dune',
    name: '阿拉基斯沙丘环缝低掠',
    dur: 16.5,
    fovRange: [50, 68],
    isHomeport: false,
  },
  'pulsar-jet-spiral': {
    id: 'pulsar-jet-spiral',
    systemId: 'vela-pulsar',
    name: '中子脉冲喷流螺旋掠影',
    dur: 17.0,
    fovRange: [54, 72],
    isHomeport: false,
  },
  'supergiant-corona-skim': {
    id: 'supergiant-corona-skim',
    systemId: 'betelgeuse-supergiant',
    name: '参宿四红超巨星日冕掠影',
    dur: 17.5,
    fovRange: [54, 72],
    isHomeport: false,
  },
  'trappist-resonance-run': {
    id: 'trappist-resonance-run',
    systemId: 'trappist-seven',
    name: 'TRAPPIST-1 共振七星连珠巡游',
    dur: 18.0,
    fovRange: [50, 68],
    isHomeport: false,
  },
  'oceanica-abyss-glide': {
    id: 'oceanica-abyss-glide',
    systemId: 'kepler-oceanica',
    name: '开普勒海洋世界极光掠海',
    dur: 17.0,
    fovRange: [52, 70],
    isHomeport: false,
  },
};

const SYSTEM_DEFAULT_DIVE = {
  'imperial-core': 'high-to-low',
  'gargantua-bh': 'blackhole-skim',
  'dyson-horizon': 'dyson-weave',
  'carina-pillars': 'ringed-giant-skim',
  'ancient-gate': 'stargate-transit',
  'cygnus-binary': 'binary-bridge-skim',
  'arrakis-dune': 'dune-canyon-skim',
  'vela-pulsar': 'pulsar-jet-spiral',
  'betelgeuse-supergiant': 'supergiant-corona-skim',
  'trappist-seven': 'trappist-resonance-run',
  'kepler-oceanica': 'oceanica-abyss-glide',
};

export function getSystemDefaultDive(systemId) {
  return SYSTEM_DEFAULT_DIVE[systemId] || null;
}

export function listSystemDiveModes(systemId) {
  return Object.values(DIVE_MODES).filter((m) => m.systemId === systemId);
}

// ---------------------------------------------------------------------------
// 轻量化纯数学三维向量 & 向心 Catmull-Rom 样条求解器（零外部强依赖）
// ---------------------------------------------------------------------------
const v3 = (x, y, z) => ({ x, y, z });
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const scale = (a, s) => v3(a.x * s, a.y * s, a.z * s);
const lerpV = (a, b, t) => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a) => Math.hypot(a.x, a.y, a.z);
const norm = (a, fallback = v3(0, 0, -1)) => {
  const l = len(a);
  return l > 1e-8 ? v3(a.x / l, a.y / l, a.z / l) : fallback;
};
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function catmullRomCentripetal(pts, uRaw) {
  const n = pts.length;
  const u = clamp(uRaw, 0, 1);
  const f = u * (n - 1);
  const seg = Math.min(n - 2, Math.floor(f));
  const t = f - seg;

  const p0 = pts[Math.max(0, seg - 1)];
  const p1 = pts[seg];
  const p2 = pts[seg + 1];
  const p3 = pts[Math.min(n - 1, seg + 2)];

  const dt = (a, b) => Math.max(1e-4, Math.sqrt(Math.max(1e-6, len(sub(b, a)))));
  const t0 = 0;
  const t1 = t0 + dt(p0, p1);
  const t2 = t1 + dt(p1, p2);
  const t3 = t2 + dt(p2, p3);
  const s = t1 + t * (t2 - t1);

  const lrp = (a, b, ta, tb) => lerpV(a, b, (s - ta) / Math.max(1e-5, tb - ta));
  const A1 = lrp(p0, p1, t0, t1);
  const A2 = lrp(p1, p2, t1, t2);
  const A3 = lrp(p2, p3, t2, t3);
  const B1 = lrp(A1, A2, t0, t2);
  const B2 = lrp(A2, A3, t1, t3);
  return lrp(B1, B2, t1, t2);
}

function evalSplineAndTangent(pts, u) {
  const pos = catmullRomCentripetal(pts, u);
  const eps = 1e-3;
  const pA = catmullRomCentripetal(pts, Math.max(0, u - eps));
  const pB = catmullRomCentripetal(pts, Math.min(1, u + eps));
  const fwd = norm(sub(pB, pA), v3(0, 0, -1));
  return { pos, fwd };
}

function resolveAnchor(ctx, wonderId, fallbackPos) {
  const w = ctx?.wonders?.find?.((x) => x.id === wonderId);
  if (w?.mesh?.position) return v3(w.mesh.position.x, w.mesh.position.y, w.mesh.position.z);
  if (Array.isArray(w?.pos)) return v3(w.pos[0], w.pos[1], w.pos[2]);
  if (Array.isArray(fallbackPos)) return v3(fallbackPos[0], fallbackPos[1], fallbackPos[2]);
  return fallbackPos || v3(0, 0, 0);
}

function toVecOut(v, THREE) {
  return THREE?.Vector3 ? new THREE.Vector3(v.x, v.y, v.z) : v;
}

function finalizeDivePose(meta, u, pts, lookTarget, opts, THREE) {
  const { pos: shipPos, fwd } = evalSplineAndTangent(pts, u);
  const worldUp = opts.worldUp || v3(0, 1, 0);
  const side = norm(cross(fwd, worldUp), v3(1, 0, 0));
  const localUp = norm(cross(side, fwd), v3(0, 1, 0));

  const camPos = add(
    add(add(shipPos, scale(fwd, -(opts.camDist ?? 10.5))), scale(localUp, opts.camElev ?? 2.0)),
    scale(side, opts.camSide ?? 1.8),
  );
  const lookDistance = opts.lookAheadDist ?? 120;
  const lookAhead = add(shipPos, scale(fwd, lookDistance));
  // A star hundreds of units away otherwise pulls the view off the ship as
  // the ship turns away. Blend directions at the same distance for this pass.
  const aim = opts.directionalAim
    ? add(shipPos, scale(norm(sub(lookTarget, shipPos)), lookDistance))
    : lookTarget;
  const lookPos = lerpV(lookAhead, aim, opts.targetWeight ?? 0.62);

  return {
    mode: meta.id,
    name: meta.name,
    subtitle: meta.subtitle || '',
    systemId: meta.systemId || '',
    dur: meta.dur,
    u,
    fov: opts.fov ?? 56,
    bank: opts.bank ?? 0,
    thrustBoost: opts.thrustBoost ?? 0.6,
    shipWorld: toVecOut(shipPos, THREE),
    fwdWorld: toVecOut(fwd, THREE),
    camWorld: toVecOut(camPos, THREE),
    lookWorld: toVecOut(lookPos, THREE),
    camUpWorld: toVecOut(localUp, THREE),
  };
}

// Keep the whole corona rail in the planet's launch frame, not just the
// first two points. Resolve positions by value: a live orbit at 50x would
// spin the camera through the system. Other tours still use live anchors.
export function captureWonderDiveLaunch(mode, ctx = {}) {
  if (mode !== 'supergiant-corona-skim') return null;
  const star = resolveAnchor(ctx, 'bet-star', [0, 20, -320]);
  const hot = resolveAnchor(ctx, 'bet-hotjup', [-960, -18, 220]);
  const radial = sub(hot, star);
  // The authored rail starts on the star-to-planet bearing (-960, +540) in XZ.
  const yaw = Math.atan2(radial.z, radial.x) - Math.atan2(540, -960);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const offset = (x, y, z) => v3(x * cos - z * sin, y, x * sin + z * cos);
  const pts = [
    add(hot, offset(-120, 95, 165)),
    lerpV(hot, star, 0.34),
    add(star, offset(-480, 115, 420)),
    add(star, offset(-120, 48, 595)),
    add(star, offset(360, -24, 515)),
    add(star, offset(620, 92, 165)),
    add(star, offset(460, 225, -420)),
  ];
  return { THREE: ctx.THREE, coronaFrame: { star, hot, pts } };
}

/**
 * 采样全星系奇观专属电影俯冲航线。
 * @param {string} systemId 星系 ID
 * @param {string} mode 俯冲模式 ID（可省略，自动取星系默认航线）
 * @param {number} uRaw 归一化进度 [0, 1]
 * @param {object} ctx 可选上下文 { wonders, starPos, THREE }
 */
export function sampleWonderDive(systemId, mode, uRaw, ctx = {}) {
  const resolvedMode = DIVE_MODES[mode]?.systemId === systemId ? mode : getSystemDefaultDive(systemId);
  const meta = DIVE_MODES[resolvedMode];
  if (!meta || meta.isHomeport) return null;

  const u = clamp(Number(uRaw) || 0, 0, 1);
  const THREE = ctx?.THREE;

  let pts;
  let lookTarget;
  let fov;
  let bank;
  let thrustBoost;
  let camDist;
  let camElev;
  let camSide;
  const weave = resolvedMode === 'dyson-weave';
  const framing = clamp(ctx.aspect ?? 1, .25, 1);

  if (resolvedMode === 'blackhole-skim') {
    const c = resolveAnchor(ctx, 'bh-core', [0, 12, -260]);
    pts = [
      add(c, v3(-440, 140, 420)),
      add(c, v3(-360, 74, 240)),
      add(c, v3(-295, 22, 65)),
      add(c, v3(-120, 8, -285)),
      add(c, v3(195, 16, -260)),
      add(c, v3(365, 44, -40)),
      add(c, v3(310, 92, 260)),
    ];
    fov = 54 + 18 * Math.exp(-Math.pow((u - 0.48) / 0.24, 2));
    bank = -0.38 * Math.sin(u * Math.PI * 1.15);
    thrustBoost = 0.55 + 0.45 * Math.sin(u * Math.PI);
    camDist = 11.8;
    camElev = 2.4;
    camSide = -2.2;
    lookTarget = c;
  } else if (resolvedMode === 'dyson-weave') {
    const c = resolveAnchor(ctx, 'dys-ring', [0, 16, -260]);
    // The layers turn in their own planes. Follow only the common precession
    // so the ship and the chase camera stay in the same gap at any start time.
    const yaw = ctx.dysonYaw ?? 0;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const local = (x, y, z) => add(c, v3(x * cos + z * sin, y, z * cos - x * sin));
    pts = [
      local(460, 135, 420),
      local(280, 62, 315),
      local(110, -28, 255),
      local(-85, 36, 235),
      local(-265, -8, 150),
      local(-335, 34, -140),
      local(-180, 110, -410),
    ];
    fov = 56 + 18 * Math.exp(-Math.pow((u - 0.50) / 0.22, 2));
    bank = 0.42 * Math.sin(u * Math.PI * 2.5);
    thrustBoost = 0.60 + 0.40 * Math.sin(u * Math.PI);
    camDist = 11.2;
    camElev = 2.0;
    camSide = 1.8 * framing * Math.cos(u * Math.PI * 2.0);
    lookTarget = c;
  } else if (resolvedMode === 'ringed-giant-skim') {
    const c = resolveAnchor(ctx, 'car-gas', [1760, 22, -1580]);
    const iceMoon = resolveAnchor(ctx, 'car-ice-moon', [1666, 8, -1502]);
    const dirMoon = norm(sub(iceMoon, c), v3(-0.78, -0.12, 0.62));
    pts = [
      add(c, add(scale(dirMoon, 165), v3(40, 48, 85))),
      add(c, add(scale(dirMoon, 108), v3(16, 18, 52))),
      add(c, v3(-58, 8, 68)),
      add(c, v3(12, 4, 58)),
      add(c, v3(78, 10, 18)),
      add(c, v3(108, 24, -64)),
      add(c, v3(140, 46, -138)),
    ];
    fov = 52 + 16 * Math.exp(-Math.pow((u - 0.52) / 0.24, 2));
    bank = 0.34 * Math.sin(u * Math.PI * 1.4);
    thrustBoost = 0.65 + 0.35 * Math.sin(u * Math.PI);
    camDist = 9.8;
    camElev = 1.9;
    camSide = 2.0;
    lookTarget = lerpV(iceMoon, c, smoothstep(u, 0.12, 0.45));
  } else if (resolvedMode === 'binary-bridge-skim') {
    // 天鹅座密近红蓝双星吸积桥穿掠 (bin-stars: [0, 18, -260], radius=228)
    const c = resolveAnchor(ctx, 'bin-stars', [0, 18, -260]);
    pts = [
      add(c, v3(-440, 125, 390)),
      add(c, v3(-295, 58, 285)),
      add(c, v3(-90, 14, 290)),
      add(c, v3(135, -18, 255)),
      add(c, v3(315, 24, 95)),
      add(c, v3(350, 74, -170)),
      add(c, v3(190, 120, -370)),
    ];
    fov = 54 + 18 * Math.exp(-Math.pow((u - 0.50) / 0.24, 2));
    bank = 0.36 * Math.sin(u * Math.PI * 1.6);
    thrustBoost = 0.58 + 0.42 * Math.sin(u * Math.PI);
    camDist = 11.4;
    camElev = 2.2;
    camSide = 2.0;
    lookTarget = c;
  } else if (resolvedMode === 'dune-canyon-skim') {
    // 沙丘荒漠星域：带环阿拉基斯大峡谷星 + 赤岩卫星掠影 (arr-desert: [1080, -12, 340], r=15)
    const c = resolveAnchor(ctx, 'arr-desert', [1080, -12, 340]);
    const moon = resolveAnchor(ctx, 'arr-moon', [1018, 6, 392]);
    const star = resolveAnchor(ctx, 'arr-star', [0, 16, -260]);
    const sunDir = norm(sub(star, c), v3(-0.85, 0.03, -0.52));
    const right = norm(cross(sunDir, v3(0, 1, 0)), v3(0.52, 0, -0.85));
    const up = v3(0, 1, 0);
    pts = [
      add(c, add(scale(sunDir, 82), add(scale(right, -58), scale(up, 34)))),
      add(c, add(scale(sunDir, 54), add(scale(right, -28), scale(up, 14)))),
      add(c, add(scale(sunDir, 28), add(scale(right, 8), scale(up, 5)))),
      add(c, add(scale(sunDir, 8), add(scale(right, 26), scale(up, 3)))),
      add(c, add(scale(sunDir, -24), add(scale(right, 34), scale(up, 9)))),
      add(c, add(scale(sunDir, -58), add(scale(right, 16), scale(up, 22)))),
      add(c, add(scale(sunDir, -90), add(scale(right, -22), scale(up, 38)))),
    ];
    fov = 50 + 18 * Math.exp(-Math.pow((u - 0.46) / 0.22, 2));
    bank = -0.32 * Math.sin(u * Math.PI * 1.5);
    thrustBoost = 0.60 + 0.36 * Math.sin(u * Math.PI);
    camDist = 9.4;
    camElev = 1.7;
    camSide = -1.6;
    lookTarget = lerpV(moon, c, smoothstep(u, 0.08, 0.35));
  } else if (resolvedMode === 'pulsar-jet-spiral') {
    // 船帆座高速中子脉冲星相对论双极喷流螺旋掠影 (vela-ns: [0, 16, -260], radius=155)
    const c = resolveAnchor(ctx, 'vela-ns', [0, 16, -260]);
    pts = [
      add(c, v3(-330, 195, 290)),
      add(c, v3(-240, 118, 195)),
      add(c, v3(-175, 42, 135)),
      add(c, v3(-40, -16, 205)),
      add(c, v3(175, -52, 145)),
      add(c, v3(260, 28, -95)),
      add(c, v3(185, 168, -280)),
    ];
    fov = 54 + 18 * Math.exp(-Math.pow((u - 0.50) / 0.23, 2));
    bank = 0.40 * Math.sin(u * Math.PI * 1.8);
    thrustBoost = 0.62 + 0.38 * Math.sin(u * Math.PI);
    camDist = 11.0;
    camElev = 2.1;
    camSide = 1.9;
    lookTarget = add(c, v3(0, 32 * Math.cos(u * Math.PI * 1.3), 0));
  } else if (resolvedMode === 'supergiant-corona-skim') {
    // 参宿四红超巨星日冕掠影，保持距星心至少 560 单位。
    const frame = ctx.coronaFrame ?? captureWonderDiveLaunch(resolvedMode, ctx).coronaFrame;
    pts = frame.pts;
    fov = 54 + 18 * Math.exp(-Math.pow((u - 0.50) / 0.24, 2));
    bank = -0.34 * Math.sin(u * Math.PI * 1.35);
    thrustBoost = 0.58 + 0.40 * Math.sin(u * Math.PI);
    camDist = 13.2;
    camElev = 2.5;
    camSide = -2.3;
    // Hand off to the star before the ship overtakes the aim point and the camera flips back.
    lookTarget = lerpV(frame.hot, frame.star, smoothstep(u, 0.02, 0.14));
  } else if (resolvedMode === 'trappist-resonance-run') {
    // TRAPPIST-1 共振七星连珠巡游：从宜居海星 e 切入，穿掠内星 b、超冷红矮主星安全弧线与暮光荒漠 d
    const star = resolveAnchor(ctx, 'tr1-star', [0, 12, -240]);
    const pB = resolveAnchor(ctx, 'tr1-b', [-540, 8, -110]);
    const pD = resolveAnchor(ctx, 'tr1-d', [760, -6, 120]);
    const pE = resolveAnchor(ctx, 'tr1-e', [-1060, 16, 480]);
    pts = [
      add(pE, v3(-115, 68, 120)),
      add(pE, v3(52, 22, -46)),
      add(pB, v3(-64, 34, 88)),
      add(star, v3(-185, 58, 295)),
      add(star, v3(265, 22, 265)),
      add(pD, v3(-76, 24, 62)),
      add(pD, v3(135, 78, -95)),
    ];
    fov = 50 + 18 * Math.exp(-Math.pow((u - 0.52) / 0.25, 2));
    bank = 0.34 * Math.sin(u * Math.PI * 2.1);
    thrustBoost = 0.62 + 0.36 * Math.sin(u * Math.PI);
    camDist = 10.2;
    camElev = 1.95;
    camSide = 1.75;
    const midTarget = lerpV(pE, star, smoothstep(u, 0.14, 0.50));
    lookTarget = lerpV(midTarget, pD, smoothstep(u, 0.58, 0.90));
  } else if (resolvedMode === 'oceanica-abyss-glide') {
    // 开普勒海洋世界极光掠海 (kep-22b: [980, 18, 420], r=22; kep-star: [0, 16, -280])
    const c = resolveAnchor(ctx, 'kep-22b', [980, 18, 420]);
    const star = resolveAnchor(ctx, 'kep-star', [0, 16, -280]);
    const sunDir = norm(sub(star, c), v3(-0.81, 0.0, -0.58));
    const right = norm(cross(sunDir, v3(0, 1, 0)), v3(0.58, 0, -0.81));
    const up = v3(0, 1, 0);
    const d = 48;
    pts = [
      add(c, add(scale(sunDir, d * 2.15), add(scale(right, -d * 1.15), scale(up, d * 0.72)))),
      add(c, add(scale(sunDir, d * 1.35), add(scale(right, -d * 0.42), scale(up, d * 0.28)))),
      add(c, add(scale(sunDir, d * 0.58), add(scale(right, d * 0.66), scale(up, d * 0.14)))),
      add(c, add(scale(sunDir, -d * 0.18), add(scale(right, d * 0.98), scale(up, d * 0.44)))),
      add(c, add(scale(sunDir, -d * 0.84), add(scale(right, d * 0.52), scale(up, d * 0.96)))),
      add(c, add(scale(sunDir, -d * 0.96), add(scale(right, -d * 0.36), scale(up, d * 1.24)))),
      add(c, add(scale(sunDir, -d * 0.24), add(scale(right, -d * 1.28), scale(up, d * 1.48)))),
    ];
    fov = 52 + 18 * Math.exp(-Math.pow((u - 0.46) / 0.23, 2));
    bank = -0.32 * Math.sin(u * Math.PI * 1.55);
    thrustBoost = 0.56 + 0.38 * Math.sin(u * Math.PI);
    camDist = 9.6;
    camElev = 1.85;
    camSide = -1.65;
    const auroraPole = add(c, scale(up, 18));
    lookTarget = lerpV(c, auroraPole, smoothstep(u, 0.45, 0.85) * 0.48);
  } else {
    // stargate-transit: 猎户座双生白玉圣门虫洞穿越俯冲
    const g = resolveAnchor(ctx, 'ori-gate', [-780, 18, 360]);
    const star = resolveAnchor(ctx, 'ori-star', [0, 16, -260]);
    const gateAxis = norm(sub(star, g), v3(0.78, 0.0, -0.62));
    const gateRight = norm(cross(gateAxis, v3(0, 1, 0)), v3(0.62, 0, 0.78));
    pts = [
      add(g, add(scale(gateAxis, -210), add(scale(gateRight, 42), v3(0, 28, 0)))),
      add(g, add(scale(gateAxis, -110), add(scale(gateRight, 14), v3(0, 10, 0)))),
      add(g, scale(gateAxis, -35)),
      add(g, scale(gateAxis, 0)),
      add(g, scale(gateAxis, 48)),
      add(g, add(scale(gateAxis, 140), v3(0, 14, 0))),
      add(g, add(scale(gateAxis, 260), add(scale(gateRight, -24), v3(0, 32, 0)))),
    ];
    fov = 50 + 20 * Math.exp(-Math.pow((u - 0.50) / 0.20, 2));
    bank = 0.28 * Math.sin(u * Math.PI * 2.0);
    thrustBoost = 0.50 + 0.50 * Math.exp(-Math.pow((u - 0.50) / 0.22, 2));
    camDist = 10.2;
    camElev = 1.8;
    camSide = 1.4;
    lookTarget = lerpV(g, star, smoothstep(u, 0.48, 0.85));
  }

  return finalizeDivePose(meta, u, pts, lookTarget, {
    fov,
    bank,
    thrustBoost,
    camDist,
    camElev,
    camSide,
    directionalAim: weave,
    targetWeight: weave ? .28 * framing : .55,
    lookAheadDist: 130,
  }, THREE);
}

// ---------------------------------------------------------------------------
// 通用全天体「环式电影探索视角」引擎（支持全星系每一颗天体）
// ---------------------------------------------------------------------------

/**
 * 为任意天体生成探索视角元信息（标题、看点副标题、时长）。
 */
export function getBodyShowcaseMeta(spec) {
  if (!spec) return null;
  if (isOlympusTerraces('imperial-core',spec)) return {...OLYMPUS_META};
  if (isCarinaWedge('carina-pillars',spec)) return {...CARINA_WEDGE_META};
  const name = spec.name || '深空天体';

  if (spec.id === 'bh-core' || spec.isBlackHole) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 视界吸积盘掠影`, subtitle: '引力透镜光环 · 相对论多普勒吸积盘', dur: 17.5, fovRange: [54, 72], isBodyShowcase: true };
  }
  if (spec.isDysonAnchor) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 双弧阵列全景`, subtitle: '四组错层采能弧 · 恒星极向羽流', dur: 18.0, fovRange: [56, 74], isBodyShowcase: true };
  }
  if (spec.isPulsar) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 相对论喷流螺旋巡航`, subtitle: '辐射束扫过视线时形成脉冲', dur: 17.0, fovRange: [54, 72], isBodyShowcase: true };
  }
  if (spec.isStarAnchor) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 日珥日冕低轨掠影`, subtitle: '对流米粒光球 · 等离子日珥拱弧', dur: 17.0, fovRange: [52, 70], isBodyShowcase: true };
  }
  if (spec.isGate) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 虫洞轴线穿门俯冲`, subtitle: '24 分节白玉圣环 · 亚空间事件门面', dur: 15.5, fovRange: [50, 70], isBodyShowcase: true };
  }
  if (spec.isElysanthem) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 三叶环城巡礼`, subtitle: '三叶互锁环廊 · 深蓝双锥晶体', dur: 16.5, fovRange: [50, 68], isBodyShowcase: true };
  }
  if (spec.isOutpost || spec.isStation) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 环绕巡礼`, subtitle: spec.isOutpost ? '双弧观测塔 · 金色校准弧' : '双弧港 · 开放航道', dur: 16.0, fovRange: [48, 64], isBodyShowcase: true };
  }
  if (spec.isComet) {
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 离子彗尾逆流冲核`, subtitle: '青蓝离子尾 · 尘埃尾 · 升华彗发', dur: 16.0, fovRange: [50, 68], isBodyShowcase: true };
  }
  if (spec.isAsteroidBelt) {
    if (isImperialBelt('imperial-core',spec)) return {...BELT_META};
    return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 碎岩主带低空蛇形穿梭`, subtitle: '3D 旋转小行星群 · 太阳逆光剪影', dur: 17.0, fovRange: [54, 70], isBodyShowcase: true };
  }

  switch (spec.planetType) {
    case 'gas':
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 冰晶环缝与等离子环掠影`, subtitle: spec.ring ? '卡西尼冰晶微闪环 · 电离等离子环 · 纬向云带' : '巨型反气旋风暴 · 等离子磁层环', dur: 17.0, fovRange: [50, 68], isBodyShowcase: true };
    case 'iceGiant':
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 偏心磁极极光巡航`, subtitle: '偏移磁轴极光冠 · 深蓝甲烷急流带', dur: 16.5, fovRange: [50, 68], isBodyShowcase: true };
    case 'ice':
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 南极冰泉羽流贴面飞掠`, subtitle: '土卫二式活跃冰火山喷流 · 欧罗巴张裂冰沟', dur: 16.0, fovRange: [48, 66], isBodyShowcase: true };
    case 'lava':
      if (isRiftLake('dyson-horizon',spec)) return {...RIFT_LAKE_META};
      if (isHephaistos('imperial-core',spec)) return {...HEPHAISTOS_META};
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 火山硫羽与熔岩晨昏线低掠`, subtitle: '木卫一式硫磺羽流 · 炽烈板块熔岩裂谷', dur: 16.0, fovRange: [48, 66], isBodyShowcase: true };
    case 'desert':
      if (isMesaLights('cygnus-binary',spec)) return {...MESA_META};
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 大峡谷与瑞利绯红晨昏线`, subtitle: spec.ring ? '岩尘星环掠影 · 赤铁大峡谷 · 瑞利黄昏红移' : '赤铁构造大峡谷 · 瑞利黄昏大气红移', dur: 16.0, fovRange: [48, 64], isBodyShowcase: true };
    case 'toxic':
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 泰坦琥珀霾海云顶滑翔`, subtitle: '光化学琥珀霾外层 · 硫云深层闪电', dur: 16.0, fovRange: [48, 64], isBodyShowcase: true };
    case 'moon':
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 阿波罗式盆地低掠与母星升起`, subtitle: '三轴巨型撞击盆地 · 母行星巨幕背景', dur: 15.5, fovRange: [46, 62], isBodyShowcase: true };
    case 'ecumenopolis':
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 轨道星环与夜幕灯海巡礼`, subtitle: '赤道轨道巨环 · 洲际夜幕都会光网', dur: 16.5, fovRange: [50, 66], isBodyShowcase: true };
    default:
      return { id: `body:${spec.id}`, bodyId: spec.id, name: `${name} · 环式电影轨道巡礼`, subtitle: '昼夜晨昏线 · 动态大气层与地表地貌', dur: 16.0, fovRange: [48, 64], isBodyShowcase: true };
  }
}

/**
 * 通用采样任意天体的「环式电影探索视角」航线。
 * @param {object} spec 天体规格对象（来自 STAR_SYSTEMS[i].wonders）
 * @param {number} uRaw 归一化进度 [0, 1]
 * @param {object} ctx 上下文 { wonders, starPos, systemId, THREE }
 */
import {riftPass} from '../celestial-observers/vela-lava/flight.mjs';
import {skylightTrack} from '../celestial-observers/kep-lava/trajectory.mjs';
export function sampleBodyShowcase(spec, uRaw, ctx = {}) {
  if (ctx.systemId==='ancient-gate' && spec?.id==='ori-gas') {const p=frontPass(spec,uRaw,ctx);if(p)return p;}
  if(spec?.id==='kep-lava' && ctx.systemId==='kepler-oceanica' && ctx.THREE){const body=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(body)return skylightTrack(ctx.THREE,body,spec.radius,uRaw);}
  if(spec?.id==='arr-comet' && ctx.systemId==='arrakis-dune'){const pose=arrakisCometArrival(spec,uRaw,ctx);if(pose)return pose;}
  if(spec?.id==='vela-lava'&&ctx.systemId==='vela-pulsar'&&ctx.THREE){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return riftPass(ctx.THREE,m,spec.radius,uRaw)}
  if(ctx.systemId==='arrakis-dune' && spec?.id==='arr-desert'){const pose=canyonPass(spec,uRaw,ctx); if(pose)return pose;}
  if (ctx.systemId === 'cygnus-binary' && spec?.id === 'bin-comet') {
    const pass = binaryCometPass(spec, uRaw, ctx); if (pass) return pass;
  }
  if (ctx.systemId === 'ancient-gate' && spec?.id === 'ori-comet') return orionCometFlight(spec,uRaw,ctx);
  if (ctx.systemId === 'ancient-gate' && spec?.id === 'ori-moon') {
    const pass=basinPass(spec,uRaw,ctx); if(pass)return pass;
  }
  if (!spec) return null;
  if (ctx.systemId === 'kepler-oceanica' && spec.id === 'kep-gas-moon') {
    const pose = sampleOceanicaPose(spec, uRaw, ctx);
    if (pose) return pose;
  }
  if (ctx.THREE && isDustFan(ctx.systemId,spec)) {
    const m = ctx.wonders?.find(x=>x.id===spec.id)?.mesh;
    if (m?.userData.dustFan) return sampleDustFan(ctx.THREE,m,uRaw,ctx.aspect);
  }
  if (ctx.THREE && isTwinTransit(ctx.systemId,spec)) {
    const m = ctx.wonders?.find(x=>x.id===spec.id)?.mesh;
    if (m?.userData.twinTransit) return sampleTwinTransit(ctx.THREE,m,uRaw,ctx.aspect);
  }
  if (ctx.THREE && isOuterShape(ctx.systemId,spec)) {
    const m=ctx.wonders?.find(x=>x.id===spec.id)?.mesh;
    if(m?.userData.outerShape)return sampleOuterShape(ctx.THREE,m,uRaw,ctx.aspect);
  }
  if (ctx.THREE && isImperialBelt(ctx.systemId,spec)) {
    const m=ctx.wonders?.find(x=>x.id===spec.id)?.mesh;
    if(m?.userData.beltSurvey)return sampleImperialBelt(ctx.THREE,m,uRaw,ctx.aspect);
  }
  if (ctx.THREE && isMesaLights(ctx.systemId,spec)) {
    const group=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    if(group?.userData.mesaLights)return sampleMesa(ctx.THREE,group,spec.radius,uRaw,ctx.aspect);
  }
  if (ctx.THREE && isRiftLake(ctx.systemId,spec)) {
    const T=ctx.THREE,mesh=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const center=mesh?.getWorldPosition(new T.Vector3()) ?? new T.Vector3(...spec.pos);
    const sun=mesh?.userData.riftLake?.axis ?? new T.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleRiftLake(T,center,sun,spec.radius,uRaw,ctx.aspect),riftLake:true};
  }
  if (ctx.THREE && isAshIsland(ctx.systemId,spec)) {
    const T=ctx.THREE,mesh=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const center=mesh?.getWorldPosition(new T.Vector3()) ?? new T.Vector3(...spec.pos);
    const frame=mesh?.userData.ashIsland?.basis ?? ashAxes(T,new T.Vector3(...(ctx.starPos ?? [0,18,-260])).sub(center));
    return sampleAshIsland(T,center,frame,spec.radius,uRaw,ctx.aspect);
  }
  if (ctx.THREE && isHephaistos(ctx.systemId,spec)) {
    const T=ctx.THREE,live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const center=live?.getWorldPosition(new T.Vector3()) ?? new T.Vector3(...spec.pos);
    const sun=live?.userData.hephaistosLava?.surveyAxis ?? new T.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleHephaistos(T,center,sun,spec.radius,uRaw,ctx.aspect),hephaistos:true};
  }
  const meta = getBodyShowcaseMeta(spec);
  meta.systemId = ctx.systemId || '';
  const u = clamp(Number(uRaw) || 0, 0, 1);
  const THREE = ctx?.THREE;

  if(THREE && ctx.systemId==='vela-pulsar' && spec.id==='vela-icegiant'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return velaCapFlyby(THREE,m,spec.radius,u);}
  if(THREE && ctx.systemId==='arrakis-dune' && spec.id==='arr-gas'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return stormSurvey(m,spec.radius,u);}
  if(THREE && ctx.systemId==='ancient-gate' && spec.id==='ori-ice'){const m=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;if(m)return fractureTrack(THREE,m,spec.radius,u); }
  if (THREE && isHeliosSpokes(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    return heliosSpokesPose(THREE,live?.clone() ?? new THREE.Vector3(...spec.pos),spec,u,ctx.aspect);
  }
  if (THREE && isIronBasin(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(item=>item.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleIronBasin(THREE,center,sun,u,ctx.aspect),ironBasin:true};
  }
  if (THREE && isRedSand(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(item=>item.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleRedSand(THREE,center,sun,u,ctx.aspect),redSand:true};
  }
  if (THREE && isDarkDeposit(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return darkDepositPose(THREE,center,sun,spec.radius,u,ctx.aspect);
  }
  if (THREE && isCryoVeil(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const parent=ctx.wonders?.find(w=>w.id===CRYO_VEIL_PARENT);
    const source=parent?.mesh?.position ?? (parent?.pos ? new THREE.Vector3(...parent.pos) : null);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return cryoVeilPose(THREE,center,sun,source?.clone().sub(center),spec.radius,u,ctx.aspect);
  }
  if (THREE && isFrostRebound(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const parent=ctx.wonders?.find(w=>w.id===FROST_REBOUND_PARENT);
    const source=parent?.mesh?.position ?? (parent?.pos ? new THREE.Vector3(...parent.pos) : null);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return frostReboundPose(THREE,center,sun,source?.clone().sub(center),spec.radius,u,ctx.aspect);
  }
  if (THREE && isSlideRunout(ctx.systemId,spec)) {
    const body=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const center=body?.position ?? new THREE.Vector3(...spec.pos);
    return slideRunoutPose(THREE,center,spec.radius,u,ctx.aspect);
  }
  if (THREE && isMareBreach(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const parent=ctx.wonders?.find(w=>w.id===MARE_BREACH_PARENT);
    const source=parent?.mesh?.position ?? (parent?.pos ? new THREE.Vector3(...parent.pos) : null);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,18,-260])).sub(center);
    return mareBreachPose(THREE,center,sun,source?.clone().sub(center),spec.radius,u,ctx.aspect);
  }
  if (THREE && isTidalOffset(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const parent=ctx.wonders?.find(w=>w.id===TIDAL_OFFSET_PARENT);
    const source=parent?.mesh?.position ?? (parent?.pos ? new THREE.Vector3(...parent.pos) : null);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,12,-260])).sub(center);
    return tidalOffsetPose(THREE,center,sun,source?.clone().sub(center),spec.radius,u,ctx.aspect);
  }
  if (THREE && isCassiniAsh(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const parent=ctx.wonders?.find(w=>w.id===CASSINI_PARENT);
    const source=parent?.mesh?.position ?? (parent?.pos ? new THREE.Vector3(...parent.pos) : null);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return cassiniAshPose(THREE,center,sun,source?.clone().sub(center),spec.radius,u,ctx.aspect);
  }
  if (THREE && isPaleMoon(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...paleMoonPose(THREE,center,sun,spec.radius,u,ctx.aspect),paleMoon:true};
  }
  if (THREE && isUmbraRing(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const center=live?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(...spec.pos);
    return umbraPose(THREE,center,spec,u,ctx.aspect);
  }
  if (THREE && isCarinaRing(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const authoredCenter=new THREE.Vector3(...spec.pos);
    const center=live?.getWorldPosition(new THREE.Vector3()) ?? authoredCenter;
    // The parked lens translates with the body without rotating across its
    // ring plane as simulated orbital time advances between comparisons.
    const cameraAxis=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(authoredCenter);
    return sampleCarinaRing(THREE,center,cameraAxis,spec,u,ctx.aspect);
  }
  if (THREE && isOlympus(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleOlympus(THREE,center,sun,spec,u,ctx.aspect),olympusFlow:true};
  }
  if (THREE && isCarinaWedge(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const c=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const p=ctx.wonders?.find(w=>w.id===CARINA_WEDGE_PARENT)?.mesh?.position;
    const light=new THREE.Vector3(...(ctx.starPos??[0,16,-260])).sub(c);
    return wedgePose(THREE,c,light,p?.clone().sub(c),spec.radius,u,ctx.aspect);
  }
  if (THREE && isOlympusTerraces(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const mother=ctx.wonders?.find(w=>w.id===OLYMPUS_PARENT)?.mesh?.position;
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return olympusPose(THREE,center,sun,mother?.clone().sub(center),u,ctx.aspect);
  }
  if (THREE && isBinaryFront(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
    const center=live?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...ctx.starPos).sub(center);
    return binaryFrontPose(THREE,center,sun,spec.radius,u,ctx.aspect);
  }
  if (THREE && isAmberClouds(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const light=new THREE.Vector3(...(ctx.starPos ?? [0,12,-260])).sub(center);
    return {...amberPose(THREE,center,light,spec.radius,u,ctx.aspect),amberClouds:true};
  }
  if (THREE && isCloudRelief(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    return {...sampleCloudRelief(THREE,center,spec,u,ctx.aspect),cloudRelief:true};
  }
  if (THREE && isCarinaPolar(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleCarinaPolar(THREE,center,sun,spec.radius,u,ctx.aspect),carinaPolar:true};
  }
  if (THREE && isOuterAzure(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...sampleOuterAzure(THREE,center,sun,spec.radius,u,ctx.aspect),outerAzure:true};
  }
  if (THREE && isDysonComet(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return sampleDysonComet(THREE,center,sun,u,ctx.aspect);
  }
  if (THREE && isPilgrimComet(ctx.systemId,spec)) {
    const live=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.position;
    const center=live?.clone() ?? new THREE.Vector3(...spec.pos);
    const sun=new THREE.Vector3(...(ctx.starPos ?? [0,16,-260])).sub(center);
    return {...samplePilgrimComet(THREE,center,sun,u,ctx.aspect),pilgrimComet:true};
  }
  const c = resolveAnchor(ctx, spec.id, spec.pos || [0, 0, 0]);
  const starPos = Array.isArray(ctx?.starPos)
    ? v3(ctx.starPos[0], ctx.starPos[1], ctx.starPos[2])
    : v3(0, 16, -260);

  // 指向恒星的方向矢量（确保开场率先展示光照充沛的阳面，随后掠过晨昏线进入奇观区）
  const toStarRaw = sub(starPos, c);
  const sunDir = len(toStarRaw) > 12 ? norm(toStarRaw) : v3(0.65, 0.22, 0.72);
  const worldUp = v3(0, 1, 0);
  const sunRight = norm(cross(sunDir, worldUp), v3(1, 0, 0));
  const sunUp = norm(cross(sunRight, sunDir), worldUp);

  const r = Math.max(2.5, Number(spec.radius) || 14);
  const rel = (sF, sR, sU) => add(c, add(add(scale(sunDir, sF), scale(sunRight, sR)), scale(sunUp, sU)));

  let pts;
  let lookTarget = c;
  let fov = 52;
  let bank = 0;
  let thrustBoost = 0.55;
  let camDist = Math.max(7.2, Math.min(12.2, 7.2 + r * 0.08));
  let camElev = Math.max(1.4, Math.min(2.5, 1.4 + r * 0.015));
  let camSide = 1.65;
  let targetWeight = 0.70;

  if (spec.isAsteroidBelt) {
    // 小行星带：沿环带中径贴近碎岩群蛇形穿梭，斜望恒星逆光
    const midR = ((spec.innerR || 1200) + (spec.outerR || 1600)) * 0.5;
    const beltArc = (ang, radialOff, yOff) => add(c, v3(
      Math.cos(ang) * (midR + radialOff),
      yOff,
      Math.sin(ang) * (midR + radialOff),
    ));
    pts = [
      beltArc(0.15, 110, 48),
      beltArc(0.24, 30, 14),
      beltArc(0.34, -42, -10),
      beltArc(0.45, 22, 8),
      beltArc(0.56, -34, -8),
      beltArc(0.67, 45, 18),
      beltArc(0.78, 130, 56),
    ];
    const leadPos = catmullRomCentripetal(pts, Math.min(1, u + 0.14));
    lookTarget = lerpV(leadPos, c, 0.36);
    fov = 54 + 16 * Math.sin(u * Math.PI);
    bank = 0.38 * Math.sin(u * Math.PI * 2.4);
    thrustBoost = 0.65 + 0.35 * Math.sin(u * Math.PI);
    camDist = 10.6;
    camElev = 2.1;
    camSide = 1.9;
    targetWeight = 0.58;
  } else if (spec.isComet) {
    // 彗星：沿青蓝离子尾逆流加速冲向明亮彗发，擦过彗核后大回环拉起
    const antiSun = scale(sunDir, -1);
    const tailLen = Math.min(210, Math.max(95, spec.tailLen || 160));
    pts = [
      add(c, add(scale(antiSun, tailLen * 0.92), add(scale(sunRight, 28), scale(sunUp, 22)))),
      add(c, add(scale(antiSun, tailLen * 0.55), add(scale(sunRight, 14), scale(sunUp, 9)))),
      add(c, add(scale(antiSun, tailLen * 0.24), add(scale(sunRight, 8), scale(sunUp, 4)))),
      add(c, add(scale(sunDir, r * 1.4), add(scale(sunRight, r * 2.1), scale(sunUp, r * 0.8)))),
      add(c, add(scale(sunDir, r * 4.8), add(scale(sunRight, r * 0.5), scale(sunUp, r * 2.2)))),
      add(c, add(scale(sunDir, r * 6.5), add(scale(sunRight, -r * 4.5), scale(sunUp, r * 3.8)))),
      add(c, add(scale(antiSun, tailLen * 0.35), add(scale(sunRight, -38), scale(sunUp, 28)))),
    ];
    lookTarget = lerpV(c, add(c, scale(antiSun, tailLen * 0.28)), smoothstep(u, 0.55, 0.95));
    fov = 50 + 18 * Math.exp(-Math.pow((u - 0.48) / 0.22, 2));
    bank = 0.32 * Math.sin(u * Math.PI * 1.8);
    thrustBoost = 0.62 + 0.38 * Math.sin(u * Math.PI);
    camDist = 8.8;
    camElev = 1.6;
    camSide = 1.5;
    targetWeight = 0.68;
  } else if (spec.isGate) {
    // 远古星门：沿星门-恒星轴线精准穿门俯冲
    const gateAxis = sunDir;
    const gateRight = sunRight;
    pts = [
      add(c, add(scale(gateAxis, -r * 5.8), add(scale(gateRight, r * 1.2), v3(0, r * 0.8, 0)))),
      add(c, add(scale(gateAxis, -r * 3.0), add(scale(gateRight, r * 0.4), v3(0, r * 0.28, 0)))),
      add(c, scale(gateAxis, -r * 0.9)),
      add(c, scale(gateAxis, 0)),
      add(c, scale(gateAxis, r * 1.4)),
      add(c, add(scale(gateAxis, r * 4.0), v3(0, r * 0.42, 0))),
      add(c, add(scale(gateAxis, r * 7.2), add(scale(gateRight, -r * 0.8), v3(0, r * 0.9, 0)))),
    ];
    lookTarget = lerpV(c, starPos, smoothstep(u, 0.48, 0.85));
    fov = 50 + 20 * Math.exp(-Math.pow((u - 0.50) / 0.20, 2));
    bank = 0.28 * Math.sin(u * Math.PI * 2.0);
    thrustBoost = 0.55 + 0.45 * Math.exp(-Math.pow((u - 0.50) / 0.22, 2));
    camDist = 10.0;
    camElev = 1.8;
    camSide = 1.4;
    targetWeight = 0.58;
  } else if (spec.isElysanthem) {
    // ELYSANTHEM 悬浮奇观：高雅螺旋贴环穿织，展现白玉与香槟金三叶几何交错
    pts = [
      rel(r * 3.4, -r * 2.2, r * 1.6),
      rel(r * 2.1, -r * 1.3, r * 0.7),
      rel(r * 0.6, r * 1.55, -r * 0.25),
      rel(-r * 1.2, r * 1.45, r * 0.55),
      rel(-r * 1.85, -r * 0.9, r * 1.05),
      rel(-r * 0.6, -r * 2.1, r * 0.45),
      rel(r * 2.4, -r * 1.6, r * 1.45),
    ];
    fov = 50 + 18 * Math.exp(-Math.pow((u - 0.50) / 0.24, 2));
    bank = 0.34 * Math.sin(u * Math.PI * 2.0);
    thrustBoost = 0.52 + 0.38 * Math.sin(u * Math.PI);
    camDist = 9.5;
    camElev = 1.8;
    camSide = 1.6;
    targetWeight = 0.76;
  } else if (spec.isOutpost || spec.isStation) {
    // 从朝向恒星的一侧切入，环绕双弧设施。
    const orbitR = Math.max(24, r * 2.6);
    pts = [
      rel(orbitR * 1.85, -orbitR * 1.15, orbitR * 0.82),
      rel(orbitR * 1.12, -orbitR * 0.68, orbitR * 0.36),
      rel(orbitR * 0.42, orbitR * 0.78, orbitR * 0.14),
      rel(-orbitR * 0.58, orbitR * 0.92, -orbitR * 0.18),
      rel(-orbitR * 1.05, -orbitR * 0.28, orbitR * 0.42),
      rel(-orbitR * 0.45, -orbitR * 1.22, orbitR * 0.66),
      rel(orbitR * 1.15, -orbitR * 1.05, orbitR * 0.95),
    ];
    fov = 48 + 15 * Math.exp(-Math.pow((u - 0.46) / 0.25, 2));
    bank = -0.26 * Math.sin(u * Math.PI * 1.6);
    thrustBoost = 0.48 + 0.34 * Math.sin(u * Math.PI);
    camDist = 8.6;
    camElev = 1.65;
    camSide = 1.5;
    targetWeight = 0.78;
  } else if (spec.isStarAnchor || spec.isDysonAnchor || spec.isPulsar || spec.id === 'bh-core' || spec.isBlackHole || r > 100) {
    // 恒星 / 蓝超巨星 / 戴森集群 / 脉冲星 / 黑洞：严格安全视距宏大广角弧线掠影（杜绝扎入日冕体引起白屏与 Overdraw 卡死）
    const isGiantStar = Boolean(spec.isStarAnchor || r > 100);
    const sweepR = isGiantStar ? Math.max(r * 2.28, 120) : Math.max(r * 2.05, 42);
    pts = [
      add(c, v3(-sweepR * 1.32, sweepR * 0.52, sweepR * 1.18)),
      add(c, v3(-sweepR * 1.06, sweepR * 0.28, sweepR * 0.88)),
      add(c, v3(-sweepR * 0.56, sweepR * 0.14, sweepR * 1.04)),
      add(c, v3(sweepR * 0.52, -sweepR * 0.10, sweepR * 1.02)),
      add(c, v3(sweepR * 1.08, sweepR * 0.18, sweepR * 0.42)),
      add(c, v3(sweepR * 1.04, sweepR * 0.44, -sweepR * 0.72)),
      add(c, v3(sweepR * 0.36, sweepR * 0.68, -sweepR * 1.24)),
    ];
    fov = 52 + 12 * Math.exp(-Math.pow((u - 0.50) / 0.25, 2));
    bank = -0.28 * Math.sin(u * Math.PI * 1.25);
    thrustBoost = 0.55 + 0.35 * Math.sin(u * Math.PI);
    camDist = isGiantStar ? 14.0 : 11.4;
    camElev = 2.4;
    camSide = -2.2;
    targetWeight = 0.70;
  } else if (spec.planetType === 'moon' && spec.parentId) {
    // 卫星阿波罗式低掠：先贴近三轴撞击盆地，随后让庞大的母行星在卫星地平线后轰然升起！
    const parentPos = resolveAnchor(ctx, spec.parentId, add(c, scale(sunRight, 70)));
    const toParent = norm(sub(parentPos, c), sunRight);
    const awayParent = scale(toParent, -1);
    const moonSide = norm(cross(toParent, worldUp), sunDir);
    const d0 = Math.max(11.5, r * 3.6);
    pts = [
      add(c, add(scale(awayParent, d0 * 2.2), add(scale(moonSide, -d0 * 1.2), scale(worldUp, d0 * 0.75)))),
      add(c, add(scale(awayParent, d0 * 1.45), add(scale(moonSide, -d0 * 0.65), scale(worldUp, d0 * 0.34)))),
      add(c, add(scale(awayParent, d0 * 0.98), add(scale(moonSide, d0 * 0.35), scale(worldUp, d0 * 0.14)))),
      add(c, add(scale(awayParent, d0 * 0.88), add(scale(moonSide, d0 * 0.85), scale(worldUp, d0 * 0.18)))),
      add(c, add(scale(awayParent, d0 * 1.15), add(scale(moonSide, d0 * 1.15), scale(worldUp, d0 * 0.42)))),
      add(c, add(scale(awayParent, d0 * 1.85), add(scale(moonSide, d0 * 0.75), scale(worldUp, d0 * 0.68)))),
      add(c, add(scale(awayParent, d0 * 2.55), add(scale(moonSide, -d0 * 0.25), scale(worldUp, d0 * 0.92)))),
    ];
    // 后半程略微把视线抬向母行星方向，呈现「地出」史诗感
    const parentHint = add(c, scale(toParent, r * 2.6));
    lookTarget = lerpV(c, parentHint, smoothstep(u, 0.38, 0.86) * 0.42);
    fov = 46 + 16 * Math.exp(-Math.pow((u - 0.45) / 0.24, 2));
    bank = 0.24 * Math.sin(u * Math.PI * 1.5);
    thrustBoost = 0.45 + 0.32 * Math.sin(u * Math.PI);
    camDist = 7.4;
    camElev = 1.45;
    camSide = 1.3;
    targetWeight = 0.80;
  } else if (ctx.systemId === 'betelgeuse-supergiant' && spec.id === 'bet-hotjup') {
    const path=wakeTrack(r,u,rel);pts=path.pts;lookTarget=path.aim;fov=51;targetWeight=.97;camDist=12;camElev=2.2;camSide=-1.8;bank=.06*Math.sin(u*6.28);
  } else if (spec.planetType === 'gas' || spec.planetType === 'iceGiant') {
    // 气态巨星 / 冰巨星：阳面高空入场 → 贴近冰晶星环与电离等离子环低掠 → 拉升俯瞰偏心极光冠
    const ringClear = spec.ring ? r * 2.65 : r * 1.85;
    pts = [
      rel(ringClear * 1.65, -ringClear * 0.95, r * 1.35),
      rel(ringClear * 1.18, -ringClear * 0.45, r * 0.56),
      rel(ringClear * 0.72, ringClear * 0.58, r * 0.18),
      rel(ringClear * 0.05, ringClear * 0.98, r * 0.26),
      rel(-ringClear * 0.62, ringClear * 0.82, r * 0.82),
      rel(-ringClear * 0.85, ringClear * 0.10, r * 1.52),
      rel(-ringClear * 0.25, -ringClear * 0.88, r * 1.88),
    ];
    const poleBias = add(c, scale(sunUp, r * 0.42));
    lookTarget = lerpV(c, poleBias, smoothstep(u, 0.58, 0.92));
    fov = 50 + 18 * Math.exp(-Math.pow((u - 0.48) / 0.24, 2));
    bank = -0.34 * Math.sin(u * Math.PI * 1.4);
    thrustBoost = 0.58 + 0.38 * Math.sin(u * Math.PI);
    camDist = 10.6;
    camElev = 2.05;
    camSide = -1.85;
    targetWeight = 0.74;
  } else if (spec.planetType === 'ice') {
    // 冰洋 / 欧罗巴裂纹行星：先掠过阳面冰裂地壳，随后俯冲贴近南极冰火山喷流羽幕，再从晨昏线拉起
    const d = Math.max(16, r * 2.15);
    pts = [
      rel(d * 1.95, -d * 0.95, d * 0.62),
      rel(d * 1.25, -d * 0.35, -d * 0.15),
      rel(d * 0.58, d * 0.42, -d * 0.92), // 南极冰泉喷流最佳仰拍点！
      rel(-d * 0.12, d * 0.96, -d * 0.78),
      rel(-d * 0.78, d * 0.75, -d * 0.10),
      rel(-d * 1.05, d * 0.15, d * 0.65),
      rel(-d * 0.45, -d * 0.95, d * 1.15),
    ];
    const southPole = add(c, scale(worldUp, -r * 0.85));
    lookTarget = lerpV(c, southPole, Math.sin(clamp((u - 0.18) / 0.48, 0, 1) * Math.PI) * 0.55);
    fov = 48 + 18 * Math.exp(-Math.pow((u - 0.44) / 0.22, 2));
    bank = 0.30 * Math.sin(u * Math.PI * 1.6);
    thrustBoost = 0.52 + 0.36 * Math.sin(u * Math.PI);
    camDist = 8.4;
    camElev = 1.65;
    camSide = 1.5;
    targetWeight = 0.76;
  } else if (spec.planetType === 'lava') {
    // 火山熔岩星：掠过活跃硫磺火山喷流羽，随后切入暗面炽烈熔岩裂谷网
    const d = Math.max(15, r * 2.08);
    pts = [
      rel(d * 1.85, -d * 0.85, d * 0.58),
      rel(d * 1.15, -d * 0.25, d * 0.42),
      rel(d * 0.38, d * 0.78, d * 0.28),
      rel(-d * 0.35, d * 0.96, -d * 0.08), // 晨昏线与活跃熔岩网
      rel(-d * 0.95, d * 0.62, d * 0.24),
      rel(-d * 1.12, -d * 0.22, d * 0.68),
      rel(-d * 0.32, -d * 1.18, d * 1.05),
    ];
    fov = 48 + 18 * Math.exp(-Math.pow((u - 0.46) / 0.22, 2));
    bank = -0.32 * Math.sin(u * Math.PI * 1.5);
    thrustBoost = 0.56 + 0.38 * Math.sin(u * Math.PI);
    camDist = 8.4;
    camElev = 1.65;
    camSide = -1.5;
    targetWeight = 0.76;
  } else {
    // 荒漠大峡谷 / 毒雾行星 / 城市生态行星 / 通用行星：阳面地貌 → 晨昏线瑞利红移/夜幕灯海 → 极区大回环
    const d = Math.max(16, r * (spec.ring ? 2.55 : 2.10));
    pts = [
      rel(d * 1.92, -d * 0.92, d * 0.68),
      rel(d * 1.24, -d * 0.34, d * 0.28),
      rel(d * 0.46, d * 0.72, d * 0.12),
      rel(-d * 0.28, d * 0.94, d * 0.20), // 黄金晨昏线散射切点
      rel(-d * 0.96, d * 0.58, d * 0.48),
      rel(-d * 1.10, -d * 0.28, d * 0.88),
      rel(-d * 0.22, -d * 1.20, d * 1.18),
    ];
    fov = 48 + 16 * Math.exp(-Math.pow((u - 0.48) / 0.24, 2));
    bank = -0.28 * Math.sin(u * Math.PI * 1.5);
    thrustBoost = 0.52 + 0.34 * Math.sin(u * Math.PI);
    camDist = Math.max(8.2, Math.min(10.8, 7.8 + r * 0.1));
    camElev = 1.75;
    camSide = -1.6;
    targetWeight = 0.76;
  }

  const pose = finalizeDivePose(meta, u, pts, lookTarget, {
    fov,
    bank,
    thrustBoost,
    camDist,
    camElev,
    camSide,
    targetWeight,
    lookAheadDist: Math.max(70, r * 4.5),
  }, THREE);

  // Keep the stock belt path for the ship; track one inertial sample with the exterior camera.
  if (ctx.systemId==='arrakis-dune' && spec.id==='arr-belt') return quarryPass(spec,u,ctx,pose);
  if (ctx.systemId==='arrakis-dune' && spec.id==='arr-moon') return arrMoonBasinLeg(spec,u,ctx,pose);
  // 恒星 / 蓝超巨星安全球面净空钳制（保证 shipWorld 与 camWorld 永不低于 radius * 1.85，杜绝扎入日冕白屏与黑块）
  if (spec.isStarAnchor || spec.isDysonAnchor || spec.isPulsar || spec.isBlackHole || r > 100) {
    const minSafeDist = r * 1.92;
    const clampOutside = (pt) => {
      if (!pt) return;
      const dx = pt.x - c.x;
      const dy = pt.y - c.y;
      const dz = pt.z - c.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < minSafeDist) {
        const inv = d > 1e-4 ? (minSafeDist / d) : 1;
        pt.x = c.x + (d > 1e-4 ? dx * inv : minSafeDist);
        pt.y = c.y + (d > 1e-4 ? dy * inv : 0);
        pt.z = c.z + (d > 1e-4 ? dz * inv : 0);
      }
    };
    clampOutside(pose.shipWorld);
    clampOutside(pose.camWorld);
  }
  return pose;
}
