/**
 * Canis I（sir3-i · 天狼星银灰玄武月海千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'sirius';
const PARENT_ID = 'sirius-3';
const BODY_ID = 'sir3-i';
const ROUTE_ID = 'atlas-orbit:sir3-i';

export function isCanisIOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset !== true || sys.procedural)) return false;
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

export function createCanisIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCanisIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1397314097,
    "name": "sir3-i-native-globe",
    "physics": {
      "radiusKm": 1790,
      "gravityG": 0.19,
      "ageGyr": 4.2,
      "atmospherePressure": 0,
      "volcanism": 0.05,
      "starSpectralClass": "A",
      "reliefMultiplier": 1.32
    },
    "palette": {
      "mareDark": "#3c424e",
      "rockBare": "#989690",
      "highlandBright": "#e0ded8",
      "mineralTint": "#aea292"
    }
  });
  mesh.userData.canisINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
