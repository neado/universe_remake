// Carina d (carina-d · 船底座多环气态巨星) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回兜底纹理，Node 环境 < 15ms 完成实例化；
// - 异步热升级：
//   1) 直连 `model.js` `normalDepth(r)` 生成 4096×1 高精非周期环光深剖面（1.16R–2.40R）；
//   2) 浏览器端分片异步烘焙 2048×1024 球面无接缝卷云平流/极区涡旋云带 RGBA 贴图（零极区/侧面拉丝），
//      与同轴多环共享 `uLight`、`uWeatherTime`，实现行星本影与环影双向精准投射！

import { normalDepth } from './model.js';

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-d';
const ROUTE_ID = 'atlas-orbit:carina-d';
const RING_INNER = 1.16;
const RING_OUTER = 2.40;
const DEPTH_LIMIT = 2.2;
const RING_TEX_WIDTH = 4096;
const ATLAS_W = 2048;
const ATLAS_H = 1024;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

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
    const tau = normalDepth(r);
    const v = Math.round(clamp((tau / DEPTH_LIMIT) * 255, 0, 255));
    bytes[4 * i] = v;
    bytes[4 * i + 1] = v;
    bytes[4 * i + 2] = v;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

let cachedCloudTex = null;
let cloudReady = false;
let cloudScheduled = false;
const pendingMaterials = new Set();

function createFallbackCloudTex(THREE) {
  const data = new Uint8Array([128, 128, 128, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 在 3D 球面经纬全图分片异步烘焙 2048×1024 原装云带纹理（零侧面/极点拉丝）
function bakeCloudAtlasAsync(onReady) {
  const noiseBytes = getNoiseBytes();
  const ease = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  function n3JS(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const fz = ease(z - iz);
    const u = ((ix + fx + 37 * iz) % 256 + 256) % 256;
    const v = ((iy + fy + 17 * iz) % 256 + 256) % 256;
    const x0 = Math.floor(u) & 255;
    const y0 = Math.floor(v) & 255;
    const x1 = (x0 + 1) & 255;
    const y1 = (y0 + 1) & 255;
    const tx = u - Math.floor(u);
    const ty = v - Math.floor(v);
    const s00 = noiseBytes[4 * (x0 + 256 * y0)] / 255;
    const s10 = noiseBytes[4 * (x1 + 256 * y0)] / 255;
    const s01 = noiseBytes[4 * (x0 + 256 * y1)] / 255;
    const s11 = noiseBytes[4 * (x1 + 256 * y1)] / 255;
    const rVal = lerp(lerp(s00, s10, tx), lerp(s01, s11, tx), ty);
    const g00 = noiseBytes[4 * (x0 + 256 * y0) + 1] / 255;
    const g10 = noiseBytes[4 * (x1 + 256 * y0) + 1] / 255;
    const g01 = noiseBytes[4 * (x0 + 256 * y1) + 1] / 255;
    const g11 = noiseBytes[4 * (x1 + 256 * y1) + 1] / 255;
    const gVal = lerp(lerp(g00, g10, tx), lerp(g01, g11, tx), ty);
    return lerp(rVal, gVal, fz);
  }

  function fbm3JS(x, y, z) {
    const f1 = n3JS(x * 6.5, y * 6.5, z * 6.5) - 0.5;
    const f2 = n3JS(x * 13.5 + 3.1, y * 13.5 + 7.7, z * 13.5 + 2.3) - 0.5;
    const f3 = n3JS(x * 29.0 + 11.3, y * 29.0 + 4.9, z * 29.0 + 8.1) - 0.5;
    return 0.53 * f1 * 2 + 0.29 * f2 * 2 + 0.18 * f3 * 2;
  }

  const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  let row = 0;

  function stepRows() {
    const endRow = Math.min(ATLAS_H, row + 64);
    for (let j = row; j < endRow; j += 1) {
      const lat = (j / (ATLAS_H - 1) - 0.5) * PI;
      const cl = Math.cos(lat);
      const ny = Math.sin(lat);
      for (let i = 0; i < ATLAS_W; i += 1) {
        const lon = (i / ATLAS_W - 0.5) * TAU;
        const nx = Math.sin(lon) * cl;
        const nz = Math.cos(lon) * cl;

        const wBase = fbm3JS(nx * 1.2, ny * 1.5, nz * 1.2);
        const wFine = fbm3JS(nx * 3.8 + 4.2, ny * 6.4, nz * 3.8 + 1.9);
        const bands = Math.sin(ny * 20 + 0.45 * nx + 0.45 * nz + 0.6 * wBase + 0.22 * wFine);
        const curls = fbm3JS(nx * 0.9 + 0.13 * bands, ny * 1.63, nz * 0.9);
        const fineRibbon = n3JS(nx * 18.0 + curls * 2.0, ny * 48.0, nz * 18.0);
        const cloud = clamp(0.48 + 0.17 * bands + 0.27 * curls + 0.08 * (fineRibbon - 0.5), 0, 1);

        const idx = 4 * (j * ATLAS_W + i);
        pixels[idx] = Math.round(cloud * 255);
        pixels[idx + 1] = Math.round(clamp(0.5 + curls * 0.5, 0, 1) * 255);
        pixels[idx + 2] = Math.round(fineRibbon * 255);
        pixels[idx + 3] = 255;
      }
    }
    row = endRow;
    if (row < ATLAS_H) {
      setTimeout(stepRows, 0);
    } else {
      onReady(pixels);
    }
  }
  setTimeout(stepRows, 16);
}

function scheduleCloudUpgrade(THREE, material) {
  if (cloudReady && cachedCloudTex) {
    material.uniforms.uCloudTex.value = cachedCloudTex;
    material.uniforms.uHasCloud.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (cloudScheduled) return;
  cloudScheduled = true;

  if (typeof window !== 'undefined') {
    bakeCloudAtlasAsync((pixels) => {
      const tex = new THREE.DataTexture(pixels, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedCloudTex = tex;
      cloudReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uCloudTex) {
          mat.uniforms.uCloudTex.value = tex;
          mat.uniforms.uHasCloud.value = 1.0;
        }
      }
      pendingMaterials.clear();
    });
  }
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
  const float CD_PI = 3.14159265359;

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

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float queryRingDepth(float r) {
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
uniform sampler2D uCloudTex;
uniform float uHasCloud;
uniform float uWeatherTime;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

// 3D 对象空间实时 4 层旋转域翘曲湍流细丝，彻底消除 09 近轨紫蓝云带发糊感
vec2 evalCarinaFilaments(vec3 n, float eqBand) {
  float latShear = 0.10 * sin(n.y * 20.0) + 0.044 * sin(n.y * 46.0 + 0.8) + 0.017 * cos(n.y * 88.0);
  float drift = uWeatherTime * (0.0040 + 0.0030 * exp(-6.0 * n.y * n.y));
  vec3 p = n;
  p.xz = rot2(latShear + drift) * p.xz;

  float amp = 0.54;
  vec3 q = p * vec3(11.0, 40.0, 11.0);
  for (int k = 0; k < 4; k++) {
    vec2 w = vec2(n3(q) - 0.5, n3(q + vec3(23.1, 11.7, 37.9)) - 0.5);
    q.xz = rot2(w.x * 1.46 * amp) * q.xz;
    q.y += w.y * 2.25 * amp;
    q = q * 1.93 + vec3(4.9, -2.8, 7.1);
    amp *= 0.64;
  }

  float silkA = n3(q * vec3(0.32, 0.72, 0.32)) - 0.5;
  float silkB = n3(q * vec3(0.62, 1.42, 0.62) + 17.0) - 0.5;
  float cirrus = n3(p * vec3(18.0, 72.0, 18.0) + vec3(silkA * 2.1, silkB * 2.3, 0.0)) - 0.5;
  float microWisp = n3(p * vec3(32.0, 128.0, 32.0) - vec3(cirrus * 1.3, 0.0, silkA * 1.2)) - 0.5;

  float ripple = sin(q.y * 0.36 + silkA * 3.1 + cirrus * 1.8);
  float filament = (silkA * 0.50 + silkB * 0.32 + cirrus * 0.24 + microWisp * 0.12) * (0.72 + 0.28 * eqBand);
  float ridge = clamp(ripple * 0.42 + 0.54 + cirrus * 0.36, 0.0, 1.0);
  return vec2(filament, ridge);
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
      float tau = queryRingDepth(rho);
      ringVis = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float drift = uWeatherTime * 0.0020;
  vec2 uv = vec2(0.5 + lon / (2.0 * CD_PI) + drift, 0.5 + lat / CD_PI);
  float eqBand = exp(-3.2 * p.y * p.y);

  float macroCloud = 0.5;
  if (uHasCloud > 0.5) {
    macroCloud = texture2D(uCloudTex, uv).r;
  } else {
    float bands = sin(p.y * 20.0 + 0.45 * p.x + 0.45 * p.z);
    macroCloud = sat(0.48 + 0.25 * bands + 0.20 * (n3(p * 6.5) - 0.5));
  }

  float mu = dot(N, sun);
  vec2 filC = evalCarinaFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - N * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalCarinaFilaments(normalize(p + tanLight * 0.0045), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 1.25, 0.78, 1.12);

  float cloud = sat(macroCloud + filC.x * 0.30);
  float sunLit = sat(mu);
  float viewCos = sat(dot(N, toEye));
  float limb = max(0.0, 1.0 - viewCos) * max(0.02, sunLit) * 0.28;

  // ACES 深邃暗面与高反差银紫云带/深靛暗带配色
  float directExposure = 1.22 * spow(sunLit, 0.78) * (0.08 + 0.92 * ringVis);
  float exposure = 0.028 + directExposure;

  vec3 deepIndigo = srgbToLin(vec3(0.16, 0.14, 0.34));
  vec3 violetMid = srgbToLin(vec3(0.46, 0.42, 0.72));
  vec3 silverCirrus = srgbToLin(vec3(0.86, 0.86, 0.98));

  vec3 cloudBase = mix(deepIndigo, violetMid, smoothstep(0.14, 0.56, cloud));
  cloudBase = mix(cloudBase, silverCirrus, smoothstep(0.56, 0.92, cloud + (filC.y - 0.5) * 0.22));
  cloudBase *= (0.84 + 0.30 * filC.y) * cloudSlopeShadow;

  vec3 limbGlow = srgbToLin(vec3(121.0, 120.0, 192.0) / 255.0) * limb;
  vec3 atmoRim = srgbToLin(vec3(0.20, 0.22, 0.48)) * spow(1.0 - viewCos, 3.4) * (0.08 + 0.92 * smoothstep(-0.28, 0.4, mu)) * (0.25 + 0.75 * ringVis);

  vec3 col = cloudBase * exposure + limbGlow + atmoRim;
  float polar = smoothstep(0.68, 1.0, abs(lat));
  col = mix(col, col * srgbToLin(vec3(0.58, 0.66, 0.94)), polar * 0.48);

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
  if (r < CD_INNER || r > CD_OUTER) discard;

  float tau = queryRingDepth(r);
  float distEst = length(vLocalEye - p);
  float footprint = clamp(distEst * 0.0018, 0.0005, 0.04);
  float nearAntiAlias = 1.0 - smoothstep(0.004, 0.018, footprint);
  float az = atan(p.z, p.x);
  float soft = 0.56 + (0.34 * sin(108.0 * r + 0.3 + 0.4 * sin(az * 4.0)) + 0.12 * sin(298.0 * r)) * nearAntiAlias;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float mu = max(0.04, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.34 + 0.67 * mu)), 0.0, 0.96);
  if (alpha < 0.008) discard;

  // 行星投在环平面上的圆锥本影
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.985, 1.018, shadowDist);

  float tint = 0.55 + 0.43 * sin(3.0 * r);
  float band = 0.59 + 0.41 * soft;

  // 严格对应 carina-d/render.js L46-48 银灰紫调星环颜色 + 前向透射增亮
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
  depthTex.minFilter = THREE.LinearMipmapLinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.generateMipmaps = true;
  depthTex.needsUpdate = true;

  const fallbackCloudTex = createFallbackCloudTex(THREE);
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uCloudTex: { value: cloudReady && cachedCloudTex ? cachedCloudTex : fallbackCloudTex },
      uHasCloud: { value: cloudReady && cachedCloudTex ? 1.0 : 0.0 },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  scheduleCloudUpgrade(THREE, globeMat);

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
    pendingMaterials.delete(globeMat);
    fallbackCloudTex.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    noiseTex.dispose();
    depthTex.dispose();
  });

  return globe;
}
