/**
 * Horizon I（ghalo-i · 吸积尘环巨星内卫）原生 07+09 真身球体模块
 * 接入 NASA LRO 高清锐度月球全图规范（nasa-lunar-regolith）：
 * - 清晰高级的高地斜长岩 vs 平滑深冷蓝灰玄武月海（含月海皱脊）；
 * - 4 代高锐度重叠撞击坑场（告别磨皮发糊与脏垃圾球）；
 * - 第谷/哥白尼级纤锐分叉放射状粉尘长射线。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-halo';
const BODY_ID = 'ghalo-i';
const ROUTE_ID = 'atlas-orbit:ghalo-i';

export function isHorizonIOrbit(target, state) {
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

export function createHorizonIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    standard: 'nasa-lunar-regolith',
    seed: 0xdec8a4,
    name: 'ghalo-i-native-globe',
    physics: {
      radiusKm: 1840,
      gravityG: 0.19,
      ageGyr: 4.35,
      atmospherePressure: 0.0,
      tectonicActivity: 0.0,
      volcanism: 0.04,
      starSpectralClass: 'BH',
      reliefMultiplier: 1.32,
    },
    palette: {
      mareDark: '#484d57',
      rockBare: '#98948c',
      highlandBright: '#dcd9d2',
      mineralTint: '#b4a38f',
    },
  });
  mesh.userData.horizonINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
