/**
 * Vega-M2（vegac-ii · 织女暗灰蓝古冰壳细弧月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-c';
const BODY_ID = 'vegac-ii';
const ROUTE_ID = 'atlas-orbit:vegac-ii';

export function isVegaM2Orbit(target, state) {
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

export function createVegaM2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaM2OrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1447379762,
    "name": "vegac-ii-native-globe",
    "physics": {
      "radiusKm": 1710,
      "gravityG": 0.17,
      "ageGyr": 0.85,
      "atmospherePressure": 0,
      "tectonicActivity": 0.2,
      "tidalHeating": 0.62,
      "resurfacingRate": 0.54,
      "starSpectralClass": "A",
      "reliefMultiplier": 0.62
    },
    "palette": {
      "iceClean": "#d4e2ec",
      "iceSalt": "#b57b5c",
      "mineralTint": "#7e3c26",
      "mareDark": "#381910"
    }
  });
  mesh.userData.vegaM2NativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
