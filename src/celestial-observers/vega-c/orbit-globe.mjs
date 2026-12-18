/**
 * Vega c（vega-c · 织女星碎屑盘系虚构冰巨星）原生 07+09 真身球体与青银细环模块
 *
 * 结合 `src/celestial-observers/vega-c/index.js`（天王星式清澈青碧云带与季节极冠类比）
 * 与 `star-systems-catalog.js`（#7fd2dc 青蓝高压冰晶对流层、hasRing: true、-115 °C）设定：
 * - 青碧绿松石色至苍青冰晶对流云带、温和微涡旋与明亮高纬冰晶极帽
 * - 2048 级天王星式窄而锐利的青银冰晶细环剖面 DataTexture（1.40R–2.18R，7 条离散细环与窄缝）
 * - 球面与细环同轴共面，共享 `uLight` 与 `uWeatherTime`，实现行星本影与环影双向精准投影
 */

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-c';
const ROUTE_ID = 'atlas-orbit:vega-c';
const RING_INNER = 1.40;
const RING_OUTER = 2.18;
const DEPTH_LIMIT = 1.8;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

// 天王星式离散窄环系统（多条锐利细环 + 微薄内尘带）
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const ringlets = 0.24 * bell((r - 1.445) / 0.011)
    + 0.36 * bell((r - 1.522) / 0.008)
    + 0.58 * bell((r - 1.615) / 0.014)
    + 0.42 * bell((r - 1.690) / 0.009)
    + 0.85 * bell((r - 1.795) / 0.018)
    + 0.52 * bell((r - 1.918) / 0.012)
    + 1.28 * bell((r - 2.045) / 0.022)
    + 0.34 * bell((r - 2.125) / 0.009);
  const veil = 0.085 * ramp(r, 1.41, 1.48) * (1 - ramp(r, 2.12, 2.17));
  const fine = 0.88 + 0.12 * Math.sin(310 * r);
  return clamp((ringlets + veil) * fine, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x7fd2dc) {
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
  const rand = createRng(0x7fd2dc);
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
 * 判断当前 07/09 目标是否为织女星系青蓝冰巨星 Vega c（vega-c）。
 */
export function isVegaCOrbit(target, state) {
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
  const float VC_INNER = ${RING_INNER.toFixed(2)};
  const float VC_OUTER = ${RING_OUTER.toFixed(2)};
  const float VC_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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
      p = p * 2.04 + vec3(7.3, 15.1, 11.7);
      s *= 0.51;
    }
    return t;
  }

  float sampleOpticalDepth(float r) {
    if (r < VC_INNER || r > VC_OUTER) return 0.0;
    float u = (r - VC_INNER) / (VC_OUTER - VC_INNER);
    return VC_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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

// 3D 无接缝青蓝冰晶对流层与明亮极区冰帽（移植自 vega-c/index.js globe() 配色）
vec3 sampleIceClouds(vec3 p) {
  vec3 drift = vec3(uWeatherTime * 0.011, 0.0, -uWeatherTime * 0.009);
  vec3 q = p + drift;

  float swirl = field3(q * vec3(2.8, 5.2, 2.8));
  float fine = field3(q * vec3(9.0, 22.0, 9.0) + swirl * 1.8);
  float lat = asin(clamp(p.y, -1.0, 1.0)) + swirl * 0.045 + fine * 0.016;

  // 对应 vega-c/index.js L48 多频纬向青碧云带
  float clouds = 0.50
    + 0.16 * sin(64.0 * lat + 2.4 * sin(9.0 * p.x + 4.0 * p.z))
    + 0.12 * cos(24.0 * lat + 4.0 * p.x)
    + 0.08 * sin(119.0 * lat + 15.0 * p.x)
    + 0.24 * fine;

  vec3 deepTeal = srgbToLin(vec3(0.08, 0.36, 0.53));
  vec3 aquaIce = srgbToLin(vec3(0.32, 0.69, 0.86));
  vec3 polarFrost = srgbToLin(vec3(0.76, 0.94, 0.96));

  vec3 col = mix(deepTeal, aquaIce, sat(clouds));
  // 一处微弱白色氨冰涡旋高云斑
  float spot = exp(-sq((lat - 0.34) / 0.08)) * exp(-sq((atan(p.z, p.x) - 0.95) / 0.22));
  col = mix(col, polarFrost, spot * 0.45);

  // 北极明亮青白高空冰雾极盖（对应天王星极冠）
  float polarCap = smoothstep(0.68, 1.24, p.y + swirl * 0.05);
  float southMist = smoothstep(0.84, 1.38, -p.y) * 0.45;
  return mix(col, polarFrost, sat(polarCap * 0.72 + southMist));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 穿过赤道青银细环的光深投影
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
  float diffuse = spow(max(mu, 0.0), 0.56) * (0.65 + 0.35 * spow(limb, 0.36));

  vec3 tint = sampleIceClouds(p);
  vec3 nightTint = srgbToLin(vec3(0.020, 0.048, 0.082));
  vec3 vegaLight = srgbToLin(vec3(1.04, 1.09, 1.15));

  vec3 col = tint * (nightTint + vegaLight * diffuse * (0.14 + 0.86 * trans));
  col += srgbToLin(vec3(0.020, 0.052, 0.075)) * (0.5 + 0.5 * mu);
  // 青碧大气散射临边
  col += srgbToLin(vec3(0.45, 0.84, 0.92)) * scattered * (0.15 + 0.85 * smoothstep(-0.40, 0.40, mu));
  col += srgbToLin(vec3(0.82, 0.97, 0.98)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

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
  if (r < VC_INNER || r > VC_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float nearDetail = 1.0 + 0.055 * sin(290.0 * r) * (1.0 - smoothstep(0.004, 0.015, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.025, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.007) discard;

  // 行星投向细环平面的本影
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float opp = max(0.0, dot(viewRay, sun));
  float reflected = 0.94 * spow(sunCos, 0.35) * (0.78 + 0.32 * opp);
  float transmitted = 0.86 * spow(sunCos, 0.32) * exp(-0.72 * tau / max(0.09, sunCos));
  float intensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;
  intensity += spow(phase, 14.0) * 1.15 * exp(-0.92 * tau);

  // 青银细环色调
  vec3 iceCyan = srgbToLin(vec3(0.56, 0.84, 0.89));
  vec3 silverRim = srgbToLin(vec3(0.84, 0.93, 0.96));
  vec3 ringTint = mix(iceCyan, silverRim, smoothstep(0.15, 0.95, tau));

  vec3 col = ringTint * (0.048 + intensity * visible) * (0.85 + 0.25 * smoothstep(0.0, 1.4, tau));
  col += srgbToLin(vec3(0.012, 0.024, 0.036)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.94));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega c (vega-c) 原生 07/09 真身球体与青银细环组 */
export function createVegaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaCOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'vega-c-native-globe';
  globe.userData = {
    vegaCNativeOrbit: true,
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
  ringMesh.name = 'vega-c-native-rings';
  ringMesh.userData = {
    vegaCNativeRing: true,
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
