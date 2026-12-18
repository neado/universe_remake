/**
 * 戴森外轨 · 寒冰中继星（dyson-ice-outpost）原生 07+09 真身球体与青银冰环模块
 *
 * 严格移植自 `src/celestial-observers/dyson-ice-outpost/ice.js` 与目录设定（ring 1.28R–1.92R）：
 * - 深钴海蓝高压寒冰大气、双反向旋涡风暴、冰晶亮带条纹与极区青绿/紫蓝斜磁极光帘幕
 * - 同轴 1.28R–1.92R 青银冰晶细环（2048 级光深剖面含窄隙与微暖尘晕，并标 skipBuiltinRings: true）
 * - 主球体与环子 Mesh 均带 nativeTrueFormGlobe: true，共享 uLight 实现双向阴影投射
 */

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-ice-outpost';
const ROUTE_ID = 'atlas-orbit:dyson-ice-outpost';
const RING_INNER = 1.28;
const RING_OUTER = 1.92;
const DEPTH_LIMIT = 1.4;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const bell = (x) => Math.exp(-x * x);
const interval = (x, lo, hi, w) => {
  const s = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  return s(lo - w, lo + w, x) * (1 - s(hi - w, hi + w, x));
};

// 对齐 dyson-ice-outpost/ice.js rings(r) 并映射到目录 1.28R–1.92R 范围
function ringOpticalDepth(r) {
  if (r < RING_INNER || r > RING_OUTER) return 0;
  let body = 0.24 * interval(r, 1.29, 1.39, 0.015)
    + 0.48 * interval(r, 1.40, 1.495, 0.004)
    + 0.85 * interval(r, 1.505, 1.695, 0.004)
    + 0.42 * interval(r, 1.72, 1.835, 0.006)
    + 0.24 * interval(r, 1.845, 1.910, 0.008);
  body *= (1 - 0.82 * interval(r, 1.595, 1.608, 0.002)) * (1 - 0.84 * interval(r, 1.788, 1.798, 0.002));
  const fine = 0.82 + 0.18 * Math.sin(165 * r + 0.5 * Math.cos(44 * r));
  const spikes = 0.38 * bell((r - 1.381) * 160)
    + 0.55 * bell((r - 1.685) * 140)
    + 0.48 * bell((r - 1.872) * 150);
  return clamp(body * fine + spikes, 0, DEPTH_LIMIT);
}

function createRng(seed = 991296) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(991296);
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
 * 判断当前 07/09 目标是否为戴森外轨寒冰中继星（dyson-ice-outpost）。
 */
export function isDysonIceOutpostOrbit(target, state) {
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
  const float DI_INNER = ${RING_INNER.toFixed(2)};
  const float DI_OUTER = ${RING_OUTER.toFixed(2)};
  const float DI_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  float bell(float d) { return exp(-d * d); }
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

  float fbm5(vec3 p) {
    float a = 0.52;
    float f = 0.0;
    for (int i = 0; i < 5; i++) {
      f += a * n3(p);
      p = p.yzx * 2.07 + vec3(7.17, 15.01, 3.1);
      a *= 0.51;
    }
    return f;
  }

  float sampleOpticalDepth(float r) {
    if (r < DI_INNER || r > DI_OUTER) return 0.0;
    float u = (r - DI_INNER) / (DI_OUTER - DI_INNER);
    return DI_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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

vec3 swirlAxis(vec3 p, vec3 axis, float sc) {
  float ang = 4.4 * bell(length(p - axis) * sc);
  float cs = cos(ang);
  return p * cs + cross(axis, p) * sin(ang) + axis * dot(axis, p) * (1.0 - cs);
}

// 极区斜磁极光帘幕 (ice.js L125-140)
vec3 auroralCurtain(vec3 p, float mu) {
  vec3 axis = normalize(vec3(0.13, 1.0, -0.09));
  float m = abs(dot(p, axis));
  if (m < 0.54) return vec3(0.0);
  vec3 meridian = normalize(p - axis * dot(p, axis) + vec3(1e-5, 0.0, 0.0));
  float a = atan(meridian.x, meridian.z);
  float twist = 0.026 * sin(a * 7.0) + 0.022 * sin(a * 3.0 + 1.0) + 0.043 * (fbm5(meridian * 6.0) - 0.5);
  float lat = m - 0.811 - twist;
  float rays = n3(meridian * 34.0) * 0.45 + n3(meridian * 16.0) * 0.40 + 0.30;
  vec3 c = srgbToLin(vec3(0.08, 1.0, 0.79)) * (0.67 * bell(lat * 46.0) + 0.35 * bell(lat * 20.0));
  c += srgbToLin(vec3(0.13, 0.86, 1.0)) * (0.58 * bell((lat - 0.021) * 28.0) + 0.42 * bell((lat + 0.048) * 38.0));
  c += srgbToLin(vec3(0.43, 0.25, 1.0)) * 0.62 * bell((lat - 0.055) * 18.0);
  float ripple = 0.56 + 0.44 * sin(a * 9.0 + uWeatherTime * 1.4);
  return c * rays * ripple * (1.0 - smoothstep(-0.4, 0.37, mu) * 0.88);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 星环投射到云顶上的日蚀暗影
  float ringVis = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float tau = sampleOpticalDepth(rho);
      ringVis = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  vec3 v = swirlAxis(p, normalize(vec3(-0.46, 0.28, 0.83)), 5.7);
  v = swirlAxis(v, normalize(vec3(0.54, -0.32, -0.77)), 6.7);

  vec3 drift = vec3(uWeatherTime * 0.012, 0.0, 0.0);
  float fold = fbm5(v * 4.7 + drift);
  float eddy = fbm5(v * vec3(4.0, 14.0, 4.0) + fold * 2.9);
  float lat = v.y + 0.099 * (fold - 0.5) + 0.053 * (eddy - 0.5);
  float cloud = fbm5(vec3(v.x * 12.0, lat * 32.0, v.z * 12.0) + eddy * 4.0);
  lat += (cloud - 0.5) * 0.016;

  float weave = n3(vec3(lat * 44.0, 1.0, 1.0)) + 0.34 * n3(vec3(lat * 88.0, 1.0, 1.0));
  float bands = 0.46 + 0.142 * sin(lat * 32.0) + 0.131 * cos(lat * 59.0 + 1.0) + 0.37 * (weave - 0.7) + 0.66 * (cloud - 0.5);
  float ice = smoothstep(0.66, 0.905, abs(lat) + 0.08 * (eddy - 0.5));

  // ice.js L106-110 钴海蓝 -> 冰晶天青 -> 银白霜带
  vec3 tint = mix(srgbToLin(vec3(0.067, 0.186, 0.43)), srgbToLin(vec3(0.31, 0.785, 0.89)), smoothstep(0.12, 0.64, bands));
  tint = mix(tint, srgbToLin(vec3(0.84, 0.944, 0.983)), smoothstep(0.55, 0.91, bands));
  tint = mix(tint, srgbToLin(vec3(0.798, 0.906, 1.0)) * (0.95 + 0.5 * (cloud - 0.5)), ice);
  float wisps = smoothstep(0.56, 0.83, cloud + (0.5 - eddy) * 0.12);
  tint += wisps * 0.22 + (0.5 - weave) * 0.03;

  float mu = dot(N, sun);
  float day = smoothstep(-0.19, 0.38, mu);
  float direct = day * (0.24 + 0.95 * sqrt(max(mu, 0.0))) * (0.22 + 0.78 * ringVis);
  vec3 goldSun = srgbToLin(vec3(1.0, 0.79, 0.53));
  vec3 nightIce = srgbToLin(vec3(0.035, 0.077, 0.17));

  vec3 col = tint * (nightIce + direct * mix(goldSun, vec3(1.0), smoothstep(0.0, 0.46, mu)));
  float viewZ = sat(dot(N, toEye));
  float scattering = spow(1.0 - viewZ, 2.0);
  col += srgbToLin(vec3(0.046, 0.14, 0.28)) * day * (1.0 - viewZ);
  col = mix(col, srgbToLin(vec3(0.35, 0.73, 1.0)) * mix(0.28, 1.15, day), 0.52 * scattering);
  col += srgbToLin(vec3(0.41, 0.94, 1.0)) * (0.22 + 0.65 * day) * exp(-viewZ * 8.5);
  col += auroralCurtain(p, mu);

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

varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

void main() {
  vec3 p = vLocalUnitPos;
  float r = length(p.xz);
  float footprint = fwidth(r);
  if (r < DI_INNER || r > DI_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float aa = 1.0 - smoothstep(0.005, 0.018, footprint);
  float fleck = (n3(p * 64.0) - 0.5) * aa;
  tau *= 1.0 + 0.14 * fleck;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float mu = max(0.04, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.30 + 0.70 * mu)), 0.0, 0.94);
  if (alpha < 0.008) discard;

  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.975, 1.022, shadowDist);

  float glint = spow(sat(dot(normalize(p), normalize(sun + viewRay))), 6.0);
  vec3 cyanIce = srgbToLin(vec3(0.60, 0.91, 1.0));
  vec3 warmDust = srgbToLin(vec3(1.0, 0.73, 0.52));
  vec3 tint = mix(cyanIce, warmDust, sat(0.7 * bell((r - 1.732) * 11.0) + 0.6 * bell((r - 1.38) * 15.0)));

  vec3 lit = tint * (1.06 + glint * 0.68 + fleck * 0.20) * (0.72 + 0.28 * spow(abs(sun.y), 0.35));
  vec3 dark = srgbToLin(vec3(0.026, 0.058, 0.14)) * (0.61 + alpha);
  vec3 col = mix(dark, lit, visible) + srgbToLin(vec3(0.32, 0.81, 0.98)) * bell((r - 1.494) * 58.0) * 0.13 * visible;

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建戴森外轨寒冰中继星 (dyson-ice-outpost) 原生 07/09 真身球体与同轴青银冰环 */
export function createDysonIceOutpostOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonIceOutpostOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'dyson-ice-outpost-native-globe';
  globe.userData = {
    dysonIceOutpostNativeOrbit: true,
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
  ringMesh.name = 'dyson-ice-outpost-native-rings';
  ringMesh.userData = {
    dysonIceOutpostNativeRing: true,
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
