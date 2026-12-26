/**
 * Vela b（vela-b · 船帆座脉冲星黑曜玄武电离细裂星） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-b';
const ROUTE_ID = 'atlas-orbit:vela-b';

export function isVelaBOrbit(target, state) {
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

export function createVelaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaBOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-volcanic-atmosphere",
    "seed": 1447382082,
    "name": "vela-b-native-globe",
    "physics": {
      "radiusKm": 6400,
      "gravityG": 1.44,
      "ageGyr": 2.6,
      "atmospherePressure": 0.26,
      "tectonicActivity": 0.48,
      "volcanism": 0.82,
      "windErosion": 0.45,
      "starSpectralClass": "PSR",
      "reliefMultiplier": 1.22
    },
    "palette": {
      "mareDark": "#101520",
      "rockBare": "#38465e",
      "highlandBright": "#7892b4",
      "mineralTint": "#4f7a9c",
      "lavaCore": "#58d4ff",
      "atmoTint": "#5ec8f5",
      "hazeTint": "#9ac6e4",
      "sunsetTint": "#6ea8ec"
    }
  });
  mesh.userData.velaBNativeOrbit = true;
  return mesh;
}
