/**
 * 天鹅座 b（Cygnus b）双星熔岩行星原生 07+09 旗舰精雕球体（V25 太空摄影级双星双色真投影版）。
 *
 * 物理特色：
 *   - 蓝白冷主星 B（#8cdfff）与橙暖伴星 A（#ffba7e）独立双 16 步高度场自阴影射线步进，
 *     呈现真实“蓝影暖补 / 暖影冷照”双色阴影光学；
 *   - 深炭黑曜断裂地壳 × 暗银灰火山灰古陆 × 板块张裂炽热岩浆主裂谷与 2 座活跃破火山口熔岩湖；
 *   - 真实 Pike/Croft 非对称陨石坑 × 四频 GPU 锐利微坑 × Hapke 干燥岩石漫反射（零塑料高光）。
 *
 * 对外契约完整保留：
 *   - isCygnusBOrbit(target, state)
 *   - createCygnusBOrbitGlobe(THREE, radius)
 *   - mesh.name = 'cygnus-b-native-globe'
 *   - mesh.userData = { cygnusBNativeOrbit: true, nativeTrueFormGlobe: true }
 */

import { createPhotorealSolidWorld } from '../../scene/photoreal-solid-worlds.js';

const SYSTEM_ID = 'cygnus-binary';
const BODY_ID = 'cygnus-b';
const ROUTE_ID = 'atlas-orbit:cygnus-b';

export function isCygnusBOrbit(target, state) {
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

export function createCygnusBOrbitGlobe(THREE, radius) {
  if (!THREE || !(Number.isFinite(radius) && radius > 0)) {
    throw new RangeError(`createCygnusBOrbitGlobe: invalid radius ${radius}`);
  }

  const mesh = createPhotorealSolidWorld(THREE, radius, {
    archetype: 'scorched-obsidian',
    presetId: 'cygnus-b-v25',
    name: 'cygnus-b-native-globe',
    seed: 0x43594742,
    width: 1536,
    height: 768,
    heightScale: 0.0052,
    craterDensity: 0.36,
    microDensity: 0.56,
    lavaGlow: 0.94,
    dualStar: true,
    lightVec: new THREE.Vector3(-0.62, 0.38, 0.68),
    lightVec2: new THREE.Vector3(0.66, -0.26, 0.70),
    atmoLimb: 0.14,
    atmoIntensity: 0.15,
    atmoThicknessRatio: 1.036,
    physics: {
      radiusKm: 7100,
      gravityG: 1.32,
      ageGyr: 1.9,
      atmospherePressure: 0.06,
      tectonicActivity: 0.82,
      volcanism: 0.92,
      starSpectralClass: 'B',
    },
    palette: {
      highlandA: '#545b68',     // 深沉银灰火山灰古陆（告别过曝白球！）
      highlandB: '#443d48',     // 焦烤石板暗紫高地
      transitionCol: '#36323c', // 暗炭火山灰宽过渡带
      darkA: '#232834',         // 深青炭黑曜玄武地壳（非黑洞死黑！）
      darkB: '#32262c',         // 灼热氧化暗褐玄武
      excavCol: '#8a98ae',      // 新鲜断裂硅酸盐亮崖
      lavaCore: '#ff6e14',      // 活跃张裂岩浆湖炽橙核心
      starTint: '#9edbff',      // 蓝白冷主星 B
      starTint2: '#ffb474',     // 橙暖伴星 A
      atmoTint: '#78b8dc',
      sunsetTint: '#e87a3c',
    },
    basins: [
      { lon: -12, lat: 12, rad: 20.5, sx: 1.28, sy: 0.90, rot: -0.32, ti: 0.28, tiVar: 0.28, feoTarget: 0.80, lava: -0.16, rim: 0.20, rimArc: 0.82, lobes: 5, coastJagged: 0.72 },
      { lon: 28, lat: -14, rad: 16.5, sx: 1.06, sy: 1.18, rot: 0.28, ti: 0.68, tiVar: 0.28, feoTarget: 0.78, lava: +0.09, rim: 0.18, rimArc: 0.78, lobes: 5, coastJagged: 0.68, elevatedPlateau: true },
      { lon: -42, lat: -22, rad: 14.0, sx: 1.14, sy: 0.98, rot: 0.14, ti: 0.45, tiVar: 0.28, feoTarget: 0.76, lava: -0.15, rim: 0.14, rimArc: 0.70, lobes: 4, coastJagged: 0.68 },
      { lon: 135, lat: 16, rad: 22.0, sx: 1.15, sy: 0.94, rot: -0.22, ti: 0.36, tiVar: 0.28, feoTarget: 0.80, lava: -0.16, rim: 0.20, rimArc: 0.80, lobes: 5, coastJagged: 0.68 },
    ],
    // 板块张裂活跃岩浆主裂谷 + 断裂支谷 + 冷却黑曜造山脊
    tectonics: [
      { startLon: -46, startLat: -12, endLon: 36, endLat: 18, halfWidthDeg: 1.65, depth: 0.162, shoulderH: 0.058, wobbleAmp: 0.044, isMountainChain: false, lavaStrength: 1.00, brightWall: 0.24, seedPhase: 1.3 },
      { startLon: -6, startLat: 4, endLon: 24, endLat: -34, halfWidthDeg: 1.08, depth: 0.118, shoulderH: 0.040, wobbleAmp: 0.030, isMountainChain: false, lavaStrength: 0.92, brightWall: 0.18, seedPhase: 3.9 },
      { startLon: -24, startLat: 36, endLon: 38, endLat: 24, halfWidthDeg: 2.8, depth: 0.145, isMountainChain: true, brightWall: 0.20, seedPhase: 6.2 },
    ],
    volcanoes: [
      { lon: -8, lat: 6, shieldRadDeg: 6.4, calderaRadDeg: 1.65, heightAmp: 0.112, calderaDepth: 0.102, lavaLake: 0.94, plumeReachMul: 2.1, plumeTint: 0.22 },
      { lon: 22, lat: -18, shieldRadDeg: 5.6, calderaRadDeg: 1.45, heightAmp: 0.106, calderaDepth: 0.096, lavaLake: 0.88, plumeReachMul: 1.9, plumeTint: 0.26 },
      { lon: -36, lat: 24, shieldRadDeg: 4.8, calderaRadDeg: 1.15, heightAmp: 0.096, calderaDepth: 0.085, lavaLake: 0.72, plumeReachMul: 1.6, plumeTint: 0.20 },
    ],
    rayHeroes: [
      { lon: 34, lat: 28, rad: 1.55, depth: 0.098, rim: 0.084, peak: 0.072, fresh: 0.66, excavTint: 0.82, rayReach: 0.34, rayStrength: 0.48, avoidAz: 0.8, seedTag: 509 },
    ],
  });

  mesh.userData.cygnusBNativeOrbit = true;
  return mesh;
}
