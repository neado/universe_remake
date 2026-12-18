/**
 * Taurus I（cfrost-i · 蟹状星云冰晶环星的卫星）原生 07+09 真身球体模块（2K 刀锋精雕 · 秒出加速版）
 *
 * - 第 0 帧零延迟 256×256 `(37, 17)` 切片表兜底即时出图（Node 冒烟 < 15ms）；
 * - 浏览器端每 128 行粗分片（单片 80ms + 局部包围盒极速特征泼溅）秒出烘焙 `2048×1024` 16-bit 精雕图：
 *   融合原装 `model.js` `surfaceHeight` 基底 + 6 组刀锋级尖锐平行双冰脊与深邃中央暗槽、
 *   38 条交叉三级撕裂支裂（含亮冰脊肩）、2200 座碎冰微陨坑与高频混沌冰排肌理；
 * - 片元端 16-bit 中心差分微法线 + 3D 连续高频微颗粒法线扰动 + 10 步高反差自阴影 +
 *   极区无接缝融合 + ACES 压深暗部与蟹状星云冷青光学。
 */

import { surfaceHeight } from './model.js';

const SYSTEM_ID = 'crab-nebula';
const PARENT_ID = 'crab-frost';
const BODY_ID = 'cfrost-i';
const ROUTE_ID = 'atlas-orbit:cfrost-i';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xc2f0ec) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xc2f0ec);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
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

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const ripple = (i, j) => ((Math.imul(i + 817, 23935121) ^ Math.imul(j + 71, 939727127)) >>> 0) / 4294967295 - 0.5;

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
  const rand = createRng(0x7a4051);
  const TAU = Math.PI * 2;

  const bands = [
    { b: makeBasis(0.24, 0.88, -0.41), off: 0.08, amp: 1.0, sep: 0.030, w: 0.015, phase: 0.0 },
    { b: makeBasis(-0.62, 0.45, 0.64), off: -0.14, amp: 0.86, sep: 0.025, w: 0.013, phase: 1.1 },
    { b: makeBasis(0.68, -0.32, 0.66), off: 0.11, amp: 0.72, sep: 0.021, w: 0.011, phase: 2.4 },
    { b: makeBasis(-0.28, -0.78, -0.56), off: -0.05, amp: 0.64, sep: 0.018, w: 0.010, phase: 3.7 },
    { b: makeBasis(0.84, 0.36, -0.40), off: 0.22, amp: 0.54, sep: 0.015, w: 0.0085, phase: 0.9 },
    { b: makeBasis(-0.45, 0.22, -0.86), off: -0.26, amp: 0.48, sep: 0.014, w: 0.008, phase: 4.5 },
  ];

  // 38 条交叉三级撕裂支裂离散弧段（预切片到局部经纬胶囊点，零冗余计算）
  const fissureSegs = [];
  for (let i = 0; i < 38; i += 1) {
    const z = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.42;
    const halfW = 0.0024 + rand() * 0.0036;
    const depth = 0.036 + rand() * 0.038;
    const amp = 0.018 + rand() * 0.022;
    const freq = 5.0 + rand() * 10.0;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = 0.55 + rand() * 0.85;
    const steps = 40;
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
        const radMargin = halfW * 3.8 + 0.045;
        const latM = Math.asin(clamp(my, -1, 1));
        const lonM = Math.atan2(mz, mx);
        fissureSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          depth: depth * (0.4 + 0.6 * taper),
          latM,
          lonM,
          radMargin,
        });
      }
      prevX = ux;
      prevY = uy;
      prevZ = uz;
    }
  }

  // 2200 座高频碎冰微陨坑（预存中心经纬和角半径，供局部包围盒直接泼溅）
  const craters = [];
  for (let i = 0; i < 2200; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    const r = u < 0.035 ? 0.016 + rand() * 0.014 : u < 0.22 ? 0.008 + rand() * 0.008 : 0.0036 + rand() * 0.0044;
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
      rimMul: 0.8 + rand() * 0.45,
    });
  }

  cachedBakeScene = { bytes, bands, fissureSegs, craters };
  return cachedBakeScene;
}

function splatCapsuleToChunk(seg, chunkH, chunkGroove, chunkCrest, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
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
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const cz = az + dz * t;
      const dist = Math.hypot(x - cx, y - cy, z - cz);
      if (dist > maxR) continue;

      const uCut = dist * invW;
      const cut = Math.exp(-uCut * uCut * 1.85);
      const uSh = (uCut - 1.85) / 1.15;
      const shoulder = Math.exp(-uSh * uSh);
      const idx = rowOff + px;
      chunkH[idx] += shoulder * depth * 0.48 - cut * depth;
      if (cut * 0.95 > chunkGroove[idx]) chunkGroove[idx] = cut * 0.95;
      if (shoulder * 0.62 > chunkCrest[idx]) chunkCrest[idx] = shoulder * 0.62;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkGroove, chunkCrest, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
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
        const bowl = Math.exp(-d * d * 3.8);
        const rimU = (d - 0.92) / 0.13;
        const rim = Math.exp(-rimU * rimU) * rimMul;
        const idx = rowOff + px;
        chunkH[idx] += r * (0.48 * rim - 0.95 * bowl);
        chunkCrest[idx] += rim * 0.28;
        if (bowl * 0.45 > chunkGroove[idx]) chunkGroove[idx] = bowl * 0.45;
      }
    }
  }
}

/** 分片烘焙 2048×1024 刀锋双冰脊精雕全向图 */
function bakeTaurusIRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, bands, fissureSegs, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkGroove = new Float32Array(total);
  const chunkCrest = new Float32Array(total);
  const chunkNoise = new Float32Array(total);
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

  // 1. 连续冰排基底 + 6 组刀锋双冰脊大圆带
  for (let py = yStart; py < yEnd; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const rowOff = (py - yStart) * width;

    for (let px = 0; px < width; px += 1) {
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const nCoarse = n3Cpu(bytes, x * 4.5 + 2.1, y * 4.5 + 5.7, z * 4.5 + 1.3);
      const nMid = n3Cpu(bytes, x * 15.0 + nCoarse * 1.8, y * 15.0 + 3.4, z * 15.0 + 7.1);
      const nSharp = n3Cpu(bytes, x * 40.0 + nMid * 1.2, y * 40.0 + 8.9, z * 40.0 + 4.2);

      const ridgeFold = 1 - Math.abs(2 * nSharp - 1);
      const shardChaos = (1 - Math.abs(2 * nMid - 1)) * 0.65 + (nSharp - 0.5) * 0.35;
      let totalH = (nCoarse - 0.5) * 0.022 + (nMid - 0.5) * 0.014 + (ridgeFold - 0.5) * 0.014;
      let ridgeCrest = 0;
      let grooveMask = 0;

      for (let b = 0; b < bands.length; b += 1) {
        const bd = bands[b];
        const bs = bd.b;
        const lat = x * bs[0] + y * bs[1] + z * bs[2];
        if (Math.abs(lat - bd.off) > 0.145) continue;

        const lon = Math.atan2(x * bs[6] + y * bs[7] + z * bs[8], x * bs[3] + y * bs[4] + z * bs[5]);
        if (b === 0) {
          totalH += surfaceHeight((lat - bd.off) * 3.1, lon * 1.4) * 0.14;
        }
        const warp =
          0.036 * Math.sin(4.6 * lon + bd.phase) +
          0.013 * Math.sin(17.0 * lon + 1.3 * bd.phase) +
          (nSharp - 0.5) * 0.020;
        const dist = lat - bd.off - warp;

        const dL = Math.abs(dist + bd.sep) / bd.w;
        const dR = Math.abs(dist - bd.sep) / bd.w;
        const peakL = dL < 2.8 ? Math.exp(-dL * 1.35) * (0.72 + 0.28 * ridgeFold) : 0;
        const peakR = dR < 2.8 ? Math.exp(-dR * 1.35) * (0.76 + 0.24 * ridgeFold) : 0;
        totalH += (peakL * 0.068 + peakR * 0.074) * bd.amp;

        const dTrough = Math.abs(dist) / (bd.w * 0.72);
        const trough = dTrough < 2.5 ? Math.exp(-dTrough * dTrough * 1.65) : 0;
        totalH -= trough * 0.048 * bd.amp;

        const cVal = clamp((peakL + peakR) * bd.amp);
        if (cVal > ridgeCrest) ridgeCrest = cVal;
        const gVal = trough * 0.92 * bd.amp;
        if (gVal > grooveMask) grooveMask = gVal;
      }

      const idx = rowOff + px;
      chunkH[idx] = totalH;
      chunkGroove[idx] = grooveMask;
      chunkCrest[idx] = ridgeCrest;
      chunkNoise[idx] = 0.28 * shardChaos + 0.14 * (nCoarse - 0.5) + 0.05 * ripple(px, py);
    }
  }

  // 2. 极速包围盒泼溅：38 条支裂胶囊段 + 2200 座高频微陨坑
  for (let i = 0; i < fissureSegs.length; i += 1) {
    splatCapsuleToChunk(fissureSegs[i], chunkH, chunkGroove, chunkCrest, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkGroove, chunkCrest, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  // 3. 16-bit 高程编码写回 RGBA8
  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const i = rowOff + px;
      const hNorm = clamp((chunkH[i] + 0.14) / 0.40, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const gm = clamp(chunkGroove[i], 0, 1);
      const cr = clamp(chunkCrest[i], 0, 1);
      const tone = clamp(0.46 + chunkNoise[i] + 0.26 * cr - 0.34 * gm, 0, 1);
      const crestPack = clamp(0.62 * cr + 0.38 * tone, 0, 1);

      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(gm * 255);
      pixels[off + 3] = Math.round(crestPack * 255);
    }
  }
}

/** 测试或外部按需同步验证 Taurus I 双冰脊精雕图 */
export function bakeTaurusIAtlasSync(width = 256, height = 128) {
  const scene = getBakeScene();
  const pixels = new Uint8Array(width * height * 4);
  bakeTaurusIRows(scene, pixels, width, height, 0, height);
  return pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  setTimeout(() => {
    const scene = getBakeScene();
    const pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
    let nextRow = 0;

    const stepBake = () => {
      try {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        while (nextRow < ATLAS_HEIGHT) {
          const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
          bakeTaurusIRows(scene, pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
          nextRow = yEnd;
          if (nextRow < ATLAS_HEIGHT) {
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (now - t0 > 80) {
              setTimeout(stepBake, 0);
              return;
            }
          }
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
        }
        pendingMaterials.clear();
      } catch {
        reliefScheduled = false;
      }
    };

    stepBake();
  }, 16);
}

/**
 * 判断当前 07/09 目标是否为蟹状星云冰晶环星的卫星 Taurus I（cfrost-i）。
 */
export function isTaurusIOrbit(target, state) {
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
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float bell(float x) { return exp(-x * x); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格按 (37, 17) Z 切片对齐查 256×256 表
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
  return q * 0.40 - 0.14;
}

float fetchHeight(vec3 p) {
  return decode16(texture2D(uReliefTex, dirToEquirect(normalize(p))));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  vec3 deepTrough = srgbToLin(vec3(0.032, 0.062, 0.135));
  vec3 slateIce = srgbToLin(vec3(0.24, 0.44, 0.52));
  vec3 cyanIce = srgbToLin(vec3(0.76, 0.94, 0.93));
  vec3 crestPink = srgbToLin(vec3(0.97, 0.83, 0.87));
  vec3 pulsarLight = srgbToLin(vec3(1.06, 1.24, 1.28));

  if (uHasRelief < 0.5) {
    float wobble = 0.09 * (n3(p * 8.0) - 0.5);
    float band1 = p.y * 0.88 + p.x * 0.24 - p.z * 0.41 + wobble;
    float ridge1 = bell((band1 + 0.045) / 0.022) + bell((band1 - 0.045) / 0.022);
    float groove1 = bell(band1 / 0.018);
    float tone = sat(0.45 + 0.28 * n3(p * 18.0) + 0.30 * ridge1 - 0.55 * groove1);
    vec3 albedo = mix(deepTrough, cyanIce, smoothstep(0.10, 0.88, tone));
    albedo = mix(albedo, crestPink, sat(ridge1) * 0.55);
    float incidence = max(0.0, mu) * smoothstep(-0.06, 0.08, mu);
    vec3 nebulaFill = srgbToLin(vec3(0.05, 0.20, 0.24)) * (0.024 * sat(mu + 0.35) + 0.015);
    vec3 col = albedo * (pulsarLight * spow(incidence, 0.86) + nebulaFill);
    col += srgbToLin(vec3(0.24, 0.72, 0.78)) * spow(1.0 - viewZ, 3.6) * (0.04 + 0.32 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uReliefTex, uv);
  float hC = decode16(texel);
  float grooveMask = texel.b;
  float crestPack = texel.a;

  // 球面切平面 16-bit 精密中心差分法线重建（步长对齐 2048×1024 像素，极区防拉丝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0018, 0.0042, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 叠加片元级 3D 连续高频碎冰微法线梯度（近轨贴脸清晰可见，绝不糊）
  float m0 = n3(p * 74.0);
  float m1 = (n3((p + t1 * 0.004) * 74.0) - m0) * 0.022;
  float m2 = (n3((p + t2 * 0.004) * 74.0) - m0) * 0.022;
  float f0 = n3(p * 195.0);
  float f1 = (n3((p + t1 * 0.002) * 195.0) - f0) * 0.011;
  float f2 = (n3((p + t2 * 0.002) * 195.0) - f0) * 0.011;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 microSlope = (t1 * (m1 + f1) + t2 * (m2 + f2)) * 18.0;
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.6), vec3(2.6));
  vec3 nDetail = normalize(N - (macroSlope * mix(3.4, 1.15, polarMix) + microSlope));

  // 邻域凹陷 AO（压实裂隙与陨坑底部立体暗调）
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 18.0), 0.34, 1.0);
  ao *= mix(1.0, 0.52, grooveMask);

  // 10 步高反差光线步进自阴影：刀锋双冰脊向中央暗槽与冰原投射锐利阴影
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float march = 0.0022;
    for (int i = 0; i < 10; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.38 - hRay + 0.00025;
      castShade = min(castShade, smoothstep(-0.0042, 0.0008, gap));
      march *= 1.40;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  float microGrit = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.10;
  float tone = sat(crestPack * 0.85 + 0.12 + microGrit - grooveMask * 0.58);
  vec3 albedo = mix(deepTrough, slateIce, smoothstep(0.06, 0.36, tone));
  albedo = mix(albedo, cyanIce, smoothstep(0.32, 0.84, tone));
  float crestCrown = sat((crestPack - 0.66) * 2.9 * (1.0 - grooveMask));
  albedo = mix(albedo, crestPink, crestCrown * 0.62);
  albedo *= 1.0 - grooveMask * 0.72;

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * castShade * smoothstep(-0.06, 0.08, mu);
  float fresnel = spow(1.0 - viewZ, 3.6);

  // ACES 压深暗部：极低星云环境补光（0.015–0.032），冷青高反差主导
  vec3 nebulaFill = srgbToLin(vec3(0.05, 0.21, 0.26)) * (0.016 * sat(mu + 0.40) + 0.015);
  vec3 col = albedo * (pulsarLight * spow(incidence, 0.86) + nebulaFill) * ao;
  float iceGlare = spow(sat(dot(nDetail, normalize(sun + toEye))), 52.0);
  col += iceGlare * pulsarLight * (0.16 + 0.32 * crestCrown + 0.14 * sat(f0)) * castShade * smoothstep(-0.05, 0.09, mu);
  col += fresnel * srgbToLin(vec3(0.24, 0.74, 0.82)) * (0.03 + 0.34 * sat(mu + 0.30));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Taurus I (cfrost-i) 原生 07/09 真身球体 */
export function createTaurusIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTaurusIOrbitGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 0, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: reliefReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady && cachedReliefTex ? 1.0 : 0.0 },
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
  mesh.name = 'cfrost-i-native-globe';
  mesh.userData = {
    taurusINativeOrbit: true,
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
