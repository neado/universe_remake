/**
 * acen-ii 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'alpha-cen-ab';
const BODY_ID = 'acen-ii';
const ROUTE_ID = 'atlas-orbit:acen-ii';

export function isTolimanIIOrbit(target, state) {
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

export function createTolimanIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTolimanIIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1094927666,
    "name": "acen-ii-native-globe",
    "physics": {
      "radiusKm": 1580,
      "gravityG": 0.15,
      "ageGyr": 0.35,
      "atmospherePressure": 0,
      "tectonicActivity": 0.25,
      "tidalHeating": 0.78,
      "resurfacingRate": 0.72,
      "starSpectralClass": "K",
      "reliefMultiplier": 0.56
    },
    "palette": {
      "iceClean": "#e0eff8",
      "iceSalt": "#c4966c",
      "mineralTint": "#8e5232",
      "mareDark": "#422416"
    }
  });
  mesh.userData.tolimanIINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
