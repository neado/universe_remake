// 遗迹尘环巨星 (crab-titan · 蟹状星云系统虚构环巨星) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回兜底纹理，Node 环境 < 15ms 完成实例化；
// - 异步热升级：
//   1) 4096×1 双通道环光深与环脊剖面贴图（1.18R–2.48R，含 3 条环缝、编织丝纹与环脊亮脊包络）；
//   2) 浏览器端分片异步烘焙 2048×1024 玫瑰氢 α 尘云高压带与双气旋反气旋风暴 3D 球面全图，
//      直连 `model.js` `ridgeAt` 为同轴星环赋方位角环脊起伏与低掠角亮脊响应！

import { ridgeAt } from './model.js';

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-titan';
const ROUTE_ID = 'atlas-orbit:crab-titan';
const RING_INNER = 1.18;
const RING_OUTER = 2.48;
const DEPTH_LIMIT = 2.3;
const RING_TEX_WIDTH = 4096;
const ATLAS_W = 2048;
const ATLAS_H = 1024;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

// 移植自 crab-titan/render.js L22-25 中的环带光深与 3 条环缝布局
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const offset = ((r - RING_INNER) / (RING_OUTER - RING_INNER) * 2 - 1) * 150;
  const outer = ramp(r, 1.18, 1.24) * (1 - ramp(r, 2.40, 2.48));
  const structure = 0.49
    + 0.22 * Math.sin(0.22 * offset + 0.8)
    + 0.17 * Math.sin(0.72 * offset)
    + 0.12 * Math.sin(2.2 * offset);
  const gaps = 1
    - 0.72 * bell((offset - 34) / 4.2)
    - 0.48 * bell((offset + 77) / 2.8)
    - 0.34 * bell((offset - 98) / 2.4);
  const weave = 0.5 + 0.5 * Math.sin(1.4 * offset);
  const base = (0.56 + 0.32 * structure + 0.18 * weave) * Math.max(0.08, gaps);
  const broad = 0.72 + 0.45 * bell((r - 1.68) / 0.22) + 0.30 * bell((r - 2.15) / 0.18);
  return clamp(outer * base * broad * 1.35, 0, DEPTH_LIMIT);
}

// 环缝外缘的局部环脊隆起包络（联动 model.js ridgeAt 周期）
function ringRidgeProfile(r, azPhase = 0.5) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const offset = ((r - RING_INNER) / (RING_OUTER - RING_INNER) * 2 - 1) * 150;
  const ridgeMeta = ridgeAt(azPhase);
  return clamp(
    (0.85 * bell((offset - 30.5) / 1.4) + 0.55 * bell((offset + 73.5) / 1.2)) * ridgeMeta.relativeHeight,
    0,
    1,
  );
}

function createRng(seed = 0xc494b8) {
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
  const rand = createRng(0xc494b8);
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
    const ridge = ringRidgeProfile(r, 0.5);
    bytes[4 * i] = Math.round(clamp((tau / DEPTH_LIMIT) * 255, 0, 255));
    bytes[4 * i + 1] = Math.round(clamp(ridge * 255, 0, 255));
    bytes[4 * i + 2] = 0;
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
  const data = new Uint8Array([190, 140, 175, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 浏览器端异步分片烘焙 2048×1024 玫瑰氢 α 平流高压云带（无接缝、无极区拉伸）
function bakeCloudAtlasAsync(onReady) {
  const noiseBytes = getNoiseBytes();
  const ease = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstepJS = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));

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

  function field3JS(px, py, pz) {
    let t = 0;
    let s = 0.52;
    let x = px;
    let y = py;
    let z = pz;
    for (let k = 0; k < 4; k += 1) {
      t += (n3JS(x, y, z) - 0.5) * s;
      x = x * 2.05 + 9.3;
      y = y * 2.05 + 17.1;
      z = z * 2.05 + 5.7;
      s *= 0.51;
    }
    return t;
  }

  // 南半球标志性玫瑰深红反气旋涡旋 (lon ≈ -0.95, lat ≈ -0.26)
  const vCenter = [Math.cos(-0.26) * Math.cos(-0.95), Math.sin(-0.26), Math.cos(-0.26) * Math.sin(-0.95)];
  const rawE = [-vCenter[2], 0, vCenter[0]];
  const eLen = Math.hypot(rawE[0], rawE[1], rawE[2]);
  const eastA = [rawE[0] / eLen, 0, rawE[2] / eLen];
  const northA = [
    vCenter[1] * eastA[2] - vCenter[2] * eastA[1],
    vCenter[2] * eastA[0] - vCenter[0] * eastA[2],
    vCenter[0] * eastA[1] - vCenter[1] * eastA[0],
  ];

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

        const dx = nx - vCenter[0];
        const dy = ny - vCenter[1];
        const dz = nz - vCenter[2];
        const vx = dx * eastA[0] + dy * eastA[1] + dz * eastA[2];
        const vy = (dx * northA[0] + dy * northA[1] + dz * northA[2]) * 1.95;
        const vRad = Math.hypot(vx, vy);
        const dotVC = nx * vCenter[0] + ny * vCenter[1] + nz * vCenter[2];
        const vMask = smoothstepJS(0.38, 0.76, dotVC);
        const vStrength = Math.exp(-6.6 * 6.6 * vRad * vRad) * vMask;
        const tw = 4.1 * vStrength;
        const cTw = Math.cos(tw);
        const sTw = Math.sin(tw);
        const vCx = cTw * vx + sTw * vy;
        const vCy = -sTw * vx + cTw * vy;

        const fx = nx + ((vCx - vx) * eastA[0] + (vCy - vy) / 1.95 * northA[0]) * 0.46;
        const fy = ny + ((vCx - vx) * eastA[1] + (vCy - vy) / 1.95 * northA[1]) * 0.46;
        const fz = nz + ((vCx - vx) * eastA[2] + (vCy - vy) / 1.95 * northA[2]) * 0.46;
        const fLen = Math.hypot(fx, fy, fz) || 1;
        const pfx = fx / fLen;
        const pfy = fy / fLen;
        const pfz = fz / fLen;
        const pLat = Math.asin(clamp(pfy, -1, 1));

        const a = field3JS(pfx * 5.75, pLat * 12.32, pfz * 5.75);
        const b = field3JS(pfx * 13.0 + a * 2.1, pLat * 36.4 + a * 2.1, pfz * 13.0 + a * 2.1);
        const c = field3JS(pfx * 40.0 + b * 2.0 + a, pLat * 100.8 + b * 2.0 + a, pfz * 40.0 + b * 2.0 + a);

        const w = pLat + a * 0.044 + b * 0.022 + c * 0.008;
        const jets = 0.54
          + 0.19 * Math.sin(w * 24 + 1.4 * Math.cos(8 * w))
          + 0.12 * Math.sin(w * 49 - 1.5)
          + 0.07 * Math.sin(118 * w + 3.8 * b)
          + 0.035 * Math.sin(w * 305 + 6 * a)
          + 0.16 * (b + c);

        const deepPlum = [0.27, 0.14, 0.22];
        const roseHaze = [0.83, 0.58, 0.72];
        const pearlPink = [0.95, 0.80, 0.87];
        const t1 = smoothstepJS(0.10, 0.72, jets);
        const t2 = smoothstepJS(0.65, 1.02, jets) * 0.82;
        const eqBand = 0.28 * Math.exp(-33.64 * w * w);

        let rC = lerp(deepPlum[0], roseHaze[0], t1);
        let gC = lerp(deepPlum[1], roseHaze[1], t1);
        let bC = lerp(deepPlum[2], roseHaze[2], t1);
        rC = lerp(rC, pearlPink[0], t2);
        gC = lerp(gC, pearlPink[1], t2);
        bC = lerp(bC, pearlPink[2], t2);
        rC = lerp(rC, 0.92, eqBand) + 0.14 * (0.88 * c + 0.48 * b);
        gC = lerp(gC, 0.66, eqBand) + 0.10 * (0.88 * c + 0.48 * b);
        bC = lerp(bC, 0.56, eqBand) + 0.14 * (0.88 * c + 0.48 * b);

        const rim = Math.exp(-Math.pow((vRad - 0.10 - 0.015 * c) / 0.026, 2)) * smoothstepJS(0.45, 0.82, dotVC);
        rC = lerp(rC, 0.58 + 0.18 * b, 0.68 * vStrength) + 0.18 * rim;
        gC = lerp(gC, 0.19 + 0.18 * b, 0.68 * vStrength) + 0.11 * rim;
        bC = lerp(bC, 0.30 + 0.18 * b, 0.68 * vStrength) + 0.15 * rim;

        const polar = smoothstepJS(0.64, 1.32, Math.abs(w));
        const oxPol = 0.50 + 0.85 * jets + 0.22 * c;
        rC = lerp(rC, 0.26 * oxPol, polar * 0.86);
        gC = lerp(gC, 0.52 * oxPol, polar * 0.86);
        bC = lerp(bC, 0.55 * oxPol, polar * 0.86);

        const idx = 4 * (j * ATLAS_W + i);
        pixels[idx] = Math.round(clamp(rC, 0, 1) * 255);
        pixels[idx + 1] = Math.round(clamp(gC, 0, 1) * 255);
        pixels[idx + 2] = Math.round(clamp(bC, 0, 1) * 255);
        pixels[idx + 3] = Math.round(clamp(0.5 + c * 2.0, 0, 1) * 255);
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
 * 判断当前 07/09 目标是否为蟹状星云系统遗迹尘环巨星（crab-titan）。
 */
export function isCrabTitanOrbit(target, state) {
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
  const float CT_INNER = ${RING_INNER.toFixed(2)};
  const float CT_OUTER = ${RING_OUTER.toFixed(2)};
  const float CT_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};
  const float CT_PI = 3.14159265359;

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

  vec2 queryRingProfile(float r) {
    if (r < CT_INNER || r > CT_OUTER) return vec2(0.0);
    float u = (r - CT_INNER) / (CT_OUTER - CT_INNER);
    vec2 rg = texture2D(uDepthTex, vec2(u, 0.5)).rg;
    return vec2(CT_MAX_DEPTH * rg.r, rg.g);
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

// 3D 对象空间实时 4 层域翘曲玫瑰 Hα 湍流丝带，消除 09 近轨贴脸发糊感
vec2 evalRoseFilaments(vec3 n, float eqBand) {
  float latShear = 0.11 * sin(n.y * 18.0) + 0.045 * sin(n.y * 44.0 + 0.5) + 0.018 * cos(n.y * 86.0);
  float drift = uWeatherTime * (0.0040 + 0.0032 * exp(-6.2 * n.y * n.y));
  vec3 p = n;
  p.xz = rot2(latShear + drift) * p.xz;

  float amp = 0.54;
  vec3 q = p * vec3(11.0, 42.0, 11.0);
  for (int k = 0; k < 4; k++) {
    vec2 w = vec2(n3(q) - 0.5, n3(q + vec3(31.7, 15.3, 43.1)) - 0.5);
    q.xz = rot2(w.x * 1.48 * amp) * q.xz;
    q.y += w.y * 2.25 * amp;
    q = q * 1.92 + vec3(5.3, -3.0, 7.5);
    amp *= 0.64;
  }

  float silkA = n3(q * vec3(0.32, 0.72, 0.32)) - 0.5;
  float silkB = n3(q * vec3(0.62, 1.44, 0.62) + 19.0) - 0.5;
  float cirrus = n3(p * vec3(18.0, 74.0, 18.0) + vec3(silkA * 2.1, silkB * 2.3, 0.0)) - 0.5;
  float microWisp = n3(p * vec3(34.0, 128.0, 34.0) - vec3(cirrus * 1.3, 0.0, silkA * 1.2)) - 0.5;

  float ripple = sin(q.y * 0.38 + silkA * 3.1 + cirrus * 1.8);
  float filament = (silkA * 0.50 + silkB * 0.32 + cirrus * 0.24 + microWisp * 0.12) * (0.72 + 0.28 * eqBand);
  float ridge = clamp(ripple * 0.42 + 0.54 + cirrus * 0.36, 0.0, 1.0);
  return vec2(filament, ridge);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 行星表面接收光穿过赤道玫瑰尘环的光深透射率
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float obscuration = queryRingProfile(rho).x;
      trans = exp(-obscuration / max(0.08, abs(sun.y)));
    }
  }

  float mu = dot(N, sun);
  float eqBand = exp(-3.4 * p.y * p.y);
  vec2 filC = evalRoseFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - N * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalRoseFilaments(normalize(p + tanLight * 0.0045), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 1.25, 0.78, 1.12);

  vec3 tintSrgb = vec3(0.75, 0.52, 0.64);
  if (uHasCloud > 0.5) {
    float lat = asin(clamp(p.y, -1.0, 1.0));
    float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
    vec2 uv = vec2(0.5 + lon / (2.0 * CT_PI) + uWeatherTime * 0.0020, 0.5 + lat / CT_PI);
    vec4 atlasData = texture2D(uCloudTex, uv);
    tintSrgb = atlasData.rgb;
  } else {
    float jet = 0.5 + 0.35 * sin(p.y * 22.0);
    tintSrgb = mix(vec3(0.24, 0.11, 0.19), vec3(0.88, 0.64, 0.75), jet);
  }

  // 将宏观玫瑰 Hα 图集与实时 3D 丝带耦合，并强化暗紫/珍珠粉反差
  vec3 plumDark = vec3(0.14, 0.055, 0.115);
  vec3 roseBand = vec3(0.84, 0.50, 0.66);
  vec3 pearlWisp = vec3(0.99, 0.88, 0.93);
  float filVal = clamp(0.5 + filC.x * 1.15, 0.0, 1.0);
  vec3 filHue = mix(plumDark, roseBand, smoothstep(0.18, 0.56, filVal));
  filHue = mix(filHue, pearlWisp, smoothstep(0.56, 0.88, filVal + filC.y * 0.16));
  tintSrgb = mix(tintSrgb, filHue, 0.28);
  tintSrgb = clamp(tintSrgb * (0.88 + 0.22 * filC.y) * cloudSlopeShadow, 0.008, 1.0);
  vec3 tint = srgbToLin(tintSrgb);

  float limb = sat(dot(N, toEye));
  float scattered = spow(1.0 - limb, 3.2);
  float diffuse = spow(max(mu, 0.0), 0.68) * (0.72 + 0.28 * spow(limb, 0.38));

  vec3 nightTint = srgbToLin(vec3(0.015, 0.022, 0.036));
  vec3 pulseLight = srgbToLin(vec3(1.12, 1.15, 1.20));
  vec3 col = tint * (nightTint + pulseLight * diffuse * (0.07 + 0.93 * trans));
  col += srgbToLin(vec3(0.014, 0.036, 0.048)) * (0.5 + 0.5 * mu) * (0.15 + 0.85 * smoothstep(-0.3, 0.4, mu));
  col += srgbToLin(vec3(0.32, 0.76, 0.74)) * scattered * (0.10 + 0.90 * smoothstep(-0.36, 0.42, mu)) * (0.25 + 0.75 * trans);
  col += srgbToLin(vec3(0.95, 0.58, 0.76)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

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
  if (r < CT_INNER || r > CT_OUTER) discard;

  vec2 profile = queryRingProfile(r);
  float tau = profile.x;
  float ridge = profile.y;

  // 方位角细丝尾迹与环脊起伏（解析足迹替代 fwidth）
  float az = atan(p.z, p.x);
  float distEst = length(vLocalEye - p);
  float footprint = clamp(distEst * 0.0018, 0.0005, 0.04);
  float nearDetail = 1.0 + 0.08 * sin(260.0 * r + 1.8 * sin(az * 6.0)) * (1.0 - smoothstep(0.004, 0.016, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.02, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.008) discard;

  // 行星本影
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  // 环脊在低掠光角下的亮脊响应（对应 crab-titan/render.js ridgeLight）
  float lowAngle = 1.0 - smoothstep(0.05, 0.45, abs(sun.y));
  float ridgeWave = 0.53 + 0.21 * cos(az * 10.0) + 0.15 * sin(az * 34.0);
  float ridgeGlow = ridge * ridgeWave * lowAngle * 0.55;

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float opp = max(0.0, dot(viewRay, sun));
  float reflected = 0.92 * spow(sunCos, 0.35) * (0.76 + 0.34 * opp);
  float transmitted = 0.84 * spow(sunCos, 0.32) * exp(-0.72 * tau / max(0.09, sunCos));
  float intensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;
  intensity += spow(phase, 14.0) * 1.15 * exp(-0.92 * tau) + ridgeGlow;

  vec3 coldSlate = srgbToLin(vec3(0.56, 0.66, 0.78));
  vec3 roseDust = srgbToLin(vec3(0.88, 0.64, 0.75));
  vec3 warmHAlpha = srgbToLin(vec3(0.96, 0.76, 0.72));
  float radialWarm = smoothstep(1.30, 2.25, r);
  vec3 ringTint = mix(coldSlate, roseDust, smoothstep(0.05, 0.95, tau));
  ringTint = mix(ringTint, warmHAlpha, radialWarm * 0.55);

  vec3 col = ringTint * (0.048 + intensity * visible) * (0.82 + 0.28 * smoothstep(0.0, 1.5, tau));
  col += srgbToLin(vec3(0.015, 0.025, 0.042)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.97));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建遗迹尘环巨星（crab-titan）原生 07/09 真身球体与玫瑰氢 α 尘环 */
export function createCrabTitanOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabTitanOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'crab-titan-native-globe';
  globe.userData = {
    crabTitanNativeOrbit: true,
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
  ringMesh.name = 'crab-titan-native-rings';
  ringMesh.userData = {
    crabTitanNativeRing: true,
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
