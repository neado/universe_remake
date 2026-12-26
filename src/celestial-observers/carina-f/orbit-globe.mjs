/**
 * carina-f 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-f';
const ROUTE_ID = 'atlas-orbit:carina-f';

export function isCarinaFOrbit(target, state) {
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

export function createCarinaFOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaFOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaGasGiantGlobe(THREE, radius, {
    "seed": 1128354374,
    "name": "carina-f-native-globe",
    "physics": {
      "massEarth": 15.2,
      "radiusKm": 21000,
      "gravityG": 1.05,
      "rotationHours": 17.8,
      "equilibriumTempK": 68,
      "internalHeatFlux": 0.46,
      "metallicitySolar": 62,
      "formation": "ice-giant-core",
      "starSpectralClass": "B",
      "elements": {
        "CH4": 0.86,
        "H2S": 0.3,
        "NH3": 0.36,
        "tholin": 0.22
      }
    },
    "palette": {
      "deep": "#16314c",
      "mid": "#487aa4",
      "zone": "#9cc4dc",
      "accent": "#366886",
      "cirrus": "#eef6fc",
      "polar": "#5882a0",
      "atmo": "#8cc4ee"
    },
    "greatSpot": {
      "lon": 1.88,
      "lat": 0.24,
      "rx": 0.18,
      "ry": 0.085,
      "strength": 0.54
    }
  });
  mesh.userData.carinaFNativeOrbit = true;
  return mesh;
}
