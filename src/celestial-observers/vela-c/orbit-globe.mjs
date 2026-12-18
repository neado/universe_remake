/**
 * Vela c（vela-c · 船帆脉冲星磁极蓝冰环星）原生 07+09 真身球体与细冰环模块
 *
 * 严格移植自 `src/celestial-observers/vela-c/dipole.js` 与 `index.js`：
 * - 青白冰云冠顶到深钴蓝冰巨星纬向流体条纹（#c1edf5 -> #629ed7 -> #2b548f -> #142b56）
 * - 天王星式 59° 大倾角、沿自转轴偏心 +0.30R 磁偶极所产生的双偏心极光足点环（#73f3db / #b9f8ff）
 * - 同轴青蓝冰晶细环（1.26R–1.94R 多重精细亮环与间隙，含行星本影投影并共享 uLight）
 */

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-c';
const ROUTE_ID = 'atlas-orbit:vela-c';
const RING_INNER = 1.26;
const RING_OUTER = 1.94;
const DEPTH_LIMIT = 1.6;
const RING_TEX_WIDTH = 1024;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const bell = (x) => Math.exp(-x * x);
const between = (lo, hi, r, d = 0.015) => {
  const s = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  return s(lo - d, lo + d, r) * (1 - s(hi - d, hi + d, r));
};

function ringOpticalDepth(r) {
  if (r < RING_INNER || r > RING_OUTER) return 0;
  const fine = 0.85 + 0.15 * Math.sin(145 * r + 0.6 * Math.cos(48 * r));
  const core = between(1.31, 1.46, r, 0.018) * 0.42
    + between(1.50, 1.72, r, 0.012) * 0.96 * (1 - 0.86 * bell((r - 1.615) / 0.009))
    + 0.36 * bell((r - 1.795) / 0.011)
    + between(1.835, 1.915, r, 0.010) * 0.28;
  return clamp(core * fine, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x7e1ac3) {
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
  const rand = createRng(0x7e1ac3);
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
 * 判断当前 07/09 目标是否为船帆脉冲星系 Vela c（vela-c）。
 */
export function isVelaCOrbit(target, state) {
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

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 星环穿过光照方向的阴影投影
  float ringVis = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float tau = sampleOpticalDepth(rho);
      ringVis = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  // 柔和流体云带 (index.js L43-60 色板)
  float f1 = n3(p * 4.5 + vec3(uWeatherTime * 0.014, 0.0, 0.0)) - 0.5;
  float f2 = n3(p * 11.0 + vec3(3.1, 7.7, 1.9)) - 0.5;
  float bandY = p.y + 0.055 * f1 + 0.025 * f2;
  float wave = sin(bandY * 22.0 + f1 * 6.0) * 0.5 + 0.5;
  float streak = n3(vec3(p.x * 5.0 + f1, bandY * 26.0, p.z * 5.0));

  vec3 paleIce = srgbToLin(vec3(0.757, 0.929, 0.961)); // #c1edf5
  vec3 skyBlue = srgbToLin(vec3(0.384, 0.620, 0.843)); // #629ed7
  vec3 deepCobalt = srgbToLin(vec3(0.169, 0.329, 0.561)); // #2b548f
  vec3 abyssBlue = srgbToLin(vec3(0.078, 0.169, 0.337)); // #142b56

  float bandMix = sat(0.45 + 0.32 * (wave - 0.5) + 0.25 * (streak - 0.5) + 0.22 * abs(p.y));
  vec3 cloud = mix(abyssBlue, deepCobalt, smoothstep(0.12, 0.42, bandMix));
  cloud = mix(cloud, skyBlue, smoothstep(0.38, 0.72, bandMix));
  cloud = mix(cloud, paleIce, smoothstep(0.68, 0.96, bandMix));
  // 细亮晶云带条纹
  cloud += srgbToLin(vec3(0.18, 0.34, 0.45)) * smoothstep(0.74, 0.95, streak) * (0.4 + 0.6 * wave);

  // 计算 59° 偏心磁偶极足点环（严格移植 dipole.js preset: tilt=59°, phase=38°, offset=+0.30R 沿自转轴）
  // 在 Three.js 中自转轴为 +Y，故 offset 位于 (0, 0.30, 0)
  vec3 magCenter = vec3(0.0, 0.30, 0.0);
  float sinT = 0.857167; // sin(59°)
  float cosT = 0.515038; // cos(59°)
  float sinP = 0.615661; // sin(38°)
  float cosP = 0.788011; // cos(38°)
  vec3 magAxis = normalize(vec3(sinT * cosP, cosT, sinT * sinP));

  vec3 relMag = p - magCenter;
  float rMag = max(length(relMag), 1e-4);
  vec3 dMag = relMag / rMag;
  float cosMagLat = length(cross(dMag, magAxis));
  // 闭合 L = 2.62 磁力线交球面的足点环位置: sin^2(theta_m) ≈ rMag / 2.62
  float targetSin = sqrt(sat(rMag / 2.62));
  float footprintRing = exp(-sq((cosMagLat - targetSin) / 0.068));
  float ripple = 0.65 + 0.35 * sin(atan(dMag.z, dMag.x) * 7.0 + uWeatherTime * 1.8 + f1 * 6.0);
  float auroraStrength = footprintRing * ripple;

  float mu = dot(N, sun);
  float lit = spow(sat((mu + 0.08) / 1.08), 0.72);
  float viewCos = sat(dot(N, toEye));
  float limb = spow(1.0 - viewCos, 2.8);

  vec3 col = cloud * (0.045 + 1.08 * lit * (0.14 + 0.86 * ringVis));
  // 同步辐射青碧 & 紫蓝磁足点极光环（昼夜均发光）
  vec3 footCyan = srgbToLin(vec3(0.451, 0.953, 0.859)); // #73f3db
  vec3 footIce = srgbToLin(vec3(0.725, 0.973, 1.0));    // #b9f8ff
  col += mix(footCyan, footIce, 0.35) * (0.42 * auroraStrength);
  col += srgbToLin(vec3(0.28, 0.68, 0.96)) * limb * (0.18 + 0.65 * smoothstep(-0.3, 0.45, mu));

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
  if (r < VC_INNER || r > VC_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float aa = 1.0 - smoothstep(0.005, 0.018, footprint);
  tau *= 1.0 + 0.08 * sin(180.0 * r) * aa;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float mu = max(0.035, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.28 + 0.72 * mu)), 0.0, 0.94);
  if (alpha < 0.008) discard;

  // 行星本影遮蔽
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.985, 1.018, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float band = 0.5 + 0.5 * sin(24.0 * r);
  vec3 iceCol = mix(
    srgbToLin(vec3(0.49, 0.73, 0.92)),
    srgbToLin(vec3(0.79, 0.94, 1.0)),
    band
  );

  float scatter = (0.72 + 0.35 * spow(abs(sun.y), 0.35)) * (0.12 + 0.88 * visible);
  scatter += spow(phase, 12.0) * 0.75 * exp(-tau) * visible;
  vec3 darkFloor = srgbToLin(vec3(0.035, 0.068, 0.13)) * (1.0 - visible);

  vec3 col = iceCol * scatter + darkFloor;

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vela c (vela-c) 原生 07/09 真身球体与同轴青蓝冰晶细环 */
export function createVelaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaCOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'vela-c-native-globe';
  globe.userData = {
    velaCNativeOrbit: true,
    nativeTrueFormGlobe: true,
    skipBuiltinRings: true,
  };

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER, radius * RING_OUTER, 160, 4);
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
  ringMesh.name = 'vela-c-native-rings';
  ringMesh.userData = {
    velaCNativeRing: true,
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
