/**
 * Vega d（vega-d · 虚构外环气态巨行星）原生 07+09 旗舰精雕真身球体与同轴星环模块
 *
 * 100% 直连同目录原装 `src/celestial-observers/vega-d/model.mjs` 与 `optics.mjs`：
 * - 直连 `model.mjs` 的 `depth()` 生成 **4096 级**（`4096×1` Mipmap 抗锯齿）非周期环光深剖面 DataTexture（1.16R–2.40R）
 * - 逐行复刻 `optics.mjs` 的 5 层旋转域翘曲 FBM 云带涡旋（a/b/c 多尺度平流喷流、北半球反气旋风眼与极青盖）
 * - 球面与星环同轴共面，共享 `uLight` 与 `uWeatherTime`，实现行星椭球本影与 4096 级环影双向精准投影
 */

import { depth, ringMin, ringMax, depthLimit } from './model.mjs';

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-d';
const ROUTE_ID = 'atlas-orbit:vega-d';
const RING_TEX_WIDTH = 4096;
const NOISE_SIZE = 256;

function createRng(seed = 720076) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 (37, 17) Z 切片对齐偏移的 256×256 RGBA 噪声查找表（与 optics.mjs 同源种子 720076） */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(720076);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

let cachedRingDepthBytes = null;
/** 直连原装 model.mjs depth() 生成 4096 级高精度环光深 DataTexture 字节表 */
function getRingDepthBytes() {
  if (cachedRingDepthBytes) return cachedRingDepthBytes;
  const bytes = new Uint8Array(RING_TEX_WIDTH * 4);
  for (let i = 0; i < RING_TEX_WIDTH; i += 1) {
    const r = ringMin + ((i + 0.5) / RING_TEX_WIDTH) * (ringMax - ringMin);
    const tau = depth(r);
    const v = Math.round(Math.max(0, Math.min(255, (tau / depthLimit) * 255)));
    bytes[4 * i] = v;
    bytes[4 * i + 1] = v;
    bytes[4 * i + 2] = v;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

/**
 * 判断当前 07/09 目标是否为 Vega 星系外环巨行星 Vega d（vega-d）。
 */
export function isVegaDOrbit(target, state) {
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
  const float VD_INNER = ${ringMin.toFixed(2)};
  const float VD_OUTER = ${ringMax.toFixed(2)};
  const float VD_MAX_DEPTH = ${depthLimit.toFixed(2)};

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

  // 追平 optics.mjs L21-29 的 5 层旋转域翘曲 FBM（以 3D 球面连续旋转矩阵消除经线接缝）
  float field3(vec3 p) {
    float t = 0.0;
    float s = 0.52;
    mat3 spinM = mat3(
      0.86, 0.36, -0.35,
      -0.38, 0.92, 0.05,
      0.34, 0.09, 0.93
    );
    for (int i = 0; i < 5; i++) {
      t += (n3(p) - 0.5) * s;
      p = spinM * (p * 2.06) + vec3(11.3, 19.7, 7.1);
      s *= 0.51;
    }
    return t;
  }

  float getOpticalDepth(float r) {
    if (r < VD_INNER || r > VD_OUTER) return 0.0;
    float u = (r - VD_INNER) / (VD_OUTER - VD_INNER);
    return VD_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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
  // 气态巨星极扁率光学修正（对应 optics.mjs L17 & L92 shape=vec3(1, 1/0.914, 1)）
  vec3 shape = vec3(1.0, 1.0 / 0.914, 1.0);
  vObjNormal = normalize(normal * shape * shape);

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

// 100% 追平 optics.mjs L67-89 3D 无接缝平流喷流云带、琥珀反气旋椭圆涡旋与实时 4 层高频卷云丝带
vec3 evalTurbulentFilaments(vec3 n, float eqBand) {
  float latShear = 0.095 * sin(n.y * 19.0) + 0.042 * sin(n.y * 47.0 + 0.5) + 0.016 * cos(n.y * 91.0);
  float drift = uWeatherTime * (0.0042 + 0.0032 * exp(-6.5 * n.y * n.y));
  vec3 p = n;
  p.xz = spin2(latShear + drift) * p.xz;

  float amp = 0.52;
  vec3 q = p * vec3(10.5, 38.0, 10.5);
  for (int k = 0; k < 4; k++) {
    vec2 w = vec2(n3(q) - 0.5, n3(q + vec3(29.3, 13.7, 41.1)) - 0.5);
    q.xz = spin2(w.x * 1.48 * amp) * q.xz;
    q.y += w.y * 2.15 * amp;
    q = q * 1.94 + vec3(5.2, -3.1, 7.7);
    amp *= 0.64;
  }

  float silkA = n3(q * vec3(0.32, 0.72, 0.32)) - 0.5;
  float silkB = n3(q * vec3(0.62, 1.45, 0.62) + 19.0) - 0.5;
  float cirrus = n3(p * vec3(18.0, 72.0, 18.0) + vec3(silkA * 2.2, silkB * 2.4, 0.0)) - 0.5;
  float microWisp = n3(p * vec3(34.0, 130.0, 34.0) - vec3(cirrus * 1.4, 0.0, silkA * 1.3)) - 0.5;

  float shearRipple = sin(q.y * 0.38 + silkA * 3.2 + cirrus * 1.8);
  float filament = (silkA * 0.50 + silkB * 0.32 + cirrus * 0.24 + microWisp * 0.12) * (0.72 + 0.28 * eqBand);
  float ridge = clamp(shearRipple * 0.42 + 0.54 + cirrus * 0.38, 0.0, 1.0);
  return vec3(filament, ridge, cirrus);
}

vec3 evalClouds(vec3 p, vec3 sun, float mu) {
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float eqBand = exp(-3.6 * p.y * p.y);

  vec3 vortexCenter = vec3(cos(0.302) * cos(1.48), sin(0.302), cos(0.302) * sin(1.48));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vortexCenter));
  vec3 northAxis = cross(vortexCenter, eastAxis);
  vec3 delta = p - vortexCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.88);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.32, 0.72, dot(p, vortexCenter));
  float vStrength = exp(-sq(6.3 * vRad)) * vMask;
  vec2 vCurled = spin2(4.8 * vStrength) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.88 * northAxis) * 0.48);

  vec3 drift = vec3(uWeatherTime * 0.015, 0.0, -uWeatherTime * 0.012);
  vec3 qCoord = vec3(pFlow.x * 2.5, lat * 2.8, pFlow.z * 2.5) + drift;
  float a = field3(qCoord * vec3(2.4, 5.2, 2.4));
  float b = field3(qCoord * vec3(5.6, 15.0, 5.6) + a * 2.4);
  float c = field3(qCoord * vec3(19.0, 44.0, 19.0) + b * 2.4 + a);

  // 实时 3D 4 层域翘曲丝滑云丝 + 柔和迎风面云脊微阴影
  vec3 filC = evalTurbulentFilaments(pFlow, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec3 filSun = evalTurbulentFilaments(normalize(pFlow + tanLight * 0.0045), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 1.25, 0.78, 1.12);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.043 + b * 0.021 + c * 0.008 + filC.x * 0.009;
  float jets = 0.52
    + 0.21 * sin(w * 25.0 + 1.6 * cos(9.0 * w))
    + 0.13 * sin(w * 46.0 - 2.0)
    + 0.08 * sin(122.0 * w + 4.0 * b)
    + 0.045 * sin(w * 328.0 + 7.0 * a)
    + 0.16 * (b + c)
    + 0.24 * filC.x;

  // 严格采用 optics.mjs L81-88 原装色板并强化 ACES 琥珀/象牙白反差
  vec3 deepAmber = srgbToLin(vec3(0.32, 0.155, 0.080));
  vec3 creamBelt = srgbToLin(vec3(1.06, 0.94, 0.76));
  vec3 gold = mix(deepAmber, creamBelt, smoothstep(0.09, 0.88, jets + (filC.y - 0.5) * 0.22));
  gold = mix(gold, srgbToLin(vec3(0.96, 0.80, 0.52)), 0.32 * exp(-sq(w * 6.0)));
  gold += srgbToLin(vec3(0.18, 0.19, 0.20)) * (0.95 * c + 0.50 * b + 0.30 * a + 0.55 * filC.z);

  // 高空冷奶油卷云亮脊细丝
  float ivoryStreak = smoothstep(0.58, 0.92, filC.y + filC.x * 0.65);
  gold = mix(gold, srgbToLin(vec3(1.02, 0.96, 0.86)), ivoryStreak * 0.28 * (0.55 + 0.45 * eqBand));

  float rim = exp(-sq((vRad - 0.104 - 0.018 * c) / 0.025)) * smoothstep(0.42, 0.82, dot(p, vortexCenter));
  gold = mix(gold, srgbToLin(vec3(0.58, 0.22, 0.095)) + 0.20 * b + 0.14 * filC.x, 0.74 * vStrength);
  gold += srgbToLin(vec3(0.16, 0.15, 0.14)) * rim;

  float polar = smoothstep(0.62, 1.34, abs(w));
  vec3 polarCap = srgbToLin(vec3(0.28, 0.44, 0.52)) * (0.44 + jets * 1.05 + 0.28 * c + 0.22 * filC.x);
  return mix(gold, polarCap, polar * 0.93) * cloudSlopeShadow;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 计算行星云顶接收太阳光时穿过赤道环平面的 4096 级光深透射率
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float obscuration = getOpticalDepth(rho);
      trans = exp(-obscuration / abs(sun.y));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 3.0);
  float diffuse = spow(max(mu, 0.0), 0.66) * (0.72 + 0.28 * spow(limb, 0.38));

  vec3 tint = evalClouds(p, sun, mu);
  vec3 nightTint = srgbToLin(vec3(0.016, 0.020, 0.036));
  vec3 sunTint = srgbToLin(vec3(1.18, 1.14, 1.09));
  vec3 col = tint * (nightTint + sunTint * diffuse * (0.07 + 0.93 * trans));
  col += srgbToLin(vec3(0.012, 0.024, 0.048)) * (0.5 + 0.5 * mu) * (0.18 + 0.82 * smoothstep(-0.3, 0.4, mu));
  col += srgbToLin(vec3(0.28, 0.45, 0.64)) * scattered * (0.10 + 0.90 * smoothstep(-0.42, 0.42, mu)) * (0.25 + 0.75 * trans);
  col += srgbToLin(vec3(0.95, 0.77, 0.50)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const RING_VERTEX_SHADER = /* glsl */ `
uniform float uPlanetRadius;
uniform vec3 uLight;
varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vLocalUnitPos = position / max(uPlanetRadius, 1e-5);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  float sc = length(modelMatrix[0].xyz);

  vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 eyeVec = cameraPosition - centerWorld;
  vLocalEye = vec3(dot(eyeVec, axisX), dot(eyeVec, axisY), dot(eyeVec, axisZ)) / max(sc * uPlanetRadius, 1e-5);

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const RING_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uDepthTex;
uniform float uWeatherTime;

varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

void main() {
  vec3 p = vLocalUnitPos;
  float r = length(p.xz);
  if (r < VD_INNER || r > VD_OUTER) discard;

  float tau = getOpticalDepth(r);
  float distEst = length(vLocalEye - p);
  float footprint = clamp(distEst * 0.0018, 0.0005, 0.04);
  float nearDetail = 1.0 + 0.065 * sin(260.0 * r) * (1.0 - smoothstep(0.003, 0.015, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.02, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.007) discard;

  // 行星投向环平面的椭球度量本影（严格对应 optics.mjs L136-138）
  vec3 shape = vec3(1.0, 1.0 / 0.914, 1.0);
  vec3 rs = p * shape;
  vec3 ss = sun * shape;
  float tHit = -dot(rs, ss) / max(dot(ss, ss), 1e-5);
  float shadowDist = tHit > 0.0 ? length(rs + tHit * ss) : 2.0;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float opposition = max(0.0, dot(viewRay, sun));
  float reflected = 0.93 * spow(sunCos, 0.36) * (0.78 + 0.32 * opposition);
  float transmitted = 0.85 * spow(sunCos, 0.32) * exp(-0.72 * tau / max(0.09, sunCos));
  float intensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;
  intensity += spow(phase, 15.0) * 1.32 * exp(-0.95 * tau);

  vec3 coolDust = srgbToLin(vec3(0.58, 0.64, 0.70));
  vec3 warmIce = srgbToLin(vec3(1.0, 0.853, 0.666));
  vec3 ringTint = mix(coolDust, warmIce, smoothstep(0.02, 1.04, tau));
  ringTint += srgbToLin(vec3(0.11, 0.12, 0.13)) * exp(-sq((r - 2.055) / 0.16));

  vec3 col = ringTint * (0.047 + intensity * visible) * (0.82 + 0.28 * smoothstep(0.0, 1.7, tau));
  col += srgbToLin(vec3(0.012, 0.020, 0.036)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.97));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega d 原生 07/09 旗舰精雕真身球体与同轴 4096 级星环组 */
export function createVegaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaDOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes().slice(),
    NOISE_SIZE,
    NOISE_SIZE,
    THREE.RGBAFormat,
  );
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const depthTex = new THREE.DataTexture(
    getRingDepthBytes().slice(),
    RING_TEX_WIDTH,
    1,
    THREE.RGBAFormat,
  );
  depthTex.wrapS = THREE.ClampToEdgeWrapping;
  depthTex.wrapT = THREE.ClampToEdgeWrapping;
  depthTex.minFilter = THREE.LinearMipmapLinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.generateMipmaps = true;
  depthTex.needsUpdate = true;

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'vega-d-native-globe';
  globe.userData = {
    vegaDNativeOrbit: true,
    nativeTrueFormGlobe: true,
    skipBuiltinRings: true,
  };

  const ringGeo = new THREE.RingGeometry(radius * ringMin, radius * ringMax, 192, 4);
  ringGeo.rotateX(-Math.PI * 0.5);
  ringGeo.computeBoundingSphere();

  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTime: sharedWeatherTime,
      uPlanetRadius: { value: radius },
    },
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true },
  });

  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'vega-d-native-rings';
  ringMesh.userData = {
    vegaDNativeRing: true,
    nativeTrueFormGlobe: true,
  };
  globe.add(ringMesh);

  let disposed = false;
  globeMat.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    ringGeo.dispose();
    ringMat.dispose();
    noiseTex.dispose();
    depthTex.dispose();
  });

  return globe;
}
