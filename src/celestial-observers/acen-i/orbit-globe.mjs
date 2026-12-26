/**
 * acen-i 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'alpha-cen-ab';
const BODY_ID = 'acen-i';
const ROUTE_ID = 'atlas-orbit:acen-i';

export function isRigilIOrbit(target, state) {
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

export function createRigilIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createRigilIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-lunar-regolith",
    "seed": 1094927665,
    "name": "acen-i-native-globe",
    "physics": {
      "radiusKm": 1920,
      "gravityG": 0.21,
      "ageGyr": 4.3,
      "atmospherePressure": 0,
      "volcanism": 0.06,
      "starSpectralClass": "G",
      "reliefMultiplier": 1.28
    },
    "palette": {
      "mareDark": "#443c36",
      "rockBare": "#9c907e",
      "highlandBright": "#dfd6c4",
      "mineralTint": "#b89a78"
    }
  });
  mesh.userData.rigilINativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
