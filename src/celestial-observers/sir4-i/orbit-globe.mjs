/**
 * Frostbite（sir4-i · 天狼星暖灰米白大圆弧冰月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';



export function isFrostbiteOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== 'sirius') return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== 'sir4-i') return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== 'sirius-4') return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  const routeOk = [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === 'atlas-orbit:sir4-i',
  );
  if (!routeOk) return false;
  return true;
}

export function createFrostbiteOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createFrostbiteOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1397314100,
    "name": "sir4-i-native-globe",
    "physics": {
      "radiusKm": 1490,
      "gravityG": 0.14,
      "ageGyr": 0.14,
      "atmospherePressure": 0,
      "tectonicActivity": 0.34,
      "tidalHeating": 0.88,
      "resurfacingRate": 0.84,
      "starSpectralClass": "A",
      "reliefMultiplier": 0.5
    },
    "palette": {
      "iceClean": "#e8f4ff",
      "iceSalt": "#aac4d8",
      "mineralTint": "#5e7a94",
      "mareDark": "#283d52"
    }
  });
  mesh.userData.frostbiteNativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
