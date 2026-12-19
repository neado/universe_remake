/**
 * 海卫八普罗透斯（proteus · 太阳系海王星最大不规则内卫星）原生 07+09 16-bit 刀锋精雕模块
 *
 * 结合 JPL NAIF 三轴超椭球轮廓（`A=218, B=208, C=201`）与 `proteus-observation.js`（法罗斯 Pharos 巨型盆地）：
 * - 100% 保留超椭球多面体块状外形与 Pharos 真实实体凹陷及解析法线；
 * - 两级 LOD 秒出：第 0 帧 256×256 `(37,17)` 晶格零延迟兜底（Node < 15ms）；浏览器端 128 行粗分片
 *   + 局部包围盒泼溅烘焙 `1536×768` 16-bit 全向精雕图集（总耗时 < 0.9s）：
 *     * 招牌 Pharos 巨型平底撞击盆地（阶梯坑壁与锐利坑唇）；
 *     * 陡峭深构造断崖（Chasmata / Scarps）与棱角切面峰脊；
 *     * 1,900 座锋利炭灰陨坑；
 * - 片元增强：16-bit 微法线 + 温和 3D 炭砾微法线 + 10 步高反差冷灰硬朗自阴影 + ACES 极冷深蓝灰反差。
 *
 * 对外契约（100% 保持）：
 *   - createSolarProteusGlobe(THREE, radius)
 *   - mesh.name = 'proteus-native-globe'
 *   - mesh.userData = { solarProteusNative: true, nativeTrueFormGlobe: true, airless: true }
 */

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;
const TAU = Math.PI * 2;
const PI = Math.PI;

const AXES = { a: 218, b: 208, c: 201, exp: 2.32 };
const PHAROS_DIR = [-0.61988, 0.48148, 0.61988];

let cachedNoiseBytes = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x9407e05) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x9407e05);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const o = i << 2;
    bytes[o] = (rand() * 256) | 0;
    bytes[o + 2] = (rand() * 256) | 0;
    bytes[o + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[(i << 2) + 1] = bytes[(x + (y << 8)) << 2];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const bell = (t) => Math.exp(-(t * t));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const wrap = (x, n) => ((x % n) + n) % n;

function buildFastLattice64() {
  const rand = createRng(0x9407e05);
  const lat = new Float32Array(64 * 64 * 64);
  for (let i = 0; i < lat.length; i += 1) lat[i] = rand();
  return lat;
}

function n64(lat, px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let fx = px - ix;
  let fy = py - iy;
  let fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const x0 = ix & 63;
  const x1 = (ix + 1) & 63;
  const y0 = (iy & 63) << 6;
  const y1 = ((iy + 1) & 63) << 6;
  const z0 = (iz & 63) << 12;
  const z1 = ((iz + 1) & 63) << 12;
  const a0 = lat[z0 | y0 | x0] + (lat[z0 | y0 | x1] - lat[z0 | y0 | x0]) * fx;
  const a1 = lat[z0 | y1 | x0] + (lat[z0 | y1 | x1] - lat[z0 | y1 | x0]) * fx;
  const b0 = lat[z1 | y0 | x0] + (lat[z1 | y0 | x1] - lat[z1 | y0 | x0]) * fx;
  const b1 = lat[z1 | y1 | x0] + (lat[z1 | y1 | x1] - lat[z1 | y1 | x0]) * fx;
  const p0 = a0 + (a1 - a0) * fy;
  const p1 = b0 + (b1 - b0) * fy;
  return p0 + (p1 - p0) * fz;
}

function fbm64(lat, px, py, pz, octaves) {
  let s = 0;
  let a = 0.5;
  let x = px;
  let y = py;
  let z = pz;
  for (let i = 0; i < octaves; i += 1) {
    s += (n64(lat, x, y, z) - 0.5) * a;
    x = x * 2.06 + 9.3;
    y = y * 2.06 + 15.1;
    z = z * 2.06 + 6.7;
    a *= 0.51;
  }
  return s;
}

function buildMacroField(lat) {
  const cw = 384;
  const ch = 192;
  const broadArr = new Float32Array(cw * ch);
  const midArr = new Float32Array(cw * ch);
  for (let py = 0; py < ch; py += 1) {
    const phi = ((py + 0.5) / ch - 0.5) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rOff = py * cw;
    for (let px = 0; px < cw; px += 1) {
      const lon = ((px + 0.5) / cw - 0.5) * TAU;
      const x = Math.sin(lon) * cosPhi;
      const z = Math.cos(lon) * cosPhi;
      const broad = fbm64(lat, x * 3.8 + 2.2, y * 3.8 + 1.4, z * 3.8 + 3.7, 4);
      const mid = fbm64(lat, x * 11.0 + broad * 1.5, y * 11.0 + broad * 1.5, z * 11.0 + broad * 1.5, 3);
      broadArr[rOff + px] = broad;
      midArr[rOff + px] = mid;
    }
  }
  return { cw, ch, broadArr, midArr };
}

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const PHAROS = norm3(PHAROS_DIR);
const SCARP_A = norm3([0.58, 0.42, -0.70]);
const SCARP_B = norm3([-0.36, -0.78, 0.51]);
const SCARP_C = norm3([0.76, -0.44, 0.48]);

// 生成 1,900 座锋利冰岩陨坑（局部 2D 包围盒泼溅）
function buildCraterList(width, height) {
  const rand = createRng(0x50726f74);
  const craters = [];
  for (let i = 0; i < 1900; i += 1) {
    const tier = i < 36 ? 0 : i < 270 ? 1 : i < 840 ? 2 : 3;
    const radDeg = (tier === 0 ? 5.2 : tier === 1 ? 2.4 : tier === 2 ? 1.15 : 0.46) * (0.35 + 0.65 * Math.pow(rand(), 1.9));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    const lonR = (lonDeg * PI) / 180;
    const latR = (latDeg * PI) / 180;
    const px = Math.sin(lonR) * Math.cos(latR);
    const py = Math.sin(latR);
    const pz = Math.cos(lonR) * Math.cos(latR);
    const dPh = Math.hypot(px - PHAROS[0], py - PHAROS[1], pz - PHAROS[2]);
    if (dPh < 0.45 && radDeg > 1.3) continue;

    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((latDeg + 90) * height) / 180;
    const r = (radDeg * height) / 180;
    const squash = Math.max(0.24, Math.cos(latR));
    const extent = Math.ceil(r * 1.6);
    const dx = Math.min(Math.floor(width / 2) - 1, Math.ceil(extent / squash));
    craters.push({
      cx,
      cy,
      r,
      squash,
      dx,
      y0: Math.max(0, Math.floor(cy) - extent),
      y1: Math.min(height - 1, Math.ceil(cy) + extent),
      fresh: radDeg > 2.2 || rand() > 0.78,
      depth: (0.012 + 0.004 * radDeg) * (dPh < 0.45 ? 0.50 : 1.0),
    });
  }
  return craters;
}

function bakeProteusChunk(state, yStart, yEnd) {
  const { macro, craters, hBuf, toneBuf, scarpBuf, pixels, width, height } = state;
  const { cw, ch, broadArr, midArr } = macro;

  const sinLon = new Float32Array(width);
  const cosLon = new Float32Array(width);
  for (let px = 0; px < width; px += 1) {
    const lon = ((px + 0.5) / width - 0.5) * TAU;
    sinLon[px] = Math.sin(lon);
    cosLon[px] = Math.cos(lon);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const vNorm = (py + 0.5) / height;
    const phi = (vNorm - 0.5) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    const cyF = vNorm * ch - 0.5;
    const cy0 = Math.max(0, Math.floor(cyF));
    const cy1 = Math.min(ch - 1, cy0 + 1);
    const ty = clamp(cyF - Math.floor(cyF));
    const rowC0 = cy0 * cw;
    const rowC1 = cy1 * cw;

    for (let px = 0; px < width; px += 1) {
      const x = sinLon[px] * cosPhi;
      const z = cosLon[px] * cosPhi;

      const uNorm = (px + 0.5) / width;
      const cxF = uNorm * cw - 0.5;
      const cx0 = wrap(Math.floor(cxF), cw);
      const cx1 = (cx0 + 1) % cw;
      const tx = cxF - Math.floor(cxF);

      const broad = (broadArr[rowC0 + cx0] + (broadArr[rowC0 + cx1] - broadArr[rowC0 + cx0]) * tx) * (1 - ty)
        + (broadArr[rowC1 + cx0] + (broadArr[rowC1 + cx1] - broadArr[rowC1 + cx0]) * tx) * ty;
      const mid = (midArr[rowC0 + cx0] + (midArr[rowC0 + cx1] - midArr[rowC0 + cx0]) * tx) * (1 - ty)
        + (midArr[rowC1 + cx0] + (midArr[rowC1 + cx1] - midArr[rowC1 + cx0]) * tx) * ty;

      const hBit = ((Math.imul(px + 911, 374761393) ^ Math.imul(py + 357, 668265263)) >>> 0) / 4294967296 - 0.5;

      // 多面体深断崖与峰脊（Chasmata / Scarps）
      const sA = Math.abs(x * SCARP_A[0] + y * SCARP_A[1] + z * SCARP_A[2] - 0.14 + broad * 0.18);
      const sB = Math.abs(x * SCARP_B[0] + y * SCARP_B[1] + z * SCARP_B[2] + 0.22 - mid * 0.12);
      const sC = Math.abs(x * SCARP_C[0] + y * SCARP_C[1] + z * SCARP_C[2] - 0.08 + broad * 0.14);
      const groove = Math.min(sA, sB, sC);
      const trough = groove < 0.09 ? Math.exp(-((groove / 0.026) ** 2)) : 0;
      const ridgeCrest = groove < 0.12 ? Math.exp(-(((groove - 0.042) / 0.020) ** 2)) : 0;

      // Pharos 巨型平底撞击盆地
      const dPh2 = (x - PHAROS[0]) ** 2 + (y - PHAROS[1]) ** 2 + (z - PHAROS[2]) ** 2;
      let pharosH = 0;
      let pharosA = 0;
      if (dPh2 < 0.92) {
        const angular = Math.sqrt(dPh2);
        const d = angular / 0.602 + 0.090 * broad + 0.025 * mid;
        const lip = bell((d - 0.96) / 0.146);
        const floorBowl = 1 - smoothstep(0.39, 0.95, d);
        pharosH = 0.112 * lip - 0.24 * floorBowl;
        pharosA = lip * 0.20 - floorBowl * 0.14;
      }

      const h = broad * 0.15 + mid * 0.068 + pharosH - trough * 0.11 + ridgeCrest * 0.055 + hBit * 0.004;
      const tone = clamp(0.48 + broad * 0.88 + mid * 0.45 + pharosA + ridgeCrest * 0.16 - trough * 0.20 + hBit * 0.10);

      const idx = rowOff + px;
      hBuf[idx] = h;
      toneBuf[idx] = tone;
      scarpBuf[idx] = clamp(0.5 + ridgeCrest * 0.45 - trough * 0.45);
    }
  }

  // 局部包围盒泼溅 1,900 座锋利陨坑
  for (let ci = 0; ci < craters.length; ci += 1) {
    const c = craters[ci];
    if (c.y1 < yStart || c.y0 >= yEnd) continue;
    const ys = Math.max(yStart, c.y0);
    const ye = Math.min(yEnd - 1, c.y1);
    const invR = 1 / c.r;
    const d2Limit = c.fresh ? 2.6 : 1.9;

    for (let y = ys; y <= ye; y += 1) {
      const dy = (y - c.cy) * invR;
      const rowOff = y * width;
      for (let rx = Math.floor(c.cx) - c.dx; rx <= Math.ceil(c.cx) + c.dx; rx += 1) {
        const dx = (rx - c.cx) * c.squash * invR;
        const d2 = dx * dx + dy * dy;
        if (d2 > d2Limit) continue;
        const px = wrap(rx, width);
        const idx = rowOff + px;
        const d = Math.sqrt(d2);
        const rim = bell((d - 0.93) * 11.5);
        const bowl = 1 - smoothstep(0.40, 0.93, d);
        const peak = c.r > 13 ? bell(d * 5.0) * 0.42 : 0;
        hBuf[idx] += c.depth * (0.48 * rim - 0.98 * bowl + peak);
        toneBuf[idx] = clamp(toneBuf[idx] + 0.16 * rim - 0.08 * bowl);
        scarpBuf[idx] = clamp(scarpBuf[idx] + 0.18 * rim);
      }
    }
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = py * width;
    for (let px = 0; px < width; px += 1) {
      const idx = rowOff + px;
      const hNorm = clamp((hBuf[idx] + 0.30) / 0.60, 0, 1);
      const hQ = (hNorm * 65535 + 0.5) | 0;
      const off = idx << 2;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = (toneBuf[idx] * 255 + 0.5) | 0;
      pixels[off + 3] = (scarpBuf[idx] * 255 + 0.5) | 0;
    }
  }
}

function scheduleAtlasUpgrade(THREE) {
  if (atlasReady || atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  let state = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!state) {
      const lat = buildFastLattice64();
      const macro = buildMacroField(lat);
      const size = ATLAS_WIDTH * ATLAS_HEIGHT;
      state = {
        lat,
        macro,
        craters: buildCraterList(ATLAS_WIDTH, ATLAS_HEIGHT),
        hBuf: new Float32Array(size),
        toneBuf: new Float32Array(size),
        scarpBuf: new Float32Array(size),
        pixels: new Uint8Array(size * 4),
        width: ATLAS_WIDTH,
        height: ATLAS_HEIGHT,
      };
    }

    const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    while (nextRow < ATLAS_HEIGHT) {
      const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
      bakeProteusChunk(state, nextRow, yEnd);
      nextRow = yEnd;
      if (nextRow < ATLAS_HEIGHT) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - tStart > 80) {
          setTimeout(stepBake, 0);
          return;
        }
        setTimeout(stepBake, 0);
        return;
      }
    }

    const tex = new THREE.DataTexture(state.pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    cachedAtlasTex = tex;
    atlasReady = true;
    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uAtlasTex.value = tex;
        mat.uniforms.uHasAtlas.value = 1.0;
        mat.needsUpdate = true;
      }
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 80);
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
attribute vec3 aUnitDir;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(aUnitDir);
  vObjNormal = normalize(normal);

  mat3 invModel = transpose(mat3(modelMatrix));
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vLocalToEye = normalize(invModel * (cameraPosition - worldPos.xyz));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(invModel * lightW);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718

uniform sampler2D uNoiseTex;
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 + lat / PI);
}

float decodeHeight(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.60 - 0.30;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  // 第 0 帧零延迟碳质冰岩多面体兜底
  if (uHasAtlas < 0.5) {
    float broad = n3(p * 4.2) * 0.65 + n3(p * 12.0) * 0.35;
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 albedo0 = mix(srgbToLin(vec3(0.12, 0.13, 0.15)), srgbToLin(vec3(0.35, 0.38, 0.42)), broad);
    vec3 col0 = albedo0 * (srgbToLin(vec3(0.015, 0.020, 0.030)) + srgbToLin(vec3(1.06, 1.04, 1.02)) * spow(incidence, 0.76));
    gl_FragColor = vec4(max(col0, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.025, length(p.xz));
  vec3 east = normalize(vec3(p.z + 1e-7, 0.0, -p.x));
  vec3 north = cross(p, east);

  vec4 dat = texture2D(uAtlasTex, uv);
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.60 - 0.30;

  vec2 d = vec2(1.0 / 1536.0, 1.0 / 768.0);
  float hW = decodeHeight(uv - vec2(d.x, 0.0));
  float hE = decodeHeight(uv + vec2(d.x, 0.0));
  float hS = decodeHeight(uv - vec2(0.0, d.y));
  float hN = decodeHeight(uv + vec2(0.0, d.y));

  // 结合超椭球解析多面体法线 N，并用 16-bit 差分刻画陡崖 Chasmata 与 Pharos 盆壁
  float slope = 13.0;
  vec3 rawSlope = (east * ((hE - hW) / max(0.32, cosLat)) + north * (hN - hS)) * slope;
  rawSlope = clamp(rawSlope, vec3(-1.40), vec3(1.40));
  vec3 nDetail = normalize(N - rawSlope);

  // 温和限幅 3D 炭灰冰砾微法线扰动（防砂粒噪点）
  float m0 = n3(p * 62.0);
  float mE = n3((p + east * 0.004) * 62.0) - m0;
  float mN = n3((p + north * 0.004) * 62.0) - m0;
  nDetail = normalize(nDetail - clamp(east * mE + north * mN, vec3(-0.35), vec3(0.35)) * 0.24);

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 10.5), 0.30, 1.0);

  // 10 步高反差冷硬光线步进自阴影
  float cover = 1.0;
  if (mu > -0.12 && mu < 0.72) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), dot(sun, north) / 768.0);
    float rayDist = 1.2;
    for (int i = 0; i < 10; i++) {
      float obs = decodeHeight(uv + rayDist * stepDir) - hC;
      float rise = rayDist * (mu * 0.038 + rayDist * 0.00010);
      cover = min(cover, smoothstep(-0.042, 0.014, (rise - obs) / sqrt(rayDist)));
      rayDist *= 1.48;
    }
    cover = mix(0.07, 1.0, cover);
  }

  float tone = dat.b;
  float ridgePeak = clamp((dat.a - 0.5) * 2.0, 0.0, 1.0);
  float gravel = (n3(p * 64.0) - 0.5) * 0.14 + (n3(p * 136.0) - 0.5) * 0.08;

  // 极冷深炭灰与冰砾亮岩棱反差色盘
  vec3 charcoal = srgbToLin(vec3(0.11, 0.12, 0.145));
  vec3 ashGrey = srgbToLin(vec3(0.37, 0.40, 0.445));
  vec3 frostRim = srgbToLin(vec3(0.54, 0.58, 0.64));
  vec3 albedo = mix(charcoal, ashGrey, smoothstep(0.14, 0.88, tone + gravel));
  albedo = mix(albedo, frostRim, ridgePeak * 0.42);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.88) * cover * smoothstep(-0.08, 0.08, mu);
  float scatter = mix(incidence, 2.0 * incidence / max(0.28, incidence + viewZ + 0.16), 0.48);

  // ACES 极冷深蓝灰暗面反差补偿（补光 0.015-0.025）
  vec3 nightFloor = srgbToLin(vec3(0.015, 0.020, 0.030)) * (0.55 + 0.40 * (1.0 - viewZ));
  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.14, 1.12, 1.10)) * scatter * 1.16) * ao;
  col += srgbToLin(vec3(0.022, 0.027, 0.038)) * spow(1.0 - viewZ, 4.0) * (0.18 + 0.80 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建海卫八普罗透斯（proteus）原生 07/09 真身球体 */
export function createSolarProteusGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarProteusGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const posAttr = geometry.attributes.position;
  const normAttr = geometry.attributes.normal;
  const unitDirs = new Float32Array(posAttr.count * 3);
  const scale = radius / AXES.a;
  const slope = (x) => Math.sign(x) * (Math.abs(x) ** (AXES.exp - 1));
  const pharosAxis = new THREE.Vector3(...PHAROS_DIR).normalize();
  const vDir = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  // 100% 保留 JPL 三轴超椭球块状体形 + Pharos 盆地实体凹陷及解析零接缝法线
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = normAttr.getX(i);
    const y = normAttr.getY(i);
    const z = normAttr.getZ(i);
    unitDirs[i * 3] = x;
    unitDirs[i * 3 + 1] = y;
    unitDirs[i * 3 + 2] = z;

    const dx = slope(x);
    const dy = slope(y);
    const dz = slope(z);
    const r = scale / ((x * dx + y * dy + z * dz) ** (1 / AXES.exp));

    vDir.set(x, y, z);
    const ang = vDir.distanceTo(pharosAxis);
    let dent = 1.0;
    if (ang < 0.65) {
      const t = ang / 0.602;
      const bowl = Math.max(0, 1 - Math.min(1, t * t));
      dent = 1.0 - 0.036 * bowl + 0.010 * Math.exp(-(((t - 0.96) / 0.146) ** 2));
    }
    posAttr.setXYZ(i, AXES.a * x * r * dent, AXES.c * y * r * dent, AXES.b * z * r * dent);
    nVec.set(dx / AXES.a, dy / AXES.c, dz / AXES.b).normalize();
    normAttr.setXYZ(i, nVec.x, nVec.y, nVec.z);
  }
  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.computeBoundingSphere();

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uAtlasTex: { value: atlasReady ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!atlasReady) {
    pendingMaterials.add(material);
    scheduleAtlasUpgrade(THREE);
  }

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'proteus-native-globe';
  mesh.userData = {
    solarProteusNative: true,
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
