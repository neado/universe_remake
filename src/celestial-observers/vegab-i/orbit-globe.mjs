/**
 * Lyra I（vegab-i · 织女近轨低饱和硫磺火山月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-b';
const BODY_ID = 'vegab-i';
const ROUTE_ID = 'atlas-orbit:vegab-i';

export function isLyraIOrbit(target, state) {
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

export function createLyraIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createLyraIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-volcanic-atmosphere",
    "seed": 1280922161,
    "name": "vegab-i-native-globe",
    "physics": {
      "radiusKm": 1890,
      "gravityG": 0.18,
      "ageGyr": 0.45,
      "atmospherePressure": 0.02,
      "tectonicActivity": 0.42,
      "volcanism": 0.96,
      "tidalHeating": 0.95,
      "starSpectralClass": "A",
      "reliefMultiplier": 1.15
    },
    "palette": {
      "mareDark": "#282218",
      "rockBare": "#786840",
      "highlandBright": "#d6bc68",
      "mineralTint": "#c88430",
      "lavaCore": "#ff8e24",
      "atmoTint": "#c2d8e4",
      "hazeTint": "#dfd29c",
      "sunsetTint": "#e09644"
    }
  });
  mesh.userData.lyraINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
