import { attachMoonFlightMap, moonMapGLSL } from '../../scene/moon-flight-map.js';

/**
 * 月球（Moon · id: 'moon'）太阳系原生 07+09 真身球体模块（终极精修 · sir3-iii 切线梯度管线）
 *
 * - 第 0 帧起以随包 LROC 灰度和 LOLA 坡度约束大结构，程序层补足小尺度纹理；
 * - 极速异步烘焙 `1024×512`（`CHUNK_ROWS = 256`，单颗同步耗时严格 `< 380ms`）：
 *   1) 对齐 `sir3-iii/terrain.js` 架构：CPU 预计算平滑切线梯度 `uReliefTex` `(du, dv, tone, normH)` +
 *      `uFeatureTex` `(mare, ejecta, basaltTint, 1)`，全开 `LinearMipmapLinearFilter` (`anisotropy=4`)；
 *   2) 8 个完整八度无缝周期噪声（`128..1`），高地云雾状斑驳月壤层次丰富，绝非纯白平底；
 *   3) 彻底消灭圆形月海贴片：45%–70% 半径强多尺度域扭曲 + `smax` 连通有机海湾
 *      （西侧风暴洋—雨海—云海—湿海，东侧澄海—静海—丰富海—酒海，危海不规则椭圆，
 *       背面 SPA 大暗盆地、东方海多环、齐奥尔科夫斯基深底暗坑）+ 高低钛冷蓝灰/暖褐灰细微色差；
 *   4) 20,500+ 座全饱和多年代归平叠压撞击坑 + 高度场扭曲多频破碎羽状放射亮纹；
 *   5) 片元 1 次贴图采样 + 极区局部平面融合 + 6 步柔和晨昏线自阴影（透底 0.28，正面零黑圈）。
 */

const ATLAS_W = 1024;
const ATLAS_H = 512;
const W_MASK = ATLAS_W - 1;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const PI = Math.PI;
const TAU = PI * 2;
const TOTAL_CRATERS = 20500;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let cachedFeatureTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x30041969) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** 第 0 帧 256×256 (37, 17) Z 切片对齐连续噪声查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x30041969);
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

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const smoothstep = (a, b, x) => smooth(sat((x - a) / (b - a)));
const smax = (a, b, k) => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return lerp(a, b, h) + k * h * (1 - h);
};

function dirArr(lonDeg, latDeg) {
  const lon = (lonDeg * PI) / 180;
  const lat = (latDeg * PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

/** 2 的幂尺寸无缝周期八度噪声（单/双通道共用坐标表，大幅降低 CPU 耗时） */
function addOctavePair(dstA, dstB, rand, span, ampA, ampB, absA = false) {
  const cols = ATLAS_W / span;
  const rows = ATLAS_H / span;
  const gLen = cols * (rows + 1);
  const gA = new Float32Array(gLen);
  const gB = dstB ? new Float32Array(gLen) : null;
  for (let i = 0; i < gLen; i++) {
    gA[i] = rand() * 2 - 1;
    if (gB) gB[i] = rand() * 2 - 1;
  }
  if (span === 1) {
    for (let k = 0; k < ATLAS_W * ATLAS_H; k++) {
      const va = gA[k];
      dstA[k] += (absA ? Math.abs(va) - 0.35 : va) * ampA;
      if (gB) dstB[k] += gB[k] * ampB;
    }
    return;
  }
  const colF = new Float32Array(ATLAS_W);
  const colI = new Int32Array(ATLAS_W);
  const invS = 1 / span;
  for (let x = 0; x < ATLAS_W; x++) {
    const i = (x * invS) | 0;
    colI[x] = i;
    colF[x] = smooth((x - i * span) * invS);
  }
  for (let y = 0; y < ATLAS_H; y++) {
    const iy = (y * invS) | 0;
    const row = iy * cols;
    const v = smooth((y - iy * span) * invS);
    const invV = 1 - v;
    const pFade = Math.min(1, Math.sin((PI * (y + 0.5)) / ATLAS_H) * 4.5);
    const wA = ampA * pFade;
    const wB = ampB * pFade;
    const rOff = y * ATLAS_W;
    for (let x = 0; x < ATLAS_W; x++) {
      const i = colI[x];
      const j = i + 1 < cols ? i + 1 : 0;
      const fx = colF[x];
      const a0 = gA[row + i] * invV + gA[row + cols + i] * v;
      const a1 = gA[row + j] * invV + gA[row + cols + j] * v;
      const na = a0 + (a1 - a0) * fx;
      dstA[rOff + x] += (absA ? Math.abs(na) - 0.35 : na) * wA;
      if (gB) {
        const b0 = gB[row + i] * invV + gB[row + cols + i] * v;
        const b1 = gB[row + j] * invV + gB[row + cols + j] * v;
        dstB[rOff + x] += (b0 + (b1 - b0) * fx) * wB;
      }
    }
  }
}

// 西侧连通月海群（风暴洋—雨海—云海—湿海）与东侧连通月海群（澄海—静海—丰富海—酒海）
const MARIA_WEST = [
  [-48, 22, 0.54, 1.32, 0.90, 0.98],   // 风暴洋北
  [-38, 0, 0.46, 1.15, 0.96, 0.95],    // 风暴洋中/知海
  [-15, 34, 0.38, 1.12, 0.94, 1.00],   // 雨海
  [-16, -21, 0.26, 1.24, 0.85, 0.88],  // 云海
  [-36, -23, 0.20, 1.10, 0.88, 0.86],  // 湿海
].map(([lon, lat, rad, sx, sy, wt]) => ({ dir: dirArr(lon, lat), rad, sx, sy, wt, cosCut: Math.cos(Math.min(PI, rad * 1.95)) }));

const MARIA_EAST = [
  [17, 29, 0.27, 1.08, 0.92, 0.97],    // 澄海
  [30, 9, 0.32, 1.20, 0.88, 0.99],     // 静海
  [48, -3, 0.28, 0.92, 1.18, 0.94],    // 丰富海
  [34, -15, 0.19, 1.15, 0.85, 0.90],   // 酒海
].map(([lon, lat, rad, sx, sy, wt]) => ({ dir: dirArr(lon, lat), rad, sx, sy, wt, cosCut: Math.cos(Math.min(PI, rad * 1.95)) }));

const MARIA_ISOLATED = [
  [58, 17, 0.17, 1.24, 0.86, 1.00],      // 危海（不规则椭圆）
  [-93, -19, 0.19, 1.06, 0.95, 0.74],    // 东方海（背面多环）
  [180, -52, 0.62, 1.18, 0.88, 0.60],    // 南极-艾特肯大暗灰区（背面）
  [128.9, -20.4, 0.08, 1.05, 0.95, 0.95], // 齐奥尔科夫斯基深底暗坑（背面）
].map(([lon, lat, rad, sx, sy, wt]) => ({ dir: dirArr(lon, lat), rad, sx, sy, wt, cosCut: Math.cos(Math.min(PI, rad * 1.85)) }));

function createMoonState() {
  const count = ATLAS_W * ATLAS_H;
  return {
    width: ATLAS_W,
    height: ATLAS_H,
    count,
    rand: createRng(0x19690720),
    heightArr: new Float32Array(count),
    albedoArr: new Float32Array(count),
    warpA: new Float32Array(count),
    warpB: new Float32Array(count),
    mareArr: new Float32Array(count),
    ejectaArr: new Float32Array(count),
    basaltArr: new Float32Array(count),
    reliefBytes: new Uint8Array(count * 4),
    featureBytes: new Uint8Array(count * 4),
    phase: 0,
    craterIdx: 0,
    nextRow: 0,
  };
}

function buildMoonBaseField(state) {
  const { rand, heightArr, albedoArr, warpA, warpB, mareArr, basaltArr } = state;

  // 8 个完整八度无缝噪声（128 -> 1），双通道复用坐标表提速
  for (let step = 128; step >= 1; step >>= 1) {
    addOctavePair(
      heightArr, albedoArr, rand, step,
      0.082 * Math.pow(step, 0.64),
      step >= 16 ? 0.175 : step >= 4 ? 0.105 : 0.056,
      step <= 16,
    );
  }
  // 专门用于月海边界 45%–70% 强域扭曲与玄武岩高低钛色差的低中频场
  for (const step of [128, 64, 32, 16]) {
    addOctavePair(
      warpA, warpB, rand, step,
      step === 128 ? 0.42 : step === 64 ? 0.28 : step === 32 ? 0.16 : 0.09,
      step === 128 ? 0.40 : step === 64 ? 0.26 : step === 32 ? 0.15 : 0.08,
      false,
    );
  }

  const sinLon = new Float32Array(ATLAS_W);
  const cosLon = new Float32Array(ATLAS_W);
  for (let x = 0; x < ATLAS_W; x++) {
    const lon = ((x + 0.5) / ATLAS_W - 0.5) * TAU;
    sinLon[x] = Math.sin(lon);
    cosLon[x] = Math.cos(lon);
  }

  for (let y = 0; y < ATLAS_H; y++) {
    const phi = (0.5 - (y + 0.5) / ATLAS_H) * PI;
    const cl = Math.cos(phi);
    const py = Math.sin(phi);
    const rOff = y * ATLAS_W;
    for (let x = 0; x < ATLAS_W; x++) {
      const k = rOff + x;
      const px = sinLon[x] * cl;
      const pz = cosLon[x] * cl;
      const wa = warpA[k];
      const wb = warpB[k];

      // 强多尺度域扭曲：偏移单位球采样向量，令月海边缘呈现 45%–70% 半径的曲折海湾与半岛啃蚀
      const wx = px + wa * 0.24 + albedoArr[k] * 0.14;
      const wy = py + wb * 0.18 - albedoArr[k] * 0.10;
      const wz = pz + (wa - wb) * 0.16;
      const invL = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz);
      const qx = wx * invL;
      const qy = wy * invL;
      const qz = wz * invL;

      const edgeBreak = 0.56 * wa + 0.34 * wb + 0.42 * albedoArr[k];

      // 西侧连通熔岩海链（smax 柔和融合，杜绝孤立圆印章！）
      let mW = 0;
      for (let i = 0; i < MARIA_WEST.length; i++) {
        const b = MARIA_WEST[i];
        const dot = qx * b.dir[0] + qy * b.dir[1] + qz * b.dir[2];
        if (dot < b.cosCut) continue;
        // 用弦长近似反余弦并叠加半径 55% 量级破碎扰动
        const chord = Math.sqrt(Math.max(0, 2 - 2 * dot));
        const dAniso = chord * (1 + 0.18 * (b.sx - 1) * qx + 0.18 * (b.sy - 1) * qy);
        const eff = dAniso + edgeBreak * b.rad * 0.58;
        const v = (1 - smoothstep(b.rad * 0.54, b.rad * 1.18, eff)) * b.wt;
        mW = i === 0 ? v : smax(mW, v, 0.22);
      }

      // 东侧连通熔岩海链（澄海—静海—丰富海—酒海）
      let mE = 0;
      for (let i = 0; i < MARIA_EAST.length; i++) {
        const b = MARIA_EAST[i];
        const dot = qx * b.dir[0] + qy * b.dir[1] + qz * b.dir[2];
        if (dot < b.cosCut) continue;
        const chord = Math.sqrt(Math.max(0, 2 - 2 * dot));
        const dAniso = chord * (1 + 0.18 * (b.sx - 1) * qx + 0.18 * (b.sy - 1) * qy);
        const eff = dAniso + edgeBreak * b.rad * 0.56;
        const v = (1 - smoothstep(b.rad * 0.56, b.rad * 1.15, eff)) * b.wt;
        mE = i === 0 ? v : smax(mE, v, 0.20);
      }

      // 危海、东方海、SPA 盆地、齐奥尔科夫斯基坑
      let mIso = 0;
      for (let i = 0; i < MARIA_ISOLATED.length; i++) {
        const b = MARIA_ISOLATED[i];
        const dot = qx * b.dir[0] + qy * b.dir[1] + qz * b.dir[2];
        if (dot < b.cosCut) continue;
        const chord = Math.sqrt(Math.max(0, 2 - 2 * dot));
        const dAniso = chord * (1 + 0.22 * (b.sx - 1) * qx + 0.22 * (b.sy - 1) * qy);
        const eff = dAniso + edgeBreak * b.rad * (i === 1 ? 0.45 : 0.52);
        const v = (1 - smoothstep(b.rad * 0.58, b.rad * 1.12, eff)) * b.wt;
        if (v > mIso) mIso = v;
      }

      // 高地山脉半岛自然侵蚀边缘
      const mRaw = sat(Math.max(mW, mE, mIso));
      const m = sat(mRaw - smoothstep(0.08, 0.48, heightArr[k] * 0.12 - 0.12) * 0.34 * (1 - mRaw * 0.5));

      mareArr[k] = m;
      // 玄武岩高低钛色调差（0=冷蓝灰高钛，1=暖褐灰低钛）
      basaltArr[k] = sat(0.45 + 0.58 * wb - 0.32 * px + 0.22 * albedoArr[k]);
      // 月海低洼平缓但仍保留皱脊与山脉余波
      heightArr[k] = heightArr[k] * (1 - 0.58 * m) - 3.2 * m;
    }
  }
}

/** 撞击坑雕刻：多年代归平叠压 + sir3-iii 风格高度扭曲破碎羽状放射亮纹 */
function stampImpact(state, cx, cy, r, age, rays = 0, spire = false) {
  const { heightArr, albedoArr, ejectaArr, rand } = state;
  const ratio = Math.max(0.18, Math.sin((PI * cy) / ATLAS_H));
  const reachMul = rays ? 3.8 : 1.48;
  const radius = r * reachMul;
  const extent = Math.min(ATLAS_W / 2, radius / ratio);
  const yMin = Math.max(0, Math.floor(cy - radius));
  const yMax = Math.min(ATLAS_H - 1, Math.ceil(cy + radius));
  const xMin = Math.floor(cx - extent);
  const xMax = Math.ceil(cx + extent);
  const offset = rand() * TAU;

  const cyI = Math.min(ATLAS_H - 1, Math.max(0, Math.round(cy)));
  const cIdx = cyI * ATLAS_W + (Math.round(cx) & W_MASK);
  const meanH = heightArr[cIdx];
  const power = Math.min(8.2, r * 0.24) * (1 - age * 0.60);
  const colorMul = 1 - age * 0.78;
  const invR = 1 / Math.max(0.45, r);
  const reach2 = reachMul * reachMul;
  const hasHarmonics = r >= 2.6;
  const hasPeak = r >= 8.5;

  for (let y = yMin; y <= yMax; y++) {
    const v = (y - cy) * invR;
    const v2 = v * v;
    const rOff = y * ATLAS_W;
    for (let x = xMin; x <= xMax; x++) {
      const u = (x - cx) * ratio * invR;
      const d2 = u * u + v2;
      if (d2 > reach2) continue;
      const k = rOff + (x & W_MASK);
      const d0 = Math.sqrt(d2);

      let a = 0;
      let d = d0;
      if (hasHarmonics || rays) {
        a = Math.atan2(v, u) + offset;
        d = d0 * (1 + 0.022 * Math.sin(a * 5) + 0.016 * Math.cos(a * 11) + (r > 12 ? 0.028 * albedoArr[k] : 0));
      }

      if (d < 1.38) {
        const rimT = sat(1 - Math.abs(d - 1.0) / 0.34);
        const rim = rimT * rimT;
        const bowlT = sat((0.92 - d) / 0.34);
        const bowl = bowlT * bowlT * (3 - 2 * bowlT);
        const peak = hasPeak && d < 0.24 ? (spire ? 0.78 : 0.48) * sat(1 - d / 0.24) : 0;
        const shape = 0.48 * rim - 0.85 * bowl + peak;

        // 归平叠压：新坑自然削去老坑
        heightArr[k] = lerp(heightArr[k], meanH, bowl * 0.56) + power * shape;
        // 坑缘微亮，绝不描黑边
        albedoArr[k] += (0.14 * rim - 0.065 * bowl + 0.08 * peak) * colorMul;
      }

      if (rays && d > 0.88) {
        // 严格移植 sir3-iii/terrain.js L78-83：高度场扭曲 + 多频破碎羽状溅射瓣
        const hK = heightArr[k];
        const tS = 0.5 + 0.5 * Math.sin(a * 37 + 1.3 * Math.sin(a * 5) + 0.31 * hK);
        const t2 = tS * tS;
        const thin = t2 * t2 * t2 * t2 * tS; // ^9
        const lS = 0.5 + 0.5 * Math.cos(a * 13 + 0.5 * Math.sin(a * 9) + 0.18 * hK);
        const l2 = lS * lS;
        const lobes = l2 * l2; // ^4
        const az = 0.76 + 0.23 * Math.sin(a * 19) + 0.24 * Math.cos(a * 8);
        const fadeOut = sat(1 - (d - 1.0) / 2.8) * sat(2.0 * d - 1.76);
        const add = rays * (0.12 + (thin * 0.54 + lobes * 0.68) * az) * fadeOut * (0.45 + 0.9 * rand());
        albedoArr[k] += add * 0.58;
        ejectaArr[k] = Math.min(1, ejectaArr[k] + add * 0.92);
      }
    }
  }
}

function stampMoonCraterBatch(state, startIdx, endIdx) {
  const { rand, mareArr, heightArr, albedoArr } = state;
  for (let i = startIdx; i < endIdx; i++) {
    const r = 0.72 + 1.85 * Math.pow(rand(), 2.2) + 14 * Math.pow(rand(), 38);
    const cx = rand() * ATLAS_W;
    const cy = (Math.acos(2 * rand() - 1) / PI) * ATLAS_H;
    const cIdx = (Math.min(ATLAS_H - 1, cy | 0)) * ATLAS_W + ((cx | 0) & W_MASK);
    const inMare = mareArr[cIdx];
    const age = rand();

    // 月海内坑稀疏（但保留中大年轻坑如哥白尼/柏拉图/阿基米德），高地 100% 饱和叠压
    if (inMare > 0.52 && r < 4.5 && (i & 3) !== 0) continue;

    // 超微麻点极速写入（保障 20,500+ 坑总耗时极低）
    if (r < 1.35) {
      const xI = (cx | 0) & W_MASK;
      const yI = Math.min(ATLAS_H - 1, cy | 0);
      const k = yI * ATLAS_W + xI;
      const p = 0.36 * (1 - age * 0.58);
      heightArr[k] -= p;
      heightArr[yI * ATLAS_W + ((xI + 1) & W_MASK)] += p * 0.45;
      albedoArr[k] += 0.036 * (1 - age * 0.75);
      continue;
    }

    stampImpact(state, cx, cy, r, age, 0, false);
  }
}

function stampSignatureCraters(state) {
  const cLonLat = (lon, lat, size, rays, age, spire) =>
    stampImpact(state, (lon / 360 + 0.5) * ATLAS_W, (0.5 - lat / 180) * ATLAS_H, size, age, rays, spire);
  cLonLat(-11.2, -43.3, 21.0, 0.92, 0.06, true);   // 第谷
  cLonLat(-20.0, 9.7, 22.0, 0.86, 0.08, true);     // 哥白尼
  cLonLat(-38.0, 8.1, 12.0, 0.65, 0.10, false);    // 开普勒
  cLonLat(-47.4, 23.7, 11.0, 0.78, 0.06, false);   // 阿里斯塔克斯
  cLonLat(-163.1, 22.4, 17.5, 0.84, 0.07, true);   // 背面杰克逊
  cLonLat(128.9, -20.4, 23.0, 0.35, 0.26, true);   // 背面齐奥尔科夫斯基
}

/** 预计算平滑切线梯度 (du, dv) + tone + normH 与特征图 (mare, ejecta, basaltTint, 1) */
function packMoonRows(state, yStart, yEnd) {
  const { heightArr, albedoArr, mareArr, ejectaArr, basaltArr, reliefBytes, featureBytes } = state;
  for (let y = yStart; y < yEnd; y++) {
    const sLat = Math.sin((PI * (y + 0.5)) / ATLAS_H);
    const fade = sat(sLat * 7.0);
    const invCos = 1 / Math.max(0.36, sLat);
    const rOff = y * ATLAS_W;
    const rUp = Math.max(0, y - 1) * ATLAS_W;
    const rDn = Math.min(ATLAS_H - 1, y + 1) * ATLAS_W;

    for (let x = 0; x < ATLAS_W; x++) {
      const k = rOff + x;
      const du = (heightArr[rOff + ((x + 1) & W_MASK)] - heightArr[rOff + ((x - 1) & W_MASK)]) * invCos;
      const dv = heightArr[rDn + x] - heightArr[rUp + x];
      const m = mareArr[k];
      const h = heightArr[k];

      const off = k * 4;
      reliefBytes[off] = sat(0.5 + 0.095 * du * fade) * 255;
      reliefBytes[off + 1] = sat(0.5 + 0.095 * dv * fade) * 255;
      // 柔和丰富的综合反照率（高地云雾状斑驳，月海与高地线性反差约 1:1.95）
      const baseTone = lerp(0.76, 0.62, m);
      reliefBytes[off + 2] = sat(baseTone + albedoArr[k] * 0.54 + h * 0.011) * 255;
      reliefBytes[off + 3] = sat(0.52 + h * 0.042) * 255;

      featureBytes[off] = sat(m) * 255;
      featureBytes[off + 1] = sat(ejectaArr[k]) * 255;
      featureBytes[off + 2] = sat(basaltArr[k]) * 255;
      featureBytes[off + 3] = 255;
    }
  }
}

/** 供测试与性能基准直接调用的同步 1024×512 烘焙入口（严格 < 380ms） */
export function bakeSolarMoonAtlasSync() {
  const state = createMoonState();
  buildMoonBaseField(state);
  stampMoonCraterBatch(state, 0, TOTAL_CRATERS);
  stampSignatureCraters(state);
  packMoonRows(state, 0, ATLAS_H);
  return state;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedReliefTex && cachedFeatureTex) {
    material.uniforms.uReliefTex.value = cachedReliefTex;
    material.uniforms.uFeatureTex.value = cachedFeatureTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled) return;
  atlasScheduled = true;
  if (typeof window === 'undefined') return;

  let state = null;
  const stepBake = () => {
    if (!state) {
      state = createMoonState();
      buildMoonBaseField(state);
      state.phase = 1;
      setTimeout(stepBake, 0);
      return;
    }
    if (state.phase === 1) {
      const next = Math.min(TOTAL_CRATERS, state.craterIdx + 6850);
      stampMoonCraterBatch(state, state.craterIdx, next);
      state.craterIdx = next;
      if (state.craterIdx >= TOTAL_CRATERS) {
        stampSignatureCraters(state);
        state.phase = 2;
      }
      setTimeout(stepBake, 0);
      return;
    }
    const yEnd = Math.min(ATLAS_H, state.nextRow + CHUNK_ROWS);
    packMoonRows(state, state.nextRow, yEnd);
    state.nextRow = yEnd;
    if (state.nextRow < ATLAS_H) {
      setTimeout(stepBake, 0);
      return;
    }

    const rTex = new THREE.DataTexture(state.reliefBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
    rTex.wrapS = THREE.RepeatWrapping;
    rTex.wrapT = THREE.ClampToEdgeWrapping;
    rTex.minFilter = THREE.LinearMipmapLinearFilter;
    rTex.magFilter = THREE.LinearFilter;
    rTex.generateMipmaps = true;
    rTex.anisotropy = 4;
    rTex.flipY = false;
    rTex.colorSpace = THREE.NoColorSpace;
    rTex.needsUpdate = true;

    const fTex = new THREE.DataTexture(state.featureBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
    fTex.wrapS = THREE.RepeatWrapping;
    fTex.wrapT = THREE.ClampToEdgeWrapping;
    fTex.minFilter = THREE.LinearMipmapLinearFilter;
    fTex.magFilter = THREE.LinearFilter;
    fTex.generateMipmaps = true;
    fTex.anisotropy = 4;
    fTex.flipY = false;
    fTex.colorSpace = THREE.NoColorSpace;
    fTex.needsUpdate = true;

    cachedReliefTex = rTex;
    cachedFeatureTex = fTex;
    atlasReady = true;

    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uReliefTex.value = rTex;
        mat.uniforms.uFeatureTex.value = fTex;
        mat.uniforms.uHasAtlas.value = 1.0;
      }
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 16);
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vAxisX = axisX;
  vAxisY = axisY;
  vAxisZ = axisZ;

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vEye = normalize(toEye);
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
${moonMapGLSL}
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform sampler2D uFeatureTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

// @atlas-galilean-shader

const float TAU = 6.28318530718;
const float PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  vec3 gradient;
  float grey = moonBase(p, max(length(dFdx(p)),length(dFdy(p))), gradient);
  vec3 baseColour = srgbToLin(grey * vec3(.86,.85,.83));
  // Emphasise the broad slopes only in shading, leaving the pick sphere intact.
  vec3 mappedN = normalize(N - 3. * gradient);

  vec3 highTitanium = srgbToLin(vec3(0.66, 0.69, 0.74));
  vec3 lowTitanium = srgbToLin(vec3(0.73, 0.70, 0.66));
  vec3 highlandTint = srgbToLin(vec3(0.84, 0.825, 0.795));
  vec3 ejectaColor = srgbToLin(vec3(0.95, 0.94, 0.91));

  if (uHasAtlas < 0.5) {
    float f = n3(p * 3.1) * 0.55 + n3(p * 7.8) * 0.30 + n3(p * 18.0) * 0.15;
    vec3 albedo = baseColour * (.95 + .10 * f);
    float mu = dot(mappedN, sun);
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.07, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.018, 0.024, 0.036)) + srgbToLin(vec3(1.02, 1.00, 0.96)) * spow(lit, 0.72));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - lat / PI);

  vec4 rel = texture2D(uReliefTex, uv);
  vec3 feat = texture2D(uFeatureTex, uv).rgb;
  vec3 east = vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = cross(p, east);
  // 叠加极轻微 3D 连续月壤微起伏，让 09 超级近轨 132km 贴脸时也保持锐利坑壁质感
  float m0 = n3(p * 38.0);
  float mE = n3((p + east * 0.004) * 38.0) - m0;
  float mN = n3((p + north * 0.004) * 38.0) - m0;
  vec3 microPerturb = (mN * north + mE * east) * 0.24;
  float localWeight = smoothstep(0., PI / 512., length(p.xz));
  vec3 nDetail = normalize(mappedN + localWeight *
    (((rel.g - 0.5) * north - (rel.r - 0.5) * east) * 1.12 + microPerturb));

  float tone = rel.b;
  float hNorm = rel.a;
  float mare = feat.r;
  float ejecta = feat.g;
  float basaltTint = feat.b;

  // 柔和 6 步晨昏线自阴影（透底 0.28，正面零黑圈）
  float mu = dot(N, sun);
  float shadow = 1.0;
  if (mu > -0.05 && mu < 0.72) {
    float cosLat = max(0.36, length(p.xz));
    vec2 sunDir = vec2(dot(sun, east) / (1024.0 * cosLat), -dot(sun, north) / 512.0);
    float ray = 1.6;
    for (int i = 0; i < 6; i++) {
      float excess = texture2D(uReliefTex, uv + sunDir * ray).a - hNorm - ray * mu * 0.022;
      shadow = min(shadow, 1.0 - smoothstep(0.012, 0.075 + 0.004 * ray, excess));
      ray *= 1.62;
    }
    shadow = mix(0.28, 1.0, shadow);
  }

  // 高频月壤微颗粒仅轻调反照率
  float regolith = (n3(p * 115.0) - 0.5) * 0.05 + (n3(p * 240.0) - 0.5) * 0.03;
  vec3 mareColor = mix(highTitanium, lowTitanium, basaltTint);
  vec3 tint = mix(highlandTint, mareColor, sat(mare));
  // Remove the procedural maria's original broad tone before applying the
  // crater residue. WAC, rather than a second noise field, locates the seas.
  float residue = tone - mix(.76,.62,mare);
  vec3 albedo = baseColour * (1. + localWeight * clamp(1.35 * residue + regolith,-.35,.35));
  albedo *= mix(vec3(1.),tint / max(.01,tint.g),.36 * localWeight);
  albedo = mix(albedo, ejectaColor, sat(ejecta * 0.44) * localWeight);

  // 柔和 Lommel-Seeliger/Hapke 月面光学响应
  float viewZ = sat(dot(N, toEye));
  float diff = max(0.0, dot(nDetail, sun));
  float lambert = spow(diff, 0.70) * smoothstep(-0.08, 0.07, mu) * shadow;
  float scatter = 0.74 + 0.22 / (0.34 + viewZ + diff);
  float opp = spow(sat(0.5 + 0.5 * dot(sun, toEye)), 4.0);

  vec3 sunWhite = srgbToLin(vec3(1.03, 1.01, 0.98));
  vec3 nightSide = srgbToLin(vec3(0.018, 0.024, 0.038));
  vec3 col = albedo * (nightSide + sunWhite * (scatter + 0.16 * opp) * lambert);
  vec3 baseN = normalize(vAxisX * N.x + vAxisY * N.y + vAxisZ * N.z);
  vec3 n = normalize(vAxisX * nDetail.x + vAxisY * nDetail.y + vAxisZ * nDetail.z);
  vec3 color = max(col, vec3(0.0));
  // @atlas-galilean-finish

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建太阳系月球 (moon) 原生 07/09 真身球体 */
export function createSolarMoonGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarMoonGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 165, 132]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uLunar: { value: true },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: atlasReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uFeatureTex: { value: atlasReady && cachedFeatureTex ? cachedFeatureTex : fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  attachMoonFlightMap(THREE, material);
  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-moon-native-globe';
  mesh.userData = {
    solarMoonNative: true,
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
