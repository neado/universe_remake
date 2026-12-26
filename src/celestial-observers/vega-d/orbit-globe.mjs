/**
 * vega-d 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-d';
const ROUTE_ID = 'atlas-orbit:vega-d';

export function isVegaDOrbit(target, state) {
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

export function createVegaDOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaDOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 1447380804,
    "name": "vega-d-native-globe",
    "physics": {
      "massEarth": 98,
      "radiusKm": 52000,
      "gravityG": 1.08,
      "rotationHours": 12.6,
      "equilibriumTempK": 112,
      "internalHeatFlux": 0.52,
      "metallicitySolar": 16,
      "formation": "core-accretion-cold",
      "starSpectralClass": "A",
      "elements": {
        "NH3": 0.86,
        "H2S": 0.38,
        "CH4": 0.24,
        "tholin": 0.28
      }
    },
    "palette": {
      "deep": "#564a3a",
      "mid": "#b49f80",
      "zone": "#eae0ca",
      "accent": "#c8b28e",
      "cirrus": "#f8f3e6",
      "polar": "#546676",
      "atmo": "#d8c8a8"
    },
    "greatSpot": {
      "lon": 1.0,
      "lat": 0.22,
      "rx": 0.18,
      "ry": 0.086,
      "strength": 0.6
    },
    "ring": {
      "innerRatio": 1.20,
      "outerRatio": 2.40,
      "warmColor": "#e4d4b6",
      "coolColor": "#9a8e7c",
      "density": 1.02
    }
  });
}
