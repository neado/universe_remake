/**
 * Proxima d（proxima-d · 比邻星 d 灼热内轨岩星）原生 07+09 刀锋精雕球体（第三波总攻 · 刀锋新标准）。
 *
 * 原生底座与刀锋重雕：
 *   - 契合星表（0.029 AU 近星灼热亚地球 `0xd46b45`、5.12 天公转、`87°C` 均值与日下炽热熔蚀盆地）与
 *     `proxima-d/index.js`（`#d8a777` / `#713f43` / `#ffb47f` 铁硅暖色盘）；
 *   - 两级 LOD：第 0 帧零阻塞 1×1 回退（Node < 15ms）；浏览器端 128 行粗分片（首片 80ms，< 0.8s 秒出
 *     `1536×768`）：焦褐玄武熔岩平原 + 6 级红岩高原陡崖 + 热应力张裂沟槽 + 440 座高反差密集撞击坑；
 *   - 片元增强：3D 对象空间岩砂微法线差分 + 10 步高反差陡崖自阴影 + 日下点微弱暗红热隙辉光 +
 *     稀薄硅酸盐蒸气暖橘临边薄雾（压实暗部至 0.018 防发灰）。
 *
 * 对外契约（100% 保持）：
 *   - isProximaDOrbit(target, state)
 *   - createProximaDOrbitGlobe(THREE, radius)
 *   - mesh.name = 'proxima-d-native-globe'
 *   - mesh.userData = { proximaDNativeOrbit: true, nativeTrueFormGlobe: true }
 */

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'proxima-d';
const ROUTE_ID = 'atlas-orbit:proxima-d';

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
    freq *= 2.14;
    amp *= 0.52;
  }
  return sum;
}

// 440 座内轨近星高密度撞击坑
const CRATERS = (() => {
  const rng = createHash(0x50726f44); // 'ProD'
  const list = [];
  for (let i = 0; i < 440; i++) {
    const y = rng() * 1.92 - 0.96;
    const rxy = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = rng() * TAU;
    const tier = i < 20 ? 0 : (i < 130 ? 1 : 2);
    const rad = tier === 0
      ? 0.08 + rng() * 0.06
      : tier === 1
        ? 0.030 + rng() * 0.038
        : 0.013 + rng() * 0.018;
    const cutoffAng = rad * 1.62;
    const yMargin = Math.abs(y) * (1 - Math.cos(cutoffAng)) + rxy * Math.sin(cutoffAng) + 0.008;
    list.push({
      x: rxy * Math.cos(phi),
      y,
      z: rxy * Math.sin(phi),
      radSq: rad * rad,
      cosCutoff: Math.cos(cutoffAng),
      yMin: y - yMargin,
      yMax: y + yMargin,
      depth: tier === 0 ? 0.25 : tier === 1 ? 0.20 : 0.14,
      rimH: tier === 0 ? 0.15 : tier === 1 ? 0.12 : 0.085,
      ejecta: tier === 0 ? 0.5 : rng() * 0.4,
    });
  }
  return list;
})();

function getAlignedNoiseTexture(THREE) {
  if (cachedNoiseTex) return cachedNoiseTex;
  const rng = createHash(0x50726f44);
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
      rgba[((rowOff + x) << 2) + 1] = rgba[(sRowOff + ((x + 37) & 255)) << 2];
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

      const warpX = fbm3(nx * 2.8 + 4.3, ny * 2.8, nz * 2.8, 3) - 0.5;
      const warpY = fbm3(nx * 2.8, ny * 2.8 + 8.7, nz * 2.8, 3) - 0.5;
      const wx = nx + warpX * 0.42;
      const wy = ny + warpY * 0.42;
      const wz = nz + (fbm3(nx * 2.8, ny * 2.8, nz * 2.8 + 13.5, 3) - 0.5) * 0.42;

      const highland = fbm3(wx * 2.6 + 1.5, wy * 2.6 - 2.1, wz * 2.6, 3);
      const ridges = ridged3(wx * 4.6 + 7.1, wy * 4.6, wz * 4.6 - 3.3, 3);
      const crackRaw = Math.abs(noise3(wx * 4.2 + 2.2, wy * 4.2, wz * 4.2) * 2.0 - 1.0);
      const rift = 1.0 - smoothRamp(0.015, 0.115, crackRaw);

      const o = (j * MACRO_W + i) << 2;
      buf[o] = 0.25 + highland * 0.48 + ridges * 0.34;
      buf[o + 1] = rift;
      buf[o + 2] = warpX;
      buf[o + 3] = warpY;
    }
  }
  return buf;
}

function scheduleProximaDAtlasBake(THREE) {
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
    const bucketDiv = ATLAS_WIDTH / 16;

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

        const rawH = macro[idx00] * w00 + macro[idx10] * w10 + macro[idx01] * w01 + macro[idx11] * w11;
        const mainRift = macro[idx00 + 1] * w00 + macro[idx10 + 1] * w10 + macro[idx01 + 1] * w01 + macro[idx11 + 1] * w11;
        const warpX = macro[idx00 + 2] * w00 + macro[idx10 + 2] * w10 + macro[idx01 + 2] * w01 + macro[idx11 + 2] * w11;
        const warpY = macro[idx00 + 3] * w00 + macro[idx10 + 3] * w10 + macro[idx01 + 3] * w01 + macro[idx11 + 3] * w11;

        const br = Math.abs(noise3((nx + warpX * 0.28) * 10.0, (ny + warpY * 0.28) * 10.0, (nz - warpX * 0.22) * 10.0) * 2.0 - 1.0);
        const branchRift = br < 0.085 ? (1.0 - smoothRamp(0.012, 0.085, br)) : 0.0;
        const rifts = clamp01(Math.max(mainRift, branchRift * 0.68));

        const tS = rawH * 6.0;
        const terraced = (Math.floor(tS) + smoothRamp(0.18, 0.82, tS - Math.floor(tS))) / 6.0;
        let z = clamp01(terraced - rifts * 0.36);

        let craterRim = 0;
        let craterBowl = 0;
        for (let c = 0; c < cLen; c++) {
          const cr = rowCraters[c];
          const dot = nx * cr.x + ny * cr.y + nz * cr.z;
          if (dot <= cr.cosCutoff) continue;
          const uSq = (2.0 * (1.0 - (dot > 1 ? 1 : dot))) / cr.radSq;
          if (uSq >= 2.62) continue;
          const u = Math.sqrt(uSq);
          const dRim = (u - 1.0) / 0.17;
          const rim = Math.exp(-(dRim * dRim)) * cr.rimH;
          const bowl = (1.0 - smoothRamp(0.55, 0.96, u)) * cr.depth;
          z = clamp01(z + rim - bowl);
          const rVal = rim * 5.0 + (u > 1.0 && u < 1.5 ? cr.ejecta * (1.5 - u) * 0.4 : 0);
          if (rVal > craterRim) craterRim = rVal;
          const bMask = 1.0 - smoothRamp(0.45, 0.92, u);
          if (bMask > craterBowl) craterBowl = bMask;
        }

        const tone = clamp01(0.28 + terraced * 0.56 + craterRim * 0.20 - craterBowl * 0.20 - rifts * 0.22);
        const o = (j * ATLAS_WIDTH + i) << 2;
        data[o] = (z * 255 + 0.5) | 0;
        data[o + 1] = (tone * 255 + 0.5) | 0;
        data[o + 2] = (rifts * 255 + 0.5) | 0;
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
  const px = new Uint8Array([122, 108, 48, 22]);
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
  return n3(p) * 0.56 + n3(p * 2.15 + 5.1) * 0.29 + n3(p * 4.4 - 7.8) * 0.15;
}

vec4 fetchSurface(vec3 dir) {
  if (uHasAtlas > 0.5) {
    return texture2D(uAtlas, dirToEquirect(dir));
  }
  float plates = n3(dir * 4.8) * 0.60 + n3(dir * 12.0) * 0.30;
  float r = clamp(1.0 - abs(n3(dir * 6.5) - 0.5) * 8.0, 0.0, 1.0);
  return vec4(clamp(plates - r * 0.25, 0.05, 0.95), plates, r * 0.8, 0.15);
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

  float gC = fbmRock(N * 36.0);
  float gE = fbmRock((N + T * 0.004) * 36.0);
  float gN = fbmRock((N + B * 0.004) * 36.0);
  float dE = clamp((hE - hW) * 25.0 + (gE - gC) * 3.5, -1.15, 1.15);
  float dN = clamp((hN - hS) * 25.0 + (gN - gC) * 3.5, -1.15, 1.15);
  vec3 bumpN = normalize(N - T * dE - B * dN);

  // 10 步峭壁与陨坑自阴影射线步进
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

  float tone = clamp(dataC.g + (gC - 0.5) * 0.20 + (n3(N * 84.0) - 0.5) * 0.11, 0.02, 1.0);
  float rifts = dataC.b;
  float rimSpark = dataC.a;

  // Proxima d 焦褐玄武盆地 -> 赭红岩原 (#d46b45) -> 浅暖砂岩高地 (#d8a777)
  vec3 basaltLow = srgbToLin(vec3(0.110, 0.062, 0.060));
  vec3 rustPlain = srgbToLin(vec3(0.680, 0.300, 0.185));
  vec3 dustHigh = srgbToLin(vec3(0.880, 0.640, 0.460));

  vec3 rock = mix(basaltLow, rustPlain, smoothstep(0.12, 0.56, tone));
  rock = mix(rock, dustHigh, clamp(smoothstep(0.54, 0.92, tone) + rimSpark * 0.35, 0.0, 1.0));

  float term = smoothstep(-0.04, 0.18, cosSun);
  float ndl = mix(max(0.0, cosSun), max(0.0, dot(bumpN, L)), 0.86) * term * shadowFactor;

  vec3 mStarLight = srgbToLin(vec3(1.16, 0.84, 0.70));
  vec3 nightRock = srgbToLin(vec3(0.022, 0.014, 0.018));

  vec3 col = rock * (nightRock + mStarLight * 1.54 * spow(ndl, 0.82));

  // 干旱金属砾石微镜面泛光
  float spec = spow(clamp(dot(bumpN, normalize(L + V)), 0.0, 1.0), 24.0) * shadowFactor * term;
  col += mStarLight * spec * 0.18;

  // 日下与深裂谷地槽余热微弱暗红辉光
  float subSolarHot = smoothstep(-0.1, 0.75, cosSun);
  col += srgbToLin(vec3(0.58, 0.14, 0.04)) * rifts * (0.14 + 0.34 * subSolarHot);

  // 稀薄硅酸盐蒸气暖橘临边薄雾
  float viewN = clamp(dot(N, V), 0.0, 1.0);
  float limb = spow(1.0 - viewN, 3.8);
  col += srgbToLin(vec3(0.84, 0.46, 0.28)) * limb * (0.10 + 0.72 * smoothstep(-0.22, 0.45, cosSun));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function isProximaDOrbit(target, state) {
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

export function createProximaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createProximaDOrbitGlobe: invalid radius ${radius}`);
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
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!cachedAtlas) {
    pendingMaterials.add(material);
    scheduleProximaDAtlasBake(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'proxima-d-native-globe';
  mesh.userData = {
    proximaDNativeOrbit: true,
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
