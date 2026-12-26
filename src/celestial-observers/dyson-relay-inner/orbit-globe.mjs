/**
 * 聚能熔岩前哨星（dyson-relay-inner · Helios-IX F2V 戴森内轨炙烤岩质行星）原生 07+09 真身球体模块
 *
 * V25 太空摄影级固态天体引擎重铸（1536×768 HalfFloat 演化高度场 + 16 步真投影 + Pike/Croft 非对称陨坑）：
 * - 彻底告别 V4 塑料揉皱浮雕、左侧石膏球暗渐变与孤立小圆坑；
 * - 暗青黑曜隆起盾高原与多期阶梯熔岩海（打破“深色=低平”，含古陆孤峰 Kipuka，严格 C¹ 无锯齿淹没）；
 * - 2 条雄伟弧形板块褶皱造山链 + 单条斜向蜿蜒阶梯构造古裂谷（带短支岔，绝无人工交叉疤）+ 4 座宽缓盾火山；
 * - 真实 Pike/Croft 非对称多级退化陨坑 + 1 座年轻放射坑（0% 硬归零原色天窗 + 暗晕穿孔嵌入坑）+ 四频 GPU 锐利微坑；
 * - 昼面极内敛暗红缝点 × 夜面锐利炽热热流 × 稀薄暖金热气羽化外晕。
 */

import { createPhotorealSolidWorld } from '../../scene/photoreal-solid-worlds.js';

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-relay-inner';
const ROUTE_ID = 'atlas-orbit:dyson-relay-inner';

export function isDysonRelayInnerOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

/** 创建 聚能熔岩前哨星 (dyson-relay-inner) 原生 07/09 真身球体 */
export function createDysonRelayInnerOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonRelayInnerOrbitGlobe: invalid radius ${radius}`);
  }

  const mesh = createPhotorealSolidWorld(THREE, radius, {
    archetype: 'scorched-obsidian',
    presetId: 'dyson-relay-inner-v25',
    name: 'dyson-relay-inner-native-globe',
    seed: 0x44595249,
    width: 1536,
    height: 768,
    heightScale: 0.0052,
    craterDensity: 0.48,
    microDensity: 0.64,
    lavaGlow: 0.86,
    atmoLimb: 0.16,
    atmoIntensity: 0.16,
    atmoThicknessRatio: 1.038,
    physics: {
      radiusKm: 6200,
      gravityG: 1.08,
      ageGyr: 2.8,
      atmospherePressure: 0.08,
      tectonicActivity: 0.64,
      volcanism: 0.72,
      windErosion: 0.35,
      starSpectralClass: 'F',
    },
    palette: {
      highlandA: '#a67652',
      highlandB: '#7e4b36',
      transitionCol: '#5f473c',
      darkA: '#2d3342',
      darkB: '#3d3036',
      excavCol: '#cca27c',
      lavaCore: '#ff7218',
      atmoTint: '#dca874',
      sunsetTint: '#e4642a',
    },
    // 专属地质蓝图：高低错落黑曜玄武省（柔和反照率反差 + 碎裂半岛，彻底告别漆黑孤立墨团！）
    basins: [
      { lon: 8, lat: 24, rad: 18.5, sx: 1.24, sy: 0.92, rot: -0.25, ti: 0.78, tiVar: 0.28, feoTarget: 0.80, lava: +0.10, rim: 0.18, rimArc: 0.78, lobes: 5, coastJagged: 0.72, elevatedPlateau: true },
      { lon: -28, lat: -14, rad: 15.8, sx: 1.12, sy: 1.18, rot: 0.35, ti: 0.34, tiVar: 0.30, feoTarget: 0.78, lava: -0.15, rim: 0.20, rimArc: 0.84, lobes: 5, coastJagged: 0.68 },
      { lon: 42, lat: -18, rad: 14.2, sx: 0.96, sy: 1.14, rot: -0.18, ti: 0.66, tiVar: 0.28, feoTarget: 0.76, lava: -0.14, rim: 0.12, rimArc: 0.65, lobes: 4, coastJagged: 0.70 },
      { lon: -118, lat: 18, rad: 21.0, sx: 1.12, sy: 0.96, rot: 0.20, ti: 0.52, tiVar: 0.30, feoTarget: 0.80, lava: -0.16, rim: 0.22, rimArc: 0.86, lobes: 5, coastJagged: 0.66 },
      { lon: 142, lat: -8, rad: 17.5, sx: 1.05, sy: 1.02, rot: -0.32, ti: 0.70, tiVar: 0.28, feoTarget: 0.76, lava: +0.08, rim: 0.15, rimArc: 0.72, lobes: 4, coastJagged: 0.68, elevatedPlateau: true },
    ],
    // 2 条弧形造山山脉链 + 1 条雄伟斜向阶梯古裂谷（带短支岔与清晰深隙微熔岩脉！）
    tectonics: [
      { startLon: -52, startLat: 30, endLon: 6, endLat: 4, halfWidthDeg: 3.1, depth: 0.155, isMountainChain: true, brightWall: 0.20, seedPhase: 1.6 },
      { startLon: 12, startLat: -42, endLon: 56, endLat: 6, halfWidthDeg: 2.7, depth: 0.135, isMountainChain: true, brightWall: 0.16, seedPhase: 3.8 },
      { startLon: -36, startLat: -22, endLon: 28, endLat: 12, halfWidthDeg: 1.45, depth: 0.152, shoulderH: 0.056, wobbleAmp: 0.040, isMountainChain: false, lavaStrength: 0.94, brightWall: 0.28, seedPhase: 2.4 },
      { startLon: -2, startLat: -6, endLon: 34, endLat: -24, halfWidthDeg: 0.92, depth: 0.098, shoulderH: 0.036, wobbleAmp: 0.026, isMountainChain: false, lavaStrength: 0.78, brightWall: 0.20, seedPhase: 5.1 },
    ],
    volcanoes: [
      { lon: -16, lat: 14, shieldRadDeg: 6.2, calderaRadDeg: 1.25, heightAmp: 0.125, calderaDepth: 0.095, lavaLake: 0.78, plumeReachMul: 2.0, plumeTint: 0.24 },
      { lon: 20, lat: -18, shieldRadDeg: 5.8, calderaRadDeg: 1.15, heightAmp: 0.118, calderaDepth: 0.090, lavaLake: 0.72, plumeReachMul: 1.8, plumeTint: 0.28 },
      { lon: 48, lat: 12, shieldRadDeg: 5.2, calderaRadDeg: 1.05, heightAmp: 0.105, calderaDepth: 0.084, lavaLake: 0.64, plumeReachMul: 1.7, plumeTint: 0.22 },
      { lon: -46, lat: -26, shieldRadDeg: 6.6, calderaRadDeg: 1.35, heightAmp: 0.122, calderaDepth: 0.092, lavaLake: 0.70, plumeReachMul: 1.9, plumeTint: 0.26 },
    ],
    rayHeroes: [
      { lon: -14, lat: -28, rad: 1.75, depth: 0.104, rim: 0.088, peak: 0.084, fresh: 0.74, excavTint: 0.84, rayReach: 0.42, rayStrength: 0.64, avoidAz: -1.1, seedTag: 211 },
    ],
  });

  mesh.userData.dysonRelayInnerNativeOrbit = true;
  return mesh;
}
