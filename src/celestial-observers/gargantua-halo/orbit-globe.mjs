/**
 * gargantua-halo 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-halo';
const ROUTE_ID = 'atlas-orbit:gargantua-halo';

export function isGargantuaHaloOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

export function createGargantuaHaloOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createGargantuaHaloOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 6986352,
    "name": "gargantua-halo-native-globe",
    "physics": {
      "massEarth": 145,
      "radiusKm": 58500,
      "gravityG": 1.28,
      "rotationHours": 10.9,
      "equilibriumTempK": 148,
      "internalHeatFlux": 0.66,
      "metallicitySolar": 12,
      "formation": "core-accretion-cold",
      "starSpectralClass": "BH",
      "elements": {
        "NH3": 0.84,
        "H2S": 0.45,
        "tholin": 0.46,
        "CH4": 0.18
      }
    },
    "palette": {
      "deep": "#4a301e",
      "mid": "#a87d52",
      "zone": "#e8d4b2",
      "accent": "#c48c58",
      "cirrus": "#f6ebd4",
      "polar": "#4a5662",
      "atmo": "#d8b080"
    },
    "greatSpot": {
      "lon": 1.12,
      "lat": -0.22,
      "rx": 0.2,
      "ry": 0.095,
      "strength": 0.66
    },
    "ring": {
      "innerRatio": 1.24,
      "outerRatio": 2.95,
      "warmColor": "#e4cca4",
      "coolColor": "#988878",
      "density": 1.08
    }
  });
}
