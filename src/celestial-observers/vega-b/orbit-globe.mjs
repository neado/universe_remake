/**
 * vega-b 原生 07+09 真身球体模块（阶段四 · 接入 V3.1 NASA 物理化学多层流体巨行星引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-b';
const ROUTE_ID = 'atlas-orbit:vega-b';

export function isVegaBOrbit(target, state) {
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

export function createVegaBOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaBOrbitGlobe: invalid radius ${radius}`);
  }
  return createNasaGasGiantGlobe(THREE, radius, {
    "seed": 15115884,
    "name": "vega-b-native-globe",
    "physics": {
      "massEarth": 420,
      "radiusKm": 88000,
      "gravityG": 2.15,
      "rotationHours": 36,
      "equilibriumTempK": 1450,
      "internalHeatFlux": 0.94,
      "metallicitySolar": 6,
      "formation": "migrated-hot",
      "starSpectralClass": "A",
      "elements": {
        "silicate": 0.94,
        "alkali": 0.78,
        "H2S": 0.3,
        "tholin": 0.2
      }
    },
    "palette": {
      "deep": "#18101c",
      "mid": "#5c2e28",
      "zone": "#d49a6a",
      "accent": "#8e442c",
      "cirrus": "#f0cfa4",
      "polar": "#222234",
      "atmo": "#8cb4e4",
      "glow": "#ff6418"
    },
    "greatSpot": {
      "lon": 1.1,
      "lat": -0.08,
      "rx": 0.26,
      "ry": 0.12,
      "strength": 0.68
    }
  });
}
