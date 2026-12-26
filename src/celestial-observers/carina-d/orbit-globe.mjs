/**
 * carina-d 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-d';
const ROUTE_ID = 'atlas-orbit:carina-d';

export function isCarinaDOrbit(target, state) {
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

export function createCarinaDOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaDOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 13255124,
    "name": "carina-d-native-globe",
    "physics": {
      "massEarth": 240,
      "radiusKm": 64000,
      "gravityG": 1.92,
      "rotationHours": 11.4,
      "equilibriumTempK": 235,
      "internalHeatFlux": 0.68,
      "metallicitySolar": 8,
      "formation": "core-accretion-cold",
      "starSpectralClass": "B",
      "elements": {
        "H2O": 0.86,
        "NH3": 0.42,
        "H2S": 0.3,
        "CH4": 0.2,
        "tholin": 0.12
      }
    },
    "palette": {
      "deep": "#1a2d4c",
      "mid": "#5678a4",
      "zone": "#dbe6f4",
      "accent": "#7e98b8",
      "cirrus": "#f4f8ff",
      "polar": "#2a3e5c",
      "atmo": "#7eb6f2"
    },
    "greatSpot": {
      "lon": 0.96,
      "lat": 0.2,
      "rx": 0.21,
      "ry": 0.1,
      "strength": 0.72
    },
    "ring": {
      "innerRatio": 1.24,
      "outerRatio": 2.38,
      "warmColor": "#d0d8e4",
      "coolColor": "#7692b8",
      "density": 1.04
    }
  });
}
