/**
 * 弧光生态花园星（dyson-garden · ELYSANTHEM 戴森阵列温润恒温生态圈行星）原生 07+09 真身球体模块
 * 接入 NASA 地球轨道遥感规范（nasa-living-earth）：
 * - 6 大真实大气云层环流结构（ITCZ 热带对流团 / 副高晴空带 / 紧致小风眼台风 / 中纬逗号冷锋云墙 / 寒带冷空气云街 / 极地薄云）；
 * - 44% 自然大洲与 7 类太空地表规范（雨林/森林/草原/撒哈拉风蚀沙漠与砾漠盐湖/褶皱山链与丝状雪线/大陆架珊瑚浅滩与河口泥沙羽/极地冰盖）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-garden';
const ROUTE_ID = 'atlas-orbit:dyson-garden';

export function isDysonGardenOrbit(target, state) {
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

export function createDysonGardenOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonGardenOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaSurfaceGlobe(THREE, radius, {
    standard: 'nasa-living-earth',
    seed: 0x44594741,
    name: 'dyson-garden-native-globe',
    physics: {
      radiusKm: 7500,
      gravityG: 1.02,
      ageGyr: 3.9,
      atmospherePressure: 1.08,
      tectonicActivity: 0.80,
      rainfall: 0.76,
      liquidCoverage: 0.56,
      iceCoverage: 0.34,
      windErosion: 0.72,
      starSpectralClass: 'F',
      reliefMultiplier: 0.88,
    },
    palette: {
      deepSea: '#04183d',
      midSea: '#0b3c7d',
      shallowSea: '#17a4b5',
      rainforest: '#143c20',
      forest: '#2b5b2a',
      savanna: '#788244',
      sandBright: '#d6b280',
      sandDark: '#9a6b42',
      rockBare: '#6e6860',
      atmoTint: '#4ea8ff',
      sunsetTint: '#e0844c',
    },
    cityLights: 0.68,
  });
}
