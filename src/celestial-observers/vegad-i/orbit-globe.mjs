/**
 * Vega-D1（vegad-i · 冷灰褐硅酸盐千坑古月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createArtisanWorldGlobe } from '../../scene/celestial-primitives.js';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-d';
const BODY_ID = 'vegad-i';
const ROUTE_ID = 'atlas-orbit:vegad-i';

export function isVegaD1Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

export function createVegaD1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaD1OrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createArtisanWorldGlobe(THREE, radius, {
    ...{
    "style": "real-cratered-moon",
    "seed": 5675729,
    "darkColor": "#23262b",
    "midColor": "#6d6b68",
    "highColor": "#beb9b0",
    "veinColor": "#7c6854",
    "rimWarmColor": "#c2bdb4",
    "rimCoolColor": "#747a82",
    "reliefWeight": 0.86,
    "craterScale": 1.15,
    "atmoOpacity": 0
},
    name: "vegad-i-native-globe",
  });
  mesh.userData.vegaD1NativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
