/**
 * alpha-cen-ab 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'alpha-cen-ab';
const ROUTE_ID = 'atlas-orbit:alpha-cen-ab';

export function isAlphaCenABOrbit(target, state) {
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

export function createAlphaCenABOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createAlphaCenABOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 10615502,
    "name": "alpha-cen-ab-native-globe",
    "physics": {
      "massEarth": 310,
      "radiusKm": 69500,
      "gravityG": 2.38,
      "rotationHours": 10.2,
      "equilibriumTempK": 158,
      "internalHeatFlux": 0.76,
      "metallicitySolar": 4.5,
      "formation": "core-accretion-cold",
      "starSpectralClass": "G",
      "elements": {
        "NH3": 0.88,
        "H2S": 0.44,
        "H2O": 0.52,
        "CH4": 0.14,
        "tholin": 0.22
      }
    },
    "palette": {
      "deep": "#3a2216",
      "mid": "#9c6c4a",
      "zone": "#ebd9be",
      "accent": "#bc784a",
      "cirrus": "#f6efe2",
      "polar": "#3e424e",
      "atmo": "#d4b48e"
    },
    "greatSpot": {
      "lon": 1.08,
      "lat": -0.24,
      "rx": 0.24,
      "ry": 0.115,
      "strength": 0.84
    }
  });
}
