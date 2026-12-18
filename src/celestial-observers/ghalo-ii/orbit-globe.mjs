/**
 * Horizon II（ghalo-ii · Gargantua 吸积尘环巨星外侧冰岩卫星）原生 07+09 真身球体模块（2K 刀锋精雕 · 秒出加速版）
 *
 * - 第 0 帧零延迟 256×256 `(37, 17)` 晶格兜底即时出图（Node 冒烟 < 15ms）；
 * - 浏览器端每 128 行粗分片（单片 80ms + 局部包围盒极速特征泼溅）秒出烘焙 `2048×1024` 16-bit 精雕图：
 *   全面升级原 `shader.mjs` 的 6 座主碰撞盆地（多环阶梯坑壁 + 放射状溅射纹）、两条地标大断层与
 *   24 条碎裂冰壳板块断裂缝网、2400 座多尺度微陨坑与高频折叠碎冰山脊；
 * - 片元端 16-bit 中心差分微法线 + 3D 连续高频微颗粒法线扰动 + 8 步高反差自阴影 +
 *   极区防拉丝融合 + ACES 压深暗部与 Gargantua 吸积盘标志性暖橙缘光。
 */

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'ghalo-ii';
const PARENT_ID = 'gargantua-halo';
const ROUTE_ID = 'atlas-orbit:ghalo-ii';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;
const LATTICE_SIZE = 256;

let cachedLatticeBytes = null;
let cachedBakeScene = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x4748414c) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格按 (37, 17) Z 切片对齐的 256×256 RGBA 查找表 */
function getLatticeBytes() {
  if (cachedLatticeBytes) return cachedLatticeBytes;
  const rand = createRng(0x4748414c);
  const bytes = new Uint8Array(LATTICE_SIZE * LATTICE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < LATTICE_SIZE * LATTICE_SIZE; i += 1) {
    const sx = (i + 37) & 255;
    const sy = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (sx + 256 * sy)];
  }
  cachedLatticeBytes = bytes;
  return cachedLatticeBytes;
}

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const soft = (x) => Math.exp(-x * x);

/** 与片元一致的 (37, 17) 3D 连续晶格插值 */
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
  const bz = cx_cross(ux, uy, uz, tx, ty, tz);
  return [ux, uy, uz, tx, ty, tz, bx, by, bz];
}

function cx_cross(ux, uy, uz, tx, ty, tz) {
  return ux * ty - uy * tx;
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
  const lattice = getLatticeBytes();
  const rand = createRng(0x68421a);
  const TAU = Math.PI * 2;

  // 6 座原装地标碰撞盆地（多环阶梯坑缘 + 尖锐坑唇 + 放射溅射纹）
  const rawImpacts = [
    [-0.41, 0.14, 0.82, 0.243, 18],
    [0.27, -0.26, 0.78, 0.135, 14],
    [-0.24, -0.24, 0.97, 0.082, 10],
    [0.40, 0.57, 0.88, 0.125, 14],
    [-0.87, 0.19, 0.50, 0.138, 14],
    [0.91, -0.10, 0.035, 0.185, 16],
  ];
  const basins = rawImpacts.map(([x, y, z, radius, rayFreq], idx) => {
    const len = Math.hypot(x, y, z) || 1;
    const cx = x / len;
    const cy = y / len;
    const cz = z / len;
    const basis = buildTangentBasis(cx, cy, cz);
    const maxAng = radius * 2.25;
    return {
      cx,
      cy,
      cz,
      ...basis,
      radius,
      rayFreq,
      rayPhase: idx * 1.37,
      maxAng,
      cosRayMax: Math.cos(Math.min(Math.PI, maxAng)),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
    };
  });

  // 24 条碎裂冰壳板块断裂缝网（离散弧段胶囊切片）
  const faultSegs = [];
  for (let i = 0; i < 24; i += 1) {
    const z = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = rand() * TAU;
    const bs = makeBasis(rxy * Math.cos(phi), z, rxy * Math.sin(phi));
    const offset = (rand() - 0.5) * 0.60;
    const halfW = 0.0028 + rand() * 0.0036;
    const depth = 0.011 + rand() * 0.012;
    const amp = 0.024 + rand() * 0.030;
    const freq = 5.0 + rand() * 9.0;
    const phase = rand() * TAU;
    const arcCenter = rand() * TAU;
    const arcHalf = 0.55 + rand() * 0.90;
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
        faultSegs.push({
          ax: prevX, ay: prevY, az: prevZ,
          bx: ux, by: uy, bz: uz,
          halfW,
          depth: depth * (0.4 + 0.6 * taper),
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

  // 2400 座高频冰岩微陨坑
  const craters = [];
  for (let i = 0; i < 2400; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    const r = u < 0.04 ? 0.018 + rand() * 0.016 : u < 0.24 ? 0.008 + rand() * 0.009 : 0.0038 + rand() * 0.0044;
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
      rimMul: 0.78 + rand() * 0.48,
    });
  }

  cachedBakeScene = { lattice, basins, faultSegs, craters };
  return cachedBakeScene;
}

function splatBasinToChunk(b, chunkH, chunkGouge, chunkIce, chunkDetail, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const TAU = Math.PI * 2;
  const py0 = Math.max(yStart, Math.floor(((b.latC - b.maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((b.latC + b.maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.18 || Math.sin(b.maxAng) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(b.maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((b.lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((b.lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * b.cx + y * b.cy + z * b.cz;
      if (dotC < b.cosRayMax) continue;
      const idx = rowOff + px;
      const det = chunkDetail[idx];
      const ang = Math.sqrt(Math.max(0, 2 * (1 - dotC)));
      const d = ang / b.radius + 0.10 * (det - 0.5);

      if (d < 1.55) {
        const bowl = 1 - smoothstep(0.32, 0.90, d);
        const terraceStep = smoothstep(0.56, 0.66, d) * (1 - smoothstep(0.76, 0.86, d)) * 0.25;
        const rim = soft((d - 0.95) * 14.5);
        const peak = soft(d * 6.2);
        const outer = soft((d - 1.14) * 5.0);
        chunkH[idx] += b.radius * (0.095 * rim - 0.135 * bowl + 0.088 * peak + 0.024 * outer + 0.032 * terraceStep);
        chunkIce[idx] += rim * 0.42 + peak * 0.28;
        if (bowl * 0.28 > chunkGouge[idx]) chunkGouge[idx] = bowl * 0.28;
      }
      if (d > 0.88 && d < 2.25) {
        const rx = x - b.cx * dotC;
        const ry = y - b.cy * dotC;
        const rz = z - b.cz * dotC;
        const lu = rx * b.tx + ry * b.ty + rz * b.tz;
        const lv = rx * b.bx + ry * b.by + rz * b.bz;
        const phiR = Math.atan2(lv, lu);
        const rayCos = Math.max(0, Math.cos(b.rayFreq * phiR + b.rayPhase + det * 3.8));
        const rc2 = rayCos * rayCos;
        const rc4 = rc2 * rc2;
        const rayFade = rc4 * rc4 * rc2 * smoothstep(2.25, 0.95, d);
        chunkIce[idx] += rayFade * 0.36;
        chunkH[idx] += rayFade * b.radius * 0.015;
      }
    }
  }
}

function splatCapsuleToChunk(seg, chunkH, chunkGouge, chunkIce, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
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
      const cut = Math.exp(-uCut * uCut * 1.75);
      const uSh = (uCut - 1.8) / 1.15;
      const shoulder = Math.exp(-uSh * uSh);
      const idx = rowOff + px;
      chunkH[idx] += shoulder * depth * 0.55 - cut * depth;
      if (cut * 0.78 > chunkGouge[idx]) chunkGouge[idx] = cut * 0.78;
      chunkIce[idx] += shoulder * 0.34;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkGouge, chunkIce, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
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
        chunkH[idx] += r * (0.24 * rim - 0.44 * bowl);
        chunkIce[idx] += rim * 0.22;
        if (bowl * 0.24 > chunkGouge[idx]) chunkGouge[idx] = bowl * 0.24;
      }
    }
  }
}

/** 分片烘焙 Horizon II 2048×1024 16-bit 刀锋精雕图 */
function bakeHorizonIIRows(scene, pixels, width, height, yStart, yEnd) {
  const { lattice, basins, faultSegs, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkGouge = new Float32Array(total);
  const chunkIce = new Float32Array(total);
  const chunkDetail = new Float32Array(total);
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

  // 1. 4 层高速 3D 连续晶格碎冰板块基底 + 两条地标大裂谷
  for (let py = yStart; py < yEnd; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const rowOff = (py - yStart) * width;

    for (let px = 0; px < width; px += 1) {
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const continent = n3Cpu(lattice, x * 3.16 + 7, y * 3.16 + 7, z * 3.16 + 7);
      const fold = n3Cpu(lattice, y * 9.7 + continent * 1.8, z * 9.7 + continent * 1.8, x * 9.7 + continent * 1.8);
      const detail = n3Cpu(lattice, z * 28.0 + fold, x * 28.0 + continent, y * 28.0 + fold);

      const rubble = 1 - Math.abs(2 * detail - 1);
      const scarpPhase = (detail * 2.7 + fold * 1.3) % 1;
      const scarp = 1 - Math.abs(2 * scarpPhase - 1);
      const terrace = Math.round(continent * 6.0) / 6.0;
      const bend = fold + 0.31 * (detail - 0.5);

      let altitude =
        (continent - 0.5) * 0.028 +
        (terrace - continent) * 0.010 +
        (fold - 0.5) * 0.024 +
        (rubble - 0.5) * 0.013 +
        (scarp - 0.5) * 0.0085;

      const lat = y * 0.86 + x * 0.42;
      const fissure = Math.abs(lat + 0.28 * z - 0.31 + 0.24 * (bend - 0.48));
      const fork = Math.abs(0.63 * y - 0.67 * x - 0.16 + 0.23 * (continent - 0.5) + 0.084 * (bend - 0.47));
      const edge = Math.min(fissure * 0.86, fork);

      let mainGouge = 0;
      let mainSpine = 0;
      if (edge < 0.18) {
        mainGouge = soft(edge * 68) + 0.32 * soft(edge * 22);
        mainSpine = soft((edge - 0.020) * 86);
      }
      const streaks = fold > 0.25 ? soft((Math.abs(Math.sin(19 * lat + 11 * continent + 2 * bend)) - 0.05) * 8) * smoothstep(0.25, 0.72, fold) : 0;

      altitude += -0.014 * mainGouge + 0.0085 * mainSpine - 0.0045 * streaks;
      const idx = rowOff + px;
      chunkH[idx] = altitude;
      chunkGouge[idx] = clamp(mainGouge * 0.82 + streaks * 0.38, 0, 1);
      chunkIce[idx] = 0.42 * continent + 0.24 * fold + 0.18 * rubble + 0.16 * scarp + mainSpine * 0.45;
      chunkDetail[idx] = detail;
    }
  }

  // 2. 极速包围盒泼溅：6 座盆地 + 24 条板块断裂缝网 + 2400 座高频微陨坑
  for (let i = 0; i < basins.length; i += 1) {
    splatBasinToChunk(basins[i], chunkH, chunkGouge, chunkIce, chunkDetail, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < faultSegs.length; i += 1) {
    splatCapsuleToChunk(faultSegs[i], chunkH, chunkGouge, chunkIce, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkGouge, chunkIce, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  // 3. 16-bit 高程编码写回 RGBA8
  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const i = rowOff + px;
      const hNorm = clamp((chunkH[i] + 0.075) / 0.16, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkGouge[i], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkIce[i], 0, 1) * 255);
    }
  }
}

/** 测试或外部按需同步验证烘焙 */
export function bakeHorizonIIAtlasSync(width = 256, height = 128) {
  const scene = getBakeScene();
  const pixels = new Uint8Array(width * height * 4);
  bakeHorizonIIRows(scene, pixels, width, height, 0, height);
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
          bakeHorizonIIRows(scene, pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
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
 * 判断当前 07 / 09 渲染目标是否为 Gargantua 星系 Horizon II (ghalo-ii)。
 */
export function isHorizonIIOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== SYSTEM_ID) return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== BODY_ID) return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== PARENT_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  return [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === ROUTE_ID,
  );
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.78, 0.53, 0.04));
  vLocalSun = normalize(vec3(dot(lightWorld, axisX), dot(lightWorld, axisY), dot(lightWorld, axisZ)));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uLattice;
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sq(float x) { return x * x; }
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
  vec2 uv = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uLattice, uv).rg;
  return mix(rg.r, rg.g, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), TAU) / TAU;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

float decode16(vec4 texel) {
  float q = (texel.r * 255.0 * 256.0 + texel.g * 255.0) / 65535.0;
  return q * 0.16 - 0.075;
}

float fetchAlt(vec3 p) {
  return decode16(texture2D(uReliefTex, dirToEquirect(normalize(p))));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 L = normalize(vLocalSun);
  vec3 viewDir = normalize(vLocalToEye);
  float ndotv = sat(dot(p, viewDir));
  float mu = dot(p, L);

  vec3 darkBasalt = srgbToLin(vec3(0.11, 0.16, 0.22));
  vec3 paleIce = srgbToLin(vec3(0.75, 0.87, 0.91));
  vec3 orangeRim = srgbToLin(vec3(1.0, 0.56, 0.24));

  if (uHasRelief < 0.5) {
    float cont = n3(p * 3.16 + 7.0);
    float fold = n3(p.yzx * 9.7 + cont * 1.8);
    float lat = p.y * 0.86 + p.x * 0.42;
    float fissure = abs(lat + 0.28 * p.z - 0.31 + 0.24 * (fold - 0.48));
    float gouge = exp(-sq(fissure * 68.0)) + 0.28 * exp(-sq(fissure * 19.0));
    float key = max(0.0, mu) * smoothstep(-0.09, 0.14, mu);
    vec3 albedo = mix(darkBasalt, paleIce, smoothstep(0.24, 0.78, 0.62 * cont + 0.38 * fold));
    albedo *= 1.0 - 0.78 * sat(gouge);
    float frost = spow(1.0 - ndotv, 3.2);
    vec3 keyColor = mix(srgbToLin(vec3(1.12, 0.82, 0.58)), srgbToLin(vec3(1.18, 1.24, 1.32)), sat(mu + 0.15));
    vec3 direct = keyColor * albedo * spow(key, 0.88) + orangeRim * frost * key * 1.35;
    vec3 fill = srgbToLin(vec3(0.04, 0.11, 0.18)) * (0.018 + 0.022 * sat(mu));
    gl_FragColor = vec4(max(direct + albedo * fill, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 texel = texture2D(uReliefTex, dirToEquirect(p));
  float vAlt = decode16(texel);
  float vGouge = texel.b;
  float vIce = texel.a;

  // 球面切平面 16-bit 中心差分微法线重建（对齐 2048×1024 像素，极区防拉丝温和过渡）
  vec3 upAxis = abs(p.y) > 0.88 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t = normalize(cross(upAxis, p));
  vec3 b = cross(p, t);
  float polarMix = smoothstep(0.86, 0.985, abs(p.y));
  float stepSize = mix(0.0019, 0.0044, polarMix);

  float hL = fetchAlt(p - t * stepSize);
  float hR = fetchAlt(p + t * stepSize);
  float hD = fetchAlt(p - b * stepSize);
  float hU = fetchAlt(p + b * stepSize);

  // 叠加片元级 3D 连续高频碎冰微颗粒法线扰动（消除模糊水彩斑块感）
  float m0 = n3(p * 78.0);
  float mT = (n3((p + t * 0.0038) * 78.0) - m0) * 0.012;
  float mB = (n3((p + b * 0.0038) * 78.0) - m0) * 0.012;
  float f0 = n3(p * 210.0);
  float fT = (n3((p + t * 0.0018) * 210.0) - f0) * 0.006;
  float fB = (n3((p + b * 0.0018) * 210.0) - f0) * 0.006;

  vec2 grad = vec2((hR - hL) / (2.0 * stepSize), (hU - hD) / (2.0 * stepSize));
  vec3 macroSlope = clamp(t * grad.x + b * grad.y, vec3(-2.4), vec3(2.4));
  vec3 microSlope = (t * (mT + fT) + b * (mB + fB)) * 24.0;
  vec3 N = normalize(p - (macroSlope * mix(2.2, 0.72, polarMix) + microSlope));

  // 邻域凹凸 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * vAlt - hL - hR - hD - hU) * 28.0), 0.36, 1.0);
  ao *= mix(1.0, 0.55, vGouge);

  // 8 步高反差短距光线步进自阴影
  float castShade = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float march = 0.0022;
    for (int i = 0; i < 8; i++) {
      float hRay = fetchAlt(p + L * march);
      float gap = vAlt + march * mu * 0.42 - hRay + 0.00018;
      castShade = min(castShade, smoothstep(-0.0024, 0.0005, gap));
      march *= 1.46;
    }
    castShade = mix(0.09, 1.0, castShade);
  }

  float microAlbedo = (m0 - 0.5) * 0.14 + (f0 - 0.5) * 0.09;
  float iceBlend = sat(vIce + microAlbedo + vAlt * 5.2);
  vec3 albedo = mix(darkBasalt, paleIce, smoothstep(0.14, 0.84, iceBlend));
  albedo *= 1.0 - 0.78 * vGouge;

  float rawNdl = max(0.0, dot(N, L));
  float key = mix(max(0.0, mu), rawNdl, 0.86) * castShade * smoothstep(-0.08, 0.10, mu);

  vec3 H = normalize(L + viewDir);
  float glint = spow(sat(dot(N, H)), 46.0) * smoothstep(0.24, 0.86, vIce);
  float frost = spow(1.0 - ndotv, 3.3);

  // ACES 压深暗部：低环境补光（0.015–0.028）+ Gargantua 吸积盘暖橙缘光
  vec3 fillDir = normalize(vec3(0.38, -0.34, 0.62));
  vec3 fill = srgbToLin(vec3(0.05, 0.13, 0.24)) * (0.015 + 0.020 * sat(dot(N, fillDir)));
  vec3 bounce = srgbToLin(vec3(0.16, 0.36, 0.62)) * frost * sat(p.x - 0.44 * p.y + 0.25) * 0.14;

  vec3 keyColor = mix(srgbToLin(vec3(1.16, 0.84, 0.58)), srgbToLin(vec3(1.18, 1.24, 1.32)), sat(mu + 0.14));
  vec3 direct = keyColor * (albedo * spow(key, 0.88) + glint * castShade * 0.46);
  direct += orangeRim * frost * (0.18 + 0.95 * key) * 1.15;

  vec3 linCol = (direct + albedo * (fill + bounce)) * ao;
  gl_FragColor = vec4(max(linCol, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Horizon II (ghalo-ii) 原生 07/09 真身球体 */
export function createHorizonIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const latticeTex = new THREE.DataTexture(
    getLatticeBytes(),
    LATTICE_SIZE,
    LATTICE_SIZE,
    THREE.RGBAFormat,
  );
  latticeTex.wrapS = THREE.RepeatWrapping;
  latticeTex.wrapT = THREE.RepeatWrapping;
  latticeTex.minFilter = THREE.LinearFilter;
  latticeTex.magFilter = THREE.LinearFilter;
  latticeTex.generateMipmaps = false;
  latticeTex.needsUpdate = true;

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 0, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.78, 0.53, 0.04).normalize() },
      uLattice: { value: latticeTex },
      uReliefTex: { value: reliefReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady && cachedReliefTex ? 1.0 : 0.0 },
    },
  });

  if (!reliefReady) {
    pendingMaterials.add(material);
    scheduleReliefUpgrade(THREE);
  }

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    latticeTex.dispose();
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ghalo-ii-native-globe';
  mesh.userData = {
    horizonIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  return mesh;
}
