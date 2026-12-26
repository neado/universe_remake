/**
 * vega-c 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-c';
const ROUTE_ID = 'atlas-orbit:vega-c';

export function isVegaCOrbit(target, state) {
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

export function createVegaCOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaCOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 8377052,
    "name": "vega-c-native-globe",
    "physics": {
      "massEarth": 16.5,
      "radiusKm": 28000,
      "gravityG": 0.96,
      "rotationHours": 17.2,
      "equilibriumTempK": 92,
      "internalHeatFlux": 0.62,
      "metallicitySolar": 48,
      "formation": "ice-giant-core",
      "starSpectralClass": "A",
      "elements": {
        "CH4": 0.86,
        "H2S": 0.34,
        "NH3": 0.22,
        "tholin": 0.1
      }
    },
    "palette": {
      "deep": "#0b344c",
      "mid": "#2c829e",
      "zone": "#86d6e2",
      "accent": "#369ca0",
      "cirrus": "#f2fcff",
      "polar": "#66c2d4",
      "atmo": "#7ce2f4"
    },
    "greatSpot": {
      "lon": 0.94,
      "lat": -0.24,
      "rx": 0.19,
      "ry": 0.092,
      "strength": 0.78
    },
    "ring": {
      "innerRatio": 1.28,
      "outerRatio": 2.18,
      "warmColor": "#c8eff6",
      "coolColor": "#6eb4d4",
      "density": 0.86
    }
  });
}
