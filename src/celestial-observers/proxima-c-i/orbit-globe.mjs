/**
 * Boreas（proxima-c-i · 比邻星冷银灰大圆弧冻原月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'proxima-c';
const BODY_ID = 'proxima-c-i';
const ROUTE_ID = 'atlas-orbit:proxima-c-i';

export function isBoreasOrbit(target, state) {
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

export function createBoreasOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBoreasOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1347568433,
    "name": "proxima-c-i-native-globe",
    "physics": {
      "radiusKm": 1510,
      "gravityG": 0.14,
      "ageGyr": 0.55,
      "atmospherePressure": 0,
      "tectonicActivity": 0.26,
      "tidalHeating": 0.7,
      "resurfacingRate": 0.64,
      "starSpectralClass": "M",
      "reliefMultiplier": 0.56
    },
    "palette": {
      "iceClean": "#eaf0f6",
      "iceSalt": "#c98f82",
      "mineralTint": "#8f463c",
      "mareDark": "#421d1a"
    }
  });
  mesh.userData.boreasNativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
