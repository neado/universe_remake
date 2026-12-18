/**
 * 铁砧星 · 重元素熔炉（crab-anvil · 蟹状星云 M1 虚构熔岩行星）原生 07+09 真身球体模块（2K 刀锋精雕版）
 *
 * - 第 0 帧零延迟返回 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 异步热升级：直连同目录原装 `index.js` `anvilField(x, y)` 提取 K 富集余烬高地与 Th 富集铁辉裂谷分布，
 *   通过 `row % 128` 粗分片与局部包围盒极速泼溅烘焙 `2048×1024` 16-bit 全向精雕图：
 *   铁镍黑曜硬壳高原 + 纵贯“铁辉裂谷”主岩浆槽 + 26 条交叉深切熔岩断裂缝网 + 1600 座热蚀坑；
 * - 片元端：16-bit 中心差分陡壁法线 + 3D 连续 `(37,17)` 冷却炉渣微法线扰动 + 8 步光线步进自阴影 +
 *   随 `uWeatherTime` 流动闪烁的黑体熔岩自发光 + M1 青绿 O III 强电离双高光金属反光与 ACES 压深暗部。
 */

import { anvilField } from './index.js';

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-anvil';
const ROUTE_ID = 'atlas-orbit:crab-anvil';

const ATLAS_W = 2048;
const ATLAS_H = 1024;
const GRID_W = 128;
const GRID_H = 64;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xa4f111) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xa4f111);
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
  const rand = createRng(0xc4ab42);
  const TAU = Math.PI * 2;

  // 直连 index.js anvilField 提取 K/Th 分布网格
  const gridK = new Float32Array(GRID_W * GRID_H);
  const gridTh = new Float32Array(GRID_W * GRID_H);
  for (let gy = 0; gy < GRID_H; gy += 1) {
    const v = (gy + 0.5) / GRID_H;
    for (let gx = 0; gx < GRID_W; gx += 1) {
      const u = (gx + 0.5) / GRID_W;
      const ux = 1 - Math.abs(u * 2 - 1);
      const fld = anvilField(ux, v);
      const idx = gy * GRID_W + gx;
      gridK[idx] = fld.K;
      gridTh[idx] = fld.Th;
    }
  }

  // 26 条重元素熔岩断裂与铁辉主裂谷离散胶囊弧段
  const lavaSegs = [];
  for (let i = 0; i < 26; i += 1) {
    const z = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.48;
    const isMain = i < 6;
    const halfW = isMain ? 0.0068 + rand() * 0.0046 : 0.0028 + rand() * 0.0028;
    const depth = isMain ? 0.115 + rand() * 0.045 : 0.055 + rand() * 0.035;
    const heat = isMain ? 1.0 : 0.55 + rand() * 0.40;
    const amp = 0.022 + rand() * 0.028;
    const freq = 5.0 + rand() * 9.0;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = isMain ? 0.85 + rand() * 0.70 : 0.42 + rand() * 0.55;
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
        lavaSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          depth: depth * (0.35 + 0.65 * taper),
          heat: heat * (0.45 + 0.55 * taper),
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

  // 1600 座热蚀熔壳坑与 10 座熔融热核火山口
  const craters = [];
  for (let i = 0; i < 1600; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const isCaldera = i < 10;
    const u = rand();
    const r = isCaldera ? 0.036 + rand() * 0.025 : u < 0.05 ? 0.018 + rand() * 0.016 : u < 0.25 ? 0.008 + rand() * 0.008 : 0.0040 + rand() * 0.0042;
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
      rimMul: 0.78 + rand() * 0.45,
      calderaHeat: isCaldera ? 0.92 : (u < 0.04 ? 0.45 : 0),
    });
  }

  cachedBakeScene = { bytes, gridK, gridTh, lavaSegs, craters };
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

function splatLavaRift(seg, chunkH, chunkMetal, chunkHeat, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { ax, ay, az, bx, by, bz, halfW, depth, heat, latM, lonM, radMargin } = seg;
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
      const cut = Math.exp(-uCut * uCut * 1.9);
      const uSh = (uCut - 1.75) / 1.05;
      const scarp = Math.exp(-uSh * uSh);
      const idx = rowOff + px;
      chunkH[idx] += scarp * depth * 0.42 - cut * depth;
      chunkMetal[idx] += scarp * 0.24 - cut * 0.35;
      const hVal = cut * heat;
      if (hVal > chunkHeat[idx]) chunkHeat[idx] = hVal;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkMetal, chunkHeat, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul, calderaHeat } = cr;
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
        chunkH[idx] += r * (0.46 * rim - 0.94 * bowl);
        chunkMetal[idx] += rim * 0.22;
        if (calderaHeat > 0) {
          const pool = Math.exp(-d * d * 6.5) * calderaHeat;
          if (pool > chunkHeat[idx]) chunkHeat[idx] = pool;
        }
      }
    }
  }
}

function bakeCrabAnvilRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, gridK, gridTh, lavaSegs, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkMetal = new Float32Array(total);
  const chunkHeat = new Float32Array(total);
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

      const kField = sampleGridBilinear(gridK, gxF, gyF);
      const thField = sampleGridBilinear(gridTh, gxF, gyF);

      const nBasin = n3Cpu(bytes, x * 3.6 + 2.3, y * 3.6 + 5.1, z * 3.6 + 1.7);
      const nPlate = n3Cpu(bytes, x * 11.5 + nBasin * 1.5, y * 11.5 + 3.4, z * 11.5 + 7.2);
      const nSlag = n3Cpu(bytes, x * 36.0 + nPlate * 1.2, y * 36.0 + 8.1, z * 36.0 + 4.3);

      const slagFold = 1 - Math.abs(2 * nSlag - 1);
      const terrace = Math.round((nBasin * 0.65 + nPlate * 0.35) * 6.0) / 6.0;
      const h =
        (kField - thField) * 0.036 +
        (terrace - 0.5) * 0.048 +
        (nPlate - 0.5) * 0.026 +
        (slagFold - 0.5) * 0.016;

      // 余烬黑曜微细裂缝渗热
      const fineMagma = smoothstep(0.86, 0.99, slagFold) * smoothstep(0.45, 0.90, thField + (1 - nBasin) * 0.35);

      const idx = rowOff + px;
      chunkH[idx] = h;
      chunkMetal[idx] = clamp(0.18 + thField * 0.55 + slagFold * 0.28 - kField * 0.12, 0, 1);
      chunkHeat[idx] = fineMagma * 0.48;
    }
  }

  for (let i = 0; i < lavaSegs.length; i += 1) {
    splatLavaRift(lavaSegs[i], chunkH, chunkMetal, chunkHeat, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkMetal, chunkHeat, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + 0.15) / 0.32, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkMetal[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkHeat[k], 0, 1) * 255);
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
          bakeCrabAnvilRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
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
 * 判断当前 07/09 目标是否为蟹状星云重元素熔炉行星 铁砧星（crab-anvil）。
 */
export function isCrabAnvilOrbit(target, state) {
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
  return q * 0.32 - 0.15;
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

  vec3 obsidianShell = srgbToLin(vec3(0.052, 0.056, 0.078));
  vec3 kEmberRidge = srgbToLin(vec3(0.245, 0.135, 0.092));
  vec3 thIronRift = srgbToLin(vec3(0.115, 0.165, 0.220));
  vec3 oiiiLight = srgbToLin(vec3(0.46, 0.96, 0.86));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 5.0 + 1.2);
    vec3 albedo = mix(obsidianShell, thIronRift, smoothstep(0.3, 0.7, c1));
    float incidence = max(0.0, mu) * smoothstep(-0.07, 0.09, mu);
    vec3 col = albedo * (oiiiLight * spow(incidence, 0.86) + srgbToLin(vec3(0.03, 0.06, 0.08)) * 0.022);
    col += srgbToLin(vec3(0.24, 0.84, 0.74)) * spow(1.0 - viewZ, 4.0) * (0.04 + 0.34 * sat(mu + 0.25));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  vec4 texel = texture2D(uAtlasTex, uv);
  float hC = decode16(texel);
  float metalMask = texel.b;
  float lavaBase = texel.a;

  // 球面切平面 16-bit 中心差分陡壁法线（对齐 2048×1024 像素，极区无接缝融合）
  vec3 upRef = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float eps = mix(0.0018, 0.0044, polarMix);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  // 叠加 3D 连续冷却炉渣与裂岩微颗粒法线扰动
  float m0 = n3(p * 74.0);
  float m1 = (n3((p + t1 * 0.004) * 74.0) - m0) * 0.024;
  float m2 = (n3((p + t2 * 0.004) * 74.0) - m0) * 0.024;
  float f0 = n3(p * 195.0);
  float f1 = (n3((p + t1 * 0.002) * 195.0) - f0) * 0.012;
  float f2 = (n3((p + t2 * 0.002) * 195.0) - f0) * 0.012;

  vec2 grad = vec2((hR - hL) / (2.0 * eps), (hU - hD) / (2.0 * eps));
  vec3 macroSlope = clamp(t1 * grad.x + t2 * grad.y, vec3(-2.6), vec3(2.6));
  vec3 microSlope = (t1 * (m1 + f1) + t2 * (m2 + f2)) * 22.0;
  vec3 nDetail = normalize(N - (macroSlope * mix(3.4, 1.15, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hL - hR - hD - hU) * 18.0), 0.34, 1.0);

  // 8 步高反差光线步进自阴影
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float march = 0.0022;
    for (int i = 0; i < 8; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu * 0.40 - hRay + 0.00022;
      castShade = min(castShade, smoothstep(-0.0040, 0.0008, gap));
      march *= 1.46;
    }
    castShade = mix(0.08, 1.0, castShade);
  }

  float slagGrain = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.08;
  vec3 metalTint = mix(kEmberRidge, thIronRift, sat(metalMask + slagGrain));
  vec3 albedo = mix(obsidianShell, metalTint, smoothstep(0.18, 0.85, metalMask));
  albedo *= 1.0 - sat(lavaBase * 0.9);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.88) * castShade * smoothstep(-0.07, 0.09, mu);

  // ACES 压深黑曜外壳环境底光（0.016–0.025）
  vec3 crabAmbient = srgbToLin(vec3(0.042, 0.072, 0.092)) * (0.016 + 0.012 * sat(mu + 0.35));
  vec3 col = albedo * (oiiiLight * spow(incidence, 0.86) + crabAmbient) * ao;

  // M1 青绿 O III 电离强光重金属锐利双高光
  float spec = sat(dot(nDetail, normalize(sun + toEye)));
  float metalGlint = (spow(spec, 32.0) * 0.35 + spow(spec, 96.0) * 0.65) * sat(metalMask) * (1.0 - lavaBase) * castShade;
  col += oiiiLight * metalGlint * 0.58 * smoothstep(-0.04, 0.10, mu);

  // 随 uWeatherTime 脉动对流的高温 1120°C 炽橙熔岩黑体自发光（昼夜皆耀目）
  float surge = 0.78 + 0.22 * sin(uWeatherTime * 1.8 + n3(p * 18.0 - vec3(0.0, uWeatherTime * 0.15, 0.0)) * 6.28);
  float e = sat(lavaBase * surge * (0.85 + 0.30 * m0));
  vec3 magmaCol = vec3(
    1.95 * e + 0.75 * e * e,
    0.85 * e * e + 0.95 * e * e * e,
    0.35 * e * e * e * e
  );
  col += magmaCol;

  // M1 电离硫铁蒸气边缘冷青—暖橙冲突晕
  float fresnel = spow(1.0 - viewZ, 3.8);
  vec3 rimTint = mix(srgbToLin(vec3(0.24, 0.84, 0.74)), srgbToLin(vec3(0.95, 0.38, 0.14)), sat(e * 1.6));
  col += rimTint * fresnel * (0.04 + 0.34 * sat(mu + 0.28) + 0.25 * e);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建蟹状星云重元素熔炉铁砧星 (crab-anvil) 原生 07/09 两级 LOD 精雕真身球体 */
export function createCrabAnvilOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabAnvilOrbitGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 0]), 1, 1, THREE.RGBAFormat);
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
  mesh.name = 'crab-anvil-native-globe';
  mesh.userData = {
    crabAnvilNativeOrbit: true,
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
