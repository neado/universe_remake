/**
 * sanctum-mirror 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'sanctum';
const BODY_ID = 'sanctum-mirror';
const ROUTE_ID = 'atlas-orbit:sanctum-mirror';

export function isSanctumMirrorOrbit(target, state) {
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

export function createSanctumMirrorOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSanctumMirrorOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-living-earth",
    "seed": 1397573970,
    "name": "sanctum-mirror-native-globe",
    "physics": {
      "radiusKm": 7450,
      "gravityG": 0.98,
      "ageGyr": 3.4,
      "atmospherePressure": 1.04,
      "tectonicActivity": 0.72,
      "rainfall": 0.84,
      "liquidCoverage": 0.74,
      "iceCoverage": 0.26,
      "windErosion": 0.68,
      "starSpectralClass": "A",
      "reliefMultiplier": 0.78
    },
    "palette": {
      "deepSea": "#031d44",
      "midSea": "#0a4a8a",
      "shallowSea": "#1fc4cc",
      "rainforest": "#144428",
      "forest": "#2e6836",
      "savanna": "#7c8b4e",
      "sandBright": "#d8c298",
      "sandDark": "#9e7c58",
      "rockBare": "#767a84",
      "atmoTint": "#5ec2ff",
      "sunsetTint": "#d89268"
    },
    "cityLights": 0.35
  });
  mesh.userData.sanctumMirrorNativeOrbit = true;
  return mesh;
}
