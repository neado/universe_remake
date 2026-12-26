/**
 * Proxima d（proxima-d · 比邻星近轨暗焦玄武熔壳星） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'proxima-d';
const ROUTE_ID = 'atlas-orbit:proxima-d';

export function isProximaDOrbit(target, state) {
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

export function createProximaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createProximaDOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-volcanic-atmosphere",
    "seed": 1347571524,
    "name": "proxima-d-native-globe",
    "physics": {
      "radiusKm": 5200,
      "gravityG": 0.68,
      "ageGyr": 4.8,
      "atmospherePressure": 0.08,
      "tectonicActivity": 0.28,
      "volcanism": 0.76,
      "windErosion": 0.32,
      "starSpectralClass": "M",
      "reliefMultiplier": 1.24
    },
    "palette": {
      "mareDark": "#221b1e",
      "rockBare": "#64483e",
      "highlandBright": "#b0785a",
      "mineralTint": "#c46c3a",
      "lavaCore": "#ff6420",
      "atmoTint": "#d47c54",
      "hazeTint": "#c8926e",
      "sunsetTint": "#e05828"
    }
  });
  mesh.userData.proximaDNativeOrbit = true;
  return mesh;
}
