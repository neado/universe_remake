/**
 * Vela d（vela-d · 船帆脉冲星遗迹尘云巨星）原生 07+09 真身球体与淡蓝紫尘云宽环模块
 *
 * 结合 `src/celestial-observers/vela-d/index.js` 与目录设定「重元素超新星尘云条带 / 淡蓝紫尘云宽环」：
 * - 深钴灰紫、重元素烟灰蓝与暗紫褐超新星尘云交互缠绕的纬向条带与涡旋风暴眼
 * - 1.20R–2.45R 多层次淡蓝紫遗迹尘云宽环（2048 级非周期光深剖面，含前向散射尘辉与双向阴影）
 * - 主球体标记 `skipBuiltinRings: true`，星环子 Mesh 共享 `uLight` 与同一局部坐标系
 */

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-d';
const ROUTE_ID = 'atlas-orbit:vela-d';
const RING_INNER = 1.20;
const RING_OUTER = 2.45;
const DEPTH_LIMIT = 1.9;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const bell = (x) => Math.exp(-x * x);
const between = (lo, hi, r, d = 0.025) => {
  const s = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  return s(lo - d, lo + d, r) * (1 - s(hi - d, hi + d, r));
};

function dustRingOpticalDepth(r) {
  if (r < RING_INNER || r > RING_OUTER) return 0;
  const wisp = 0.82 + 0.18 * Math.sin(74 * r + 1.4 * Math.sin(19 * r)) + 0.09 * Math.cos(193 * r);
  const veil = between(1.22, 1.54, r, 0.04) * 0.34
    + between(1.52, 1.96, r, 0.025) * 1.12 * (1 - 0.72 * bell((r - 1.74) / 0.016))
    + between(1.98, 2.38, r, 0.05) * 0.44 * (1 - 0.65 * bell((r - 2.18) / 0.022));
  return clamp(veil * wisp, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x7e1ad4) {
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
  const rand = createRng(0x7e1ad4);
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
    const tau = dustRingOpticalDepth(r);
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
 * 判断当前 07/09 目标是否为船帆脉冲星系 Vela d（vela-d）。
 */
export function isVelaDOrbit(target, state) {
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
  const float VD2_INNER = ${RING_INNER.toFixed(2)};
  const float VD2_OUTER = ${RING_OUTER.toFixed(2)};
  const float VD2_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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

  float fbm4(vec3 p) {
    float s = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      s += a * (n3(p) - 0.5);
      p = p * 2.04 + vec3(7.3, 15.1, 4.9);
      a *= 0.52;
    }
    return s;
  }

  float sampleOpticalDepth(float r) {
    if (r < VD2_INNER || r > VD2_OUTER) return 0.0;
    float u = (r - VD2_INNER) / (VD2_OUTER - VD2_INNER);
    return VD2_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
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

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 淡蓝紫宽环投影至球体云顶
  float ringVis = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float tau = sampleOpticalDepth(rho);
      ringVis = exp(-tau / max(0.09, abs(sun.y)));
    }
  }

  vec3 drift = vec3(uWeatherTime * 0.012, 0.0, 0.0);
  float w1 = fbm4(p * 3.8 + drift);
  float w2 = fbm4(p * 9.5 + vec3(w1 * 1.9, 3.1, 2.3));
  float y = p.y + 0.085 * w1 + 0.032 * w2;

  float belts = 0.5 + 0.34 * sin(y * 21.0 + w1 * 5.0) + 0.16 * cos(y * 43.0 - w2 * 6.0);
  float eddies = smoothstep(0.18, 0.78, 0.5 + fbm4(vec3(p.x * 6.5, y * 16.0, p.z * 6.5) + w2));

  // 遗迹重元素尘云条带色板 (#102440 / #5a6c9c / #8ea4d6 / #967a9a / 淡青烟丝 #a4efeb)
  vec3 deepAbyss = srgbToLin(vec3(0.063, 0.141, 0.251));
  vec3 dustyMauve = srgbToLin(vec3(0.588, 0.478, 0.604));
  vec3 periwinkle = srgbToLin(vec3(0.557, 0.643, 0.839)); // #8ea4d6
  vec3 brightAsh = srgbToLin(vec3(0.75, 0.82, 0.94));
  vec3 traceCyan = srgbToLin(vec3(0.643, 0.937, 0.922));

  vec3 cloud = mix(deepAbyss, dustyMauve, smoothstep(0.15, 0.55, belts));
  cloud = mix(cloud, periwinkle, smoothstep(0.45, 0.88, belts));
  cloud = mix(cloud, brightAsh, 0.42 * eddies * smoothstep(0.5, 0.9, belts));
  cloud = mix(cloud, traceCyan, 0.12 * smoothstep(0.72, 0.95, eddies));

  float mu = dot(N, sun);
  float lit = spow(sat((mu + 0.10) / 1.10), 0.70);
  float viewCos = sat(dot(N, toEye));
  float limb = spow(1.0 - viewCos, 3.0);

  vec3 nightDust = srgbToLin(vec3(0.038, 0.046, 0.088));
  vec3 col = cloud * (nightDust + vec3(1.02) * lit * (0.16 + 0.84 * ringVis));
  col += srgbToLin(vec3(0.48, 0.58, 0.88)) * limb * (0.20 + 0.68 * smoothstep(-0.3, 0.45, mu));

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
  if (r < VD2_INNER || r > VD2_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float aa = 1.0 - smoothstep(0.005, 0.018, footprint);
  float wisps = n3(vec3(p.x * 12.0, 0.5, p.z * 12.0));
  tau *= 0.86 + 0.28 * wisps * aa;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float mu = max(0.04, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.35 + 0.65 * mu)), 0.0, 0.90);
  if (alpha < 0.008) discard;

  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.985, 1.018, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  vec3 violetDust = srgbToLin(vec3(0.49, 0.55, 0.80));
  vec3 lavenderIce = srgbToLin(vec3(0.68, 0.74, 0.93));
  vec3 ringTint = mix(violetDust, lavenderIce, smoothstep(1.3, 2.2, r));

  float scatter = (0.68 + 0.34 * spow(abs(sun.y), 0.35)) * (0.14 + 0.86 * visible);
  scatter += spow(phase, 9.0) * 0.68 * exp(-0.8 * tau) * visible;
  vec3 darkFloor = srgbToLin(vec3(0.04, 0.048, 0.092)) * (1.0 - visible);

  vec3 col = ringTint * scatter + darkFloor;

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vela d (vela-d) 原生 07/09 真身球体与淡蓝紫尘云宽环 */
export function createVelaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaDOrbitGlobe: invalid radius ${radius}`);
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
    fragmentShader: FRAGMENT_SHADER_SAFE(),
  });

  function FRAGMENT_SHADER_SAFE() {
    return GLOBE_FRAGMENT_SHADER;
  }

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'vela-d-native-globe';
  globe.userData = {
    velaDNativeOrbit: true,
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
  ringMesh.name = 'vela-d-native-rings';
  ringMesh.userData = {
    velaDNativeRing: true,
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
