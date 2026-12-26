/**
 * Proxima c（proxima-c · 半人马座比邻星候选冰巨星/超级地球）原生 07+09 真身球体与同轴冰环模块
 *
 * 结合 `src/data/star-systems-catalog.js`（hasRing: true, kind: 'ice-giant'）、
 * `src/celestial-observers/proxima-c-i/index.mjs`（母星波状靛蓝云带 + 6 道冷蓝冰环）
 * 与 `src/scene/outer-worlds.js`（iceGiant 冰晶甲烷大气 + 环影双向遮蔽）：
 * - 冷青冰蓝到灰紫靛的平流层云带、极区冰青亮盖与偏心甲烷风暴涡旋
 * - 2048 级非周期冰晶星环光深剖面 DataTexture（1.38R–2.02R，6 道冷蓝细环与环隙）
 * - 球面与星环共享 `uLight`、`uWeatherTime` 与本地坐标系，实现行星本影与环影双向投影
 */

import {
  createSeededNoiseTexture,
  createRingProfileTexture,
  createSharedRingMesh,
} from '../../scene/celestial-primitives.js';
import { resolveStarSpectrumTint } from '../../scene/planetary-physics-model.js';

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'proxima-c';
const ROUTE_ID = 'atlas-orbit:proxima-c';
const RING_INNER = 1.38;
const RING_OUTER = 2.02;
const DEPTH_LIMIT = 2.6;

/**
 * 判断当前 07/09 目标是否为半人马座比邻星系候选冰巨星 Proxima c。
 */
export function isProximaCOrbit(target, state) {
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

const SHARED_GLSL = /* glsl */ `
  const float PC_INNER = ${RING_INNER.toFixed(2)};
  const float PC_OUTER = ${RING_OUTER.toFixed(2)};
  const float PC_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  float spow(float x, float e) { return pow(max(x, 1e-5), e); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }

  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
    vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
    return mix(rg.x, rg.y, f.z);
  }

  float field3(vec3 p) {
    float t = 0.0;
    float s = 0.52;
    for (int i = 0; i < 4; i++) {
      t += (n3(p) - 0.5) * s;
      p = p * 2.06 + vec3(9.7, 17.3, 6.1);
      s *= 0.51;
    }
    return t;
  }

  float sampleOpticalDepth(float r) {
    if (r < PC_INNER || r > PC_OUTER) return 0.0;
    float u = (r - PC_INNER) / (PC_OUTER - PC_INNER);
    return PC_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
  }
`;

const GLOBE_VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const GLOBE_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uDepthTex;
uniform float uWeatherTime;
uniform vec3 uStarTint;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

mat2 spin2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

// 冷蓝冰晶甲烷大气带、高空冰纱条纹与南纬气旋暗斑
vec3 sampleIceGiantBands(vec3 p) {
  float clock = uWeatherTime * 0.022;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float flow = sin(lat * 14.0 + 1.2) * 0.14 * sin(clock * 0.7) + 0.09 * cos(7.0 * lat + clock);
  vec3 pSpin = p;
  pSpin.xz = spin2(clock * 0.18 + flow) * pSpin.xz;

  // 偏心风暴暗斑（lat ≈ -0.34, lon ≈ 1.05）
  vec3 spotCenter = vec3(cos(-0.34) * cos(1.05), sin(-0.34), cos(-0.34) * sin(1.05));
  vec3 eastAxis = normalize(cross(vec3(0.0, 1.0, 0.0), spotCenter));
  vec3 northAxis = cross(spotCenter, eastAxis);
  vec3 delta = pSpin - spotCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.65);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.32, 0.74, dot(pSpin, spotCenter));
  float vStrength = exp(-sq(5.8 * vRad)) * vMask;
  vec2 vCurled = spin2(4.2 * vStrength) * vCoord;
  vec3 pFlow = normalize(pSpin + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.65 * northAxis) * 0.42);

  vec3 q = vec3(pFlow.x * 2.3, asin(clamp(pFlow.y, -1.0, 1.0)) * 3.1, pFlow.z * 2.3) + vec3(clock * 0.25, 0.0, -clock * 0.18);
  float a = field3(q * vec3(2.4, 3.8, 2.4));
  float b = field3(q * vec3(5.6, 11.2, 5.6) + a * 2.1);
  float c = field3(q * vec3(16.0, 32.0, 16.0) + b * 2.0 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.055 + b * 0.025 + c * 0.010;
  float zones = 0.52
    + 0.20 * sin(w * 15.0 + 1.4 * cos(6.0 * w))
    + 0.12 * sin(w * 34.0 - 1.5)
    + 0.07 * sin(86.0 * w + 3.2 * b)
    + 0.14 * (b + c);

  vec3 deepIndigo = srgbToLin(vec3(0.11, 0.18, 0.34));
  vec3 slateBlue = srgbToLin(vec3(0.34, 0.49, 0.67));
  vec3 iceCyan = srgbToLin(vec3(0.62, 0.83, 0.93));
  vec3 methaneMist = srgbToLin(vec3(0.84, 0.94, 0.99));

  vec3 col = mix(deepIndigo, slateBlue, smoothstep(0.14, 0.58, zones));
  col = mix(col, iceCyan, smoothstep(0.46, 0.88, zones));

  // 高空甲烷冰晶丝带
  float cirrus = smoothstep(0.16, 0.42, b * 0.6 + c * 0.4 + 0.08 * sin(w * 64.0));
  col = mix(col, methaneMist, cirrus * 0.56);

  // 风暴暗斑深渊与冰晶亮边环
  float collar = exp(-sq((vRad - 0.115 - 0.016 * c) / 0.030)) * smoothstep(0.40, 0.78, dot(pSpin, spotCenter));
  col = mix(col, srgbToLin(vec3(0.06, 0.11, 0.24)) + 0.15 * b, 0.68 * vStrength);
  col = mix(col, methaneMist, collar * 0.62);

  // 极区冰青亮盖
  float polar = smoothstep(0.56, 1.32, abs(w));
  vec3 polarCap = srgbToLin(vec3(0.56, 0.80, 0.92)) * (0.64 + 0.36 * zones);
  return mix(col, polarCap, polar * 0.76);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 球体接收光穿经赤道冰环的衰减阴影
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float obscuration = sampleOpticalDepth(rho);
      trans = exp(-obscuration / abs(sun.y));
    }
  }

  float limb = sat(dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 3.0);
  float diffuse = spow(max(mu, 0.0), 0.58) * (0.72 + 0.28 * spow(limb, 0.42));

  vec3 tint = sampleIceGiantBands(p);
  vec3 nightTint = srgbToLin(vec3(0.024, 0.040, 0.078));
  // 远轨比邻星 M 型红矮星光谱微暖星辉叠加冷蓝散射（与全库 uStarTint 统一）
  vec3 sunTint = mix(srgbToLin(vec3(1.08, 0.94, 0.86)), uStarTint, 0.65);
  vec3 col = tint * (nightTint + sunTint * diffuse * (0.20 + 0.80 * trans));

  // 冰晶大气冷青散射与红矮星微暖临边光晕
  col += srgbToLin(vec3(0.018, 0.046, 0.095)) * (0.45 + 0.55 * mu);
  col += srgbToLin(vec3(0.24, 0.56, 0.84)) * scattered * (0.14 + 0.86 * smoothstep(-0.40, 0.44, mu));
  col += srgbToLin(vec3(0.92, 0.64, 0.46)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.36, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Proxima c 原生 07+09 真身球体与共享 2048 级同轴冰环组 */
export function createProximaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createProximaCOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = createSeededNoiseTexture(THREE, 0x50524f43);
  const depthTex = createRingProfileTexture(THREE, { seed: 0x50524f43, density: 0.90 });

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const starTintHex = resolveStarSpectrumTint('M');
  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTime: sharedWeatherTime,
      uStarTint: { value: new THREE.Color(starTintHex) },
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'proxima-c-native-globe';
  globe.userData = {
    proximaCNativeOrbit: true,
    nativeTrueFormGlobe: true,
    skipBuiltinRings: true,
    starSpectralClass: 'M',
    starTint: starTintHex,
  };

  const ringMesh = createSharedRingMesh(THREE, {
    planetRadius: radius,
    innerRatio: RING_INNER,
    outerRatio: RING_OUTER,
    colorHex: '#cddcf0',
    coolHex: '#6c87b0',
    density: 0.90,
    seed: 0x50524f43,
    profileTex: depthTex,
    light: sharedLight,
    segments: 192,
  });
  ringMesh.name = 'proxima-c-native-rings';
  ringMesh.userData = {
    proximaCNativeRing: true,
    nativeTrueFormGlobe: true,
  };
  globe.add(ringMesh);

  let disposed = false;
  globeMat.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    ringMesh.geometry.dispose();
    ringMesh.material.dispose();
    noiseTex.dispose();
    depthTex.dispose();
  });

  return globe;
}
