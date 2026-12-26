/**
 * Canis III（sir3-iii · 天狼星暗炭钛铁千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';



export function isCanisIIIOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== 'sirius') return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== 'sir3-iii') return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== 'sirius-3') return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  const routeOk = [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === 'atlas-orbit:sir3-iii',
  );
  if (!routeOk) return false;
  return true;
}

export function createCanisIIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCanisIIIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1397314099,
    "name": "sir3-iii-native-globe",
    "physics": {
      "radiusKm": 1180,
      "gravityG": 0.11,
      "ageGyr": 4.45,
      "atmospherePressure": 0,
      "volcanism": 0.07,
      "starSpectralClass": "A",
      "reliefMultiplier": 1.38
    },
    "palette": {
      "mareDark": "#252b38",
      "rockBare": "#727882",
      "highlandBright": "#c2c8d2",
      "mineralTint": "#7f8da0"
    }
  });
  mesh.userData.canisIIINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
