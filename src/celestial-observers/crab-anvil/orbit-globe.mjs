/**
 * 铁砧星 · 重元素熔炉（crab-anvil · 蟹状星云 M1 虚构火山大气行星）原生 07+09 真身球体模块
 * 接入 NASA 级火山运动耦合大气规范（nasa-volcanic-atmosphere）：
 * - 顺盛行风拖曳的扇形喷发火山灰羽流与地面阴影；
 * - 全球平流层硫酸/火山灰丝绸薄霾环流与暖橙—烟紫火山晨昏霞光；
 * - 多年代平滑玄武岩溢流古海、非对称风吹灰扇与局部破火山口熔岩湖热核（零塑料高光、零连片蜘蛛网）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-anvil';
const ROUTE_ID = 'atlas-orbit:crab-anvil';

export function isCrabAnvilOrbit(target, state) {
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

export function createCrabAnvilOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabAnvilOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    standard: 'nasa-volcanic-atmosphere',
    seed: 0x414e5649,
    name: 'crab-anvil-native-globe',
    physics: {
      radiusKm: 7000,
      gravityG: 1.46,
      ageGyr: 2.2,
      atmospherePressure: 0.34,
      tectonicActivity: 0.36,
      volcanism: 0.88,
      windErosion: 0.56,
      starSpectralClass: 'SNR',
      reliefMultiplier: 1.25,
    },
    palette: {
      mareDark: '#1c2432',
      rockBare: '#565963',
      highlandBright: '#9a958b',
      mineralTint: '#b47448',
      lavaCore: '#ff8220',
      atmoTint: '#72b8d8',
      hazeTint: '#c2cdd4',
      sunsetTint: '#de7840',
    },
  });
  mesh.userData.crabAnvilNativeOrbit = true;
  return mesh;
}
