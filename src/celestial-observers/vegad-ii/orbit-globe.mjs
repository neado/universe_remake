/**
 * Vega-D2（vegad-ii · Vega d 双沟裂谷与放射羽纹卫星）原生 07+09 真身球体模块（2K 精雕升舱版）
 *
 * 严格移植自 `src/celestial-observers/vegad-ii/globe.js`：
 * - 第 0 帧零延迟 256×256 `(37, 17)` 切片表即时渲染（Node 冒烟 < 15ms）；
 * - 浏览器端空闲时间片异步烘焙 `2048×1024` 原装地形/霜纹 Atlas
 *   （4 级旋转折皱 crumple + 两套过印挤压双沟断层 + 4 级微陨坑 scar + 远古盆地 + (-27°, 22°) 放射羽纹中央峰大坑）；
 * - 片元端增加极区防拉丝切盘微分法线 + 8 步光线步进自阴影，令双沟与陨坑壁呈深邃立体浮雕。
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-d';
const BODY_ID = 'vegad-ii';
const ROUTE_ID = 'atlas-orbit:vegad-ii';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x7e6ad2) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x7e6ad2);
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

function directionVec(THREE, lonDeg, latDeg) {
  const x = (lonDeg * Math.PI) / 180;
  const y = (latDeg * Math.PI) / 180;
  return new THREE.Vector3(
    Math.sin(x) * Math.cos(y),
    Math.sin(y),
    Math.cos(x) * Math.cos(y),
  );
}

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const bell = (t) => Math.exp(-t * t);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);

/** 与 globe.js L39-43 hash(vec3) 精确一致 */
function hash3(px, py, pz) {
  let x = fract(px * 0.1031);
  let y = fract(py * 0.1030);
  let z = fract(pz * 0.0973);
  const d = x * (y + 33.33) + y * (z + 33.33) + z * (x + 33.33);
  x += d;
  y += d;
  z += d;
  return fract((x + y) * z);
}

function noise3Cpu(px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let fx = px - ix;
  let fy = py - iy;
  let fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * fx;
  const nx10 = n010 + (n110 - n010) * fx;
  const nx01 = n001 + (n101 - n001) * fx;
  const nx11 = n011 + (n111 - n011) * fx;
  const nxy0 = nx00 + (nx10 - nx00) * fy;
  const nxy1 = nx01 + (nx11 - nx01) * fy;
  return nxy0 + (nxy1 - nxy0) * fz;
}

/** 与 globe.js L54-60 crumple(vec3) 完全一致的 4 级旋转折皱噪声 */
function crumpleCpu(px, py, pz) {
  let x = px;
  let y = py;
  let z = pz;
  let a = noise3Cpu(x, y, z) * 0.54;

  // column-major mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64)
  let nx = (-0.8 * y - 0.6 * z) * 2.12;
  let ny = (0.8 * x + 0.36 * y - 0.48 * z) * 2.12;
  let nz = (0.6 * x - 0.48 * y + 0.64 * z) * 2.12;
  x = nx;
  y = ny;
  z = nz;
  a += noise3Cpu(x, y, z) * 0.265;

  nx = (-0.8 * y - 0.6 * z) * 2.13;
  ny = (0.8 * x + 0.36 * y - 0.48 * z) * 2.13;
  nz = (0.6 * x - 0.48 * y + 0.64 * z) * 2.13;
  x = nx;
  y = ny;
  z = nz;
  a += noise3Cpu(x, y, z) * 0.13;

  nx = (-0.8 * y - 0.6 * z) * 2.18;
  ny = (0.8 * x + 0.36 * y - 0.48 * z) * 2.18;
  nz = (0.6 * x - 0.48 * y + 0.64 * z) * 2.18;
  return a + noise3Cpu(nx, ny, nz) * 0.065;
}

function scarCpu(px, py, pz, freq, out) {
  const vx = px * freq;
  const vy = py * freq;
  const vz = pz * freq;
  const flx = Math.floor(vx);
  const fly = Math.floor(vy);
  const flz = Math.floor(vz);
  const s = hash3(flx, fly, flz);
  const r = 0.105 + (0.3 - 0.105) * s * s;
  const cx = 0.5 + 0.19 * (fract(17.1 * s) - 0.5);
  const cy = 0.5 + 0.19 * (fract(31.7 * s) - 0.5);
  const cz = 0.5 + 0.19 * (fract(53.3 * s) - 0.5);
  const d = Math.hypot(vx - flx - cx, vy - fly - cy, vz - flz - cz) / r;
  const rim = bell((d - 0.892) * 8.8);
  const floorMask = 1 - smoothstep(0.42, 0.89, d);
  out[0] += ((rim * 0.37 - floorMask) * r) / freq;
  out[1] += 0.34 * rim - 0.16 * floorMask;
}

function faultCpu(s, w, f, grain, out) {
  const t = s / w;
  const lane = 1 - smoothstep(0.64, 1.1, Math.abs(t));
  const ridges = Math.sin(t * f + grain * 1.4);
  const comb = ridges * 0.68 + 0.32 * Math.sin(t * (f * 2.41) + grain * 4.0);
  const trough = bell((Math.abs(t) - 0.32) * 12);
  const scarp = bell((Math.abs(t) - 0.46) * 11);
  out[0] = lane;
  out[1] = (comb * 0.35 + 0.48 * scarp - 0.86 * trough) * lane;
  out[2] = (scarp * 0.57 - trough * 0.91) * lane;
}

const F_AXIS1_LEN = Math.hypot(-0.43, 0.92, 0.07);
const F1X = -0.43 / F_AXIS1_LEN;
const F1Y = 0.92 / F_AXIS1_LEN;
const F1Z = 0.07 / F_AXIS1_LEN;

const F_AXIS2_LEN = Math.hypot(0.79, 0.56, 0.27);
const F2X = 0.79 / F_AXIS2_LEN;
const F2Y = 0.56 / F_AXIS2_LEN;
const F2Z = 0.27 / F_AXIS2_LEN;

// 远古平盆地 (122°, -20°) 与放射羽纹主坑 (-27°, 22°)
const OLD_X = Math.sin((122 * Math.PI) / 180) * Math.cos((-20 * Math.PI) / 180);
const OLD_Y = Math.sin((-20 * Math.PI) / 180);
const OLD_Z = Math.cos((122 * Math.PI) / 180) * Math.cos((-20 * Math.PI) / 180);

const EYE_X = Math.sin((-27 * Math.PI) / 180) * Math.cos((22 * Math.PI) / 180);
const EYE_Y = Math.sin((22 * Math.PI) / 180);
const EYE_Z = Math.cos((-27 * Math.PI) / 180) * Math.cos((22 * Math.PI) / 180);

/**
 * 分块烘焙 Vega-D2 四通道 2048×1024 原装精雕图（globe.js L88-137）：
 * R = 高度 h [-0.032, +0.032] -> [0, 1]
 * G = 霜/雪反射明度 light [0, 1]
 * B = 地质区域掩膜 province [0, 1]
 * A = 双沟槽带 lane [0, 1]
 */
function bakeVegaD2Rows(pixels, width, height, yStart, yEnd) {
  const TAU = Math.PI * 2;
  const fBuf = new Float32Array(3);
  const kBuf = new Float32Array(3);
  const dentBuf = new Float32Array(2);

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

      const g = crumpleCpu(x * 4.3 + 7, y * 4.3 + 7, z * 4.3 + 7);
      const j = crumpleCpu(x * 17.1 + g * 1.15, y * 17.1 + g * 1.15, z * 17.1 + g * 1.15) - 0.5;
      const ridge = Math.abs(j);
      const h1 = noise3Cpu(x * 120 + j * 7, y * 120 + j * 7, z * 120 + j * 7) - 0.5;
      const h2 = noise3Cpu(x * 340 + h1 * 0.58, y * 340 + h1 * 0.58, z * 340 + h1 * 0.58) - 0.5;
      const fine = noise3Cpu(x * 855, y * 855, z * 855) - 0.5;
      const grain = 0.65 * h1 + 0.38 * h2 + 0.25 * fine;
      const province = smoothstep(0.28, 0.72, g + 0.39 * j);

      const a = x * F1X + y * F1Y + z * F1Z - 0.084 + 0.182 * (g - 0.5) + 0.031 * j + 0.0045 * grain;
      const b = x * F2X + y * F2Y + z * F2Z - 0.288 + 0.114 * (g - 0.5) + 0.027 * j + 0.004 * grain;
      faultCpu(a, 0.114 + 0.035 * j, 25, grain, fBuf);
      faultCpu(b, 0.06 + 0.017 * j, 16, grain, kBuf);

      const seam = bell((a + 0.161 - 0.017 * g) * 89);
      const lane = Math.max(fBuf[0], kBuf[0]);
      const relief = fBuf[1] + (kBuf[1] - fBuf[1]) * kBuf[0];
      const fShadow = fBuf[2] + (kBuf[2] - fBuf[2]) * kBuf[0];

      dentBuf[0] = 0;
      dentBuf[1] = 0;
      scarCpu(x + 2.13, y + 2.13, z + 2.13, 5.6, dentBuf);
      scarCpu(x + 3.15, y + 3.15, z + 3.15, 13.5, dentBuf);
      scarCpu(x + 5.17, y + 5.17, z + 5.17, 32, dentBuf);
      scarCpu(x + 7.53, y + 7.53, z + 7.53, 85, dentBuf);
      const dX = dentBuf[0] * (1 - lane * 0.78);
      const dY = dentBuf[1] * (1 - lane * 0.78);

      let h =
        0.013 * (g - 0.5) +
        0.0057 * (j - ridge * 0.76) +
        0.00071 * grain +
        0.000095 * h2 +
        0.000035 * fine +
        0.0029 * relief +
        0.0009 * seam +
        0.17 * dX;
      let light =
        0.075 +
        province * 0.44 +
        j * 0.26 +
        grain * 0.17 +
        lane * (0.38 + 0.32 * relief) +
        fShadow * 0.23 +
        0.13 * seam +
        dY;

      const d0 = Math.hypot(x - OLD_X, y - OLD_Y, z - OLD_Z) / 0.324 + 0.059 * j + 0.021 * grain;
      const oldRim = bell((d0 - 1) * 14) + 0.47 * bell((d0 - 1.195) * 21);
      h += (0.0033 * oldRim - 0.006 * bell(d0 * 1.22)) * (1 - 0.75 * lane);
      light += (0.27 * oldRim + 0.26 * bell(d0 * 1.78)) * (1 - lane);

      const relX = x - EYE_X;
      const relY = y - EYE_Y;
      const relZ = z - EYE_Z;
      const relLen = Math.hypot(relX, relY, relZ);
      const d = relLen / 0.143 + 0.042 * j + 0.027 * grain;
      const invRel = 1 / Math.max(relLen, 0.0001);
      const spoke = smoothstep(
        0.45,
        0.82,
        crumpleCpu(
          relX * invRel * 12.3 + d * 0.19 + j * 0.32,
          relY * invRel * 12.3 + d * 0.19 + j * 0.32,
          relZ * invRel * 12.3 + d * 0.19 + j * 0.32,
        ),
      );
      const ejecta = (1 - smoothstep(1, 4.8, d)) * smoothstep(0.9, 1.13, d) * (0.3 + spoke * 0.92);
      const lip = bell((d - 0.975) * 11.7);
      const pit = 1 - smoothstep(0.67, 1, d);
      const peak = bell(d * 5.8);
      const tier = bell((d - 0.804) * 29);

      h += 0.0046 * lip - 0.012 * pit + 0.0068 * peak + 0.0019 * tier + 0.0011 * ejecta;
      light = light + (0.29 + 0.26 * j + 0.22 * grain - light) * pit;
      light += 0.52 * lip + 0.59 * peak + 0.24 * tier + 0.57 * ejecta;

      const off = (py * width + px) * 4;
      pixels[off] = Math.round(clamp((h + 0.032) / 0.064) * 255);
      pixels[off + 1] = Math.round(clamp(light) * 255);
      pixels[off + 2] = Math.round(clamp(province) * 255);
      pixels[off + 3] = Math.round(clamp(lane) * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证 Vega-D2 精雕图 */
export function bakeVegaD2AtlasSync(width = 256, height = 128) {
  const pixels = new Uint8Array(width * height * 4);
  bakeVegaD2Rows(pixels, width, height, 0, height);
  return pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!pixels) {
      pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeVegaD2Rows(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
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

    cachedReliefTex = tex;
    reliefReady = true;
    for (const mat of pendingMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uReliefTex.value = tex;
      mat.uniforms.uHasRelief.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 16);
}

/**
 * 判断当前 07/09 目标是否为 Vega d 的卫星 Vega-D2（vegad-ii）。
 */
export function isVegaD2Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

const VERTEX_SHADER = /* glsl */ `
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

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uTint;
uniform vec3 uEyelet;
uniform vec3 uOld;
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float bell(float t) { return exp(-t * t); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格按 (37, 17) Z 切片对齐查 256×256 表，仅供第 0 帧兜底及反照率微粒调制
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), 6.28318530718) / 6.28318530718;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

vec4 fetchRelief(vec3 p) {
  return texture2D(uReliefTex, dirToEquirect(normalize(p)));
}

float decodeAlt(vec4 texel) {
  return texel.r * 0.064 - 0.032;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewN = sat(dot(N, toEye));

  if (uHasRelief < 0.5) {
    float g = n3(p * 4.3 + 7.0);
    float a = dot(p, normalize(vec3(-0.43, 0.92, 0.07))) - 0.084 + 0.182 * (g - 0.5);
    float lane = 1.0 - smoothstep(0.06, 0.14, abs(a));
    float d0 = length(p - normalize(uOld)) / 0.324;
    float dEye = length(p - normalize(uEyelet)) / 0.143;
    float light = clamp(0.18 + g * 0.42 + lane * 0.34 + 0.25 * bell((d0 - 1.0) * 14.0) + 0.45 * bell((dEye - 0.97) * 11.7), 0.0, 1.0);
    float lambert = spow(max(0.0, mu) * smoothstep(-0.08, 0.10, mu), 0.78);
    vec3 darkBasalt = srgbToLin(vec3(0.022, 0.034, 0.060));
    vec3 rock = mix(darkBasalt, uTint * 0.68, light);
    vec3 albedo = mix(rock, srgbToLin(vec3(0.79, 0.87, 0.92)), spow(light, 2.04));
    vec3 reflected = albedo * (0.015 + lambert * 1.42) + srgbToLin(vec3(0.04, 0.07, 0.12)) * spow(1.0 - viewN, 3.8);
    gl_FragColor = vec4(max(reflected, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 texel = fetchRelief(p);
  float hC = decodeAlt(texel);
  float frostY = texel.g;

  // 球面切平面差分法线（极区按 smoothstep 柔和伸展步长并限幅梯度，避免极点拉丝）
  vec3 upAxis = abs(p.y) > 0.89 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upAxis, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.87, 0.99, abs(p.y));
  float eps = mix(0.0024, 0.0068, polarMix);

  float hT1 = decodeAlt(fetchRelief(p + t1 * eps)) - decodeAlt(fetchRelief(p - t1 * eps));
  float hT2 = decodeAlt(fetchRelief(p + t2 * eps)) - decodeAlt(fetchRelief(p - t2 * eps));
  vec3 rawGrad = (t1 * hT1 + t2 * hT2) / (2.0 * eps);
  vec3 clampedGrad = clamp(rawGrad, vec3(-1.35), vec3(1.35));
  vec3 nDetail = normalize(N - clampedGrad * mix(0.88, 0.28, polarMix));

  // 8 步光线步进自阴影，立体雕刻双沟槽脊峰与撞击盆缘阴影
  float castShade = 1.0;
  if (mu > -0.15 && mu < 0.56) {
    float march = 0.0045;
    for (int i = 0; i < 8; i++) {
      vec3 sp = normalize(p + sun * march);
      float hRay = decodeAlt(fetchRelief(sp));
      float gap = hC + march * mu - hRay + 0.00045;
      castShade = min(castShade, smoothstep(-0.0030, 0.0012, gap));
      march *= 1.50;
    }
    castShade = mix(0.22, 1.0, castShade);
  }

  float rawNdl = max(0.0, dot(nDetail, sun));
  float litSun = mix(max(0.0, mu), rawNdl, 0.80) * castShade * smoothstep(-0.08, 0.10, mu);
  float lambert = spow(litSun, 0.78);

  // 仅反照率微调制，确保不污染微法线
  float fineFrost = (n3(p * 88.0) - 0.5) * 0.09;
  frostY = sat(frostY + fineFrost);

  vec3 darkBasalt = srgbToLin(vec3(0.022, 0.034, 0.060));
  vec3 rock = mix(darkBasalt, uTint * 0.68, frostY);
  vec3 frostAlbedo = mix(rock, srgbToLin(vec3(0.79, 0.87, 0.92)), spow(frostY, 2.04));

  vec3 reflected = frostAlbedo * (0.015 + lambert * 1.46);
  reflected += srgbToLin(vec3(0.04, 0.07, 0.12)) * spow(1.0 - viewN, 3.8) * (0.2 + 0.6 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(reflected, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-D2 (vegad-ii) 原生 07/09 真身球体 */
export function createVegaD2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaD2OrbitGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(0x8ea4b8) },
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uEyelet: { value: directionVec(THREE, -27, 22) },
      uOld: { value: directionVec(THREE, 122, -20) },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: reliefReady ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!reliefReady) {
    pendingMaterials.add(material);
    scheduleReliefUpgrade(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vegad-ii-native-globe';
  mesh.userData = {
    vegaD2NativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    noiseTex.dispose();
    fallbackTex.dispose();
  });

  return mesh;
}
