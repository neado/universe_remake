/**
 * cygd-i 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'cygnus';
const PARENT_ID = 'cygnus-d';
const BODY_ID = 'cygd-i';
const ROUTE_ID = 'atlas-orbit:cygd-i';

export function isCygnusM1Orbit(target, state) {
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

export function createCygnusM1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusM1OrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1129924401,
    "name": "cygd-i-native-globe",
    "physics": {
      "radiusKm": 1720,
      "gravityG": 0.16,
      "ageGyr": 0.22,
      "atmospherePressure": 0,
      "tectonicActivity": 0.34,
      "tidalHeating": 0.86,
      "resurfacingRate": 0.8,
      "starSpectralClass": "O",
      "reliefMultiplier": 0.58
    },
    "palette": {
      "iceClean": "#d6f0ff",
      "iceSalt": "#8cb4cc",
      "mineralTint": "#486e88",
      "mareDark": "#1e3648"
    }
  });
  mesh.userData.cygnusM1NativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
