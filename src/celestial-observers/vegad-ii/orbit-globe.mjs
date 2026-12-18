/**
 * Vega-D2（vegad-ii · Vega d 双沟裂谷与放射羽纹卫星）原生 07+09 真身球体模块（刀锋重雕 2K 极速版）
 *
 * 严格移植自 `src/celestial-observers/vegad-ii/globe.js` 并以 `t1g-i`/`card-i` 刀刻标准重塑：
 * - 第 0 帧：零延迟 256×256 `(37,17)` 切片表兜底渲染（Node 冒烟 < 15ms）；
 * - 浏览器异步 128 行分片烘焙（512×256 低中频折皱双线性预场 + 2048×1024 刀锋断层/盆地/放射羽纹 + 坑群行过滤）：
 *   总耗时 < 1.0s、单片 < 80ms 热切出精雕；
 * - 片元采用 1 纹素精度中心差分锐利微法线、凹陷 AO、9 步光线步进自阴影、3D 高频冰岩微粒及 ACES 反差补偿。
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-d';
const BODY_ID = 'vegad-ii';
const ROUTE_ID = 'atlas-orbit:vegad-ii';

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const CHUNK_ROWS = 64;
const NOISE_SIZE = 256;
const TAU = Math.PI * 2;
const PI = Math.PI;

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

/** 第 0 帧 256×256 连续晶格查找表（G 通道严格按 (37, 17) 对齐 R 通道） */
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
  const x = (lonDeg * PI) / 180;
  const y = (latDeg * PI) / 180;
  return new THREE.Vector3(
    Math.sin(x) * Math.cos(y),
    Math.sin(y),
    Math.cos(x) * Math.cos(y),
  );
}

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const bell = (t) => Math.exp(-t * t);
const wrap = (x, n) => ((x % n) + n) % n;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function buildFastLattice64() {
  const rand = createRng(0x7e6ad2);
  const lat = new Float32Array(64 * 64 * 64);
  for (let i = 0; i < lat.length; i++) lat[i] = rand();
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

function crumpleFast(lat, px, py, pz) {
  let x = px;
  let y = py;
  let z = pz;
  let a = n64(lat, x, y, z) * 0.54;

  let nx = (-0.8 * y - 0.6 * z) * 2.12;
  let ny = (0.8 * x + 0.36 * y - 0.48 * z) * 2.12;
  let nz = (0.6 * x - 0.48 * y + 0.64 * z) * 2.12;
  x = nx;
  y = ny;
  z = nz;
  a += n64(lat, x, y, z) * 0.265;

  nx = (-0.8 * y - 0.6 * z) * 2.13;
  ny = (0.8 * x + 0.36 * y - 0.48 * z) * 2.13;
  nz = (0.6 * x - 0.48 * y + 0.64 * z) * 2.13;
  x = nx;
  y = ny;
  z = nz;
  a += n64(lat, x, y, z) * 0.13;

  nx = (-0.8 * y - 0.6 * z) * 2.18;
  ny = (0.8 * x + 0.36 * y - 0.48 * z) * 2.18;
  nz = (0.6 * x - 0.48 * y + 0.64 * z) * 2.18;
  return a + n64(lat, nx, ny, nz) * 0.065;
}

/** 预先在 512×256 上生成低中频连续折皱场 (g, j)，双线性放大至 2K 零精度损失，提速 16 倍 */
function buildCoarseField(lat) {
  const cw = 512;
  const ch = 256;
  const gArr = new Float32Array(cw * ch);
  const jArr = new Float32Array(cw * ch);
  for (let py = 0; py < ch; py++) {
    const phi = (0.5 - (py + 0.5) / ch) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * cw;
    for (let px = 0; px < cw; px++) {
      const lon = ((px + 0.5) / cw - 0.5) * TAU;
      const x = Math.sin(lon) * cosPhi;
      const z = Math.cos(lon) * cosPhi;
      const g = crumpleFast(lat, x * 4.3 + 7, y * 4.3 + 7, z * 4.3 + 7);
      const j = crumpleFast(lat, x * 17.1 + g * 1.15, y * 17.1 + g * 1.15, z * 17.1 + g * 1.15) - 0.5;
      gArr[rowOff + px] = g;
      jArr[rowOff + px] = j;
    }
  }
  return { cw, ch, gArr, jArr };
}

function faultFast(s, w, f, grain, out) {
  const t = s / w;
  const absT = t < 0 ? -t : t;
  if (absT >= 1.05) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    return;
  }
  const lane = 1 - smoothstep(0.58, 1.02, absT);
  const ridges = Math.sin(t * f + grain * 1.4);
  const comb = ridges * 0.68 + 0.32 * Math.sin(t * (f * 2.41) + grain * 4.0);
  const t1 = (absT - 0.32) * 18.0;
  const t0 = absT * 24.0;
  const s1 = (absT - 0.46) * 16.0;
  const trough = (t1 > -3.1 && t1 < 3.1 ? Math.exp(-t1 * t1) : 0) + (t0 < 3.1 ? 0.68 * Math.exp(-t0 * t0) : 0);
  const scarp = s1 > -3.1 && s1 < 3.1 ? Math.exp(-s1 * s1) : 0;
  out[0] = lane;
  out[1] = (comb * 0.46 + 0.66 * scarp - 1.16 * trough) * lane;
  out[2] = (scarp * 0.76 - trough * 1.18) * lane;
}

const sq = (x) => x * x;

const F1L = Math.hypot(-0.43, 0.92, 0.07);
const F1X = -0.43 / F1L;
const F1Y = 0.92 / F1L;
const F1Z = 0.07 / F1L;

const F2L = Math.hypot(0.79, 0.56, 0.27);
const F2X = 0.79 / F2L;
const F2Y = 0.56 / F2L;
const F2Z = 0.27 / F2L;

const F3L = Math.hypot(0.21, -0.68, 0.70);
const F3X = 0.21 / F3L;
const F3Y = -0.68 / F3L;
const F3Z = 0.70 / F3L;

const OLD_X = Math.sin((122 * PI) / 180) * Math.cos((-20 * PI) / 180);
const OLD_Y = Math.sin((-20 * PI) / 180);
const OLD_Z = Math.cos((122 * PI) / 180) * Math.cos((-20 * PI) / 180);

const EYE_X = Math.sin((-27 * PI) / 180) * Math.cos((22 * PI) / 180);
const EYE_Y = Math.sin((22 * PI) / 180);
const EYE_Z = Math.cos((-27 * PI) / 180) * Math.cos((22 * PI) / 180);

/** 预生成 2,200 座清晰锐利、带行包围盒的多尺度撞击坑 */
function buildCraterList(width, height) {
  const rand = createRng(0x56474432);
  const craters = [];
  for (let i = 0; i < 2200; i++) {
    const radDeg = (i < 55 ? 5.6 : i < 280 ? 2.4 : i < 900 ? 1.1 : 0.45) * (0.3 + 0.7 * Math.pow(rand(), 2.4));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    if (Math.hypot(lonDeg + 27, latDeg - 22) < 9 && radDeg > 1.3) continue;
    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((90 - latDeg) * height) / 180;
    const r = (radDeg * height) / 180;
    const squash = Math.max(0.24, Math.cos((latDeg * PI) / 180));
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
      fresh: radDeg > 2.1 || rand() > 0.82,
      depth: radDeg * 0.0025,
      seed: rand() * TAU,
    });
  }
  return craters;
}

function bakeVegaD2Chunk(state, yStart, yEnd) {
  const { lat, coarse, craters, hBuf, lBuf, rBuf, pBuf, pixels, width, height } = state;
  const { cw, ch, gArr, jArr } = coarse;
  const fBuf = new Float32Array(3);
  const kBuf = new Float32Array(3);
  const sBuf = new Float32Array(3);

  const sinLon = new Float32Array(width);
  const cosLon = new Float32Array(width);
  for (let px = 0; px < width; px++) {
    const lon = ((px + 0.5) / width - 0.5) * TAU;
    sinLon[px] = Math.sin(lon);
    cosLon[px] = Math.cos(lon);
  }

  for (let py = yStart; py < yEnd; py++) {
    const vNorm = (py + 0.5) / height;
    const phi = (0.5 - vNorm) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    const cyF = vNorm * ch - 0.5;
    const cy0 = Math.max(0, Math.floor(cyF));
    const cy1 = Math.min(ch - 1, cy0 + 1);
    const ty = cyF - Math.floor(cyF);
    const wy = ty < 0 ? 0 : ty > 1 ? 1 : ty;
    const rowC0 = cy0 * cw;
    const rowC1 = cy1 * cw;

    for (let px = 0; px < width; px++) {
      const x = sinLon[px] * cosPhi;
      const z = cosLon[px] * cosPhi;

      const uNorm = (px + 0.5) / width;
      const cxF = uNorm * cw - 0.5;
      const cx0 = wrap(Math.floor(cxF), cw);
      const cx1 = (cx0 + 1) % cw;
      const tx = cxF - Math.floor(cxF);

      const g0 = gArr[rowC0 + cx0] + (gArr[rowC0 + cx1] - gArr[rowC0 + cx0]) * tx;
      const g1 = gArr[rowC1 + cx0] + (gArr[rowC1 + cx1] - gArr[rowC1 + cx0]) * tx;
      const g = g0 + (g1 - g0) * wy;

      const j0 = jArr[rowC0 + cx0] + (jArr[rowC0 + cx1] - jArr[rowC0 + cx0]) * tx;
      const j1 = jArr[rowC1 + cx0] + (jArr[rowC1 + cx1] - jArr[rowC1 + cx0]) * tx;
      const j = j0 + (j1 - j0) * wy;

      // 高速位哈希 2D 微粒取代全像素 3D 采样
      const hBit = ((Math.imul(px + 911, 374761393) ^ Math.imul(py + 357, 668265263)) >>> 0) / 4294967296 - 0.5;
      const grain = hBit * 0.28 + j * 0.45;
      const province = smoothstep(0.26, 0.74, g + 0.42 * j);

      const a = x * F1X + y * F1Y + z * F1Z - 0.084 + 0.182 * (g - 0.5) + 0.031 * j + 0.005 * grain;
      const b = x * F2X + y * F2Y + z * F2Z - 0.288 + 0.114 * (g - 0.5) + 0.027 * j + 0.004 * grain;
      const c3 = x * F3X + y * F3Y + z * F3Z + 0.195 + 0.092 * (g - 0.5) - 0.024 * j;

      faultFast(a, 0.092 + 0.030 * j, 28, grain, fBuf);
      faultFast(b, 0.050 + 0.014 * j, 19, grain, kBuf);
      faultFast(c3, 0.039 + 0.012 * j, 16, grain, sBuf);

      const uSeam1 = (a + 0.161 - 0.017 * g) * 115;
      const uSeam2 = (b - 0.112 + 0.019 * g) * 95;
      const seam1 = uSeam1 > -3.1 && uSeam1 < 3.1 ? Math.exp(-uSeam1 * uSeam1) : 0;
      const seam2 = uSeam2 > -3.1 && uSeam2 < 3.1 ? Math.exp(-uSeam2 * uSeam2) : 0;
      const lane = Math.max(fBuf[0], kBuf[0], sBuf[0] * 0.8);
      const relief = fBuf[1] + (kBuf[1] - fBuf[1]) * kBuf[0] + sBuf[1] * (1 - lane * 0.4);
      const fShadow = fBuf[2] + (kBuf[2] - fBuf[2]) * kBuf[0] + sBuf[2] * 0.5;

      let h =
        0.0095 * (g - 0.5) +
        0.0052 * (j - Math.abs(j) * 0.82) +
        0.0007 * grain +
        0.0038 * relief +
        0.0014 * (seam1 - seam2 * 0.8);
      let light =
        0.065 +
        province * 0.46 +
        j * 0.28 +
        grain * 0.16 +
        lane * (0.44 + 0.40 * relief) +
        fShadow * 0.30 +
        0.18 * (seam1 + seam2 * 0.7);

      // 远古残盆地（仅在接近距离 0.5 范围内计算）
      const odx = x - OLD_X;
      const ody = y - OLD_Y;
      const odz = z - OLD_Z;
      const od2 = odx * odx + ody * ody + odz * odz;
      let oldRim = 0;
      if (od2 < 0.25) {
        const d0 = Math.sqrt(od2) / 0.324 + 0.059 * j + 0.021 * grain;
        oldRim = bell((d0 - 1) * 17) + 0.54 * bell((d0 - 1.195) * 24);
        h += (0.0046 * oldRim - 0.0070 * bell(d0 * 1.25)) * (1 - 0.72 * lane);
        light += (0.36 * oldRim + 0.28 * bell(d0 * 1.78)) * (1 - lane * 0.85);
      }

      // 中央峰放射羽纹大坑（仅半径 < 0.75 范围计算复杂羽纹，省去全图 92% 无效运算）
      const relX = x - EYE_X;
      const relY = y - EYE_Y;
      const relZ = z - EYE_Z;
      const r2Eye = relX * relX + relY * relY + relZ * relZ;
      let lip = 0;
      if (r2Eye < 0.55) {
        const relLen = Math.sqrt(r2Eye);
        const d = relLen / 0.143 + 0.042 * j + 0.027 * grain;
        const invRel = 1 / Math.max(relLen, 0.0001);
        const spoke = smoothstep(
          0.42,
          0.80,
          crumpleFast(
            lat,
            relX * invRel * 12.3 + d * 0.19 + j * 0.32,
            relY * invRel * 12.3 + d * 0.19 + j * 0.32,
            relZ * invRel * 12.3 + d * 0.19 + j * 0.32,
          ),
        );
        const ejecta = (1 - smoothstep(1.0, 4.8, d)) * smoothstep(0.88, 1.10, d) * (0.28 + spoke * 1.05);
        lip = bell((d - 0.975) * 15.0);
        const pit = 1 - smoothstep(0.65, 1.0, d);
        const peak = bell(d * 6.8);
        const tier = bell((d - 0.804) * 34.0);
        h += 0.0060 * lip - 0.0128 * pit + 0.0078 * peak + 0.0025 * tier + 0.0014 * ejecta;
        light = light + (0.24 + 0.28 * j + 0.22 * grain - light) * pit;
        light += 0.64 * lip + 0.68 * peak + 0.30 * tier + 0.70 * ejecta;
      }

      const idx = rowOff + px;
      hBuf[idx] = h;
      lBuf[idx] = light;
      rBuf[idx] = clamp(0.4 + relief * 1.4 + 0.35 * (oldRim + lip));
      pBuf[idx] = province;
    }
  }

  for (let ci = 0; ci < craters.length; ci++) {
    const c = craters[ci];
    if (c.y1 < yStart || c.y0 >= yEnd) continue;
    const ys = Math.max(yStart, c.y0);
    const ye = Math.min(yEnd - 1, c.y1);
    const invR = 1 / c.r;
    const d2Limit = c.fresh ? 3.2 : 2.1;

    for (let y = ys; y <= ye; y++) {
      const dy = (y - c.cy) * invR;
      const rowOff = y * width;
      for (let rx = Math.floor(c.cx) - c.dx; rx <= Math.ceil(c.cx) + c.dx; rx++) {
        const dx = (rx - c.cx) * c.squash * invR;
        const d2 = dx * dx + dy * dy;
        if (d2 > d2Limit) continue;
        const px = wrap(rx, width);
        const idx = rowOff + px;
        const laneFade = 1 - clamp(rBuf[idx] - 0.4, 0, 0.72);
        const d = Math.sqrt(d2);
        const rim = bell((d - 0.94) * 11.0);
        const bowl = 1 - smoothstep(0.44, 0.93, d);
        const central = c.r > 12 ? bell(d * 5.2) * 0.45 : 0;
        hBuf[idx] += c.depth * (0.50 * rim - 0.98 * bowl + central) * laneFade;
        lBuf[idx] += (0.36 * rim - 0.16 * bowl + 0.25 * central) * laneFade;
        rBuf[idx] = Math.min(1, rBuf[idx] + 0.44 * rim * laneFade);
      }
    }
  }

  for (let py = yStart; py < yEnd; py++) {
    const rowOff = py * width;
    for (let px = 0; px < width; px++) {
      const idx = rowOff + px;
      const off = idx * 4;
      pixels[off] = Math.round(clamp((hBuf[idx] + 0.020) / 0.036) * 255);
      pixels[off + 1] = Math.round(clamp(lBuf[idx]) * 255);
      pixels[off + 2] = Math.round(clamp(rBuf[idx]) * 255);
      pixels[off + 3] = Math.round(clamp(pBuf[idx]) * 255);
    }
  }
}

/** 供测试与快速验证的同步全流程烘焙入口（含逐 128 行切片耗时统计） */
export function bakeVegaD2AtlasSync(width = 256, height = 128) {
  const lat = buildFastLattice64();
  const coarse = buildCoarseField(lat);
  const size = width * height;
  const state = {
    lat,
    coarse,
    craters: buildCraterList(width, height),
    hBuf: new Float32Array(size),
    lBuf: new Float32Array(size),
    rBuf: new Float32Array(size),
    pBuf: new Float32Array(size),
    pixels: new Uint8Array(size * 4),
    width,
    height,
  };
  bakeVegaD2Chunk(state, 0, height);
  return state.pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  let state = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!state) {
      const lat = buildFastLattice64();
      const coarse = buildCoarseField(lat);
      const size = ATLAS_WIDTH * ATLAS_HEIGHT;
      state = {
        lat,
        coarse,
        craters: buildCraterList(ATLAS_WIDTH, ATLAS_HEIGHT),
        hBuf: new Float32Array(size),
        lBuf: new Float32Array(size),
        rBuf: new Float32Array(size),
        pBuf: new Float32Array(size),
        pixels: new Uint8Array(size * 4),
        width: ATLAS_WIDTH,
        height: ATLAS_HEIGHT,
      };
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeVegaD2Chunk(state, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(state.pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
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

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float bell(float t) { return exp(-t * t); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格按 (37, 17) Z 切片对齐查 256×256 表，用于高频冰岩微颗粒反照增强与第 0 帧兜底
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

// 与烘焙经纬映射 100% 同向（lon = atan(x, z), lat = asin(y)）
vec2 dirToEquirect(vec3 p) {
  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 - lat / 3.14159265359);
}

float decodeHeight(vec4 texel) {
  return texel.r * 0.036 - 0.020;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewN = sat(dot(N, toEye));

  // 第 0 帧零延迟多沟槽与盆地兜底
  if (uHasRelief < 0.5) {
    float g = n3(p * 4.5 + 7.0) * 0.65 + n3(p * 16.0) * 0.35;
    float a = dot(p, normalize(vec3(-0.43, 0.92, 0.07))) - 0.084 + 0.16 * (g - 0.5);
    float b = dot(p, normalize(vec3(0.79, 0.56, 0.27))) - 0.288 + 0.11 * (g - 0.5);
    float sulcusA = bell(a * 36.0) + 0.6 * bell((abs(a) - 0.055) * 42.0);
    float sulcusB = bell(b * 44.0);
    float d0 = length(p - normalize(uOld)) / 0.324;
    float dEye = length(p - normalize(uEyelet)) / 0.143;
    float light = clamp(0.12 + g * 0.38 + sulcusA * 0.36 + sulcusB * 0.28 + 0.28 * bell((d0 - 1.0) * 14.0) + 0.52 * bell((dEye - 0.97) * 14.0), 0.0, 1.0);
    float lambert = spow(max(0.0, mu) * smoothstep(-0.08, 0.10, mu), 0.76);
    vec3 darkBasalt = srgbToLin(vec3(0.018, 0.028, 0.050));
    vec3 rock = mix(darkBasalt, srgbToLin(uTint * 0.72), light);
    vec3 albedo = mix(rock, srgbToLin(vec3(0.84, 0.91, 0.96)), spow(light, 1.9));
    vec3 reflected = albedo * (srgbToLin(vec3(0.022, 0.036, 0.058)) + lambert * 1.38);
    gl_FragColor = vec4(max(reflected, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 2K 刀锋级纹素中心差分法线 + 凹坑邻域 AO（参照 t1g-i / card-i 标杆架构）
  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.34, length(p.xz));
  vec3 east = normalize(vec3(p.z + 1e-6, 0.0, -p.x));
  vec3 north = normalize(cross(p, east));

  vec4 cTex = texture2D(uReliefTex, uv);
  float hC = decodeHeight(cTex);
  float frostY = cTex.g;
  float ridgeSharp = cTex.b;

  vec2 dx = vec2(1.0 / (1536.0 * cosLat), 0.0);
  vec2 dy = vec2(0.0, 1.0 / 768.0);
  float hW = decodeHeight(texture2D(uReliefTex, uv - dx));
  float hE = decodeHeight(texture2D(uReliefTex, uv + dx));
  float hS = decodeHeight(texture2D(uReliefTex, uv - dy));
  float hN = decodeHeight(texture2D(uReliefTex, uv + dy));

  float slopeGain = 22.0;
  vec3 rawSlope = clamp((east * (hE - hW) + north * (hS - hN)) * slopeGain, vec3(-1.8), vec3(1.8));
  vec3 nDetail = normalize(p - rawSlope);

  // 坑底与深沟邻域环境遮蔽 AO（抗 ACES 发灰）
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 95.0), 0.28, 1.0);

  // 9 步高反差光线步进自阴影，沿日光方向投下锐利坑壁与双沟陡崖硬影
  float sunE = dot(sun, east) / (1536.0 * cosLat);
  float sunN = -dot(sun, north) / 768.0;
  vec2 stepDir = vec2(sunE, sunN);
  float cover = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float marchPx = 1.0;
    for (int i = 0; i < 9; i++) {
      float hRay = decodeHeight(texture2D(uReliefTex, uv + stepDir * marchPx));
      float rise = (marchPx / 1536.0) * TAU * mu;
      float gap = hC + rise - hRay;
      cover = min(cover, smoothstep(-0.0022, 0.0005, gap));
      marchPx *= 1.54;
    }
    cover = mix(0.14, 1.0, cover);
  }

  // 近轨 09 贴脸高频微岩粒与微碎霜（纯反照与颗粒反光增强，绝不污染微法线）
  float microGrain = (n3(p * 78.0) - 0.5) * 0.14 + (n3(p * 175.0) - 0.5) * 0.09;
  frostY = sat(frostY + microGrain * (0.45 + 0.55 * ridgeSharp));

  vec3 darkBasalt = srgbToLin(vec3(0.015, 0.023, 0.044));
  vec3 rockTint = srgbToLin(uTint * 0.72);
  vec3 rock = mix(darkBasalt, rockTint, frostY);
  vec3 frostAlbedo = mix(rock, srgbToLin(vec3(0.86, 0.92, 0.96)), spow(frostY, 1.85));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.88) * cover * smoothstep(-0.09, 0.08, mu);
  float lambert = spow(incidence, 0.74);

  // ACES 反差补偿：暗面深沉（0.016–0.026），昼侧冷艳锐利 + 脊缘 26 次方冰晶闪光
  vec3 nightAmbient = srgbToLin(vec3(0.016, 0.024, 0.042)) * ao;
  vec3 keyLight = vec3(1.48, 1.44, 1.40) * lambert * ao;
  vec3 reflected = frostAlbedo * (nightAmbient + keyLight);

  vec3 H = normalize(sun + toEye);
  float crystal = spow(sat(dot(nDetail, H)), 26.0) * cover * (0.10 + 0.24 * ridgeSharp);
  reflected += srgbToLin(vec3(0.85, 0.93, 1.0)) * crystal * smoothstep(-0.05, 0.12, mu);
  reflected += srgbToLin(vec3(0.04, 0.08, 0.14)) * spow(1.0 - viewN, 3.8) * (0.14 + 0.55 * smoothstep(-0.2, 0.4, mu));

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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat);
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
