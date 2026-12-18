/**
 * Gargantua Edmunds（gargantua-edmunds · 埃德蒙兹暖岩星）原生 07+09 真身球体模块（1.5K 刀锋精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：直连同目录原装 `index.js` `edmundsPatch(x, y)` 提取真实暖岩热惯量/裸岩/沙丘基因网格，
 *   配合 `row % 128` 粗分片与局部包围盒极速泼溅烘焙 `1536×768` 16-bit 全向精雕图：
 *   刻画纵贯全球的深邃分支暖岩大峡谷（Labyrinthus 层状阶地岩壁）、风成沙丘波纹脊线与 1800 座风化岩坑；
 * - 片元端：16-bit 中心差分陡壁法线 + 3D 连续 `(37,17)` 砂砾微颗粒法线扰动 + 10 步高反差自阴影 +
 *   随 `uWeatherTime` 飘移的高空稀疏暖卷云与偏移云影 + 冷蓝夜面低补光 & 卡冈图雅暖金缘光。
 */

import { edmundsPatch } from './index.js';

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-edmunds';
const ROUTE_ID = 'atlas-orbit:gargantua-edmunds';

const ATLAS_W = 1536;
const ATLAS_H = 768;
const GRID_W = 192;
const GRID_H = 96;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xed3a10) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xed3a10);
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
const smoothstep = (a, b, x) => {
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

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0x6e4d23);
  const TAU = Math.PI * 2;

  // 直连 index.js edmundsPatch 构建 192×96 基准地形/沙尘分布网格（极快无冗余）
  const gridH = new Float32Array(GRID_W * GRID_H);
  const gridDust = new Float32Array(GRID_W * GRID_H);
  for (let gy = 0; gy < GRID_H; gy += 1) {
    const v = (gy + 0.5) / GRID_H;
    for (let gx = 0; gx < GRID_W; gx += 1) {
      const u = (gx + 0.5) / GRID_W;
      // 镜像无缝横向拼接 [0, 0.5, 1] -> [0, 1, 0] 防止本初子午线接缝
      const ux = 1 - Math.abs(u * 2 - 1);
      const patch = edmundsPatch(ux, v);
      const k = gy * GRID_W + gx;
      gridH[k] = patch.h;
      gridDust[k] = patch.dust;
    }
  }

  // 18 条分支暖岩大峡谷与构造地堑（弧段胶囊泼溅，含阶梯崖壁与沉积沙沟）
  const canyonSegs = [];
  for (let i = 0; i < 18; i += 1) {
    const z = (rand() - 0.5) * 1.45;
    const rxy = Math.sqrt(Math.max(0.05, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.44;
    const halfW = i < 4 ? 0.011 + rand() * 0.008 : 0.0038 + rand() * 0.0048;
    const depth = i < 4 ? 0.145 + rand() * 0.045 : 0.065 + rand() * 0.045;
    const amp = 0.025 + rand() * 0.036;
    const freq = 4.5 + rand() * 8.0;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = i < 4 ? 0.95 + rand() * 0.85 : 0.45 + rand() * 0.70;
    const steps = 38;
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
        canyonSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          depth: depth * (0.35 + 0.65 * taper),
          latM: Math.asin(clamp(my, -1, 1)),
          lonM: Math.atan2(mz, mx),
          radMargin: halfW * 3.8 + 0.045,
        });
      }
      prevX = ux;
      prevY = uy;
      prevZ = uz;
    }
  }

  // 1800 座风化侵蚀岩坑（局部包围盒极速泼溅）
  const craters = [];
  for (let i = 0; i < 1800; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    const r = u < 0.045 ? 0.024 + rand() * 0.020 : u < 0.25 ? 0.010 + rand() * 0.010 : 0.0045 + rand() * 0.0048;
    const maxAng = r * 1.75;
    craters.push({
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
      rimMul: 0.72 + rand() * 0.45,
    });
  }

  cachedBakeScene = { bytes, gridH, gridDust, canyonSegs, craters };
  return cachedBakeScene;
}

function sampleGridBilinear(grid, gxFloat, gyFloat) {
  const gx0 = Math.floor(gxFloat);
  const gy0 = clamp(Math.floor(gyFloat), 0, GRID_H - 1);
  const gx1 = (gx0 + 1) % GRID_W;
  const gy1 = Math.min(GRID_H - 1, gy0 + 1);
  const fx = gxFloat - gx0;
  const fy = gyFloat - gy0;
  const wx0 = ((gx0 % GRID_W) + GRID_W) % GRID_W;
  const g00 = grid[gy0 * GRID_W + wx0];
  const g10 = grid[gy0 * GRID_W + gx1];
  const g01 = grid[gy1 * GRID_W + wx0];
  const g11 = grid[gy1 * GRID_W + gx1];
  return (g00 + (g10 - g00) * fx) * (1 - fy) + (g01 + (g11 - g01) * fx) * fy;
}

function splatCanyonToChunk(seg, chunkH, chunkDust, chunkWall, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { ax, ay, az, bx, by, bz, halfW, depth, latM, lonM, radMargin } = seg;
  const py0 = Math.max(yStart, Math.floor(((latM - radMargin) / Math.PI + 0.5) * height));
  const py1 = Math.min(yEnd - 1, Math.ceil(((latM + radMargin) / Math.PI + 0.5) * height));
  if (py0 > py1) return;

  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const segLen2 = Math.max(1e-8, dx * dx + dy * dy + dz * dz);
  const maxR = halfW * 3.8;
  const invW = 1 / halfW;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.14 || Math.sin(radMargin) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(radMargin) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonM - dLon) / TAU) * width);
      px1 = Math.ceil(((lonM + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / segLen2, 0, 1);
      const dist = Math.hypot(x - (ax + dx * t), y - (ay + dy * t), z - (az + dz * t));
      if (dist > maxR) continue;

      const uCut = dist * invW;
      const ravine = Math.exp(-uCut * uCut * 1.45);
      const uSh = (uCut - 1.55) / 0.85;
      const wall = Math.exp(-uSh * uSh);
      const terrace = Math.sin(uCut * 7.5) * 0.12 * wall;
      const idx = rowOff + px;
      chunkH[idx] += (wall * 0.42 + terrace) * depth - ravine * depth;
      chunkDust[idx] += ravine * 0.24 - wall * 0.32;
      if (wall > chunkWall[idx]) chunkWall[idx] = wall;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkDust, chunkWall, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul } = cr;
  const py0 = Math.max(yStart, Math.floor(((latC - maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((latC + maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.14 || Math.sin(maxAng) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * cx + y * cy + z * cz;
      if (dotC < cosMax) continue;
      const d = Math.sqrt(Math.max(0, 2 * (1 - dotC))) / r;
      if (d < 1.65) {
        const bowl = Math.exp(-d * d * 3.6);
        const rimU = (d - 0.93) / 0.14;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const idx = rowOff + px;
        chunkH[idx] += r * (0.44 * rim - 0.88 * bowl);
        chunkDust[idx] += bowl * 0.18 - rim * 0.24;
        if (rim * 0.65 > chunkWall[idx]) chunkWall[idx] = rim * 0.65;
      }
    }
  }
}

function bakeEdmundsRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, gridH, gridDust, canyonSegs, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkDust = new Float32Array(total);
  const chunkWall = new Float32Array(total);
  const TAU = Math.PI * 2;

  const cosPhiTab = new Float32Array(height);
  const sinPhiTab = new Float32Array(height);
  const cosThetaTab = new Float32Array(width);
  const sinThetaTab = new Float32Array(width);
  for (let py = yStart; py < yEnd; py += 1) {
    const phi = ((py + 0.5) / height - 0.5) * Math.PI;
    cosPhiTab[py] = Math.cos(phi);
    sinPhiTab[py] = Math.sin(phi);
  }
  for (let px = 0; px < width; px += 1) {
    const theta = ((px + 0.5) / width) * TAU;
    cosThetaTab[px] = Math.cos(theta);
    sinThetaTab[px] = Math.sin(theta);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const gyF = ((py + 0.5) / height) * GRID_H - 0.5;
    const rowOff = (py - yStart) * width;

    for (let px = 0; px < width; px += 1) {
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];
      const gxF = ((px + 0.5) / width) * GRID_W - 0.5;

      const baseH = sampleGridBilinear(gridH, gxF, gyF);
      const baseDust = sampleGridBilinear(gridDust, gxF, gyF);

      const macro = n3Cpu(bytes, x * 3.8 + 4.1, y * 3.8 + 2.7, z * 3.8 + 6.3);
      const fold = n3Cpu(bytes, x * 12.5 + macro * 1.6, y * 12.5 + 8.3, z * 12.5 + 1.9);
      const grit = n3Cpu(bytes, x * 36.0 + fold * 1.2, y * 36.0 + 3.1, z * 36.0 + 5.7);

      const strata = Math.sin((macro * 0.45 + y * 0.35 + fold * 0.25) * 44.0);
      const terrace = Math.round(macro * 5.0) / 5.0;
      const ridgeFold = 1 - Math.abs(2 * grit - 1);
      // 风成纵向沙丘脊波
      const duneWave = Math.sin(x * 42.0 + z * 36.0 + fold * 6.5) * smoothstep(0.45, 0.88, baseDust);

      const h =
        (baseH - 0.25) * 0.22 +
        (macro - 0.5) * 0.085 +
        (terrace - macro) * 0.028 +
        (fold - 0.5) * 0.042 +
        (ridgeFold - 0.5) * 0.018 +
        duneWave * 0.0065 +
        strata * 0.004;

      const idx = rowOff + px;
      chunkH[idx] = h;
      chunkDust[idx] = clamp(baseDust * 0.55 + (macro - 0.5) * 0.30 + (1 - ridgeFold) * 0.24, 0.04, 0.98);
      chunkWall[idx] = clamp(ridgeFold * 0.45 + Math.abs(strata) * 0.25, 0, 1);
    }
  }

  for (let i = 0; i < canyonSegs.length; i += 1) {
    splatCanyonToChunk(canyonSegs[i], chunkH, chunkDust, chunkWall, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkDust, chunkWall, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.22) / 0.44, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkDust[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkWall[k], 0, 1) * 255);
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
          bakeEdmundsRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
 * 判断当前 07/09 目标是否为黑洞星系埃德蒙兹暖岩星（gargantua-edmunds）。
 */
export function isEdmundsOrbit(target, state) {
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
uniform float uWeatherTime;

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

// 严格 (37, 17) Z 切片对齐 3D 连续噪声
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), TAU) / TAU;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

float decode16(vec4 texel) {
  float q = (texel.r * 255.0 * 256.0 + texel.g * 255.0) / 65535.0;
  return q * 0.44 - 0.22;
}

float fetchHeight(vec3 p) {
  return decode16(texture2D(uAtlasTex, dirToEquirect(normalize(p))));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  vec3 redRock = srgbToLin(vec3(96.0, 59.0, 56.0) / 255.0);
  vec3 warmDune = srgbToLin(vec3(238.0, 171.0, 109.0) / 255.0);
  vec3 plateauLight = srgbToLin(vec3(0.84, 0.78, 0.70));
  vec3 nightTint = srgbToLin(vec3(28.0, 39.0, 63.0) / 255.0);
  vec3 starCol = srgbToLin(vec3(1.06, 0.88, 0.68));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 4.2 + 2.1);
    float dune = smoothstep(0.28, 0.78, c1);
    vec3 albedo = mix(redRock, warmDune, dune);
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 col = albedo * (starCol * spow(incidence, 0.85) + nightTint * (0.022 + 0.015 * sat(mu + 0.4)));
    col += srgbToLin(vec3(0.76, 0.52, 0.34)) * spow(1.0 - viewZ, 4.0) * (0.04 + 0.35 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float dustMask = texel.b;
  float wallMask = texel.a;

  // 球面切平面 16-bit 中心差分微法线重建（对齐 1536×768 像素）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0022, 0.0052, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 叠加片元级 3D 连续高频砂岩与碎砾微法线扰动
  float m0 = n3(p * 74.0);
  float m1 = (n3((p + t1 * 0.004) * 74.0) - m0) * 0.024;
  float m2 = (n3((p + t2 * 0.004) * 74.0) - m0) * 0.024;
  float f0 = n3(p * 195.0);
  float f1 = (n3((p + t1 * 0.002) * 195.0) - f0) * 0.012;
  float f2 = (n3((p + t2 * 0.002) * 195.0) - f0) * 0.012;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.6), vec3(2.6));
  vec3 microSlope = (t1 * (m1 + f1) + t2 * (m2 + f2)) * 20.0;
  vec3 nDetail = normalize(N - (macroSlope * mix(3.2, 1.1, polarMix) + microSlope));

  // 邻域凹陷 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 14.0), 0.34, 1.0);

  // 10 步高反差光线步进自阴影
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float march = 0.0025;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.38 - hRay + 0.00028;
      castShade = min(castShade, smoothstep(-0.0045, 0.0010, gap));
      march *= 1.42;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  float gritVal = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.08;
  vec3 rockAlbedo = mix(redRock, warmDune, sat(dustMask + gritVal));
  rockAlbedo = mix(rockAlbedo, plateauLight, wallMask * 0.42 * sat(1.0 - dustMask * 0.5));

  // 高空稀疏暖卷云与偏移云影（随 uWeatherTime 流动）
  vec3 cloudP = p * vec3(3.2, 6.2, 3.2) + vec3(uWeatherTime * 0.009, 0.0, -uWeatherTime * 0.007);
  float cFlow = 0.62 * n3(cloudP * 1.9) + 0.38 * n3(cloudP * 4.5);
  float cWisp = n3(cloudP * 11.5 + cFlow * 1.8);
  float cloudMask = smoothstep(0.60, 0.86, 0.56 * cFlow + 0.44 * cWisp) * 0.36;

  vec3 cloudShadP = normalize(p + sun * 0.0065) * vec3(3.2, 6.2, 3.2) + vec3(uWeatherTime * 0.009, 0.0, -uWeatherTime * 0.007);
  float cFlowS = 0.62 * n3(cloudShadP * 1.9) + 0.38 * n3(cloudShadP * 4.5);
  float cloudShadow = 1.0 - smoothstep(0.62, 0.86, cFlowS) * 0.28;

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * castShade * cloudShadow * smoothstep(-0.07, 0.09, mu);

  // ACES 压深夜面基光（0.016–0.026）
  vec3 nightAmbient = nightTint * (0.016 + 0.014 * sat(mu + 0.35));
  vec3 col = rockAlbedo * (starCol * spow(incidence, 0.85) + nightAmbient) * ao;

  vec3 cloudCol = mix(srgbToLin(vec3(0.06, 0.09, 0.16)), srgbToLin(vec3(0.98, 0.88, 0.76)), smoothstep(-0.12, 0.32, mu));
  col = mix(col, cloudCol, cloudMask);

  // 卡冈图雅暖金吸积盘边缘大气散射
  float rimF = spow(1.0 - viewZ, 4.0);
  col += srgbToLin(vec3(0.84, 0.56, 0.34)) * rimF * (0.04 + 0.42 * sat(mu + 0.28));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建埃德蒙兹暖岩星 (gargantua-edmunds) 原生 07/09 两级 LOD 精雕真身球体 */
export function createEdmundsOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createEdmundsOrbitGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 64]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'gargantua-edmunds-native-globe';
  mesh.userData = {
    edmundsNativeOrbit: true,
    nativeTrueFormGlobe: true,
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
