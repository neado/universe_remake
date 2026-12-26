/**
 * crab-frost 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-frost';
const ROUTE_ID = 'atlas-orbit:crab-frost';

export function isCrabFrostOrbit(target, state) {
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

export function createCrabFrostOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabFrostOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 1128682067,
    "name": "crab-frost-native-globe",
    "physics": {
      "massEarth": 19.2,
      "radiusKm": 25400,
      "gravityG": 1.14,
      "rotationHours": 16.4,
      "equilibriumTempK": 74,
      "internalHeatFlux": 0.7,
      "metallicitySolar": 58,
      "formation": "ice-giant-core",
      "starSpectralClass": "SNR",
      "elements": {
        "CH4": 0.9,
        "H2S": 0.38,
        "NH3": 0.18,
        "tholin": 0.14
      }
    },
    "palette": {
      "deep": "#062c38",
      "mid": "#1a7a88",
      "zone": "#72d8dc",
      "accent": "#28a29c",
      "cirrus": "#ebfffc",
      "polar": "#4ec2ba",
      "atmo": "#6ee6e2"
    },
    "greatSpot": {
      "lon": 1.06,
      "lat": 0.22,
      "rx": 0.2,
      "ry": 0.096,
      "strength": 0.82
    },
    "ring": {
      "innerRatio": 1.26,
      "outerRatio": 2.24,
      "warmColor": "#b8f0ea",
      "coolColor": "#58a4b2",
      "density": 0.90
    }
  });
}
