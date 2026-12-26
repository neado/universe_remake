/**
 * Mann I（mann-i · 卡冈图雅苍白冰灰暗褐细弧月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-mann';
const BODY_ID = 'mann-i';
const ROUTE_ID = 'atlas-orbit:mann-i';

export function isMannIOrbit(target, state) {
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

export function createMannIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createMannIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1296125489,
    "name": "mann-i-native-globe",
    "physics": {
      "radiusKm": 1640,
      "gravityG": 0.15,
      "ageGyr": 0.45,
      "atmospherePressure": 0,
      "tectonicActivity": 0.3,
      "tidalHeating": 0.72,
      "resurfacingRate": 0.65,
      "starSpectralClass": "BH",
      "reliefMultiplier": 0.6
    },
    "palette": {
      "iceClean": "#e4ecf4",
      "iceSalt": "#c49d76",
      "mineralTint": "#8c5332",
      "mareDark": "#3f2214"
    }
  });
  mesh.userData.mannINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
