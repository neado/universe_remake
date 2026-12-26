/**
 * Keel Ice（care-i · 船底座冷灰冰原深青细弧月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-e';
const BODY_ID = 'care-i';
const ROUTE_ID = 'atlas-orbit:care-i';

export function isKeelIceOrbit(target, state) {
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

export function createKeelIceOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIceOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-icy-cryotectonics",
    "seed": 1128354373,
    "name": "care-i-native-globe",
    "physics": {
      "radiusKm": 1420,
      "gravityG": 0.13,
      "ageGyr": 0.25,
      "atmospherePressure": 0,
      "tectonicActivity": 0.28,
      "tidalHeating": 0.82,
      "resurfacingRate": 0.74,
      "starSpectralClass": "B",
      "reliefMultiplier": 0.56
    },
    "palette": {
      "iceClean": "#d4f0ff",
      "iceSalt": "#82b6cc",
      "mineralTint": "#3d6b85",
      "mareDark": "#1c384a"
    }
  });
  mesh.userData.airless = true;
  return mesh;
}
