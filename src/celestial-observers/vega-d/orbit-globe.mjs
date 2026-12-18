/**
 * Vega d（vega-d · 虚构外环气态巨行星）原生 07+09 真身球体与同轴星环模块
 *
 * 严格移植自 `src/celestial-observers/vega-d/model.mjs` 与 `optics.mjs`：
 * - 琥珀金、奶油白多层平流喷流云带、北半球反气旋风眼（lat≈0.302）及灰青极盖
 * - 2048 级非周期环光深剖面 DataTexture（1.16R–2.40R，含 3 条精密环缝与涟漪细节）
 * - 球面与星环完全共面，共享 `uLight` 与同一本地坐标系，实现行星本影与环影双向投影
 */

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-d';
const ROUTE_ID = 'atlas-orbit:vega-d';
const RING_INNER = 1.16;
const RING_OUTER = 2.40;
const DEPTH_LIMIT = 2.5;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// 严格复刻 vega-d/model.mjs 中的非周期环光深公式
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const zone = (a, b, edge) => ramp(r, a, a + edge) * (1 - ramp(r, b - edge, b));
  const envelope = 0.19 * zone(1.16, 1.49, 0.068)
    + 0.39 * zone(1.27, 1.50, 0.022)
    + 1.41 * zone(1.50, 1.905, 0.008)
    + 0.33 * zone(1.70, 1.88, 0.017)
    + 0.75 * zone(1.977, 2.257, 0.006)
    + 0.17 * zone(2.273, 2.323, 0.01)
    + 0.34 * zone(2.346, 2.361, 0.002)
    + 0.07 * zone(2.365, 2.40, 0.01);
  const striation = 0.92 + 0.13 * Math.sin(49 * r + 2 * Math.sin(17 * r))
    + 0.17 * Math.sin(157 * r + 4 * Math.sin(39 * r))
    + 0.12 * Math.sin(298 * r + 3 * Math.cos(57 * r))
    + 0.10 * Math.sin(710 * r + Math.cos(168 * r)) + 0.08 * Math.sin(1477 * r);
  return clamp(
    envelope * striation
      * (1 - 0.88 * zone(1.598, 1.613, 0.002))
      * (1 - 0.94 * zone(2.136, 2.154, 0.002))
      * (1 - 0.79 * zone(1.807, 1.812, 0.001)),
    0,
    DEPTH_LIMIT,
  );
}

function createRng(seed = 720076) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 (37, 17) Z 切片对齐偏移的 256×256 RGBA 噪声查找表 */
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
function getRingDepthBytes() {
  if (cachedRingDepthBytes) return cachedRingDepthBytes;
  const bytes = new Uint8Array(RING_TEX_WIDTH * 4);
  for (let i = 0; i < RING_TEX_WIDTH; i += 1) {
    const r = RING_INNER + ((i + 0.5) / RING_TEX_WIDTH) * (RING_OUTER - RING_INNER);
    const tau = ringOpticalDepth(r);
    const v = Math.round(clamp((tau / DEPTH_LIMIT) * 255, 0, 255));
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
  const float VD_INNER = ${RING_INNER.toFixed(2)};
  const float VD_OUTER = ${RING_OUTER.toFixed(2)};
  const float VD_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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
      p = p * 2.04 + vec3(11.3, 19.7, 7.1);
      s *= 0.51;
    }
    return t;
  }

  float sampleOpticalDepth(float r) {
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

// 3D 无接缝平流喷流云带与琥珀反气旋椭圆涡旋
vec3 sampleClouds(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);

  // 局部经纬坐标映射到旋转对称的 3D 球面风暴中心 (lon ≈ 1.48, lat ≈ 0.302)
  vec3 vortexCenter = vec3(cos(0.302) * cos(1.48), sin(0.302), cos(0.302) * sin(1.48));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vortexCenter));
  vec3 northAxis = cross(vortexCenter, eastAxis);
  vec3 delta = p - vortexCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.88);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.35, 0.72, dot(p, vortexCenter));
  float vStrength = exp(-sq(6.3 * vRad)) * vMask;
  vec2 vCurled = spin2(4.8 * vStrength) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.88 * northAxis) * 0.48);

  vec3 drift = vec3(uWeatherTime * 0.015, 0.0, -uWeatherTime * 0.012);
  vec3 qSample = vec3(pFlow.x * 2.5, lat * 2.8, pFlow.z * 2.5) + drift;
  float a = field3(qSample * vec3(2.2, 4.2, 2.2));
  float b = field3(qSample * vec3(4.8, 12.0, 4.8) + a * 2.2);
  float c = field3(qSample * vec3(15.0, 34.0, 15.0) + b * 2.1 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.043 + b * 0.021 + c * 0.008;
  float jets = 0.54
    + 0.18 * sin(w * 25.0 + 1.6 * cos(9.0 * w))
    + 0.11 * sin(w * 46.0 - 2.0)
    + 0.07 * sin(122.0 * w + 4.0 * b)
    + 0.035 * sin(w * 328.0 + 7.0 * a)
    + 0.15 * (b + c);

  vec3 deepAmber = srgbToLin(vec3(0.49, 0.269, 0.155));
  vec3 creamBelt = srgbToLin(vec3(1.05, 0.922, 0.74));
  vec3 gold = mix(deepAmber, creamBelt, smoothstep(0.07, 0.91, jets));
  gold = mix(gold, srgbToLin(vec3(0.98, 0.835, 0.58)), 0.34 * exp(-sq(w * 6.0)));
  gold += srgbToLin(vec3(0.17, 0.19, 0.21)) * (0.92 * c + 0.52 * b + 0.32 * a);

  float rim = exp(-sq((vRad - 0.104 - 0.018 * c) / 0.027)) * smoothstep(0.45, 0.82, dot(p, vortexCenter));
  gold = mix(gold, srgbToLin(vec3(0.66, 0.292, 0.137)) + 0.22 * b, 0.7 * vStrength);
  gold += srgbToLin(vec3(0.125, 0.136, 0.145)) * rim;

  float polar = smoothstep(0.62, 1.34, abs(w));
  vec3 polarCap = srgbToLin(vec3(0.36, 0.51, 0.57)) * (0.49 + jets + 0.25 * c);
  return mix(gold, polarCap, polar * 0.93);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 计算行星表面接收恒星光时穿过赤道环平面的光深透射率
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float obscuration = sampleOpticalDepth(rho);
      trans = exp(-obscuration / abs(sun.y));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 3.0);
  float diffuse = spow(max(mu, 0.0), 0.52) * (0.68 + 0.32 * spow(limb, 0.38));

  vec3 tint = sampleClouds(p);
  vec3 nightTint = srgbToLin(vec3(0.037, 0.043, 0.075));
  vec3 sunTint = srgbToLin(vec3(1.14, 1.12, 1.09));
  vec3 col = tint * (nightTint + sunTint * diffuse * (0.13 + 0.87 * trans));
  col += srgbToLin(vec3(0.024, 0.045, 0.085)) * (0.5 + 0.5 * mu);
  col += srgbToLin(vec3(0.28, 0.45, 0.64)) * scattered * (0.14 + 0.86 * smoothstep(-0.42, 0.42, mu));
  col += srgbToLin(vec3(0.93, 0.75, 0.48)) * spow(1.0 - limb, 18.0) * smoothstep(-0.25, 0.35, mu);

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
  if (r < VD_INNER || r > VD_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float nearDetail = 1.0 + 0.05 * sin(240.0 * r) * (1.0 - smoothstep(0.004, 0.015, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.02, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.008) discard;

  // 行星投向环平面的椭球近似本影
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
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

/** 创建 Vega d 原生 07/09 真身球体与同轴星环组 */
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
  globe.name = 'vega-d-native-globe';
  globe.userData = {
    vegaDNativeOrbit: true,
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
