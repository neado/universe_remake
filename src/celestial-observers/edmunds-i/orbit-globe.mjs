/**
 * Aurelia（edmunds-i · 埃德蒙兹暖土褐撞击岩月） 原生 07+09 真身球体模块
 * 复用 src/scene/celestial-primitives.js 深空探测器级物理写实原型（零假边光、零塑料高光、真实多尺度陨坑与超细大圆弧）。
 */

import { createArtisanWorldGlobe } from '../../scene/celestial-primitives.js';

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-edmunds';
const BODY_ID = 'edmunds-i';
const ROUTE_ID = 'atlas-orbit:edmunds-i';

export function isAureliaOrbit(target, state) {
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

export function createAureliaOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createAureliaOrbitGlobe: invalid radius ${radius}`);
  }
  const mesh = createArtisanWorldGlobe(THREE, radius, {
    ...{
    "style": "real-cratered-moon",
    "seed": 1096110661,
    "darkColor": "#28201c",
    "midColor": "#745f4f",
    "highColor": "#bea894",
    "veinColor": "#8c654a",
    "rimWarmColor": "#c4b4a4",
    "rimCoolColor": "#7e7670",
    "reliefWeight": 0.86,
    "craterScale": 1.14,
    "atmoOpacity": 0
},
    name: "edmunds-i-native-globe",
  });
  mesh.userData.aureliaNativeOrbit = true;
  mesh.userData.airless = true;
  return mesh;
}
