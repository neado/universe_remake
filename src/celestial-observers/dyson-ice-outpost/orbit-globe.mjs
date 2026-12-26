/**
 * dyson-ice-outpost 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-ice-outpost';
const ROUTE_ID = 'atlas-orbit:dyson-ice-outpost';

export function isDysonIceOutpostOrbit(target, state) {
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

export function createDysonIceOutpostOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonIceOutpostOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaGasGiantGlobe(THREE, radius, {
    "seed": 1146702159,
    "name": "dyson-ice-outpost-native-globe",
    "physics": {
      "massEarth": 16.8,
      "radiusKm": 19800,
      "gravityG": 1.18,
      "rotationHours": 15.2,
      "equilibriumTempK": 95,
      "internalHeatFlux": 0.68,
      "metallicitySolar": 48,
      "formation": "ice-giant-core",
      "starSpectralClass": "F",
      "elements": {
        "CH4": 0.88,
        "H2S": 0.32,
        "NH3": 0.26,
        "tholin": 0.14
      }
    },
    "palette": {
      "deep": "#0c2c52",
      "mid": "#266ca0",
      "zone": "#7ec4e4",
      "accent": "#28869a",
      "cirrus": "#f2faff",
      "polar": "#4a90b8",
      "atmo": "#76ccfc"
    },
    "greatSpot": {
      "lon": 2.04,
      "lat": -0.2,
      "rx": 0.19,
      "ry": 0.09,
      "strength": 0.72
    },
    "ring": {
      "innerRatio": 1.28,
      "outerRatio": 1.92,
      "warmColor": "#c4e4f2",
      "coolColor": "#669ec2",
      "density": 0.86
    }
  });
  mesh.userData.dysonIceOutpostNativeOrbit = true;
  return mesh;
}
