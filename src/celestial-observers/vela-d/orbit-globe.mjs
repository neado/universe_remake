/**
 * vela-d 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-d';
const ROUTE_ID = 'atlas-orbit:vela-d';

export function isVelaDOrbit(target, state) {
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

export function createVelaDOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaDOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 1447382084,
    "name": "vela-d-native-globe",
    "physics": {
      "massEarth": 185,
      "radiusKm": 61000,
      "gravityG": 1.54,
      "rotationHours": 13.5,
      "equilibriumTempK": 520,
      "internalHeatFlux": 0.72,
      "metallicitySolar": 12,
      "formation": "migrated-hot",
      "starSpectralClass": "PSR",
      "elements": {
        "alkali": 0.76,
        "H2S": 0.42,
        "CH4": 0.34,
        "tholin": 0.26
      }
    },
    "palette": {
      "deep": "#0c1632",
      "mid": "#234276",
      "zone": "#6a96c8",
      "accent": "#365888",
      "cirrus": "#cde2f8",
      "polar": "#162c52",
      "atmo": "#62b4f2"
    },
    "greatSpot": {
      "lon": 1.02,
      "lat": -0.18,
      "rx": 0.22,
      "ry": 0.105,
      "strength": 0.78
    }
  });
}
