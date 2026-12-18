/**
 * 戴森外轨 · 寒冰中继星（dyson-ice-outpost）原生 07+09 真身球体与青银冰环模块（2K 精雕升舱版）
 *
 * 严格移植自 `src/celestial-observers/dyson-ice-outpost/ice.js` 与目录设定（ring 1.28R–1.92R）：
 * - 第 0 帧零延迟 256×256 `(37, 17)` 切片晶格 + 2048 级星环光深即时出图；
 * - 浏览器端空闲时间片异步烘焙 `2048×1024` 原装 `seed=991296` 64³ 寒冰气态巨星高层云带 Atlas
 *   （含双反向高压旋涡 vortex、高纬极冰帽、丝状纬向急流条纹及斜磁极光带）；
 * - 同轴 1.28R–1.92R 青银冰晶细环（含窄隙与微暖尘晕、`skipBuiltinRings: true`）与双向投影日蚀。
 */

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-ice-outpost';
const ROUTE_ID = 'atlas-orbit:dyson-ice-outpost';
const RING_INNER = 1.28;
const RING_OUTER = 1.92;
const DEPTH_LIMIT = 1.4;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;
const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const bell = (x) => Math.exp(-x * x);
const smoothRange = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const interval = (x, lo, hi, w) => smoothRange(lo - w, lo + w, x) * (1 - smoothRange(hi - w, hi + w, x));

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
let cachedRingDepthBytes = null;
let cachedCloudAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingGlobeMaterials = new Set();

/** 生成严格满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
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

/** 严格构建原装 ice.js L170-182 seed=991296 的 64³ 三线性噪声场 */
function buildIceVolume64() {
  const data = new Uint8Array(64 * 64 * 64);
  let seed = 991296;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  return data;
}

function sampleVol64(vol, px, py, pz) {
  const sx = px - 0.5;
  const sy = py - 0.5;
  const sz = pz - 0.5;
  const i0 = Math.floor(sx);
  const j0 = Math.floor(sy);
  const k0 = Math.floor(sz);
  const tx = sx - i0;
  const ty = sy - j0;
  const tz = sz - k0;

  const x0 = i0 & 63;
  const x1 = (i0 + 1) & 63;
  const y0 = (j0 & 63) << 6;
  const y1 = ((j0 + 1) & 63) << 6;
  const z0 = (k0 & 63) << 12;
  const z1 = ((k0 + 1) & 63) << 12;

  const c00 = vol[z0 | y0 | x0] + (vol[z0 | y0 | x1] - vol[z0 | y0 | x0]) * tx;
  const c10 = vol[z0 | y1 | x0] + (vol[z0 | y1 | x1] - vol[z0 | y1 | x0]) * tx;
  const c01 = vol[z1 | y0 | x0] + (vol[z1 | y0 | x1] - vol[z1 | y0 | x0]) * tx;
  const c11 = vol[z1 | y1 | x0] + (vol[z1 | y1 | x1] - vol[z1 | y1 | x0]) * tx;
  const c0 = c00 + (c10 - c00) * ty;
  const c1 = c01 + (c11 - c01) * ty;
  return (c0 + (c1 - c0) * tz) / 255;
}

function fbmIce6(vol, x, y, z) {
  let a = 0.52;
  let f = 0;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 0; i < 6; i++) {
    f += a * sampleVol64(vol, px, py, pz);
    const nx = py * 2.07 + 7.17;
    const ny = pz * 2.07 + 15.01;
    const nz = px * 2.07 + 3.1;
    px = nx;
    py = ny;
    pz = nz;
    a *= 0.51;
  }
  return f;
}

function rotateAxis(px, py, pz, ax, ay, az, scale) {
  const dx = px - ax;
  const dy = py - ay;
  const dz = pz - az;
  const d = Math.hypot(dx, dy, dz) * scale;
  const ang = 4.4 * Math.exp(-d * d);
  const cs = Math.cos(ang);
  const sn = Math.sin(ang);
  const cx = ay * pz - az * py;
  const cy = az * px - ax * pz;
  const cz = ax * py - ay * px;
  const dt = ax * px + ay * py + az * pz;
  const k = dt * (1 - cs);
  return [px * cs + cx * sn + ax * k, py * cs + cy * sn + ay * k, pz * cs + cz * sn + az * k];
}

const V1_LEN = Math.hypot(-0.46, 0.28, 0.83);
const V1X = -0.46 / V1_LEN;
const V1Y = 0.28 / V1_LEN;
const V1Z = 0.83 / V1_LEN;

const V2_LEN = Math.hypot(0.54, -0.32, -0.77);
const V2X = 0.54 / V2_LEN;
const V2Y = -0.32 / V2_LEN;
const V2Z = -0.77 / V2_LEN;

/**
 * 分片烘焙原装 ice.js L92-120 高压寒冰云顶 2048×1024 Atlas：
 * RGB = 钴海蓝 -> 天青晶带 -> 银白霜云固有色彩 + 冰丝亮絮
 * A = 极地高纬冰晶罩与云纹扰动权重
 */
function bakeIceCloudRows(vol, pixels, width, height, yStart, yEnd) {
  const TAU = Math.PI * 2;
  for (let py = yStart; py < yEnd; py++) {
    const v = (py + 0.5) / height;
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * TAU;
      const x = cosPhi * Math.cos(theta);
      const z = cosPhi * Math.sin(theta);

      let p = rotateAxis(x, y, z, V1X, V1Y, V1Z, 5.7);
      p = rotateAxis(p[0], p[1], p[2], V2X, V2Y, V2Z, 6.7);

      const vx = p[0];
      const vy = p[1];
      const vz = p[2];

      const fold = fbmIce6(vol, vx * 4.7, vy * 4.7, vz * 4.7);
      const eddy = fbmIce6(vol, vx * 4.0 + fold * 2.9, vy * 18.0 + fold * 2.9, vz * 4.0 + fold * 2.9);
      let lat = vy + 0.099 * (fold - 0.5) + 0.053 * (eddy - 0.5);
      const cloud = fbmIce6(vol, vx * 17.0 + eddy * 5.0, lat * 109.0 + eddy * 5.0, vz * 17.0 + eddy * 5.0);
      lat += (cloud - 0.5) * 0.016;

      const weave = sampleVol64(vol, lat * 129.0, 1.0, 1.0) + 0.34 * sampleVol64(vol, lat * 423.0, 1.0, 1.0);
      const bands =
        0.46 +
        0.142 * Math.sin(lat * 32.0) +
        0.131 * Math.cos(lat * 59.0 + 1.0) +
        0.37 * (weave - 0.7) +
        0.66 * (cloud - 0.5);
      const ice = smoothRange(0.66, 0.905, Math.abs(lat) + 0.08 * (eddy - 0.5));

      const t1 = smoothRange(0.12, 0.64, bands);
      let r = 0.067 + (0.31 - 0.067) * t1;
      let g = 0.186 + (0.785 - 0.186) * t1;
      let b = 0.43 + (0.89 - 0.43) * t1;

      const t2 = smoothRange(0.55, 0.91, bands);
      r = r + (0.84 - r) * t2;
      g = g + (0.944 - g) * t2;
      b = b + (0.983 - b) * t2;

      const cMod = 0.95 + 0.5 * (cloud - 0.5);
      r = r + (0.798 * cMod - r) * ice;
      g = g + (0.906 * cMod - g) * ice;
      b = b + (1.0 * cMod - b) * ice;

      const wisps = smoothRange(0.56, 0.83, cloud + (0.5 - eddy) * 0.12);
      const add = wisps * 0.28 + (0.5 - weave) * 0.035;
      r = clamp(r + add, 0, 1);
      g = clamp(g + add, 0, 1);
      b = clamp(b + add, 0, 1);

      const off = (py * width + px) * 4;
      pixels[off] = Math.round(r * 255);
      pixels[off + 1] = Math.round(g * 255);
      pixels[off + 2] = Math.round(b * 255);
      pixels[off + 3] = Math.round(clamp(0.4 * wisps + 0.6 * ice, 0, 1) * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证云顶 Atlas 烘焙 */
export function bakeDysonIceAtlasSync(width = 256, height = 128) {
  const vol = buildIceVolume64();
  const pixels = new Uint8Array(width * height * 4);
  bakeIceCloudRows(vol, pixels, width, height, 0, height);
  return pixels;
}

function scheduleAtlasUpgrade(THREE) {
  if (atlasReady || atlasScheduled) return;
  if (typeof window === 'undefined') return;
  atlasScheduled = true;

  let vol = null;
  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!vol) {
      vol = buildIceVolume64();
      pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeIceCloudRows(vol, pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    cachedCloudAtlasTex = tex;
    atlasReady = true;
    for (const mat of pendingGlobeMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uCloudAtlas.value = tex;
      mat.uniforms.uHasAtlas.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingGlobeMaterials.clear();
  };

  setTimeout(stepBake, 16);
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

  float fetchOpticalDepth(float r) {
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
uniform sampler2D uCloudAtlas;
uniform float uHasAtlas;
uniform float uWeatherTime;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), 6.28318530718) / 6.28318530718;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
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
      float tau = fetchOpticalDepth(rho);
      ringVis = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  vec3 tint;
  if (uHasAtlas > 0.5) {
    vec2 uv = dirToEquirect(p);
    uv.x = fract(uv.x + uWeatherTime * 0.0022);
    vec4 atlasData = texture2D(uCloudAtlas, uv);
    tint = srgbToLin(atlasData.rgb);
    float shimmer = (n3(p * 36.0 + vec3(uWeatherTime * 0.08, 0.0, 0.0)) - 0.5) * 0.045 * (1.0 - smoothstep(0.84, 0.98, abs(p.y)));
    tint = max(tint + shimmer, vec3(0.01));
  } else {
    float lat = p.y + 0.08 * (fbm5(p * 4.5 + vec3(uWeatherTime * 0.012, 0.0, 0.0)) - 0.5);
    float bands = 0.46 + 0.142 * sin(lat * 32.0) + 0.131 * cos(lat * 59.0 + 1.0);
    tint = mix(srgbToLin(vec3(0.067, 0.186, 0.43)), srgbToLin(vec3(0.31, 0.785, 0.89)), smoothstep(0.12, 0.64, bands));
    tint = mix(tint, srgbToLin(vec3(0.84, 0.944, 0.983)), smoothstep(0.55, 0.91, bands));
  }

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
  col += goldSun * bell(mu * 10.0) * 0.18 * day;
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

  float tau = fetchOpticalDepth(r);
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

  const fallbackAtlas = new THREE.DataTexture(new Uint8Array([32, 128, 192, 128]), 1, 1, THREE.RGBAFormat);
  fallbackAtlas.needsUpdate = true;

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uCloudAtlas: { value: atlasReady ? cachedCloudAtlasTex : fallbackAtlas },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  if (!atlasReady) {
    pendingGlobeMaterials.add(globeMat);
    scheduleAtlasUpgrade(THREE);
  }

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
    pendingGlobeMaterials.delete(globeMat);
    ringGeo.dispose();
    ringMat.dispose();
    noiseTex.dispose();
    depthTex.dispose();
    fallbackAtlas.dispose();
  });

  return globe;
}
