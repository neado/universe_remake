/**
 * Keel I（carc-i · 船底座暗赭玄武岩千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-c';
const BODY_ID = 'carc-i';
const ROUTE_ID = 'atlas-orbit:carc-i';

export function isKeelIOrbit(target, state) {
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

export function createKeelIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1262830897,
    "name": "carc-i-native-globe",
    "physics": {
      "radiusKm": 1340,
      "gravityG": 0.14,
      "ageGyr": 4.1,
      "atmospherePressure": 0,
      "volcanism": 0.06,
      "starSpectralClass": "B",
      "reliefMultiplier": 1.3
    },
    "palette": {
      "mareDark": "#362e30",
      "rockBare": "#8c7e74",
      "highlandBright": "#d2c8be",
      "mineralTint": "#a68068"
    }
  });
  mesh.userData.keelINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
