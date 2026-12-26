/**
 * Sirius IV（sirius-4 · 天狼星 A/B 双星系富甲烷超临界冰巨星）原生 07+09 真身球体模块
 * 接入 NASA 卡西尼/航海家/哈勃级 气态与冰巨星物理化学多层流体引擎（createNasaGasGiantGlobe）：
 * - 由质量/引力、自转周期、形成演化（ice-giant-core）、CH4/H2S 元素组成与 A1V 光谱驱动；
 * - 3 层垂直立体云顶：深层甲烷吸收 -> 中层 5 级丝绒流体急流微丝 -> 顶层发丝级超细纯白甲烷冰晶卷云与微弱云影。
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-4';
const ROUTE_ID = 'atlas-orbit:sirius-4';

export function isSirius4Orbit(target, state) {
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

export function createSirius4OrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSirius4OrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    seed: 0x4f78c8,
    name: 'sirius-4-native-globe',
    physics: {
      massEarth: 18.4,
      radiusKm: 24200,
      gravityG: 1.18,
      rotationHours: 15.8,
      equilibriumTempK: 85,
      internalHeatFlux: 0.72,
      metallicitySolar: 55,
      formation: 'ice-giant-core',
      starSpectralClass: 'A',
      elements: { CH4: 0.90, H2S: 0.42, NH3: 0.14, tholin: 0.12 },
    },
    greatSpot: {
      lon: 2.02,
      lat: -0.22,
      rx: 0.21,
      ry: 0.102,
      strength: 0.86,
    },
  });
}
