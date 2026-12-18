/**
 * Cygnus d（cygnus-d · 天鹅座密近双星虚构吸积外环巨星）原生 07+09 真身球体与银蓝吸积宽环模块
 *
 * 严格依据 `src/data/star-systems-catalog.js` Cygnus d 设定（0x9cb4e4 / hasRing: true / 紫蓝 X 射线极光高压云带）：
 * - 银蓝、灰紫与深靛紫交互卷曲的高压吸积气态云带及双反气旋涡旋风暴眼
 * - 极区高能 X 射线极光激发辉光带与星环穿过太阳方向投下的精准云顶暗带
 * - 同轴 1.22R–2.44R 银蓝吸积宽环（2048 级非周期光深剖面含致密主环与环缝），标 skipBuiltinRings: true 并共享 uLight
 */

const SYSTEM_ID = 'cygnus-binary';
const BODY_ID = 'cygnus-d';
const ROUTE_ID = 'atlas-orbit:cygnus-d';
const RING_INNER = 1.22;
const RING_OUTER = 2.44;
const DEPTH_LIMIT = 2.3;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const bell = (x) => Math.exp(-x * x);
const between = (lo, hi, r, d = 0.018) => {
  const s = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  return s(lo - d, lo + d, r) * (1 - s(hi - d, hi + d, r));
};

// 2048 级银蓝吸积宽环光深剖面（参考土星/vega-d 级精密环系）
function accretionRingDepth(r) {
  if (r < RING_INNER || r > RING_OUTER) return 0;
  const ripple = 0.90 + 0.14 * Math.sin(76 * r + 1.2 * Math.cos(23 * r))
    + 0.11 * Math.sin(188 * r + 0.6 * Math.sin(54 * r))
    + 0.06 * Math.cos(410 * r);
  const env = between(1.23, 1.46, r, 0.024) * 0.28
    + between(1.475, 1.845, r, 0.012) * 1.42
    + between(1.905, 2.265, r, 0.016) * 0.78
    + between(2.295, 2.415, r, 0.022) * 0.22;
  const gaps = (1 - 0.88 * bell((r - 1.622) / 0.008))
    * (1 - 0.94 * bell((r - 1.875) / 0.018))
    * (1 - 0.84 * bell((r - 2.132) / 0.009));
  const fRing = 0.26 * bell((r - 2.282) / 0.007);
  return clamp((env * ripple * gaps) + fRing, 0, DEPTH_LIMIT);
}

function createRng(seed = 0xc76d04) {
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
  const rand = createRng(0xc76d04);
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
    const tau = accretionRingDepth(r);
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
 * 判断当前 07/09 目标是否为天鹅座预设巨行星 Cygnus d（cygnus-d）。
 */
export function isCygnusDOrbit(target, state) {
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
  const float CG_INNER = ${RING_INNER.toFixed(2)};
  const float CG_OUTER = ${RING_OUTER.toFixed(2)};
  const float CG_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  float bell(float x) { return exp(-x * x); }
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

  float fbm4(vec3 p) {
    float s = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      s += a * (n3(p) - 0.5);
      p = p * 2.04 + vec3(9.3, 4.1, 14.7);
      a *= 0.52;
    }
    return s;
  }

  float sampleOpticalDepth(float r) {
    if (r < CG_INNER || r > CG_OUTER) return 0.0;
    float u = (r - CG_INNER) / (CG_OUTER - CG_INNER);
    return CG_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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

// 球面切空间旋转涡旋
vec3 swirlVortex(vec3 p, vec3 axis, float radScale, float strength) {
  float d = length(p - axis) * radScale;
  float ang = strength * exp(-d * d);
  float cs = cos(ang);
  return p * cs + cross(axis, p) * sin(ang) + axis * dot(axis, p) * (1.0 - cs);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 吸积宽环投射到行星云顶的精密光深阴影
  float ringVis = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float tau = sampleOpticalDepth(rho);
      ringVis = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  vec3 v = swirlVortex(p, normalize(vec3(0.45, -0.34, 0.82)), 4.6, 3.8);
  v = swirlVortex(v, normalize(vec3(-0.55, 0.41, -0.73)), 5.4, -3.2);

  vec3 drift = vec3(uWeatherTime * 0.012, 0.0, 0.0);
  float fold = fbm4(v * 3.8 + drift);
  float shear = fbm4(vec3(v.x * 5.0, v.y * 14.0, v.z * 5.0) + fold * 1.9);
  float y = v.y + 0.068 * fold + 0.024 * shear;

  float belts = 0.52 + 0.28 * sin(y * 23.0 + fold * 4.2) + 0.14 * cos(y * 51.0 - shear * 3.5) + 0.22 * shear;
  float stormMask = bell(length(p - normalize(vec3(0.45, -0.34, 0.82))) * 6.5);

  // 银蓝—紫灰吸积高压云带色板（目录色 0x9cb4e4）
  vec3 deepIndigo = srgbToLin(vec3(0.145, 0.165, 0.34));
  vec3 steelViolet = srgbToLin(vec3(0.42, 0.46, 0.68));
  vec3 silverBlue = srgbToLin(vec3(0.612, 0.706, 0.894)); // #9cb4e4
  vec3 creamTops = srgbToLin(vec3(0.84, 0.89, 0.98));

  vec3 cloud = mix(deepIndigo, steelViolet, smoothstep(0.15, 0.52, belts));
  cloud = mix(cloud, silverBlue, smoothstep(0.44, 0.82, belts));
  cloud = mix(cloud, creamTops, smoothstep(0.75, 0.96, belts) * 0.7 + 0.35 * stormMask);

  // 极区 X 射线吸积激发紫蓝极光环
  float absLat = abs(p.y);
  float lon = atan(p.z, p.x);
  float aurRing = bell((absLat - 0.82 - 0.04 * fold) * 18.0) * (0.65 + 0.35 * sin(lon * 5.0 + uWeatherTime * 1.5));
  vec3 xrayViolet = srgbToLin(vec3(0.48, 0.42, 0.98));

  float mu = dot(N, sun);
  float lit = spow(sat((mu + 0.09) / 1.09), 0.72);
  float viewCos = sat(dot(N, toEye));
  float limb = spow(1.0 - viewCos, 3.0);

  vec3 nightCloud = srgbToLin(vec3(0.035, 0.042, 0.088));
  vec3 col = cloud * (nightCloud + vec3(1.05) * lit * (0.14 + 0.86 * ringVis));
  col += xrayViolet * (0.34 * aurRing);
  col += srgbToLin(vec3(0.48, 0.62, 0.96)) * limb * (0.20 + 0.70 * smoothstep(-0.3, 0.45, mu));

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
  if (r < CG_INNER || r > CG_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float aa = 1.0 - smoothstep(0.005, 0.018, footprint);
  float streaks = (n3(vec3(p.x * 28.0, 0.5, p.z * 28.0)) - 0.5) * aa;
  tau *= 1.0 + 0.14 * streaks;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float mu = max(0.035, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.32 + 0.68 * mu)), 0.0, 0.94);
  if (alpha < 0.008) discard;

  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.985, 1.018, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  vec3 outerViolet = srgbToLin(vec3(0.55, 0.59, 0.84));
  vec3 innerSilver = srgbToLin(vec3(0.74, 0.84, 0.98));
  vec3 ringTint = mix(innerSilver, outerViolet, smoothstep(1.35, 2.25, r));

  float scatter = (0.72 + 0.34 * spow(abs(sun.y), 0.36)) * (0.14 + 0.86 * visible);
  scatter += spow(phase, 11.0) * 0.72 * exp(-0.85 * tau) * visible;
  vec3 darkFloor = srgbToLin(vec3(0.04, 0.048, 0.098)) * (1.0 - visible);

  vec3 col = ringTint * scatter + darkFloor;

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cygnus d (cygnus-d) 原生 07/09 真身球体与同轴银蓝吸积宽环 */
export function createCygnusDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusDOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'cygnus-d-native-globe';
  globe.userData = {
    cygnusDNativeOrbit: true,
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
  ringMesh.name = 'cygnus-d-native-rings';
  ringMesh.userData = {
    cygnusDNativeRing: true,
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
