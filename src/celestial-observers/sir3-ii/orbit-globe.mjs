/**
 * Canis II（sir3-ii · 天狼星深钢灰古撞击岩月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'sirius';
const PARENT_ID = 'sirius-3';
const BODY_ID = 'sir3-ii';
const ROUTE_ID = 'atlas-orbit:sir3-ii';

export function isCanisIIOrbit(target, state) {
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

export function createCanisIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCanisIIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1397314098,
    "name": "sir3-ii-native-globe",
    "physics": {
      "radiusKm": 1460,
      "gravityG": 0.15,
      "ageGyr": 3.6,
      "atmospherePressure": 0,
      "volcanism": 0.08,
      "starSpectralClass": "A",
      "reliefMultiplier": 1.26
    },
    "palette": {
      "mareDark": "#3e332c",
      "rockBare": "#968270",
      "highlandBright": "#d6c6b4",
      "mineralTint": "#b48a68"
    }
  });
  mesh.userData.canisIINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
