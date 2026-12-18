/**
 * Carina d（carina-d · 船底座多环气态巨星）原生 07+09 真身球体与多环系统模块
 *
 * 严格移植自 `src/celestial-observers/carina-d/model.js` 与 `render.js`：
 * - 青灰紫蓝与银白交错高空纬向云带与波动卷云涡流，叠加紫蓝临边瑞利散射
 * - 2048 级非周期多环光深剖面（1.16R–2.40R：内纱、致密主环、1.83R 隙中细环、2.113R 环缝及双外脊）
 * - 球体与多环子 Mesh 完全共面并共享 `uLight`，实现行星本影与环影双向精准投影
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-d';
const ROUTE_ID = 'atlas-orbit:carina-d';
const RING_INNER = 1.16;
const RING_OUTER = 2.40;
const DEPTH_LIMIT = 2.2;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const between = (lo, hi, r, d = 0.018) => smooth(lo - d, lo + d, r) * (1 - smooth(hi - d, hi + d, r));
const bell = (x) => Math.exp(-x * x);

// 严格对应 carina-d/model.js normalDepth(r)
function ringNormalDepth(r) {
  if (!Number.isFinite(r) || r < RING_INNER || r > RING_OUTER) return 0;
  const inner = between(1.27, 1.46, r, 0.022) * (0.25 + 0.06 * Math.sin(163 * r + 0.5));
  const main = between(1.48, 1.765, r, 0.026) * (1.51 + 0.19 * Math.sin(93 * r) + 0.10 * Math.sin(181 * r + 1.7));
  const faint = 0.094 * bell((r - 1.830) / 0.008) + 0.031 * between(1.777, 1.879, r, 0.014);
  const outer = between(1.888, 2.17, r, 0.035)
    * (0.62 + 0.15 * Math.sin(r * 121) + 0.072 * Math.sin(277 * r + 2))
    * (1 - 0.82 * bell((r - 2.113) / 0.009));
  const rim = 0.14 * bell((r - 2.264) / 0.012) + 0.036 * bell((r - 2.291) / 0.010);
  return Math.max(0, inner + main + faint + outer + rim);
}

function createRng(seed = 0xca41d4) {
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
  const rand = createRng(0xca41d4);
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
    const tau = ringNormalDepth(r);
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
 * 判断当前 07/09 目标是否为船底座预设行星 Carina d（carina-d）。
 */
export function isCarinaDOrbit(target, state) {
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
  const float CD_INNER = ${RING_INNER.toFixed(2)};
  const float CD_OUTER = ${RING_OUTER.toFixed(2)};
  const float CD_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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

  float sampleOpticalDepth(float r) {
    if (r < CD_INNER || r > CD_OUTER) return 0.0;
    float u = (r - CD_INNER) / (CD_OUTER - CD_INNER);
    return CD_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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

// 三维无接缝云带波形（严格对齐 carina-d/render.js wave 与云带公式）
float cloudWave(vec3 p) {
  float f1 = n3(p * 6.5 + vec3(uWeatherTime * 0.015, 0.0, 0.0)) - 0.5;
  float f2 = n3(p * 13.5 + vec3(3.1, 7.7, 2.3)) - 0.5;
  float f3 = n3(p * 29.0 + vec3(11.3, 4.9, 8.1)) - 0.5;
  return 0.53 * f1 * 2.0 + 0.29 * f2 * 2.0 + 0.18 * f3 * 2.0;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 星环透射阴影投射到行星云顶
  float ringVis = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float tau = sampleOpticalDepth(rho);
      ringVis = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  float lat = asin(clamp(p.y, -1.0, 1.0));
  float wBase = cloudWave(p * vec3(1.2, 1.5, 1.2));
  float bands = sin(p.y * 20.0 + 0.96 * p.x * 0.45 + 0.96 * p.z * 0.45 + 0.6 * wBase);
  float curls = cloudWave(vec3(p.x * 0.9 + 0.13 * bands, p.y * 1.63, p.z * 0.9));
  float cloud = sat(0.48 + 0.17 * bands + 0.27 * curls);

  float mu = dot(N, sun);
  float sunLit = sat(mu);
  float viewCos = sat(dot(N, toEye));
  float limb = max(0.0, 1.0 - viewCos) * max(0.04, sunLit) * 0.26;

  // 严格对应 render.js L32-36 紫蓝银灰配色与曝光
  float directExposure = 1.08 * spow(sunLit, 0.72) * (0.18 + 0.82 * ringVis);
  float exposure = 0.16 + directExposure;

  vec3 cloudBase = srgbToLin(vec3(
    (88.0 + 104.0 * cloud) / 255.0,
    (79.0 + 110.0 * cloud) / 255.0,
    (137.0 + 106.0 * cloud) / 255.0
  ));
  vec3 limbGlow = srgbToLin(vec3(121.0, 120.0, 180.0) / 255.0) * limb;
  vec3 atmoRim = srgbToLin(vec3(0.14, 0.17, 0.34)) * spow(1.0 - viewCos, 3.2) * (0.15 + 0.85 * smoothstep(-0.35, 0.4, mu));

  vec3 col = cloudBase * exposure + limbGlow + atmoRim;
  // 极区微压暗青紫调
  float polar = smoothstep(0.68, 1.0, abs(lat));
  col = mix(col, col * srgbToLin(vec3(0.66, 0.72, 0.92)), polar * 0.42);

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
  if (r < CD_INNER || r > CD_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float nearAntiAlias = 1.0 - smoothstep(0.005, 0.018, footprint);
  float soft = 0.58 + (0.32 * sin(101.0 * r + 0.3) + 0.10 * sin(289.0 * r)) * nearAntiAlias;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float mu = max(0.04, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.34 + 0.67 * mu)), 0.0, 0.96);
  if (alpha < 0.008) discard;

  // 行星投在环平面上的准确圆锥/平行光本影
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.985, 1.018, shadowDist);

  float tint = 0.55 + 0.43 * sin(3.0 * r);
  float band = 0.59 + 0.41 * soft;

  // 严格对应 render.js L46-48 银灰紫调星环颜色 + 前向透射增亮
  vec3 ringRgb = srgbToLin(vec3(
    (133.0 + 71.0 * tint) / 255.0,
    (126.0 + 84.0 * tint) / 255.0,
    (163.0 + 57.0 * tint) / 255.0
  )) * band;

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float scatter = (0.72 + 0.35 * spow(abs(sun.y), 0.38)) * (0.14 + 0.86 * visible);
  scatter += spow(phase, 10.0) * 0.65 * exp(-0.85 * tau) * visible;

  vec3 darkFloor = srgbToLin(vec3(0.045, 0.055, 0.095)) * (1.0 - visible);
  vec3 col = ringRgb * scatter + darkFloor;

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina d 原生 07/09 真身球体与同轴多环系统 */
export function createCarinaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaDOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'carina-d-native-globe';
  globe.userData = {
    carinaDNativeOrbit: true,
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
  ringMesh.name = 'carina-d-native-rings';
  ringMesh.userData = {
    carinaDNativeRing: true,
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
