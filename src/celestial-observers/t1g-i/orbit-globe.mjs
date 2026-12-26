/**
 * Glacies（t1g-i · TRAPPIST-1g 暗红褐冻岩千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'trappist-1';
const PARENT_ID = 'trappist-1g';
const BODY_ID = 't1g-i';
const ROUTE_ID = 'atlas-orbit:t1g-i';

export function isGlaciesOrbit(target, state) {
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

export function createGlaciesOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createGlaciesOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1412515633,
    "name": "t1g-i-native-globe",
    "physics": {
      "radiusKm": 1620,
      "gravityG": 0.16,
      "ageGyr": 0.4,
      "atmospherePressure": 0,
      "tectonicActivity": 0.3,
      "tidalHeating": 0.8,
      "resurfacingRate": 0.75,
      "starSpectralClass": "M",
      "reliefMultiplier": 0.58
    },
    "palette": {
      "iceClean": "#d6ecf8",
      "iceSalt": "#b88c6a",
      "mineralTint": "#854e34",
      "mareDark": "#3b2016"
    }
  });
  mesh.userData.glaciesNativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
