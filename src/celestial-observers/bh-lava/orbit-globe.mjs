/**
 * bh-lava 原生 07+09 真身球体模块（阶段三 P0 补齐，接入 V3.1 NASA 物理演化引擎）
 */

import { createNasaSurfaceGlobe } from '../../scene/planetary-surfaces-nasa.js';

const SYSTEM_ID = 'black-hole-horizon';
const BODY_ID = 'bh-lava';
const ROUTE_ID = 'atlas-orbit:bh-lava';

export function isBhLavaOrbit(target, state) {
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

export function createBhLavaOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBhLavaOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaSurfaceGlobe(THREE, radius, {
    "standard": "nasa-volcanic-atmosphere",
    "seed": 1112034390,
    "name": "bh-lava-native-globe",
    "physics": {
      "radiusKm": 6900,
      "gravityG": 1.38,
      "ageGyr": 2.1,
      "atmospherePressure": 0.24,
      "tectonicActivity": 0.52,
      "volcanism": 0.94,
      "windErosion": 0.4,
      "starSpectralClass": "BH",
      "reliefMultiplier": 1.24
    },
    "palette": {
      "mareDark": "#161418",
      "rockBare": "#463834",
      "highlandBright": "#886858",
      "mineralTint": "#b0562e",
      "lavaCore": "#ff6e1c",
      "atmoTint": "#d87a46",
      "hazeTint": "#c28c68",
      "sunsetTint": "#e85820"
    }
  });
  mesh.userData.bhLavaNativeOrbit = true;
  return mesh;
}
