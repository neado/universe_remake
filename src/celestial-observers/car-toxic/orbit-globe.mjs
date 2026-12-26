/**
 * car-toxic 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'carina-pillars';
const BODY_ID = 'car-toxic';
const ROUTE_ID = 'atlas-orbit:car-toxic';

export function isCarToxicOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  if (target.isMoon || body.isMoon) return false;
  if (target.parentId != null || body.parentId != null) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

export function createCarToxicOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarToxicOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaGasGiantGlobe(THREE, radius, {
    "seed": 1128354388,
    "name": "car-toxic-native-globe",
    "physics": {
      "massEarth": 9.8,
      "radiusKm": 11200,
      "gravityG": 1.25,
      "rotationHours": 28,
      "equilibriumTempK": 310,
      "internalHeatFlux": 0.55,
      "metallicitySolar": 42,
      "formation": "core-accretion-cold",
      "starSpectralClass": "B",
      "elements": {
        "H2S": 0.88,
        "tholin": 0.72,
        "NH3": 0.24,
        "H2O": 0.45
      }
    },
    "palette": {
      "deep": "#2b3218",
      "mid": "#7c822c",
      "zone": "#d8cc78",
      "accent": "#4d7c58",
      "cirrus": "#f2f0c8",
      "polar": "#385042",
      "atmo": "#8cc4d8"
    },
    "greatSpot": {
      "lon": 1.94,
      "lat": -0.18,
      "rx": 0.22,
      "ry": 0.1,
      "strength": 0.65
    }
  });
  mesh.userData.carToxicNativeOrbit = true;
  return mesh;
}
