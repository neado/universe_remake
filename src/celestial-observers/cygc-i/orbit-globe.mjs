/**
 * Swan I（cygc-i · 天鹅座中灰硅酸盐千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'cygnus-binary';
const PARENT_ID = 'cygnus-c';
const BODY_ID = 'cygc-i';
const ROUTE_ID = 'atlas-orbit:cygc-i';

export function isSwanIOrbit(target, state) {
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

export function createSwanIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSwanIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1398230577,
    "name": "cygc-i-native-globe",
    "physics": {
      "radiusKm": 1520,
      "gravityG": 0.16,
      "ageGyr": 3.9,
      "atmospherePressure": 0,
      "volcanism": 0.05,
      "starSpectralClass": "O",
      "reliefMultiplier": 1.28
    },
    "palette": {
      "mareDark": "#2e384a",
      "rockBare": "#96a0ac",
      "highlandBright": "#e0e6ee",
      "mineralTint": "#94a6be"
    }
  });
  mesh.userData.swanINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
