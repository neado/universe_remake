/**
 * Beacon I（velac-i · 船帆座冷青灰深盆千坑月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createArtisanWorldGlobe } from '../../scene/celestial-primitives.js';

const SYSTEM_ID = 'vela-pulsar';
const PARENT_ID = 'vela-c';
const BODY_ID = 'velac-i';
const ROUTE_ID = 'atlas-orbit:velac-i';

export function isBeaconIOrbit(target, state) {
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

export function createBeaconIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBeaconIOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createArtisanWorldGlobe(THREE, radius, {
    ...{
    "style": "real-cratered-moon",
    "seed": 1447379761,
    "darkColor": "#1c2430",
    "midColor": "#58697c",
    "highColor": "#a8b8c8",
    "veinColor": "#5a6f82",
    "rimWarmColor": "#b2beca",
    "rimCoolColor": "#6c7e90",
    "reliefWeight": 0.86,
    "craterScale": 1.15,
    "atmoOpacity": 0
},
    name: "velac-i-native-globe",
  });
  mesh.userData.airless = true;
  return mesh;
}
