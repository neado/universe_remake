/**
 * Taurus I（cfrost-i · 蟹状星云冷青灰细弧冰月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'crab-nebula';
const PARENT_ID = 'crab-frost';
const BODY_ID = 'cfrost-i';
const ROUTE_ID = 'atlas-orbit:cfrost-i';

export function isTaurusIOrbit(target, state) {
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

export function createTaurusIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTaurusIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1128682033,
    "name": "cfrost-i-native-globe",
    "physics": {
      "radiusKm": 1380,
      "gravityG": 0.12,
      "ageGyr": 0.32,
      "atmospherePressure": 0,
      "tectonicActivity": 0.22,
      "tidalHeating": 0.76,
      "resurfacingRate": 0.68,
      "starSpectralClass": "SNR",
      "reliefMultiplier": 0.58
    },
    "palette": {
      "iceClean": "#d8f2fc",
      "iceSalt": "#9d8ea8",
      "mineralTint": "#6b4d6e",
      "mareDark": "#2f2036"
    }
  });
  mesh.userData.airless = true;
  return mesh;
}
