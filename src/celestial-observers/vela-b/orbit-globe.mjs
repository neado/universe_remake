/**
 * Vela b（vela-b · 船帆脉冲星电离碳晶星）原生 07+09 刀锋精雕球体（第三波总攻 · 刀锋新标准）。
 *
 * 设计与物理视觉：
 *   - 致敬 `vela-b/index.js` 与 `spectrum.js`（420°C 碳晶岩面 + C II 133.45/133.57 nm 远紫外蓝紫电离雾）；
 *   - 两级 LOD：第 0 帧零阻塞 1×1 回退 DataTexture（Node < 15ms）；浏览器端 128 行粗分片
 *     （首片 80ms，< 0.8s 完成 `1536×768` 高反差精雕图集）；
 *   - 地形雕刻：黑曜玄武/碳晶 6 级陡崖台地 + 深邃放射结晶裂隙网 + 16 经度分桶空间剪枝的 420 座高反差陨坑；
 *   - 片元增强：3D 对象空间晶粒微法线差分 + 10 步高度场自阴影射线步进 + 脉冲星高能蓝青照明 +
 *     极区 C II 蓝紫电离微光与晶缝深层余晖（压实暗部至 0.015 防发灰）。
 *
 * 对外契约（100% 保持）：
 *   - isVelaBOrbit(target, state)
 *   - createVelaBOrbitGlobe(THREE, radius)
 *   - mesh.name = 'vela-b-native-globe'
 *   - mesh.userData = { velaBNativeOrbit: true, nativeTrueFormGlobe: true }
 */

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-b';
const ROUTE_ID = 'atlas-orbit:vela-b';

const MACRO_W = 384;
const MACRO_H = 192;
const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const BAKE_ROWS_PER_SLICE = 128;
const NOISE_SIZE = 256;

const PI = Math.PI;
const TAU = PI * 2;

let cachedAtlas = null;
let atlasBakeStarted = false;
let cachedNoiseTex = null;
const pendingMaterials = new Set();

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function smoothRamp(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function createHash(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(ix, iy, iz) {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) * 2.3283064365386963e-10;
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x0 = c000 + (c100 - c000) * ux;
  const x1 = c010 + (c110 - c010) * ux;
  const y0 = x0 + (x1 - x0) * uy;
  const x2 = c001 + (c101 - c001) * ux;
  const x3 = c011 + (c111 - c011) * ux;
  const y1 = x2 + (x3 - x2) * uy;
  return y0 + (y1 - y0) * uz;
}

function fbm3(x, y, z, octaves) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2.08;
    amp *= 0.5;
  }
  return sum;
}

function ridged3(x, y, z, octaves) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let o = 0; o < octaves; o++) {
    const n = 1.0 - Math.abs(noise3(x * freq, y * freq, z * freq) * 2.0 - 1.0);
    sum += amp * n * n;
    freq *= 2.15;
    amp *= 0.52;
  }
  return sum;
}

// 420 座高反差碳晶撞击坑（使用 chord^2 零 acos 加速）
const CRATERS = (() => {
  const rng = createHash(0x56656c42); // 'VelB'
  const list = [];
  for (let i = 0; i < 420; i++) {
    const y = rng() * 1.92 - 0.96;
    const rxy = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = rng() * TAU;
    const tier = i < 22 ? 0 : (i < 120 ? 1 : 2);
    const rad = tier === 0
      ? 0.08 + rng() * 0.065
      : tier === 1
        ? 0.030 + rng() * 0.040
        : 0.014 + rng() * 0.018;
    const cutoffAng = rad * 1.6;
    const yMargin = Math.abs(y) * (1 - Math.cos(cutoffAng)) + rxy * Math.sin(cutoffAng) + 0.008;
    list.push({
      x: rxy * Math.cos(phi),
      y,
      z: rxy * Math.sin(phi),
      radSq: rad * rad,
      cosCutoff: Math.cos(cutoffAng),
      yMin: y - yMargin,
      yMax: y + yMargin,
      depth: tier === 0 ? 0.25 : tier === 1 ? 0.19 : 0.13,
      rimH: tier === 0 ? 0.15 : tier === 1 ? 0.12 : 0.08,
      rayTint: tier === 0 ? 0.65 : rng() * 0.45,
    });
  }
  return list;
})();

function getAlignedNoiseTexture(THREE) {
  if (cachedNoiseTex) return cachedNoiseTex;
  const rng = createHash(0x56656c42);
  const rgba = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    const o = i * 4;
    rgba[o] = (rng() * 256) | 0;
    rgba[o + 2] = (rng() * 256) | 0;
    rgba[o + 3] = 255;
  }
  for (let y = 0; y < NOISE_SIZE; y++) {
    const sy = (y + 17) & 255;
    const rowOff = y * NOISE_SIZE;
    const sRowOff = sy * NOISE_SIZE;
    for (let x = 0; x < NOISE_SIZE; x++) {
      const idx = rowOff + x;
      const sx = (x + 37) & 255;
      rgba[idx * 4 + 1] = rgba[(sRowOff + sx) * 4];
    }
  }
  const tex = new THREE.DataTexture(rgba, NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cachedNoiseTex = tex;
  return tex;
}

function buildMacroField() {
  const buf = new Float32Array(MACRO_W * MACRO_H * 4);
  for (let j = 0; j < MACRO_H; j++) {
    const lat = (j / (MACRO_H - 1) - 0.5) * PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let i = 0; i < MACRO_W; i++) {
      const lon = (i / MACRO_W - 0.5) * TAU;
      const nx = cosLat * Math.sin(lon);
      const ny = sinLat;
      const nz = cosLat * Math.cos(lon);

      const warpX = fbm3(nx * 2.9 + 3.2, ny * 2.9, nz * 2.9, 3) - 0.5;
      const warpY = fbm3(nx * 2.9, ny * 2.9 + 7.4, nz * 2.9, 3) - 0.5;
      const wx = nx + warpX * 0.42;
      const wy = ny + warpY * 0.42;
      const wz = nz + (fbm3(nx * 2.9, ny * 2.9, nz * 2.9 + 11.8, 3) - 0.5) * 0.42;

      const basePlates = fbm3(wx * 2.6 + 1.1, wy * 2.6 - 2.3, wz * 2.6, 3);
      const ridges = ridged3(wx * 4.8 + 5.2, wy * 4.8, wz * 4.8 - 3.7, 3);
      const fault1 = Math.abs(noise3(wx * 3.8 + 1.4, wy * 3.8, wz * 3.8) * 2.0 - 1.0);
      const rift = 1.0 - smoothRamp(0.014, 0.11, fault1);

      const o = (j * MACRO_W + i) << 2;
      buf[o] = 0.28 + basePlates * 0.45 + ridges * 0.34;
      buf[o + 1] = rift;
      buf[o + 2] = warpX;
      buf[o + 3] = warpY;
    }
  }
  return buf;
}

function scheduleVelaBAtlasBake(THREE) {
  if (cachedAtlas || atlasBakeStarted) return;
  if (typeof window === 'undefined') return;
  atlasBakeStarted = true;

  let macro = null;
  const data = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
  const sinLon = new Float32Array(ATLAS_WIDTH);
  const cosLon = new Float32Array(ATLAS_WIDTH);
  const mx0Arr = new Int32Array(ATLAS_WIDTH);
  const mx1Arr = new Int32Array(ATLAS_WIDTH);
  const mTxArr = new Float32Array(ATLAS_WIDTH);

  for (let i = 0; i < ATLAS_WIDTH; i++) {
    const lon = (i / ATLAS_WIDTH - 0.5) * TAU;
    sinLon[i] = Math.sin(lon);
    cosLon[i] = Math.cos(lon);
    const fx = (i / ATLAS_WIDTH) * MACRO_W;
    const x0 = Math.floor(fx) % MACRO_W;
    mx0Arr[i] = x0;
    mx1Arr[i] = (x0 + 1) % MACRO_W;
    mTxArr[i] = fx - Math.floor(fx);
  }

  let row = 0;

  const finishBake = () => {
    const tex = new THREE.DataTexture(data, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    cachedAtlas = tex;
    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uAtlas.value = tex;
        mat.uniforms.uHasAtlas.value = 1.0;
        mat.needsUpdate = true;
      }
    }
    pendingMaterials.clear();
  };

  const stepBake = () => {
    if (!macro) macro = buildMacroField();
    const endRow = Math.min(row + BAKE_ROWS_PER_SLICE, ATLAS_HEIGHT);

    for (let j = row; j < endRow; j++) {
      const lat = (j / (ATLAS_HEIGHT - 1) - 0.5) * PI;
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);

      const fy = (j / (ATLAS_HEIGHT - 1)) * (MACRO_H - 1);
      const my0 = Math.floor(fy);
      const my1 = Math.min(MACRO_H - 1, my0 + 1);
      const ty = fy - my0;
      const wTop = 1 - ty;
      const mRow0 = my0 * MACRO_W;
      const mRow1 = my1 * MACRO_W;

      const buckets = Array.from({ length: 16 }, () => []);
      for (let c = 0; c < CRATERS.length; c++) {
        const cr = CRATERS[c];
        if (sinLat >= cr.yMin && sinLat <= cr.yMax) {
          for (let b = 0; b < 16; b++) {
            const lonMid = ((b + 0.5) / 16 - 0.5) * TAU;
            const dotMid = cosLat * Math.sin(lonMid) * cr.x + sinLat * cr.y + cosLat * Math.cos(lonMid) * cr.z;
            if (dotMid > cr.cosCutoff - 0.28) buckets[b].push(cr);
          }
        }
      }

      const bucketDiv = ATLAS_WIDTH / 16;
      for (let i = 0; i < ATLAS_WIDTH; i++) {
        const nx = cosLat * sinLon[i];
        const ny = sinLat;
        const nz = cosLat * cosLon[i];
        const rowCraters = buckets[(i / bucketDiv) | 0];
        const cLen = rowCraters.length;

        const mx0 = mx0Arr[i];
        const mx1 = mx1Arr[i];
        const tx = mTxArr[i];
        const w00 = (1 - tx) * wTop;
        const w10 = tx * wTop;
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;

        const idx00 = (mRow0 + mx0) << 2;
        const idx10 = (mRow0 + mx1) << 2;
        const idx01 = (mRow1 + mx0) << 2;
        const idx11 = (mRow1 + mx1) << 2;

        const elevRaw = macro[idx00] * w00 + macro[idx10] * w10 + macro[idx01] * w01 + macro[idx11] * w11;
        const mainRift = macro[idx00 + 1] * w00 + macro[idx10 + 1] * w10 + macro[idx01 + 1] * w01 + macro[idx11 + 1] * w11;
        const warpX = macro[idx00 + 2] * w00 + macro[idx10 + 2] * w10 + macro[idx01 + 2] * w01 + macro[idx11 + 2] * w11;
        const warpY = macro[idx00 + 3] * w00 + macro[idx10 + 3] * w10 + macro[idx01 + 3] * w01 + macro[idx11 + 3] * w11;

        // 晶面阶梯岩台 + 高频脉动裂隙网
        const br = Math.abs(noise3((nx + warpX * 0.3) * 9.5, (ny + warpY * 0.3) * 9.5, (nz - warpX * 0.2) * 9.5) * 2.0 - 1.0);
        const fineFissure = br < 0.085 ? (1.0 - smoothRamp(0.01, 0.085, br)) : 0.0;
        const fissure = clamp01(Math.max(mainRift, fineFissure * 0.72));

        const tS = elevRaw * 6.0;
        const tStep = Math.floor(tS);
        const terraced = (tStep + smoothRamp(0.20, 0.80, tS - tStep)) / 6.0;

        let z = clamp01(terraced - fissure * 0.36);

        let craterRim = 0;
        let craterBowl = 0;
        for (let c = 0; c < cLen; c++) {
          const cr = rowCraters[c];
          const dot = nx * cr.x + ny * cr.y + nz * cr.z;
          if (dot <= cr.cosCutoff) continue;
          const uSq = (2.0 * (1.0 - (dot > 1 ? 1 : dot))) / cr.radSq;
          if (uSq >= 2.56) continue;
          const u = Math.sqrt(uSq);
          const dRim = (u - 1.0) / 0.17;
          const rim = Math.exp(-(dRim * dRim)) * cr.rimH;
          const bowl = (1.0 - smoothRamp(0.55, 0.96, u)) * cr.depth;
          z = clamp01(z + rim - bowl);
          if (rim * 5.2 > craterRim) craterRim = rim * 5.2;
          const bMask = 1.0 - smoothRamp(0.45, 0.92, u);
          if (bMask > craterBowl) craterBowl = bMask;
        }

        // R=高程 z, G=晶面反照阶, B=碳晶裂隙电离热通道, A=撞击缘锐亮遮罩
        const albedo = clamp01(0.28 + terraced * 0.56 + craterRim * 0.22 - craterBowl * 0.18 - fissure * 0.22);
        const o = (j * ATLAS_WIDTH + i) << 2;
        data[o] = (z * 255 + 0.5) | 0;
        data[o + 1] = (albedo * 255 + 0.5) | 0;
        data[o + 2] = (fissure * 255 + 0.5) | 0;
        data[o + 3] = (clamp01(craterRim) * 255 + 0.5) | 0;
      }
    }
    row = endRow;
    if (row < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
    } else {
      finishBake();
    }
  };

  setTimeout(stepBake, 80);
}

function createFallbackAtlas(THREE) {
  const px = new Uint8Array([120, 96, 44, 24]);
  const tex = new THREE.DataTexture(px, 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vLocalDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

void main() {
  vLocalDir = normalize(position);
  mat3 invModel = transpose(mat3(modelMatrix));
  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(invModel * lightW);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vLocalToEye = normalize(invModel * (cameraPosition - worldPos.xyz));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718

uniform sampler2D uAtlas;
uniform sampler2D uNoiseTex;
uniform float uHasAtlas;
uniform float uWeatherTime;

varying vec3 vLocalDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return vec3(spow(c.x, 2.2), spow(c.y, 2.2), spow(c.z, 2.2));
}

vec2 dirToEquirect(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 + lat / PI);
}

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z + u.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.x, rg.y, u.z);
}

float fbmRock(vec3 p) {
  return n3(p) * 0.56 + n3(p * 2.17 + 7.1) * 0.29 + n3(p * 4.53 - 5.2) * 0.15;
}

vec4 fetchSurface(vec3 dir) {
  if (uHasAtlas > 0.5) {
    return texture2D(uAtlas, dirToEquirect(dir));
  }
  float plates = n3(dir * 4.5) * 0.55 + n3(dir * 12.0) * 0.30;
  float crack = clamp(1.0 - abs(n3(dir * 7.2) - 0.5) * 8.0, 0.0, 1.0);
  return vec4(clamp(plates - crack * 0.25, 0.05, 0.95), plates, crack * 0.8, 0.1);
}

void main() {
  vec3 N = normalize(vLocalDir);
  vec3 L = normalize(vLocalSun);
  vec3 V = normalize(vLocalToEye);

  vec3 upAxis = abs(N.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(upAxis, N));
  vec3 B = normalize(cross(N, T));

  vec4 dataC = fetchSurface(N);
  float hC = dataC.r;

  float eps = 0.0018;
  float hE = fetchSurface(normalize(N + T * eps)).r;
  float hW = fetchSurface(normalize(N - T * eps)).r;
  float hN = fetchSurface(normalize(N + B * eps)).r;
  float hS = fetchSurface(normalize(N - B * eps)).r;

  // 实时 3D 对象空间碳晶微切面法线差分（消除 09 近轨贴图糊感）
  float gC = fbmRock(N * 34.0);
  float gE = fbmRock((N + T * 0.004) * 34.0);
  float gN = fbmRock((N + B * 0.004) * 34.0);
  float dE = clamp((hE - hW) * 24.0 + (gE - gC) * 3.4, -1.15, 1.15);
  float dN = clamp((hN - hS) * 24.0 + (gN - gC) * 3.4, -1.15, 1.15);
  vec3 bumpN = normalize(N - T * dE - B * dN);

  // 10 步高度场自阴影射线步进
  float cosSun = dot(N, L);
  float shadowFactor = 1.0;
  if (cosSun > -0.05) {
    vec3 tanLight = L - N * cosSun;
    float tanLen = length(tanLight);
    if (tanLen > 0.06) {
      vec3 rayDir = tanLight / tanLen;
      float tanSlope = max(cosSun, 0.03) / tanLen;
      float stepArc = 0.0028;
      float occ = 0.0;
      for (int k = 1; k <= 10; k++) {
        float fk = float(k);
        float hP = fetchSurface(normalize(N + rayDir * (fk * stepArc))).r;
        float rayH = hC + fk * stepArc * tanSlope * 0.96;
        occ = max(occ, clamp((hP - rayH) * 6.8, 0.0, 1.0));
      }
      shadowFactor = 1.0 - occ * 0.86;
    }
  }

  float albedoBase = clamp(dataC.g + (gC - 0.5) * 0.18 + (n3(N * 84.0) - 0.5) * 0.10, 0.02, 1.0);
  float fissure = dataC.b;
  float rimSpark = dataC.a;

  // vela-b 碳晶玄武与冷蓝钢岩色盘 (#070d24 -> #293957 -> #627fa4 -> #b2c9dc)
  vec3 obsidian = srgbToLin(vec3(0.025, 0.044, 0.115));
  vec3 slateMid = srgbToLin(vec3(0.155, 0.220, 0.345));
  vec3 steelHigh = srgbToLin(vec3(0.420, 0.545, 0.700));
  vec3 frostRim = srgbToLin(vec3(0.750, 0.840, 0.920));

  vec3 rock = mix(obsidian, slateMid, smoothstep(0.12, 0.54, albedoBase));
  rock = mix(rock, steelHigh, smoothstep(0.48, 0.86, albedoBase));
  rock = mix(rock, frostRim, clamp(rimSpark * 0.52 + smoothstep(0.76, 0.98, albedoBase) * 0.35, 0.0, 0.65));

  float term = smoothstep(-0.04, 0.18, cosSun);
  float ndl = mix(max(0.0, cosSun), max(0.0, dot(bumpN, L)), 0.84) * term * shadowFactor;

  vec3 pulsarLight = srgbToLin(vec3(0.76, 0.92, 1.08));
  vec3 ambientCol = srgbToLin(vec3(0.016, 0.022, 0.048));
  vec3 col = rock * (ambientCol + pulsarLight * 1.48 * spow(ndl, 0.82));

  // 碳晶棱面高光反光
  float crystalGlint = n3(N * 78.0);
  float spec = spow(clamp(dot(bumpN, normalize(L + V)), 0.0, 1.0), 30.0) * shadowFactor * term;
  col += srgbToLin(vec3(0.62, 0.88, 1.0)) * spec * (0.18 + 0.34 * crystalGlint);

  // C II 133nm 远紫外电离碳晶辉光与极区脉冲光幕
  float pulse = 0.80 + 0.20 * sin(uWeatherTime * 1.55 + N.x * 5.0 + N.z * 3.0);
  float polarAuroral = smoothstep(0.48, 0.90, abs(N.y) + 0.16 * (gC - 0.5));
  vec3 ionViolet = srgbToLin(vec3(0.667, 0.569, 0.992));
  vec3 ionCyan = srgbToLin(vec3(0.459, 0.902, 1.0));
  col += mix(ionViolet, ionCyan, gC) * (0.20 * polarAuroral * pulse + 0.08 * fissure * pulse);
  col += srgbToLin(vec3(0.48, 0.20, 0.72)) * fissure * 0.24;

  // 带电离层微弱边界散射
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = spow(1.0 - ndv, 3.6);
  col += mix(ionViolet, ionCyan, 0.55) * fresnel * (0.14 + 0.65 * smoothstep(-0.24, 0.45, cosSun));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function isVelaBOrbit(target, state) {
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

export function createVelaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaBOrbitGlobe: invalid radius ${radius}`);
  }

  const fallbackTex = createFallbackAtlas(THREE);
  const atlasTex = cachedAtlas || fallbackTex;
  const noiseTex = getAlignedNoiseTexture(THREE);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uAtlas: { value: atlasTex },
      uNoiseTex: { value: noiseTex },
      uHasAtlas: { value: cachedAtlas ? 1.0 : 0.0 },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!cachedAtlas) {
    pendingMaterials.add(material);
    scheduleVelaBAtlasBake(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vela-b-native-globe';
  mesh.userData = {
    velaBNativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  return mesh;
}
