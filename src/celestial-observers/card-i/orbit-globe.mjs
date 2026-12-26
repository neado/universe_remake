/**
 * Argos I（card-i · 船底座暗灰褐矿物千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-i';
const ROUTE_ID = 'atlas-orbit:card-i';

export function isArgosIOrbit(target, state) {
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

export function createArgosIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1095911217,
    "name": "card-i-native-globe",
    "physics": {
      "radiusKm": 1680,
      "gravityG": 0.18,
      "ageGyr": 4.4,
      "atmospherePressure": 0,
      "volcanism": 0.02,
      "starSpectralClass": "B",
      "reliefMultiplier": 1.38
    },
    "palette": {
      "mareDark": "#323a4a",
      "rockBare": "#8a929e",
      "highlandBright": "#d6dde6",
      "mineralTint": "#8e9eb2"
    }
  });
  mesh.userData.airless = true;
  return mesh;
}
