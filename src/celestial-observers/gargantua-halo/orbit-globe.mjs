/**
 * 吸积尘环巨星（gargantua-halo · 卡冈图雅系统虚构环巨星）原生 07+09 真身球体与同轴星环模块
 *
 * 严格移植自 `src/celestial-observers/gargantua-halo/model.js`、`illustration.js`
 * 与 `src/celestial-observers/ghalo-ii/shader.mjs` 中的巨行星与暖金吸积尘环特征：
 * - 多层平流暗褐/琥珀暖金云带、剪切椭圆反气旋风暴及冷青极区散射
 * - 2048 级双通道环光深剖面 DataTexture（1.22R–3.16R）：
 *   R 通道记录内侧密环光深与 4 条精密环缝（1.49R/1.86R/2.108R/2.279R），
 *   G 通道记录外延细尘晕光深（2.45R–3.15R），结合 Henyey-Greenstein 前向散射模型呈现逆光尘晕辉光
 * - 球体与星环同轴共面，共享 `uLight` 与 `uWeatherTime` 实现双向投影
 */

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-halo';
const ROUTE_ID = 'atlas-orbit:gargantua-halo';
const RING_INNER = 1.22;
const RING_OUTER = 3.16;
const DENSE_LIMIT = 2.2;
const DUST_LIMIT = 1.2;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const pulse = (x, center, width) => {
  const d = (x - center) / width;
  return Math.exp(-d * d);
};

// 内侧密环光深剖面（移植自 gargantua-halo/illustration.js L29-33）
function denseOpticalDepth(r) {
  if (!(r >= 1.23 && r <= 2.46)) return 0;
  const zones = 0.22 + 0.35 * pulse(r, 1.66, 0.16) + 0.33 * pulse(r, 2.03, 0.19);
  const gaps = (1 - 0.87 * pulse(r, 1.86, 0.028))
    * (1 - 0.63 * pulse(r, 2.108, 0.018))
    * (1 - 0.52 * pulse(r, 1.49, 0.014))
    * (1 - 0.82 * pulse(r, 2.279, 0.017));
  const envelope = ramp(r, 1.25, 1.295) * (1 - ramp(r, 2.39, 2.45));
  const ringlets = 0.82 + 0.11 * Math.sin(r * 165) + 0.05 * Math.sin(r * 535);
  return clamp(zones * gaps * envelope * ringlets * 1.45, 0, DENSE_LIMIT);
}

// 外围吸积细尘晕光深剖面（移植自 gargantua-halo/illustration.js L34-35）
function dustOpticalDepth(r) {
  if (!(r >= 2.10 && r <= 3.16)) return 0;
  const envelope = ramp(r, 2.14, 2.32) * (1 - ramp(r, 3.04, 3.16));
  const bands = 0.64 * pulse(r, 2.58, 0.028)
    + 0.40 * pulse(r, 2.76, 0.044)
    + 0.28 * pulse(r, 2.985, 0.105)
    + 0.17 * pulse(r, 2.54, 0.22);
  return clamp(bands * envelope, 0, DUST_LIMIT);
}

function createRng(seed = 0x6a9a70) {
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
  const rand = createRng(0x6a9a70);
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
    const tauDense = denseOpticalDepth(r);
    const tauDust = dustOpticalDepth(r);
    bytes[4 * i] = Math.round(clamp((tauDense / DENSE_LIMIT) * 255, 0, 255));
    bytes[4 * i + 1] = Math.round(clamp((tauDust / DUST_LIMIT) * 255, 0, 255));
    bytes[4 * i + 2] = 0;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

/**
 * 判断当前 07/09 目标是否为卡冈图雅系统吸积尘环巨星（gargantua-halo）。
 */
export function isGargantuaHaloOrbit(target, state) {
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
  const float GH_INNER = ${RING_INNER.toFixed(2)};
  const float GH_OUTER = ${RING_OUTER.toFixed(2)};
  const float GH_DENSE_MAX = ${DENSE_LIMIT.toFixed(2)};
  const float GH_DUST_MAX = ${DUST_LIMIT.toFixed(2)};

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
    float s = 0.51;
    for (int i = 0; i < 4; i++) {
      t += (n3(p) - 0.5) * s;
      p = p * 2.04 + vec3(13.1, 7.7, 17.3);
      s *= 0.52;
    }
    return t;
  }

  vec2 sampleRingDepths(float r) {
    if (r < GH_INNER || r > GH_OUTER) return vec2(0.0);
    float u = (r - GH_INNER) / (GH_OUTER - GH_INNER);
    vec2 rg = texture2D(uDepthTex, vec2(u, 0.5)).rg;
    return vec2(GH_DENSE_MAX * rg.r, GH_DUST_MAX * rg.g);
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

// 3D 无接缝琥珀金喷流云带与赤铜椭圆风暴涡旋
vec3 sampleClouds(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));

  // 北纬约 23° 的剪切椭圆风暴涡旋
  vec3 vortexCenter = vec3(cos(0.41) * cos(1.12), sin(0.41), cos(0.41) * sin(1.12));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vortexCenter));
  vec3 northAxis = cross(vortexCenter, eastAxis);
  vec3 delta = p - vortexCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 2.25);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.45, 0.80, dot(p, vortexCenter));
  float eddy = exp(-sq(7.2 * vRad)) * vMask;
  vec2 vCurled = spin2(2.6 * eddy) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 2.25 * northAxis) * 0.44);

  vec3 drift = vec3(uWeatherTime * 0.013, 0.0, -uWeatherTime * 0.011);
  vec3 qSample = vec3(pFlow.x * 2.4, lat * 2.9, pFlow.z * 2.4) + drift;
  float storm = field3(qSample * vec3(4.4, 9.6, 4.4));
  float wisp = field3(qSample * vec3(9.5, 22.0, 9.5) + storm * 2.3);
  float fine = field3(qSample * vec3(24.0, 58.0, 24.0) + wisp * 1.8);

  float jet = asin(clamp(pFlow.y, -1.0, 1.0)) + 0.068 * storm + 0.024 * wisp + 0.009 * fine;
  float band = 0.56
    + 0.19 * cos(jet * 23.0 + storm * 1.4)
    + 0.10 * sin(jet * 48.0 - 1.7)
    + 0.08 * sin(jet * 79.0 + 3.0 * wisp)
    + 0.04 * sin(jet * 163.0 + 5.0 * storm)
    + 0.22 * wisp + 0.14 * fine;

  vec3 deepUmber = srgbToLin(vec3(0.085, 0.062, 0.068));
  vec3 warmOchre = srgbToLin(vec3(0.86, 0.62, 0.39));
  vec3 creamGold = srgbToLin(vec3(0.98, 0.88, 0.69));

  vec3 col = mix(deepUmber, warmOchre, smoothstep(0.18, 0.78, band));
  col = mix(col, creamGold, smoothstep(0.72, 1.08, band) * 0.78);

  // 赤道高亮度尘金带与风暴眼红铜环壁
  col = mix(col, srgbToLin(vec3(0.95, 0.74, 0.48)), 0.28 * exp(-sq(jet * 5.2)));
  float eyeRing = exp(-sq((vRad - 0.095 - 0.014 * fine) / 0.024)) * smoothstep(0.5, 0.85, dot(p, vortexCenter));
  col = mix(col, srgbToLin(vec3(0.76, 0.26, 0.09)) * (0.76 + 0.45 * band), 0.62 * eddy);
  col += srgbToLin(vec3(0.18, 0.14, 0.10)) * eyeRing;

  // 高纬冷灰青极盖与吸积微辉过渡
  float polar = smoothstep(0.68, 1.36, abs(jet));
  vec3 polarMist = srgbToLin(vec3(0.24, 0.33, 0.40)) * (0.52 + 0.65 * band + 0.2 * fine);
  return mix(col, polarMist, polar * 0.88);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 行星本影与穿过赤道吸积尘环的光深透射率
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      vec2 depths = sampleRingDepths(rho);
      float obscuration = depths.x + 0.42 * depths.y;
      trans = exp(-obscuration / abs(sun.y));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float rimFactor = spow(1.0 - limb, 3.6);
  float day = spow(max(mu + 0.04, 0.0), 0.72) * smoothstep(-0.16, 0.22, mu);

  vec3 tint = sampleClouds(p);
  vec3 nightTint = srgbToLin(vec3(0.025, 0.032, 0.054));
  vec3 sunTint = srgbToLin(vec3(1.18, 1.06, 0.92));
  vec3 col = tint * (nightTint + sunTint * day * (0.14 + 0.86 * trans));
  col += srgbToLin(vec3(0.014, 0.026, 0.048)) * (0.55 + 0.45 * mu);
  // 暖金透镜辉光反射大气边缘
  col += srgbToLin(vec3(0.95, 0.66, 0.34)) * rimFactor * (0.12 + 0.88 * smoothstep(-0.28, 0.38, mu));
  col += srgbToLin(vec3(0.32, 0.46, 0.56)) * spow(1.0 - limb, 5.0) * 0.22;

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
  if (r < GH_INNER || r > GH_OUTER) discard;

  vec2 depths = sampleRingDepths(r);
  float tauDense = depths.x;
  float tauDust = depths.y;

  // 外围吸积薄尘带的 2 重螺旋方位调制（对应 illustration.js L35）
  float az = atan(p.z, p.x);
  float dustMod = 0.85 + 0.15 * sin(az * 2.0 + r * 5.0 - uWeatherTime * 0.04);
  float nearDetail = 1.0 + 0.055 * sin(260.0 * r) * (1.0 - smoothstep(0.004, 0.015, footprint));
  tauDense *= nearDetail;
  tauDust *= dustMod;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.025, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alphaDense = 1.0 - exp(-tauDense / viewCos);
  float alphaDust = 1.0 - exp(-tauDust * 0.55 / viewCos);
  float alpha = sat(alphaDense + (1.0 - alphaDense) * alphaDust);
  if (alpha < 0.006) discard;

  // 行星本影投射
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  // Henyey-Greenstein 近似前向散射相函数（g ≈ 0.72，对应 haloScatter）
  float cosScat = dot(-viewRay, sun);
  float g = 0.72;
  float denom = max(0.05, 1.0 + g * g - 2.0 * g * cosScat);
  float hg = (1.0 - g * g) / (denom * sqrt(denom));
  float dustBoost = log(1.0 + hg * 0.58) * 0.88;

  float opp = max(0.0, dot(viewRay, sun));
  float reflected = 0.90 * spow(sunCos, 0.36) * (0.76 + 0.32 * opp);
  float transmitted = 0.82 * spow(sunCos, 0.32) * exp(-0.75 * tauDense / max(0.09, sunCos));
  float denseIntensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;

  vec3 goldRing = srgbToLin(vec3(0.84, 0.65, 0.44));
  vec3 warmCore = srgbToLin(vec3(1.0, 0.84, 0.60));
  vec3 dustCyan = srgbToLin(vec3(0.76, 0.87, 0.87));

  vec3 denseCol = mix(goldRing, warmCore, smoothstep(0.15, 1.15, tauDense))
    * (0.045 + denseIntensity * visible);
  vec3 dustCol = mix(warmCore, dustCyan, 0.42) * tauDust * (0.14 + dustBoost * visible);

  vec3 col = mix(dustCol, denseCol, sat(alphaDense / max(alpha, 1e-4))) + dustCol * 0.45;
  col += srgbToLin(vec3(0.012, 0.020, 0.034)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建吸积尘环巨星（gargantua-halo）原生 07/09 真身球体与同轴吸积尘环 */
export function createGargantuaHaloOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createGargantuaHaloOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'gargantua-halo-native-globe';
  globe.userData = {
    gargantuaHaloNativeOrbit: true,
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
  ringMesh.name = 'gargantua-halo-native-rings';
  ringMesh.userData = {
    gargantuaHaloNativeRing: true,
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
