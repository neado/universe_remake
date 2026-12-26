/**
 * Carina c（carina-c · 船底座深玄武沙海与铁锈荒漠星） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-c';
const ROUTE_ID = 'atlas-orbit:carina-c';

export function isCarinaCOrbit(target, state) {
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

export function createCarinaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaCOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-mars-arid",
    "seed": 1128354371,
    "name": "carina-c-native-globe",
    "physics": {
      "radiusKm": 8200,
      "gravityG": 1.48,
      "ageGyr": 3.1,
      "atmospherePressure": 0.42,
      "tectonicActivity": 0.22,
      "volcanism": 0.26,
      "windErosion": 0.84,
      "starSpectralClass": "B",
      "reliefMultiplier": 1.05
    },
    "palette": {
      "sandBright": "#e89660",
      "sandDark": "#9e4526",
      "mareDark": "#262b3d",
      "atmoTint": "#9ac2e8",
      "sunsetTint": "#e07a4c"
    }
  });
  mesh.userData.carinaCNativeOrbit = true;
  return mesh;
}
