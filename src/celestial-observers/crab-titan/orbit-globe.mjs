/**
 * 遗迹尘环巨星（crab-titan · 蟹状星云系统虚构环巨星）原生 07+09 真身球体与玫瑰氢 α 尘环模块
 *
 * 严格移植自 `src/celestial-observers/crab-titan/model.js`、`render.js`
 * 与蟹状星云 `star-systems-catalog.js`（玫瑰氢 α 尘云高压带）设定：
 * - 玫瑰紫红、暖桃氢 α 与深紫褐平流高压云带，配双气旋风暴与氧 III 青绿微光高纬极盖
 * - 2048 级双通道环光深剖面 DataTexture（1.18R–2.48R）：
 *   R 通道记录非周期环带密度与 3 条主环缝，G 通道记录局部环脊隆起包络，在掠光入射角下呈现明暗亮脊与投影
 * - 球面与玫瑰氢 α 尘环完全共面，共享 `uLight` 与 `uWeatherTime` 实现双向投影
 */

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-titan';
const ROUTE_ID = 'atlas-orbit:crab-titan';
const RING_INNER = 1.18;
const RING_OUTER = 2.48;
const DEPTH_LIMIT = 2.3;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

// 移植自 crab-titan/render.js L22-25 中的环带光深与 3 条环缝布局
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const offset = ((r - RING_INNER) / (RING_OUTER - RING_INNER) * 2 - 1) * 150;
  const outer = ramp(r, 1.18, 1.24) * (1 - ramp(r, 2.40, 2.48));
  const structure = 0.49
    + 0.22 * Math.sin(0.22 * offset + 0.8)
    + 0.17 * Math.sin(0.72 * offset)
    + 0.12 * Math.sin(2.2 * offset);
  const gaps = 1
    - 0.72 * bell((offset - 34) / 4.2)
    - 0.48 * bell((offset + 77) / 2.8)
    - 0.34 * bell((offset - 98) / 2.4);
  const weave = 0.5 + 0.5 * Math.sin(1.4 * offset);
  const base = (0.56 + 0.32 * structure + 0.18 * weave) * Math.max(0.08, gaps);
  const broad = 0.72 + 0.45 * bell((r - 1.68) / 0.22) + 0.30 * bell((r - 2.15) / 0.18);
  return clamp(outer * base * broad * 1.35, 0, DEPTH_LIMIT);
}

// 环缝外缘的局部环脊隆起包络（对应 crab-titan 掠光测环脊模型）
function ringRidgeProfile(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const offset = ((r - RING_INNER) / (RING_OUTER - RING_INNER) * 2 - 1) * 150;
  return clamp(
    0.85 * bell((offset - 30.5) / 1.4) + 0.55 * bell((offset + 73.5) / 1.2),
    0,
    1,
  );
}

function createRng(seed = 0xc494b8) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xc494b8);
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
function getRingDepthBytes() {
  if (cachedRingDepthBytes) return cachedRingDepthBytes;
  const bytes = new Uint8Array(RING_TEX_WIDTH * 4);
  for (let i = 0; i < RING_TEX_WIDTH; i += 1) {
    const r = RING_INNER + ((i + 0.5) / RING_TEX_WIDTH) * (RING_OUTER - RING_INNER);
    const tau = ringOpticalDepth(r);
    const ridge = ringRidgeProfile(r);
    bytes[4 * i] = Math.round(clamp((tau / DEPTH_LIMIT) * 255, 0, 255));
    bytes[4 * i + 1] = Math.round(clamp(ridge * 255, 0, 255));
    bytes[4 * i + 2] = 0;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

/**
 * 判断当前 07/09 目标是否为蟹状星云系统遗迹尘环巨星（crab-titan）。
 */
export function isCrabTitanOrbit(target, state) {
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
  const float CT_INNER = ${RING_INNER.toFixed(2)};
  const float CT_OUTER = ${RING_OUTER.toFixed(2)};
  const float CT_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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
      p = p * 2.05 + vec3(9.3, 17.1, 5.7);
      s *= 0.51;
    }
    return t;
  }

  vec2 sampleRingProfile(float r) {
    if (r < CT_INNER || r > CT_OUTER) return vec2(0.0);
    float u = (r - CT_INNER) / (CT_OUTER - CT_INNER);
    vec2 rg = texture2D(uDepthTex, vec2(u, 0.5)).rg;
    return vec2(CT_MAX_DEPTH * rg.r, rg.g);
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

// 3D 无接缝玫瑰氢 α 高压云带与双深紫反气旋涡旋
vec3 sampleClouds(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));

  // 南半球标志性玫瑰深红涡旋 (lon ≈ -0.95, lat ≈ -0.26)
  vec3 vCenter = vec3(cos(-0.26) * cos(-0.95), sin(-0.26), cos(-0.26) * sin(-0.95));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vCenter));
  vec3 northAxis = cross(vCenter, eastAxis);
  vec3 delta = p - vCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.95);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.38, 0.76, dot(p, vCenter));
  float vStrength = exp(-sq(6.6 * vRad)) * vMask;
  vec2 vCurled = spin2(4.1 * vStrength) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.95 * northAxis) * 0.46);

  vec3 drift = vec3(uWeatherTime * 0.014, 0.0, -uWeatherTime * 0.010);
  vec3 qSample = vec3(pFlow.x * 2.5, lat * 2.8, pFlow.z * 2.5) + drift;
  float a = field3(qSample * vec3(2.3, 4.4, 2.3));
  float b = field3(qSample * vec3(5.2, 13.0, 5.2) + a * 2.1);
  float c = field3(qSample * vec3(16.0, 36.0, 16.0) + b * 2.0 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.044 + b * 0.022 + c * 0.008;
  float jets = 0.54
    + 0.19 * sin(w * 24.0 + 1.4 * cos(8.0 * w))
    + 0.12 * sin(w * 49.0 - 1.5)
    + 0.07 * sin(118.0 * w + 3.8 * b)
    + 0.035 * sin(w * 305.0 + 6.0 * a)
    + 0.16 * (b + c);

  vec3 deepPlum = srgbToLin(vec3(0.27, 0.14, 0.22));
  vec3 roseHaze = srgbToLin(vec3(0.83, 0.58, 0.72));
  vec3 pearlPink = srgbToLin(vec3(0.95, 0.80, 0.87));

  vec3 rose = mix(deepPlum, roseHaze, smoothstep(0.10, 0.72, jets));
  rose = mix(rose, pearlPink, smoothstep(0.65, 1.02, jets) * 0.82);
  rose = mix(rose, srgbToLin(vec3(0.92, 0.66, 0.56)), 0.28 * exp(-sq(w * 5.8)));
  rose += srgbToLin(vec3(0.14, 0.10, 0.14)) * (0.88 * c + 0.48 * b);

  float rim = exp(-sq((vRad - 0.10 - 0.015 * c) / 0.026)) * smoothstep(0.45, 0.82, dot(p, vCenter));
  rose = mix(rose, srgbToLin(vec3(0.58, 0.19, 0.30)) + 0.18 * b, 0.68 * vStrength);
  rose += srgbToLin(vec3(0.18, 0.11, 0.15)) * rim;

  // 蟹状星云氧 III 青绿电离辉光高纬极区
  float polar = smoothstep(0.64, 1.32, abs(w));
  vec3 oxygenPolar = srgbToLin(vec3(0.26, 0.52, 0.55)) * (0.50 + 0.85 * jets + 0.22 * c);
  return mix(rose, oxygenPolar, polar * 0.86);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 计算行星表面接收光穿过赤道玫瑰尘环的光深透射率
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float obscuration = sampleRingProfile(rho).x;
      trans = exp(-obscuration / abs(sun.y));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 3.2);
  float diffuse = spow(max(mu, 0.0), 0.55) * (0.68 + 0.32 * spow(limb, 0.38));

  vec3 tint = sampleClouds(p);
  vec3 nightTint = srgbToLin(vec3(0.032, 0.044, 0.068));
  vec3 pulseLight = srgbToLin(vec3(1.05, 1.10, 1.15));
  vec3 col = tint * (nightTint + pulseLight * diffuse * (0.14 + 0.86 * trans));
  col += srgbToLin(vec3(0.022, 0.056, 0.072)) * (0.5 + 0.5 * mu);
  // 氧 III 青绿与氢 α 玫瑰大气散射边光
  col += srgbToLin(vec3(0.34, 0.72, 0.70)) * scattered * (0.16 + 0.84 * smoothstep(-0.4, 0.42, mu));
  col += srgbToLin(vec3(0.92, 0.56, 0.72)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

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
  float scale = length(modelMatrix[0].xyz);

  vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 eyeVec = cameraPosition - centerWorld;
  vLocalEye = vec3(dot(eyeVec, axisX), dot(eyeVec, axisY), dot(eyeVec, axisZ)) / max(scale * uPlanetRadius, 1e-5);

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
  float footprint = fwidth(r);
  if (r < CT_INNER || r > CT_OUTER) discard;

  vec2 profile = sampleRingProfile(r);
  float tau = profile.x;
  float ridge = profile.y;

  // 近景径向微纹与环缝边缘波动（移植自 crab-titan/model.js ridgeAt 方位角起伏）
  float az = atan(p.z, p.x);
  float nearDetail = 1.0 + 0.06 * sin(230.0 * r + 1.8 * sin(az * 6.0)) * (1.0 - smoothstep(0.004, 0.015, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.02, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.008) discard;

  // 行星本影
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  // 环脊在低掠光角下的亮脊响应（对应 crab-titan/render.js ridgeLight）
  float lowAngle = 1.0 - smoothstep(0.05, 0.45, abs(sun.y));
  float ridgeGlow = ridge * (0.45 + 0.55 * sin(az * 10.0 + r * 24.0)) * lowAngle * 0.45;

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float opp = max(0.0, dot(viewRay, sun));
  float reflected = 0.92 * spow(sunCos, 0.35) * (0.76 + 0.34 * opp);
  float transmitted = 0.84 * spow(sunCos, 0.32) * exp(-0.72 * tau / max(0.09, sunCos));
  float intensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;
  intensity += spow(phase, 14.0) * 1.15 * exp(-0.92 * tau) + ridgeGlow;

  // 对应 crab-titan/render.js L30-34 的冷蓝灰到暖桃玫瑰氢 α 尘带梯度
  vec3 coldSlate = srgbToLin(vec3(0.56, 0.66, 0.78));
  vec3 roseDust = srgbToLin(vec3(0.88, 0.64, 0.75));
  vec3 warmHAlpha = srgbToLin(vec3(0.96, 0.76, 0.72));
  float radialWarm = smoothstep(1.30, 2.25, r);
  vec3 ringTint = mix(coldSlate, roseDust, smoothstep(0.05, 0.95, tau));
  ringTint = mix(ringTint, warmHAlpha, radialWarm * 0.55);

  vec3 col = ringTint * (0.048 + intensity * visible) * (0.82 + 0.28 * smoothstep(0.0, 1.5, tau));
  col += srgbToLin(vec3(0.015, 0.025, 0.042)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.97));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建遗迹尘环巨星（crab-titan）原生 07/09 真身球体与玫瑰氢 α 尘环 */
export function createCrabTitanOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabTitanOrbitGlobe: invalid radius ${radius}`);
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
  depthTex.minFilter = THREE.LinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.generateMipmaps = false;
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
  globe.name = 'crab-titan-native-globe';
  globe.userData = {
    crabTitanNativeOrbit: true,
    nativeTrueFormGlobe: true,
    skipBuiltinRings: true,
  };

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER, radius * RING_OUTER, 192, 4);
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
  ringMesh.name = 'crab-titan-native-rings';
  ringMesh.userData = {
    crabTitanNativeRing: true,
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
