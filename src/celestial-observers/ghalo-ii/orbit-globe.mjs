/**
 * Horizon II（ghalo-ii · 吸积尘环巨星外侧冰岩卫星）原生 07+09 真身球体模块
 *
 * V25 太空摄影级固态天体引擎重铸（1536×768 HalfFloat 演化高度场 + 16 步真投影 + Pike/Croft 非对称陨坑）：
 * - 彻底粉碎旧版“两头棕色喷漆 + 中间白带 + 人工 X 伤疤”复活节彩蛋感；
 * - 对标 NASA 新视野号（冥王星/冥卫一 Charon）× 谷神星 × LRO 实拍质感：
 *   1. 犬牙交错碎裂海岸的不对称冷冰青平滑重塑大盆地（内藏极细腻冰对流多边形与极克制水冰微晶反光）；
 *   2. 非对称暖赤褐/古铜托林沉积高原（含高低错落暗冰断块山链，打破暗区发平）× 温润浅米灰过渡台地；
 *   3. 单条宏伟斜向蜿蜒解析峭壁冰岩大裂谷（Serenity Chasma 级，带短阶梯支岔，零 X 交叉）；
 *   4. 东北托林高原年轻洁净蓝白水冰辐射大坑（0% 硬归零原色托林天窗 + 后撞穿孔小坑 + GPU 多态极坐标冰霜羽丝）；
 *   5. 真实 Pike/Croft 非对称多级退化冰岩环山群 + 四频 GPU 锐利冰岩微坑 + 16 步晨昏刀锋真投影。
 */

import { createPhotorealSolidWorld } from '../../scene/photoreal-solid-worlds.js';

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-halo';
const BODY_ID = 'ghalo-ii';
const ROUTE_ID = 'atlas-orbit:ghalo-ii';

/**
 * 判断当前 07/09 目标是否为吸积尘环巨星的卫星 Horizon II（ghalo-ii）。
 */
export function isHorizonIIOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

/** 创建 Horizon II (ghalo-ii) 原生 07/09 真身球体 */
export function createHorizonIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIIOrbitGlobe: invalid radius ${radius}`);
  }

  const mesh = createPhotorealSolidWorld(THREE, radius, {
    archetype: 'cryo-tholin',
    subType: 'charon-tholin',
    presetId: 'ghalo-ii-v25',
    name: 'ghalo-ii-native-globe',
    seed: 0x49c38e4,
    width: 1536,
    height: 768,
    heightScale: 0.0050,
    craterDensity: 0.72,
    microDensity: 0.84,
    iceGlint: 0.062,
    airless: true,
    attachAtmosphere: false,
    earthshine: 0.056,
    physics: {
      radiusKm: 1320,
      gravityG: 0.09,
      ageGyr: 3.9,
      atmospherePressure: 0.0,
      tectonicActivity: 0.56,
      volcanism: 0.08,
      starSpectralClass: 'BH',
    },
    palette: {
      highlandA: '#cadbe4',     // 明亮清冷冰青银白重塑冰原
      highlandB: '#b8aa98',     // 温润浅米灰冰岩高地
      transitionCol: '#867164', // 淡琥珀霜尘过渡台地
      darkA: '#563628',         // 暖赤褐古铜托林暗陆
      darkB: '#3a2c32',         // 深紫褐冷暗托林沉积
      excavCol: '#e4f2fc',      // 洁净新鲜蓝白水冰挖掘
      starTint: '#ffebd0',
    },
    // 非对称重塑冷冰盆地（碎裂海岸！）+ 暗赤褐托林高地盆地（打破对称条带！）
    basins: [
      { lon: -24, lat: -10, rad: 20.5, sx: 1.18, sy: 0.94, rot: 0.24, ti: 0.84, tiVar: 0.20, feoTarget: 0.04, lava: -0.10, rim: 0.16, rimArc: 0.78, lobes: 5, coastJagged: 0.68, iceResurface: true },
      { lon: 22, lat: 28, rad: 19.0, sx: 1.16, sy: 0.90, rot: -0.22, ti: 0.24, tiVar: 0.26, feoTarget: 0.88, lava: +0.08, rim: 0.14, rimArc: 0.70, lobes: 5, coastJagged: 0.66, elevatedPlateau: true },
      { lon: 38, lat: -22, rad: 15.5, sx: 1.06, sy: 1.12, rot: 0.30, ti: 0.42, tiVar: 0.24, feoTarget: 0.82, lava: -0.11, rim: 0.16, rimArc: 0.76, lobes: 4, coastJagged: 0.62 },
      { lon: -126, lat: 14, rad: 22.0, sx: 1.12, sy: 0.96, rot: -0.15, ti: 0.80, tiVar: 0.22, feoTarget: 0.05, lava: -0.10, rim: 0.15, rimArc: 0.74, lobes: 5, coastJagged: 0.64, iceResurface: true },
    ],
    // 单条宏伟斜向蜿蜒冰岩大裂谷（Serenity Chasma 级，显著深切峭壁与亮冰崖，绝无人工 X 叉！）+ 暗托林高原断块冰山链
    tectonics: [
      { startLon: -38, startLat: -18, endLon: 28, endLat: 18, halfWidthDeg: 1.65, depth: 0.162, shoulderH: 0.062, wobbleAmp: 0.040, isMountainChain: false, lavaStrength: 0.0, brightWall: 0.56, seedPhase: 1.9 },
      { startLon: 0, startLat: 2, endLon: 36, endLat: -10, halfWidthDeg: 1.02, depth: 0.104, shoulderH: 0.038, wobbleAmp: 0.024, isMountainChain: false, lavaStrength: 0.0, brightWall: 0.42, seedPhase: 4.7 },
      { startLon: -6, startLat: 24, endLon: 48, endLat: 40, halfWidthDeg: 2.8, depth: 0.132, isMountainChain: true, brightWall: 0.26, seedPhase: 6.4 },
    ],
    // 东北托林高原年轻洁净蓝白水冰辐射大坑（带原色托林天窗 + 多态冰霜羽丝）+ 南半球中央峰阶梯大坑
    rayHeroes: [
      { lon: 14, lat: 18, rad: 1.88, depth: 0.106, rim: 0.090, peak: 0.092, fresh: 0.90, excavTint: 0.98, rayReach: 0.54, rayStrength: 0.84, avoidAz: -2.1, seedTag: 307 },
      { lon: -10, lat: -32, rad: 2.15, depth: 0.112, rim: 0.092, peak: 0.088, fresh: 0.56, excavTint: 0.86, rayReach: 0.32, rayStrength: 0.42, avoidAz: 1.4, seedTag: 419 },
    ],
  });

  mesh.userData.horizonIINativeOrbit = true;
  return mesh;
}
