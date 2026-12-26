/**
 * Cygnus M2（cygd-ii · 天鹅座深铁炭黑玄武千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'cygnus-binary';
const PARENT_ID = 'cygnus-d';
const BODY_ID = 'cygd-ii';
const ROUTE_ID = 'atlas-orbit:cygd-ii';

export function isCygnusM2Orbit(target, state) {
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

export function createCygnusM2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusM2OrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1129924402,
    "name": "cygd-ii-native-globe",
    "physics": {
      "radiusKm": 1280,
      "gravityG": 0.12,
      "ageGyr": 4.3,
      "atmospherePressure": 0,
      "volcanism": 0.04,
      "starSpectralClass": "O",
      "reliefMultiplier": 1.36
    },
    "palette": {
      "mareDark": "#2c323e",
      "rockBare": "#7c8492",
      "highlandBright": "#c8d0da",
      "mineralTint": "#7a8a9e"
    }
  });
  mesh.userData.cygnusM2NativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
