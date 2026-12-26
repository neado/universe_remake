/**
 * Gargantua Edmunds（gargantua-edmunds · 埃德蒙兹褐砂岩荒漠峡谷星） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-edmunds';
const ROUTE_ID = 'atlas-orbit:gargantua-edmunds';

export function isEdmundsOrbit(target, state) {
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

export function createEdmundsOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createEdmundsOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-mars-arid",
    "seed": 1162104149,
    "name": "gargantua-edmunds-native-globe",
    "physics": {
      "radiusKm": 7200,
      "gravityG": 0.96,
      "ageGyr": 3.8,
      "atmospherePressure": 0.58,
      "tectonicActivity": 0.34,
      "volcanism": 0.14,
      "windErosion": 0.72,
      "starSpectralClass": "BH",
      "reliefMultiplier": 0.96
    },
    "palette": {
      "sandBright": "#e8c494",
      "sandDark": "#b27f52",
      "mareDark": "#444654",
      "atmoTint": "#8cb8de",
      "sunsetTint": "#e2965a"
    }
  });
  mesh.userData.edmundsNativeOrbit = true;
  return mesh;
}
