/**
 * crab-titan 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-titan';
const ROUTE_ID = 'atlas-orbit:crab-titan';

export function isCrabTitanOrbit(target, state) {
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

export function createCrabTitanOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabTitanOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 12883128,
    "name": "crab-titan-native-globe",
    "physics": {
      "massEarth": 118,
      "radiusKm": 56000,
      "gravityG": 1.16,
      "rotationHours": 11.8,
      "equilibriumTempK": 132,
      "internalHeatFlux": 0.64,
      "metallicitySolar": 14,
      "formation": "core-accretion-cold",
      "starSpectralClass": "SNR",
      "elements": {
        "NH3": 0.8,
        "H2S": 0.48,
        "tholin": 0.44,
        "CH4": 0.26
      }
    },
    "palette": {
      "deep": "#482230",
      "mid": "#a86c82",
      "zone": "#edd2dc",
      "accent": "#c87e96",
      "cirrus": "#f8ecf0",
      "polar": "#425268",
      "atmo": "#c494b8"
    },
    "greatSpot": {
      "lon": 1.18,
      "lat": -0.2,
      "rx": 0.18,
      "ry": 0.088,
      "strength": 0.62
    },
    "ring": {
      "innerRatio": 1.24,
      "outerRatio": 2.42,
      "warmColor": "#d8c2bc",
      "coolColor": "#7c7686",
      "density": 1.02
    }
  });
}
