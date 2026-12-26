/**
 * Vela c（vela-c · 船帆脉冲星磁极蓝冰环星）原生 07+09 真身球体与细冰环模块
 * 复用 celestial-primitives.js 的流体涡旋云带、偏心磁偶极极光与 2048 级非周期双向本影细冰环。
 */

import { createNasaGasGiantGlobe } from '../../scene/planetary-gas-giants-nasa.js';

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-c';
const ROUTE_ID = 'atlas-orbit:vela-c';

/**
 * 判断当前 07/09 目标是否为船帆脉冲星系 Vela c（vela-c）。
 */
export function isVelaCOrbit(target, state) {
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

/**
 * 构造船帆脉冲星偏心磁偶极蓝冰环星（深钴青丝绸冰云 + 59° 偏心极光足点 + 2048 级青冰细环）。
 */
export function createVelaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaCOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createNasaGasGiantGlobe(THREE, radius, {
    "seed": 8264387,
    "name": "vela-c-native-globe",
    "physics": {
      "massEarth": 20.5,
      "radiusKm": 23500,
      "gravityG": 1.24,
      "rotationHours": 14.6,
      "equilibriumTempK": 76,
      "internalHeatFlux": 0.78,
      "metallicitySolar": 52,
      "formation": "ice-giant-core",
      "starSpectralClass": "PSR",
      "elements": {
        "CH4": 0.92,
        "H2S": 0.36,
        "NH3": 0.12,
        "tholin": 0.1
      }
    },
    "palette": {
      "deep": "#07224a",
      "mid": "#185994",
      "zone": "#50a6dc",
      "accent": "#1d829c",
      "cirrus": "#eefaff",
      "polar": "#4ca0cc",
      "atmo": "#64ccff"
    },
    "greatSpot": {
      "lon": 1.96,
      "lat": 0.2,
      "rx": 0.2,
      "ry": 0.095,
      "strength": 0.84
    },
    "ring": {
      "innerRatio": 1.28,
      "outerRatio": 1.98,
      "warmColor": "#b8d8e6",
      "coolColor": "#5686ac",
      "density": 0.82
    }
  });

  return mesh;
}
