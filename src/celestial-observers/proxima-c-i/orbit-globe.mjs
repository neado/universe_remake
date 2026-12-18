/**
 * Boreas（proxima-c-i · Proxima c 虚构冰壳卫星）原生 07+09「两级 LOD 真身」模块（1.5K 刀锋精雕 · 秒出加速版）
 *
 * - 第 0 帧：零延迟返回 256×256 `(37, 17)` 晶格表兜底，立即可渲染不阻塞主线程（Node 冒烟 < 15ms）；
 * - 异步热升级：直连同目录原装 `index.mjs` 的 `sampleSurface(nx, ny, nz, ...)` 无 DOM 地表算法
 *   采得 384×192 原装银青基准反照率网格，随后每 128 行粗分片（单片 80ms + 局部包围盒极速泼溅）秒出烘焙 `1536×768` 16-bit 精雕图：
 *   大幅增强 6 座 BASINS 锋利多环阶梯坑缘与放射溅射、3 条 RIFTS 尖锐断崖+24 条次级撕裂分支裂隙、
 *   2600 座精细微陨坑与高频银青霜纹；
 * - 片元端：中心差分微法线 + 3D 连续高频微颗粒法线扰动（零屏幕闪噪）+ 10 步高反差光线步进自阴影 +
 *   极区无接缝融合 + ACES 压深暗部与 Boreas 银青散射光学！
 */

import { sampleSurface } from './index.mjs';

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'proxima-c';
const BODY_ID = 'proxima-c-i';
const ROUTE_ID = 'atlas-orbit:proxima-c-i';
const ATLAS_W = 1536;
const ATLAS_H = 768;
const GRID_W = 384;
const GRID_H = 192;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 168, 90]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0xb04ea5) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xb04ea5);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const sx = (i + 37) & 255;
    const sy = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (sx + 256 * sy)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const smooth01 = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function n3Cpu(bytes, px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let fx = px - ix;
  let fy = py - iy;
  let fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);

  const bx = (ix + iz * 37) & 255;
  const by = (iy + iz * 17) & 255;
  const bx1 = (bx + 1) & 255;
  const by1 = (by + 1) & 255;

  const idx00 = (by * 256 + bx) << 2;
  const idx10 = (by * 256 + bx1) << 2;
  const idx01 = (by1 * 256 + bx) << 2;
  const idx11 = (by1 * 256 + bx1) << 2;

  const inv = 1 / 255;
  const r0 = bytes[idx00] + (bytes[idx10] - bytes[idx00]) * fx;
  const r1 = bytes[idx01] + (bytes[idx11] - bytes[idx01]) * fx;
  const chR = (r0 + (r1 - r0) * fy) * inv;

  const g0 = bytes[idx00 + 1] + (bytes[idx10 + 1] - bytes[idx00 + 1]) * fx;
  const g1 = bytes[idx01 + 1] + (bytes[idx11 + 1] - bytes[idx01 + 1]) * fx;
  const chG = (g0 + (g1 - g0) * fy) * inv;

  return chR + (chG - chR) * fz;
}

const unitVec = (x, y, z) => {
  const m = Math.hypot(x, y, z) || 1;
  return [x / m, y / m, z / m];
};

function makeBasis(nx, ny, nz) {
  const len = Math.hypot(nx, ny, nz) || 1;
  const ux = nx / len;
  const uy = ny / len;
  const uz = nz / len;
  const refX = Math.abs(uy) > 0.85 ? 1 : 0;
  const refY = Math.abs(uy) > 0.85 ? 0 : 1;
  let tx = refY * uz;
  let ty = -refX * uz;
  let tz = refX * uy - refY * ux;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  const bx = uy * tz - uz * ty;
  const by = uz * tx - ux * tz;
  const bz = ux * ty - uy * tx;
  return [ux, uy, uz, tx, ty, tz, bx, by, bz];
}

function buildTangentBasis(cx, cy, cz) {
  const refX = Math.abs(cy) > 0.85 ? 1 : 0;
  const refY = Math.abs(cy) > 0.85 ? 0 : 1;
  let tx = refY * cz;
  let ty = -refX * cz;
  let tz = refX * cy - refY * cx;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  const bx = cy * tz - cz * ty;
  const by = cz * tx - cx * tz;
  const bz = cx * ty - cy * tx;
  return { tx, ty, tz, bx, by, bz };
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const noiseBytes = getNoiseBytes();
  const rand = createRng(0x3a91c2);
  const TAU = Math.PI * 2;

  // 直连 index.mjs sampleSurface 采样 384×192 原装基准银青反照分布（极快且保真）
  const baseAlbGrid = new Float32Array(GRID_W * GRID_H);
  const litState = { star: [0, 0, 1], attenuation: 1 };
  for (let gy = 0; gy < GRID_H; gy += 1) {
    const lat = (0.5 - (gy + 0.5) / GRID_H) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let gx = 0; gx < GRID_W; gx += 1) {
      const lon = ((gx + 0.5) / GRID_W - 0.5) * TAU;
      const nx = cosLat * Math.sin(lon);
      const ny = sinLat;
      const nz = cosLat * Math.cos(lon);
      const nzPass = Math.max(0.45, Math.abs(nz));
      const sLen = Math.hypot(nx, ny, nzPass) || 1;
      litState.star[0] = nx / sLen;
      litState.star[1] = ny / sLen;
      litState.star[2] = nzPass / sLen;
      const sun = Math.max(0, nx * litState.star[0] + ny * litState.star[1] + nzPass * litState.star[2]);
      const sLit = sampleSurface(nx, ny, nzPass, litState, 'natural');
      const rim = 1 - smooth01(0.03, 0.40, nzPass);
      const broad = n3Cpu(noiseBytes, nx * 3.7 + 9.3, ny * 3.7 + 4.2, nz * 3.7);
      const frostBase = smooth01(0.42, 0.90, broad + 0.17 * ny);
      const lightFactor = 0.09 + 0.94 * Math.pow(sun, 0.79);
      baseAlbGrid[gy * GRID_W + gx] = clamp(
        (sLit[0] - 9 - 16 * sun - 7 * rim - 4 * frostBase) / (215 * lightFactor),
        0.14,
        1.0,
      );
    }
  }

  // 6 座原装 BASINS（多环阶梯峭壁 + 锐利坑唇 + 中央峰 + 长放射溅射纹）
  const rawBasins = [
    [-0.53, 0.32, 0.84, 0.22, 16],
    [0.39, -0.43, 0.64, 0.15, 14],
    [-0.71, -0.29, 0.62, 0.105, 12],
    [0.18, 0.69, 0.67, 0.12, 12],
    [0.56, 0.25, 0.67, 0.075, 10],
    [-0.14, -0.70, 0.60, 0.08, 10],
  ];
  const basins = rawBasins.map(([x, y, z, size, rayFreq], idx) => {
    const [cx, cy, cz] = unitVec(x, y, z);
    const basis = buildTangentBasis(cx, cy, cz);
    const maxAng = size * 2.6;
    return {
      cx,
      cy,
      cz,
      ...basis,
      size,
      rayFreq,
      rayPhase: idx * 1.15,
      denom: 1 - Math.cos(size),
      maxAng,
      cosRayMax: Math.cos(Math.min(Math.PI, maxAng)),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cx, cz),
    };
  });

  // 3 条原装主扩张冰裂谷 RIFTS
  const mainRifts = [
    unitVec(0.27, 0.88, -0.16),
    unitVec(-0.48, 0.76, 0.38),
    unitVec(0.54, 0.80, -0.37),
  ];

  // 24 条次级撕裂分支裂隙离散弧段（局部包围盒胶囊泼溅）
  const riftSegs = [];
  for (let i = 0; i < 24; i += 1) {
    const z = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.52;
    const halfW = 0.0028 + rand() * 0.0036;
    const depth = 0.044 + rand() * 0.036;
    const amp = 0.022 + rand() * 0.026;
    const freq = 5.0 + rand() * 9.0;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = 0.55 + rand() * 0.85;
    const steps = 36;
    let prevX = 0;
    let prevY = 0;
    let prevZ = 0;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const a = arcCenter + (t * 2 - 1) * arcHalf;
      const lat = offset + Math.sin(a * freq + phase) * amp;
      const cosL = Math.sqrt(Math.max(0.01, 1 - lat * lat));
      const cA = Math.cos(a);
      const sA = Math.sin(a);
      const px = bs[0] * lat + cosL * (bs[3] * cA + bs[6] * sA);
      const py = bs[1] * lat + cosL * (bs[4] * cA + bs[7] * sA);
      const pz = bs[2] * lat + cosL * (bs[5] * cA + bs[8] * sA);
      const pLen = Math.hypot(px, py, pz) || 1;
      const ux = px / pLen;
      const uy = py / pLen;
      const uz = pz / pLen;
      if (s > 0) {
        const taper = Math.sin(t * Math.PI);
        const mx = (prevX + ux) * 0.5;
        const my = (prevY + uy) * 0.5;
        const mz = (prevZ + uz) * 0.5;
        riftSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          depth: depth * (0.4 + 0.6 * taper),
          latM: Math.asin(clamp(my, -1, 1)),
          lonM: Math.atan2(mx, mz),
          radMargin: halfW * 3.8 + 0.045,
        });
      }
      prevX = ux;
      prevY = uy;
      prevZ = uz;
    }
  }

  // 2600 座高频精细微陨坑
  const craters = [];
  for (let i = 0; i < 2600; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.sin(phi);
    const cz = rxy * Math.cos(phi);
    const u = rand();
    const r = u < 0.045 ? 0.018 + rand() * 0.015 : u < 0.24 ? 0.008 + rand() * 0.008 : 0.0040 + rand() * 0.0042;
    const maxAng = r * 1.75;
    craters.push({
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cx, cz),
      rimMul: 0.78 + rand() * 0.45,
    });
  }

  cachedBakeScene = { noiseBytes, baseAlbGrid, mainRifts, basins, riftSegs, craters };
  return cachedBakeScene;
}

function sampleBaseAlb(grid, gxFloat, gyFloat) {
  const gx0 = Math.floor(gxFloat);
  const gy0 = clamp(Math.floor(gyFloat), 0, GRID_H - 1);
  const gx1 = (gx0 + 1) % GRID_W;
  const gy1 = Math.min(GRID_H - 1, gy0 + 1);
  const fx = gxFloat - gx0;
  const fy = gyFloat - gy0;
  const g00 = grid[gy0 * GRID_W + ((gx0 % GRID_W) + GRID_W) % GRID_W];
  const g10 = grid[gy0 * GRID_W + gx1];
  const g01 = grid[gy1 * GRID_W + ((gx0 % GRID_W) + GRID_W) % GRID_W];
  const g11 = grid[gy1 * GRID_W + gx1];
  return (g00 + (g10 - g00) * fx) * (1 - fy) + (g01 + (g11 - g01) * fx) * fy;
}

function splatBasinToChunk(bn, chunkH, chunkAlbBoost, chunkDark, chunkSharp, width, height, yStart, yEnd, cosLatTab, sinLatTab, sinLonTab, cosLonTab) {
  const TAU = Math.PI * 2;
  const row0 = Math.max(yStart, Math.floor((0.5 - (bn.latC + bn.maxAng) / Math.PI) * height) - 1);
  const row1 = Math.min(yEnd - 1, Math.ceil((0.5 - (bn.latC - bn.maxAng) / Math.PI) * height) + 1);
  if (row0 > row1) return;

  for (let row = row0; row <= row1; row += 1) {
    const cosLat = cosLatTab[row];
    const ny = sinLatTab[row];
    const fullRow = cosLat <= 0.18 || Math.sin(bn.maxAng) >= cosLat * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(bn.maxAng) / cosLat, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((bn.lonC - dLon) / TAU + 0.5) * width);
      px1 = Math.ceil(((bn.lonC + dLon) / TAU + 0.5) * width);
    }
    const rowOff = (row - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const i = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const nx = cosLat * sinLonTab[i];
      const nz = cosLat * cosLonTab[i];

      const dotB = nx * bn.cx + ny * bn.cy + nz * bn.cz;
      if (dotB < bn.cosRayMax) continue;
      const idx = rowOff + i;
      const sharp = chunkSharp[idx];
      const d = (1 - dotB) / bn.denom + (sharp - 0.5) * 0.08;

      if (d < 1.55) {
        const rimU = (d - 0.98) / 0.11;
        const rimWall = Math.exp(-rimU * rimU);
        const terrace = smooth01(0.48, 0.58, d) * (1 - smooth01(0.70, 0.80, d)) * 0.28;
        const bowl = 1 - smooth01(0.14, 0.86, d);
        const peak = Math.exp(-d * d * 18.0) * 0.42;
        chunkH[idx] += bn.size * (0.48 * rimWall - 0.78 * bowl + peak + 0.16 * terrace);
        chunkAlbBoost[idx] += rimWall * 0.34 + peak * 0.30;
        if (bowl * 0.26 > chunkDark[idx]) chunkDark[idx] = bowl * 0.26;
      }
      if (d > 0.85 && d < 2.6) {
        const rx = nx - bn.cx * dotB;
        const ry = ny - bn.cy * dotB;
        const rz = nz - bn.cz * dotB;
        const lu = rx * bn.tx + ry * bn.ty + rz * bn.tz;
        const lv = rx * bn.bx + ry * bn.by + rz * bn.bz;
        const phiR = Math.atan2(lv, lu);
        const rayCos = Math.max(0, Math.cos(bn.rayFreq * phiR + bn.rayPhase + sharp * 3.5));
        const rc2 = rayCos * rayCos;
        const rc4 = rc2 * rc2;
        const ray = rc4 * rc4 * rc2 * smooth01(2.6, 0.95, d);
        chunkAlbBoost[idx] += ray * 0.28;
        chunkH[idx] += ray * bn.size * 0.024;
      }
    }
  }
}

function splatCapsuleToChunk(seg, chunkH, chunkAlbBoost, chunkDark, width, height, yStart, yEnd, cosLatTab, sinLatTab, sinLonTab, cosLonTab) {
  const TAU = Math.PI * 2;
  const { ax, ay, az, bx, by, bz, halfW, depth, latM, lonM, radMargin } = seg;
  const row0 = Math.max(yStart, Math.floor((0.5 - (latM + radMargin) / Math.PI) * height));
  const row1 = Math.min(yEnd - 1, Math.ceil((0.5 - (latM - radMargin) / Math.PI) * height));
  if (row0 > row1) return;

  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const segLen2 = Math.max(1e-8, dx * dx + dy * dy + dz * dz);
  const maxR = halfW * 3.8;
  const invW = 1 / halfW;

  for (let row = row0; row <= row1; row += 1) {
    const cosLat = cosLatTab[row];
    const ny = sinLatTab[row];
    const fullRow = cosLat <= 0.14 || Math.sin(radMargin) >= cosLat * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(radMargin) / cosLat, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonM - dLon) / TAU + 0.5) * width);
      px1 = Math.ceil(((lonM + dLon) / TAU + 0.5) * width);
    }
    const rowOff = (row - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const i = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const nx = cosLat * sinLonTab[i];
      const nz = cosLat * cosLonTab[i];

      const t = clamp(((nx - ax) * dx + (ny - ay) * dy + (nz - az) * dz) / segLen2, 0, 1);
      const dist = Math.hypot(nx - (ax + dx * t), ny - (ay + dy * t), nz - (az + dz * t));
      if (dist > maxR) continue;

      const uCut = dist * invW;
      const cut = Math.exp(-uCut * uCut * 1.8);
      const uSh = (uCut - 1.85) / 1.1;
      const shoulder = Math.exp(-uSh * uSh);
      const idx = rowOff + i;
      chunkH[idx] += shoulder * depth * 0.46 - cut * depth;
      chunkAlbBoost[idx] += shoulder * 0.24;
      if (cut * 0.65 > chunkDark[idx]) chunkDark[idx] = cut * 0.65;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkAlbBoost, chunkDark, width, height, yStart, yEnd, cosLatTab, sinLatTab, sinLonTab, cosLonTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul } = cr;
  const row0 = Math.max(yStart, Math.floor((0.5 - (latC + maxAng) / Math.PI) * height) - 1);
  const row1 = Math.min(yEnd - 1, Math.ceil((0.5 - (latC - maxAng) / Math.PI) * height) + 1);
  if (row0 > row1) return;

  for (let row = row0; row <= row1; row += 1) {
    const cosLat = cosLatTab[row];
    const ny = sinLatTab[row];
    const fullRow = cosLat <= 0.14 || Math.sin(maxAng) >= cosLat * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(maxAng) / cosLat, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonC - dLon) / TAU + 0.5) * width);
      px1 = Math.ceil(((lonC + dLon) / TAU + 0.5) * width);
    }
    const rowOff = (row - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const i = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const nx = cosLat * sinLonTab[i];
      const nz = cosLat * cosLonTab[i];

      const dotC = nx * cx + ny * cy + nz * cz;
      if (dotC < cosMax) continue;
      const d = Math.sqrt(Math.max(0, 2 * (1 - dotC))) / r;
      if (d < 1.65) {
        const bowl = Math.exp(-d * d * 3.8);
        const rimU = (d - 0.92) / 0.12;
        const crRim = Math.exp(-rimU * rimU) * rimMul;
        const idx = rowOff + i;
        chunkH[idx] += r * (0.46 * crRim - 0.92 * bowl);
        chunkAlbBoost[idx] += crRim * 0.26;
        if (bowl * 0.30 > chunkDark[idx]) chunkDark[idx] = bowl * 0.30;
      }
    }
  }
}

function bakeBoreasRows(scene, pixels, width, height, yStart, yEnd) {
  const { noiseBytes, baseAlbGrid, mainRifts, basins, riftSegs, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkAlbBoost = new Float32Array(total);
  const chunkDark = new Float32Array(total);
  const chunkSharp = new Float32Array(total);
  const chunkFrost = new Float32Array(total);
  const chunkBaseAlb = new Float32Array(total);
  const TAU = Math.PI * 2;

  const cosLatTab = new Float32Array(height);
  const sinLatTab = new Float32Array(height);
  const sinLonTab = new Float32Array(width);
  const cosLonTab = new Float32Array(width);
  for (let row = yStart; row < yEnd; row += 1) {
    const lat = (0.5 - (row + 0.5) / height) * Math.PI;
    cosLatTab[row] = Math.cos(lat);
    sinLatTab[row] = Math.sin(lat);
  }
  for (let i = 0; i < width; i += 1) {
    const lon = ((i + 0.5) / width - 0.5) * TAU;
    sinLonTab[i] = Math.sin(lon);
    cosLonTab[i] = Math.cos(lon);
  }

  // 1. 高频折叠脊纹基底 + 3 条原装主扩张冰裂谷
  for (let row = yStart; row < yEnd; row += 1) {
    const cosLat = cosLatTab[row];
    const ny = sinLatTab[row];
    const gyF = ((row + 0.5) / height) * GRID_H - 0.5;
    const rowOff = (row - yStart) * width;

    for (let i = 0; i < width; i += 1) {
      const nx = cosLat * sinLonTab[i];
      const nz = cosLat * cosLonTab[i];

      const gxF = ((i + 0.5) / width) * GRID_W - 0.5;
      const baseAlb = sampleBaseAlb(baseAlbGrid, gxF, gyF);

      const broad = n3Cpu(noiseBytes, nx * 3.7 + 9.3, ny * 3.7 + 4.2, nz * 3.7);
      const medium = n3Cpu(noiseBytes, nx * 13.5 + 1.4, ny * 13.5 + 4.1, nz * 13.5 + 2.3);
      const sharp = n3Cpu(noiseBytes, nx * 38.0 + medium * 1.3, ny * 38.0 + 7.2, nz * 38.0 + 3.1);

      const ridgeFold = 1 - Math.abs(2 * sharp - 1);
      let h = (broad - 0.5) * 0.036 + (medium - 0.5) * 0.022 + (ridgeFold - 0.5) * 0.018;
      let albBoost = (ridgeFold - 0.5) * 0.14;
      let cutDark = 0;

      for (let r = 0; r < mainRifts.length; r += 1) {
        const ax = mainRifts[r];
        const d = Math.abs(
          nx * ax[0] + ny * ax[1] + nz * ax[2] + (broad - 0.5) * 0.22 + Math.sin(nx * (7 + r * 3) + nz * 4 + r) * 0.041 + (sharp - 0.5) * 0.012,
        );
        const w = 0.0065 + r * 0.0012;
        if (d > w * 4.5) continue;
        const gate = smooth01(0.14, 0.52, medium) * smooth01(0.10, 0.55, broad + ny * 0.13);
        const canyon = Math.exp(-((d / w) ** 2) * 1.75) * gate;
        const shoulder = Math.exp(-(((d - w * 1.9) / (w * 1.15)) ** 2)) * gate;
        h += shoulder * 0.052 - canyon * 0.125;
        if (canyon * 0.78 > cutDark) cutDark = canyon * 0.78;
        albBoost += shoulder * 0.30;
      }

      const idx = rowOff + i;
      chunkH[idx] = h;
      chunkAlbBoost[idx] = albBoost;
      chunkDark[idx] = cutDark;
      chunkSharp[idx] = sharp;
      chunkFrost[idx] = smooth01(0.42, 0.90, broad + 0.17 * ny) * 0.62 + ridgeFold * 0.26;
      chunkBaseAlb[idx] = baseAlb;
    }
  }

  // 2. 极速包围盒泼溅：6 座 BASINS + 24 条次级分支裂隙 + 2600 座高频微陨坑
  for (let b = 0; b < basins.length; b += 1) {
    splatBasinToChunk(basins[b], chunkH, chunkAlbBoost, chunkDark, chunkSharp, width, height, yStart, yEnd, cosLatTab, sinLatTab, sinLonTab, cosLonTab);
  }
  for (let r = 0; r < riftSegs.length; r += 1) {
    splatCapsuleToChunk(riftSegs[r], chunkH, chunkAlbBoost, chunkDark, width, height, yStart, yEnd, cosLatTab, sinLatTab, sinLonTab, cosLonTab);
  }
  for (let c = 0; c < craters.length; c += 1) {
    splatCraterToChunk(craters[c], chunkH, chunkAlbBoost, chunkDark, width, height, yStart, yEnd, cosLatTab, sinLatTab, sinLonTab, cosLonTab);
  }

  // 3. 16-bit 高程编码写回 RGBA8
  for (let row = yStart; row < yEnd; row += 1) {
    const rowOff = (row - yStart) * width;
    for (let i = 0; i < width; i += 1) {
      const k = rowOff + i;
      const ab = chunkAlbBoost[k];
      const dk = chunkDark[k];
      const alb = clamp(chunkBaseAlb[k] + ab - dk * 0.46, 0.06, 1.0);
      const frostVein = clamp(chunkFrost[k] + Math.max(0, ab) * 0.45 - dk * 0.35, 0, 1);
      const hNorm = clamp((chunkH[k] + 0.24) / 0.48, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const idx = (row * width + i) * 4;
      pixels[idx] = (hQ >> 8) & 255;
      pixels[idx + 1] = hQ & 255;
      pixels[idx + 2] = Math.round(alb * 255);
      pixels[idx + 3] = Math.round(frostVein * 255);
    }
  }
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    const scene = getBakeScene();
    const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
    let row = 0;

    const step = () => {
      try {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        while (row < ATLAS_H) {
          const yEnd = Math.min(ATLAS_H, row + CHUNK_ROWS);
          bakeBoreasRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
          row = yEnd;
          if (row < ATLAS_H) {
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (now - t0 > 80) {
              setTimeout(step, 0);
              return;
            }
          }
        }

        const tex = new THREE.DataTexture(pixels, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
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
          if (mat?.uniforms?.uAtlasTex) {
            mat.uniforms.uAtlasTex.value = tex;
            mat.uniforms.uHasAtlas.value = 1.0;
          }
        }
        pendingMaterials.clear();
      } catch {
        atlasScheduled = false;
      }
    };

    step();
  }, 16);
}

/**
 * 判断当前 07/09 目标是否为 Proxima c 的卫星 Boreas（proxima-c-i）。
 */
export function isBoreasOrbit(target, state) {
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
uniform sampler2D uNoiseTex;
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格 (37, 17) Z 切片对齐 3D 连续噪声（零屏幕闪烁污点）
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.r, rg.g, f.z);
}

float atlasHeight(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.48 - 0.24;
}

void main() {
  vec3 n = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.66, 0.72, 0.78));
    vec3 col = baseCol * (spow(ndl, 0.84) * 0.96 + vec3(0.018, 0.025, 0.036));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float cosLat = max(0.025, length(n.xz));
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - asin(clamp(n.y, -1.0, 1.0)) * 2.0 / TAU);
  vec3 east = normalize(vec3(n.z + 1e-7, 0.0, -n.x));
  vec3 north = cross(n, east);

  vec2 d = vec2(1.0 / 1536.0, 1.0 / 768.0);
  vec4 dat = texture2D(uAtlasTex, uv);
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.48 - 0.24;
  float hW = atlasHeight(uv - vec2(d.x, 0.0));
  float hE = atlasHeight(uv + vec2(d.x, 0.0));
  float hS = atlasHeight(uv - vec2(0.0, d.y));
  float hN = atlasHeight(uv + vec2(0.0, d.y));

  // 高锐度微法线重建 + 极区防拉丝局部投影融合
  float slope = 13.5;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

  if (abs(n.y) > 0.87) {
    float blend = smoothstep(0.87, 0.96, abs(n.y));
    vec2 capUv = vec2(0.45, 0.35) + n.xz / TAU;
    vec4 capDat = texture2D(uAtlasTex, capUv);
    float capE = atlasHeight(capUv + vec2(d.x, 0.0)) - atlasHeight(capUv - vec2(d.x, 0.0));
    float capN = atlasHeight(capUv + vec2(0.0, d.y)) - atlasHeight(capUv - vec2(0.0, d.y));
    vec3 grad = vec3(-capE * slope, 0.0, -capN * slope);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    dat = mix(dat, capDat, blend);
  }

  // 叠加 3D 对象空间高频微颗粒法线扰动（近轨清晰锐利）
  float m0 = n3(n * 76.0);
  float mE = (n3((n + east * 0.004) * 76.0) - m0);
  float mN = (n3((n + north * 0.004) * 76.0) - m0);
  float f0 = n3(n * 198.0);
  float fE = (n3((n + east * 0.002) * 198.0) - f0) * 0.65;
  float fN = (n3((n + north * 0.002) * 198.0) - f0) * 0.65;
  nDetail = normalize(nDetail - (east * (mE + fE) + north * (mN + fN)) * 0.34);

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 11.5), 0.36, 1.0);

  // 10 步高反差光线步进自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), -dot(sun, north) / 768.0);
  float rayDist = 1.25;
  for (int i = 0; i < 10; i++) {
    float obs = atlasHeight(uv + rayDist * stepDir) - hC;
    float rise = rayDist * (mu * 0.036 + rayDist * 0.00010);
    cover = min(cover, smoothstep(-0.038, 0.014, (rise - obs) / sqrt(rayDist)));
    rayDist *= 1.48;
  }
  cover = mix(0.08, 1.0, cover);

  float alb = sat(dat.b + (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.09);
  float frost = sat(dat.a + (f0 - 0.5) * 0.12);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * cover * smoothstep(-0.07, 0.08, mu);
  float viewZ = sat(dot(N, toEye));
  float rim = 1.0 - smoothstep(0.02, 0.38, viewZ);

  // ACES 压深暗部（基底环境补光压到 0.022）+ 银青高反差光学 + 冰晶耀斑
  float light = 0.022 + 1.04 * spow(incidence, 0.85);
  float ice = alb * light;
  float reflected = 5.5 * rim * (0.25 + 0.75 * sat(mu + 0.35)) + 5.0 * frost * (0.25 + 0.75 * spow(incidence, 0.65));

  vec3 srgbCol = vec3(
    4.0 + 220.0 * ice + 18.0 * incidence + reflected,
    8.0 + 224.0 * ice + 11.0 * frost * sat(mu + 0.35) + reflected,
    16.0 + 228.0 * ice + 15.0 * frost * sat(mu + 0.35) + 1.9 * reflected
  ) / 255.0;

  vec3 col = srgbToLin(max(vec3(0.0), srgbCol)) * ao;
  float glint = spow(sat(dot(nDetail, normalize(sun + toEye))), 46.0) * smoothstep(0.25, 0.85, frost) * cover;
  col += srgbToLin(vec3(0.84, 0.94, 1.0)) * glint * 0.38 * smoothstep(-0.04, 0.08, mu);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Boreas (proxima-c-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createBoreasOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBoreasOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes(),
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

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'proxima-c-i-native-globe';
  mesh.userData = {
    boreasNativeOrbit: true,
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
