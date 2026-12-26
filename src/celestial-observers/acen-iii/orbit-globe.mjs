/**
 * acen-iii 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'alpha-cen-ab';
const BODY_ID = 'acen-iii';
const ROUTE_ID = 'atlas-orbit:acen-iii';

export function isTolimanIIIOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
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

export function createTolimanIIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTolimanIIIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1094927667,
    "name": "acen-iii-native-globe",
    "physics": {
      "radiusKm": 1310,
      "gravityG": 0.12,
      "ageGyr": 4.5,
      "atmospherePressure": 0,
      "volcanism": 0.03,
      "starSpectralClass": "K",
      "reliefMultiplier": 1.4
    },
    "palette": {
      "mareDark": "#2a282c",
      "rockBare": "#76706a",
      "highlandBright": "#c0bab2",
      "mineralTint": "#948678"
    }
  });
  mesh.userData.tolimanIIINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
