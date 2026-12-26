/**
 * Vega-M1（vegac-i · 织女高反照灰白冰岩千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-c';
const BODY_ID = 'vegac-i';
const ROUTE_ID = 'atlas-orbit:vegac-i';

export function isVegaM1Orbit(target, state) {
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

export function createVegaM1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaM1OrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1447379761,
    "name": "vegac-i-native-globe",
    "physics": {
      "radiusKm": 1320,
      "gravityG": 0.11,
      "ageGyr": 0.2,
      "atmospherePressure": 0,
      "tectonicActivity": 0.28,
      "tidalHeating": 0.84,
      "resurfacingRate": 0.8,
      "starSpectralClass": "A",
      "reliefMultiplier": 0.52
    },
    "palette": {
      "iceClean": "#dcf2ff",
      "iceSalt": "#9ebccf",
      "mineralTint": "#4f7288",
      "mareDark": "#223645"
    }
  });
  mesh.userData.vegaM1NativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
