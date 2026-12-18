/**
 * 星云冰晶环星（crab-frost · 蟹状星云 M1 氧 III 青绿冰晶环星）原生 07+09 真身球体与同轴冰环模块
 *
 * 严格结合 `src/celestial-observers/crab-frost/index.js`、`star-systems-catalog.js`（hasRing: true）
 * 与 `src/scene/outer-worlds.js`（iceGiant 冰雾大气 + 环影双向遮蔽）：
 * - 氧 III 深青蓝绿大气云带（#0d2331 -> #163447 -> #255872 -> #477b86 -> #77b4ba）与青绿风暴涡旋
 * - 2048 级非周期青绿冰晶环光深剖面 DataTexture（1.24R–2.22R，内密丝环 + 外衍射 E 环薄纱）
 * - 高相位前向衍射双色分散微辉（0.45μm 蓝青 #8ddaef + 0.65μm 暖红 #ffc19c），球体与环共享 `uLight`、`uWeatherTime`
 */

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-frost';
const ROUTE_ID = 'atlas-orbit:crab-frost';
const RING_INNER = 1.24;
const RING_OUTER = 2.22;
const DEPTH_LIMIT = 1.35;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** 构造蟹状星云冰晶环星的内密丝环 + 外扩散冰雾环光深剖面 */
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const zone = (a, b, edge) => ramp(r, a, a + edge) * (1 - ramp(r, b - edge, b));
  // 对应 crab-frost/index.js 内密亮带（62.5..75）+ 外衍射 E 环弥散带（75..138）
  const innerDense = 0.72 * zone(1.24, 1.46, 0.012)
    + 0.48 * zone(1.48, 1.62, 0.010);
  const outerE = 0.34 * zone(1.65, 1.96, 0.045)
    + 0.16 * zone(1.96, 2.22, 0.060);
  const ringlets = 0.88
    + 0.15 * Math.sin(88 * r + 1.5 * Math.cos(24 * r))
    + 0.12 * Math.sin(215 * r + 3.1 * Math.sin(52 * r))
    + 0.08 * Math.cos(460 * r);
  const gap = 1 - 0.82 * zone(1.455, 1.482, 0.003);
  return clamp((innerDense * ringlets + outerE * (0.94 + 0.08 * Math.sin(42 * r))) * gap, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x4346524f) {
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
  const rand = createRng(0x4346524f);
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
 * 判断当前 07/09 目标是否为蟹状星云冰晶环星（crab-frost）。
 */
export function isCrabFrostOrbit(target, state) {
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
  const float CF_INNER = ${RING_INNER.toFixed(2)};
  const float CF_OUTER = ${RING_OUTER.toFixed(2)};
  const float CF_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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
      p = p * 2.06 + vec3(11.1, 17.3, 5.7);
      s *= 0.51;
    }
    return t;
  }

  float sampleOpticalDepth(float r) {
    if (r < CF_INNER || r > CF_OUTER) return 0.0;
    float u = (r - CF_INNER) / (CF_OUTER - CF_INNER);
    return CF_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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

// 氧 III 青绿冰雾大气带、涡旋风眼与冰晶纱丝
vec3 sampleO3IceAtmosphere(vec3 p) {
  float clock = uWeatherTime * 0.024;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float flow = sin(lat * 15.0 + 0.8) * 0.15 * sin(clock * 0.7) + 0.10 * cos(8.0 * lat + clock);
  vec3 pSpin = p;
  pSpin.xz = spin2(clock * 0.18 + flow) * pSpin.xz;

  // 北纬青绿反气旋涡旋 (lat ≈ 0.28, lon ≈ 1.32)
  vec3 spotCenter = vec3(cos(0.28) * cos(1.32), sin(0.28), cos(0.28) * sin(1.32));
  vec3 eastAxis = normalize(cross(vec3(0.0, 1.0, 0.0), spotCenter));
  vec3 northAxis = cross(spotCenter, eastAxis);
  vec3 delta = pSpin - spotCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.72);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.32, 0.74, dot(pSpin, spotCenter));
  float vStrength = exp(-sq(5.8 * vRad)) * vMask;
  vec2 vCurled = spin2(4.4 * vStrength) * vCoord;
  vec3 pFlow = normalize(pSpin + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.72 * northAxis) * 0.44);

  vec3 q = vec3(pFlow.x * 2.4, asin(clamp(pFlow.y, -1.0, 1.0)) * 3.0, pFlow.z * 2.4) + vec3(clock * 0.22, 0.0, -clock * 0.16);
  float a = field3(q * vec3(2.3, 3.9, 2.3));
  float b = field3(q * vec3(5.4, 11.4, 5.4) + a * 2.0);
  float c = field3(q * vec3(15.5, 31.0, 15.5) + b * 2.0 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.052 + b * 0.024 + c * 0.009;
  float zones = 0.52
    + 0.20 * sin(w * 16.0 + 1.4 * cos(6.5 * w))
    + 0.12 * sin(w * 36.0 - 1.2)
    + 0.07 * sin(88.0 * w + 3.0 * b)
    + 0.14 * (b + c);

  // 严格对应 crab-frost/index.js 青绿氧 III 色阶：#0d2331 -> #163447 -> #255872 -> #477b86 -> #77b4ba
  vec3 abyssTeal = srgbToLin(vec3(0.051, 0.137, 0.192));
  vec3 deepCyan = srgbToLin(vec3(0.086, 0.204, 0.278));
  vec3 midTeal = srgbToLin(vec3(0.145, 0.345, 0.447));
  vec3 brightO3 = srgbToLin(vec3(0.467, 0.706, 0.729));
  vec3 iceMist = srgbToLin(vec3(0.722, 0.969, 0.941));

  vec3 col = mix(abyssTeal, deepCyan, smoothstep(0.10, 0.38, zones));
  col = mix(col, midTeal, smoothstep(0.32, 0.65, zones));
  col = mix(col, brightO3, smoothstep(0.58, 0.90, zones));

  float cirrus = smoothstep(0.16, 0.42, b * 0.6 + c * 0.4 + 0.08 * sin(w * 64.0));
  col = mix(col, iceMist, cirrus * 0.52);

  float collar = exp(-sq((vRad - 0.115 - 0.015 * c) / 0.030)) * smoothstep(0.40, 0.78, dot(pSpin, spotCenter));
  col = mix(col, srgbToLin(vec3(0.03, 0.12, 0.19)) + 0.14 * b, 0.65 * vStrength);
  col = mix(col, iceMist, collar * 0.58);

  float polar = smoothstep(0.56, 1.32, abs(w));
  vec3 polarCap = srgbToLin(vec3(0.56, 0.88, 0.88)) * (0.64 + 0.36 * zones);
  return mix(col, polarCap, polar * 0.74);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 球体表面穿过赤道冰环的光深衰减投影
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
  float diffuse = spow(max(mu, 0.0), 0.56) * (0.72 + 0.28 * spow(limb, 0.42));

  vec3 tint = sampleO3IceAtmosphere(p);
  vec3 nightTint = srgbToLin(vec3(0.018, 0.055, 0.078));
  vec3 sunTint = srgbToLin(vec3(0.76, 1.12, 1.08));
  vec3 col = tint * (nightTint + sunTint * diffuse * (0.20 + 0.80 * trans));

  // 氧 III 辉光冰雾气层与青绿临边
  col += srgbToLin(vec3(0.016, 0.068, 0.082)) * (0.45 + 0.55 * mu);
  col += srgbToLin(vec3(0.32, 0.84, 0.86)) * scattered * (0.18 + 0.82 * smoothstep(-0.42, 0.44, mu));
  col += srgbToLin(vec3(0.72, 0.96, 0.94)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.36, mu);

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
  if (r < CF_INNER || r > CF_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float nearDetail = 1.0 + 0.06 * sin(265.0 * r) * (1.0 - smoothstep(0.004, 0.016, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.025, abs(viewRay.y));
  float sunCos = max(0.06, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.008) discard;

  // 行星本影遮蔽冰环
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.5;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float opposition = max(0.0, dot(viewRay, sun));
  float reflected = 0.90 * spow(sunCos, 0.34) * (0.76 + 0.34 * opposition);
  float transmitted = 0.84 * spow(sunCos, 0.30) * exp(-0.68 * tau / max(0.10, sunCos));
  float intensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;
  // 高相角前向衍射峰（对应 crab-frost/index.js 0.45μm 与 0.65μm 衍射光晕）
  float forwardDiff = spow(phase, 14.0) * 1.35 * exp(-0.85 * tau);
  intensity += forwardDiff;

  vec3 outerMist = srgbToLin(vec3(0.44, 0.62, 0.70));
  vec3 innerFrost = srgbToLin(vec3(0.72, 0.97, 0.94));
  vec3 ringTint = mix(outerMist, innerFrost, smoothstep(0.15, 0.85, tau));
  ringTint += srgbToLin(vec3(0.14, 0.09, 0.06)) * forwardDiff * smoothstep(1.60, 2.18, r);

  vec3 col = ringTint * (0.055 + intensity * visible) * (0.85 + 0.25 * smoothstep(0.0, 1.2, tau));
  col += srgbToLin(vec3(0.010, 0.028, 0.036)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.94));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建星云冰晶环星 (crab-frost) 原生 07+09 真身球体与同轴冰环组 */
export function createCrabFrostOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabFrostOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'crab-frost-native-globe';
  globe.userData = {
    crabFrostNativeOrbit: true,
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
  ringMesh.name = 'crab-frost-native-rings';
  ringMesh.userData = {
    crabFrostNativeRing: true,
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
