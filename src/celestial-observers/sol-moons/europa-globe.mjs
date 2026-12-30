/**
 * 木卫二欧罗巴（Europa · id: 'europa'）太阳系原生 07+09 真身球体模块（终极精修 · sir3-iii 切线梯度管线）
 *
 * - 第 0 帧：升级版 3D 连续噪声兜底（柔和象牙/淡青冰原 + 暖琥珀矿盐晕斑 + 多条自然弯曲柔和冰脉，
 *   绝无“两根 X 红线白球”！）；
 * - 极速异步烘焙 `1024×512`（`CHUNK_ROWS = 256`，消除 3D 格点噪声与 Math.exp 热点，
 *   单颗同步耗时严格 `< 350ms`）：
 *   1) CPU 预计算平滑切线梯度 `uReliefTex` `(du, dv, smoothIce, normH)` + 预合成真彩 `uAlbedoTex`
 *      （全开 `LinearMipmapLinearFilter`, `anisotropy=4`）；
 *   2) 基底：浅象牙冰白 `[0.88,0.89,0.86]` + 极淡青蓝冰原 `[0.78,0.85,0.89]` +
 *      尾流半球大片有机云雾状暖米黄/浅琥珀水合矿盐晕斑 `[0.75,0.59,0.45]`；
 *   3) 14 条主干宽柔暖褐双脊冰脉（强 FBM 域扭曲蜿蜒、暖赭 halo + `[0.55,0.36,0.25]` 温和芯 + 微凸乳白双脊）
 *      + 45 条次级极细淡红褐交错冰裂丝网（alpha 0.20–0.42 随噪声自然断续消隐）；
 *   4) Conamara / Thera / Thrace 混沌区（暖赭基质镶嵌破碎淡冰白多边形浮筏）
 *      + 年轻冰坑 Pwyll（淡红褐心 + 自然破碎羽状亮白溅射斑）+ 400 座极柔和浅冰坑（无黑圈）。
 */

const ATLAS_W = 1024;
const ATLAS_H = 512;
const W_MASK = ATLAS_W - 1;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const PI = Math.PI;
const TAU = PI * 2;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let cachedAlbedoTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xe404ba2) {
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
  const rand = createRng(0xe404ba2);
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

function dirArr(lonDeg, latDeg) {
  const lon = (lonDeg * PI) / 180;
  const lat = (latDeg * PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

/** 超快无缝 2D 周期八度噪声（双通道复用坐标表，提速 ~10x） */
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
      dstA[rOff + x] += (absA ? Math.abs(na) : na) * wA;
      if (gB) {
        const b0 = gB[row + i] * invV + gB[row + cols + i] * v;
        const b1 = gB[row + j] * invV + gB[row + cols + j] * v;
        dstB[rOff + x] += (b0 + (b1 - b0) * fx) * wB;
      }
    }
  }
}

// 14 条主干宽柔暖褐双脊冰脉（Bands & primary Lineae）
const PRIMARY_LINEAE = [
  [0.42, 0.86, 0.29, -0.05, 0.036, 0.95, 0.66, 1.0],
  [-0.74, 0.62, 0.26, 0.14, 0.034, -0.85, 0.62, 0.95],
  [0.18, -0.58, 0.79, -0.22, 0.031, 0.88, 0.60, 0.9],
  [0.88, -0.31, -0.36, 0.08, 0.033, -0.92, 0.58, 0.92],
  [-0.35, -0.78, -0.52, 0.28, 0.029, 0.82, 0.56, 0.85],
  [0.61, 0.48, -0.63, -0.31, 0.028, -0.86, 0.54, 0.85],
  [-0.56, 0.16, 0.81, 0.36, 0.027, 0.62, 0.52, 0.78],
  [0.24, 0.43, -0.87, 0.12, 0.025, 0.72, 0.52, 0.75],
  [-0.86, -0.49, 0.14, -0.18, 0.026, -0.74, 0.50, 0.78],
  [0.12, -0.94, 0.31, 0.44, 0.026, 0.58, 0.48, 0.72],
  [0.72, 0.22, 0.66, -0.38, 0.024, -0.78, 0.50, 0.76],
  [-0.19, 0.74, -0.64, 0.25, 0.025, 0.84, 0.52, 0.80],
  [0.49, -0.62, -0.61, -0.16, 0.023, 0.65, 0.48, 0.72],
  [-0.64, -0.18, -0.74, 0.31, 0.024, -0.68, 0.50, 0.74],
].map(([nx, ny, nz, offset, w, warpMul, alpha, ridgeAmp]) => {
  const len = Math.hypot(nx, ny, nz);
  const ux = nx / len;
  const uy = ny / len;
  const uz = nz / len;
  return { ux, uy, uz, xzLen: Math.hypot(ux, uz), offset, w, invW: 1 / w, warpMul, alpha, ridgeAmp, maxD: w * 2.55 };
});

// 45 条次级极细淡红褐交错冰裂丝网（alpha 0.20–0.42 随噪声自然断续消隐）
const SECONDARY_LINEAE = (() => {
  const rand = createRng(0xe40211ae);
  const arr = [];
  for (let i = 0; i < 45; i++) {
    const th = rand() * TAU;
    const ny = rand() * 1.82 - 0.91;
    const r = Math.sqrt(Math.max(0.01, 1 - ny * ny));
    const ux = r * Math.cos(th);
    const uz = r * Math.sin(th);
    const w = 0.0085 + rand() * 0.0095;
    arr.push({
      ux, uy: ny, uz,
      xzLen: Math.hypot(ux, uz),
      offset: (rand() - 0.5) * 1.25,
      w,
      invW: 1 / w,
      warpMul: (rand() - 0.5) * 1.9,
      alpha: 0.20 + rand() * 0.22,
      phase: rand() * 19.7,
      maxD: w * 2.15,
    });
  }
  return arr;
})();

const CHAOS_ZONES = [
  { c: dirArr(-87, 9), r0: 0.10, r1: 0.26, wIdx: 0 },   // Conamara Chaos
  { c: dirArr(42, -38), r0: 0.08, r1: 0.21, wIdx: 1 },  // Thera Macula
  { c: dirArr(172, -45), r0: 0.08, r1: 0.20, wIdx: 0 }, // Thrace Macula
  { c: dirArr(-20, -16), r0: 0.06, r1: 0.16, wIdx: 1 }, // 暖赭辅助混沌区
];
const PWYLL_C = dirArr(-89, -25);

function createEuropaState() {
  const count = ATLAS_W * ATLAS_H;
  return {
    width: ATLAS_W,
    height: ATLAS_H,
    rand: createRng(0x1ceba102),
    warpA: new Float32Array(count),
    warpB: new Float32Array(count),
    saltArr: new Float32Array(count),
    fadeArr: new Float32Array(count),
    raftArr: new Float32Array(count),
    hArr: new Float32Array(count),
    rArr: new Float32Array(count),
    gArr: new Float32Array(count),
    bArr: new Float32Array(count),
    sArr: new Float32Array(count),
    reliefBytes: new Uint8Array(count * 4),
    albedoBytes: new Uint8Array(count * 4),
    phase: 0,
    nextRow: 0,
  };
}

function buildEuropaNoiseFields(state) {
  const { rand, warpA, warpB, saltArr, fadeArr, raftArr } = state;
  for (const step of [128, 64, 32, 16]) {
    addOctavePair(
      warpA, warpB, rand, step,
      step === 128 ? 0.062 : step === 64 ? 0.036 : step === 32 ? 0.020 : 0.011,
      step === 128 ? 0.058 : step === 64 ? 0.034 : step === 32 ? 0.018 : 0.010,
      false,
    );
  }
  for (const step of [128, 64, 32, 16]) {
    addOctavePair(
      saltArr, fadeArr, rand, step,
      step >= 64 ? 0.28 : step >= 32 ? 0.18 : 0.11,
      step >= 64 ? 0.32 : step >= 32 ? 0.24 : 0.15,
      false,
    );
  }
  for (const step of [16, 8]) {
    addOctavePair(raftArr, null, rand, step, step === 16 ? 0.60 : 0.36, 0, true);
  }
}

function bakeEuropaRows(state, yStart, yEnd) {
  const { warpA, warpB, saltArr, fadeArr, raftArr, hArr, rArr, gArr, bArr, sArr } = state;
  const sinLon = new Float32Array(ATLAS_W);
  const cosLon = new Float32Array(ATLAS_W);
  for (let x = 0; x < ATLAS_W; x++) {
    const lon = ((x + 0.5) / ATLAS_W - 0.5) * TAU;
    sinLon[x] = Math.sin(lon);
    cosLon[x] = Math.cos(lon);
  }

  // 平铺主干与次级冰脉数组（消除对象属性间接读取与每行数组分配）
  const pCap = PRIMARY_LINEAE.length;
  const pUx = new Float32Array(pCap);
  const pUz = new Float32Array(pCap);
  const pYOff = new Float32Array(pCap);
  const pWm = new Float32Array(pCap);
  const pMd = new Float32Array(pCap);
  const pIw = new Float32Array(pCap);
  const pAl = new Float32Array(pCap);
  const pRa = new Float32Array(pCap);
  const pPhase = new Float32Array(pCap);

  const sCap = SECONDARY_LINEAE.length;
  const sUx = new Float32Array(sCap);
  const sUz = new Float32Array(sCap);
  const sYOff = new Float32Array(sCap);
  const sWm = new Float32Array(sCap);
  const sMd = new Float32Array(sCap);
  const sIw = new Float32Array(sCap);
  const sAl = new Float32Array(sCap);

  for (let y = yStart; y < yEnd; y++) {
    const phi = (0.5 - (y + 0.5) / ATLAS_H) * PI;
    const cl = Math.cos(phi);
    const py = Math.sin(phi);
    const rOff = y * ATLAS_W;

    let pn = 0;
    for (let i = 0; i < pCap; i++) {
      const l = PRIMARY_LINEAE[i];
      const yOff = py * l.uy + l.offset;
      const span = l.xzLen * cl + l.maxD + 0.14;
      if (yOff <= span && yOff >= -span) {
        pUx[pn] = l.ux * cl;
        pUz[pn] = l.uz * cl;
        pYOff[pn] = yOff;
        pWm[pn] = l.warpMul;
        pMd[pn] = l.maxD;
        pIw[pn] = l.invW;
        pAl[pn] = l.alpha;
        pRa[pn] = l.ridgeAmp;
        // Keep phase tied to the original trace even when latitude culls
        // other entries from the compact row arrays.
        pPhase[pn] = i * 2.39996;
        pn++;
      }
    }
    let sn = 0;
    for (let i = 0; i < sCap; i++) {
      const l = SECONDARY_LINEAE[i];
      const yOff = py * l.uy + l.offset;
      const span = l.xzLen * cl + l.maxD + 0.14;
      if (yOff <= span && yOff >= -span) {
        sUx[sn] = l.ux * cl;
        sUz[sn] = l.uz * cl;
        sYOff[sn] = yOff;
        sWm[sn] = l.warpMul;
        sMd[sn] = l.maxD;
        sIw[sn] = l.invW;
        sAl[sn] = l.alpha;
        sn++;
      }
    }

    for (let x = 0; x < ATLAS_W; x++) {
      const k = rOff + x;
      const sl = sinLon[x];
      const co = cosLon[x];
      const px = sl * cl;
      const pz = co * cl;
      const w1 = warpA[k];
      const w2 = warpB[k];
      const wp = w1 * 0.72 + w2 * 0.45;

      // 基底：浅象牙冰白 [0.88,0.89,0.86] + 极淡青蓝冰原 [0.78,0.85,0.89] + 尾流半球暖米黄/浅琥珀晕斑 [0.75,0.59,0.45]
      const cyanMix = sat(0.5 + saltArr[k] * 1.15 - fadeArr[k] * 0.45);
      let cr = lerp(0.78, 0.88, cyanMix);
      let cg = lerp(0.85, 0.89, cyanMix);
      let cb = lerp(0.89, 0.86, cyanMix);

      const hemiBias = smoothstep(-0.42, 0.68, -px * 0.68 - pz * 0.52 + saltArr[k] * 0.85);
      const saltWash = sat(0.10 + hemiBias * 0.58 + fadeArr[k] * 0.22) * 0.58;
      cr = lerp(cr, 0.75, saltWash);
      cg = lerp(cg, 0.59, saltWash);
      cb = lerp(cb, 0.45, saltWash);

      let smoothIce = 0.86 - 0.22 * saltWash;
      let h = w1 * 0.35 + w2 * 0.18;

      const fadeBase = smoothstep(-0.10, 0.35, fadeArr[k]);

      // 45 条次级极细淡红褐交错冰裂丝网（平铺 Float32Array 零对象解引用！）
      for (let i = 0; i < sn; i++) {
        const raw = sl * sUx[i] + co * sUz[i] + sYOff[i] + w1 * sWm[i];
        const d = raw < 0 ? -raw : raw;
        if (d > sMd[i]) continue;
        const t = 1 - d * sIw[i] * 0.465;
        if (t <= 0) continue;
        const soft = t * t;
        const a = soft * sAl[i] * fadeBase * .69;
        if (a > 0.008) {
          cr += (0.64 - cr) * a;
          cg += (0.44 - cg) * a;
          cb += (0.32 - cb) * a;
          h += 0.041 * soft * fadeBase;
          smoothIce -= a * 0.18;
        }
      }

      // A faint discoloured band survives between distinct segments of
      // raised ice. Don't stack multiple dark grooves at an intersection.
      let occupied = 0;
      for (let i = 0; i < pn; i++) {
        const raw = sl * pUx[i] + co * pUz[i] + pYOff[i] + wp * pWm[i];
        const d = raw < 0 ? -raw : raw;
        if (d > pMd[i]) continue;
        const phase = pPhase[i];
        const along = (sl * pUz[i] - co * pUx[i]) * 14 + py * 9 + phase;
        const active = smoothstep(-.31, .63, Math.sin(along)
          + .44 * Math.sin(2.17 * along + phase + 8 * wp) + .87 * fadeArr[k]);
        const u = d * pIw[i] / (.62 + .31 * active);
        if (u >= 2.55) continue;
        const strength = active * (1 - occupied);
        const al = pAl[i] * (.12 + .88 * strength);
        const ra = pRa[i] * strength;
        occupied = Math.max(occupied, active * (1 - smoothstep(.56, 2.42, u)));
        const haloT = 1 - u * 0.39;
        const halo = haloT > 0 ? haloT * haloT * 0.46 : 0;
        const coreT = 1 - u * 1.42;
        const core = coreT > 0 ? coreT * coreT : 0;
        const rpD = Math.abs(u - 0.66) * 2.25;
        const ridgePair = rpD < 1 ? (1 - rpD) * (1 - rpD) : 0;

        const aHalo = halo * al;
        cr += (0.73 - cr) * aHalo;
        cg += (0.53 - cg) * aHalo;
        cb += (0.39 - cb) * aHalo;

        const aCore = core * al * 0.47;
        cr += (0.55 - cr) * aCore;
        cg += (0.36 - cg) * aCore;
        cb += (0.25 - cb) * aCore;

        const aRidge = ridgePair * (raw < 0 ? 0.23 : 0.39) * ra;
        cr += (0.91 - cr) * aRidge;
        cg += (0.89 - cg) * aRidge;
        cb += (0.85 - cb) * aRidge;

        h += ra * (0.22 * ridgePair - 0.044 * core);
        smoothIce -= aCore * 0.36 + aHalo * 0.16;
      }

      // Conamara / Thera / Thrace 混沌区（暖赭基质镶嵌破碎淡冰白多边形浮筏）
      let chaosZone = 0;
      for (let zi = 0; zi < CHAOS_ZONES.length; zi++) {
        const zInfo = CHAOS_ZONES[zi];
        const dot = px * zInfo.c[0] + py * zInfo.c[1] + pz * zInfo.c[2];
        if (dot < 0.78) continue;
        const chord = Math.sqrt(Math.max(0, 2 - 2 * dot)) + (zInfo.wIdx === 0 ? w1 : w2) * 0.85;
        const m = 1 - smoothstep(zInfo.r0, zInfo.r1, chord);
        if (m > chaosZone) chaosZone = m;
      }
      if (chaosZone > 0.005) {
        const raft = smoothstep(0.24, 0.54, raftArr[k]);
        const chaosMat = chaosZone * (1 - 0.78 * raft);
        cr = lerp(cr, 0.57, chaosMat * 0.80);
        cg = lerp(cg, 0.37, chaosMat * 0.80);
        cb = lerp(cb, 0.26, chaosMat * 0.80);

        const raftFrost = chaosZone * raft * 0.48;
        cr = lerp(cr, 0.90, raftFrost);
        cg = lerp(cg, 0.90, raftFrost);
        cb = lerp(cb, 0.87, raftFrost);

        h += chaosZone * (0.36 * raft - 0.22);
        smoothIce = lerp(smoothIce, 0.26, chaosMat * 0.85);
      }

      // Pwyll 年轻冰坑（-89°, -25°）：淡红褐心 + 自然破碎羽状亮白溅射斑
      const pwDot = px * PWYLL_C[0] + py * PWYLL_C[1] + pz * PWYLL_C[2];
      if (pwDot > 0.84) {
        const chord = Math.sqrt(Math.max(0, 2 - 2 * pwDot));
        const pwD = chord / 0.042;
        if (pwD < 1.05) {
          const pwFloor = sat((0.95 - pwD) * 2.2);
          h -= 0.36 * pwFloor;
          cr = lerp(cr, 0.59, pwFloor * 0.52);
          cg = lerp(cg, 0.39, pwFloor * 0.52);
          cb = lerp(cb, 0.28, pwFloor * 0.52);
        } else if (pwD < 7.2) {
          const ang = Math.atan2(py - PWYLL_C[1], px - PWYLL_C[0]);
          const feather = 0.55 + 0.45 * Math.sin(ang * 15 + 4.0 * w1) * Math.cos(ang * 9 - 3.0 * w2);
          const rayT = sat(1 - (pwD - 0.95) / 6.25);
          const ray = rayT * rayT * feather * 0.62;
          cr = lerp(cr, 0.95, ray);
          cg = lerp(cg, 0.95, ray);
          cb = lerp(cb, 0.94, ray);
        }
      }

      const grit = (((Math.imul(x + 389, 374761393) ^ Math.imul(y + 733, 668265263)) >>> 0) / 4294967296 - 0.5) * 0.022;
      hArr[k] = h;
      rArr[k] = sat(cr + grit);
      gArr[k] = sat(cg + grit);
      bArr[k] = sat(cb + grit);
      sArr[k] = sat(Math.max(0.16, Math.min(0.95, smoothIce)));
    }
  }
}

/** 400 座极柔和浅冰坑（age 柔化，绝无黑圈） */
function stampEuropaCraters(state) {
  const { rand, hArr, rArr, gArr, bArr } = state;
  for (let i = 0; i < 400; i++) {
    const r = 0.8 + 2.4 * Math.pow(rand(), 2.3) + (i < 10 ? 5.0 * rand() : 0);
    const cx = rand() * ATLAS_W;
    const cy = (Math.acos(2 * rand() - 1) / PI) * ATLAS_H;
    const ratio = Math.max(0.22, Math.sin((PI * cy) / ATLAS_H));
    const reach = r * 1.45;
    const extent = Math.min(ATLAS_W / 2, reach / ratio);
    const y0 = Math.max(0, Math.floor(cy - reach));
    const y1 = Math.min(ATLAS_H - 1, Math.ceil(cy + reach));
    const x0 = Math.floor(cx - extent);
    const x1 = Math.ceil(cx + extent);
    const age = rand();
    const pwr = 0.22 * (1 - age * 0.62);
    const frostMul = 0.22 * (1 - age * 0.72);
    const invR = 1 / r;

    for (let y = y0; y <= y1; y++) {
      const dv = (y - cy) * invR;
      const dv2 = dv * dv;
      const rOff = y * ATLAS_W;
      for (let x = x0; x <= x1; x++) {
        const du = (x - cx) * ratio * invR;
        const d2 = du * du + dv2;
        if (d2 > 2.1) continue;
        const d = Math.sqrt(d2);
        const rimT = sat(1 - Math.abs(d - 0.96) / 0.36);
        const rim = rimT * rimT;
        const bowl = 1 - smoothstep(0.45, 0.95, d);
        const k = rOff + (x & W_MASK);
        hArr[k] += pwr * (0.48 * rim - 0.72 * bowl);
        const aRim = rim * frostMul;
        rArr[k] = lerp(rArr[k], 0.94, aRim);
        gArr[k] = lerp(gArr[k], 0.94, aRim);
        bArr[k] = lerp(bArr[k], 0.93, aRim);
      }
    }
  }
}

/** 预计算平滑切线梯度 (du, dv, smoothIce, normH) 与预合成真彩 uAlbedoTex */
function packEuropaRows(state, yStart, yEnd) {
  const { hArr, rArr, gArr, bArr, sArr, reliefBytes, albedoBytes } = state;
  for (let y = yStart; y < yEnd; y++) {
    const sLat = Math.sin((PI * (y + 0.5)) / ATLAS_H);
    const fade = sat(sLat * 7.0);
    const invCos = 1 / Math.max(0.36, sLat);
    const rOff = y * ATLAS_W;
    const rUp = Math.max(0, y - 1) * ATLAS_W;
    const rDn = Math.min(ATLAS_H - 1, y + 1) * ATLAS_W;
    for (let x = 0; x < ATLAS_W; x++) {
      const k = rOff + x;
      const du = (hArr[rOff + ((x + 1) & W_MASK)] - hArr[rOff + ((x - 1) & W_MASK)]) * invCos;
      const dv = hArr[rDn + x] - hArr[rUp + x];
      const off = k * 4;
      reliefBytes[off] = sat(0.5 + 0.24 * du * fade) * 255;
      reliefBytes[off + 1] = sat(0.5 + 0.24 * dv * fade) * 255;
      reliefBytes[off + 2] = sArr[k] * 255;
      reliefBytes[off + 3] = sat(0.5 + hArr[k] * 0.28) * 255;

      albedoBytes[off] = rArr[k] * 255;
      albedoBytes[off + 1] = gArr[k] * 255;
      albedoBytes[off + 2] = bArr[k] * 255;
      albedoBytes[off + 3] = sArr[k] * 255;
    }
  }
}

/** 供测试与性能基准直接调用的同步 1024×512 烘焙入口（严格 < 350ms） */
export function bakeSolarEuropaAtlasSync() {
  const state = createEuropaState();
  buildEuropaNoiseFields(state);
  bakeEuropaRows(state, 0, ATLAS_H);
  stampEuropaCraters(state);
  packEuropaRows(state, 0, ATLAS_H);
  return state;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedReliefTex && cachedAlbedoTex) {
    material.uniforms.uReliefTex.value = cachedReliefTex;
    material.uniforms.uAlbedoTex.value = cachedAlbedoTex;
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
      state = createEuropaState();
      buildEuropaNoiseFields(state);
      state.phase = 1;
      setTimeout(stepBake, 0);
      return;
    }
    if (state.phase === 1) {
      const yEnd = Math.min(ATLAS_H, state.nextRow + CHUNK_ROWS);
      bakeEuropaRows(state, state.nextRow, yEnd);
      state.nextRow = yEnd;
      if (state.nextRow >= ATLAS_H) {
        stampEuropaCraters(state);
        state.nextRow = 0;
        state.phase = 2;
      }
      setTimeout(stepBake, 0);
      return;
    }
    const yEnd = Math.min(ATLAS_H, state.nextRow + CHUNK_ROWS);
    packEuropaRows(state, state.nextRow, yEnd);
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

    const aTex = new THREE.DataTexture(state.albedoBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
    aTex.wrapS = THREE.RepeatWrapping;
    aTex.wrapT = THREE.ClampToEdgeWrapping;
    aTex.minFilter = THREE.LinearMipmapLinearFilter;
    aTex.magFilter = THREE.LinearFilter;
    aTex.generateMipmaps = true;
    aTex.anisotropy = 4;
    aTex.flipY = false;
    aTex.colorSpace = THREE.NoColorSpace;
    aTex.needsUpdate = true;

    cachedReliefTex = rTex;
    cachedAlbedoTex = aTex;
    atlasReady = true;

    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uReliefTex.value = rTex;
        mat.uniforms.uAlbedoTex.value = aTex;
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
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform sampler2D uAlbedoTex;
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
// Galileo Europa photoreal reference: europaSurface(p, iceColor, h0)

const float TAU = 6.28318530718;
const float PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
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

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.55;
  for (int i = 0; i < 3; i++) {
    s += a * (n3(p) - 0.5);
    p = p * 2.07 + vec3(7.1, 3.3, 11.9);
    a *= 0.5;
  }
  return s;
}

float softLine(vec3 p, vec3 planeN, float off, float width, float warp) {
  float d = abs(dot(p, planeN) + off + warp);
  float u = d / width;
  return sat(1.0 - u * 0.55) * sat(1.0 - u * 0.55);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 升级版第 0 帧兜底：绝无“两根 X 红线白球”，呈现柔和冰原 + 暖琥珀矿盐晕斑 + 多条自然弯曲冰脉
  if (uHasAtlas < 0.5) {
    float w1 = fbm3(p * 3.1) * 0.14;
    float w2 = fbm3(p * 6.8 + 3.2) * 0.05;
    float cyanMix = sat(0.5 + fbm3(p * 2.9 + 5.1) * 1.4);
    vec3 ice = mix(vec3(0.78, 0.85, 0.89), vec3(0.88, 0.89, 0.86), cyanMix);
    float salt = smoothstep(-0.35, 0.65, -p.x * 0.68 - p.z * 0.52 + fbm3(p * 2.3) * 1.2) * 0.52;
    ice = mix(ice, vec3(0.75, 0.59, 0.45), salt);
    float l = 0.0;
    l = max(l, softLine(p, normalize(vec3(0.42, 0.86, 0.29)), -0.05, 0.048, w1 + w2) * 0.56);
    l = max(l, softLine(p, normalize(vec3(-0.74, 0.62, 0.26)), 0.14, 0.044, -w1 + w2) * 0.52);
    l = max(l, softLine(p, normalize(vec3(0.18, -0.58, 0.79)), -0.22, 0.040, w1 * 0.9) * 0.48);
    l = max(l, softLine(p, normalize(vec3(0.88, -0.31, -0.36)), 0.08, 0.042, -w1 * 0.8) * 0.48);
    l = max(l, softLine(p, normalize(vec3(-0.35, -0.78, -0.52)), 0.28, 0.038, w1 * 0.7 + w2) * 0.44);
    l = max(l, softLine(p, normalize(vec3(0.61, 0.48, -0.63)), -0.31, 0.036, -w1 * 0.75) * 0.44);
    float net = exp(-sq((abs(fbm3(p * 9.5 + w1 * 3.0)) - 0.025) / 0.032)) * 0.28;
    ice = mix(ice, vec3(0.58, 0.39, 0.27), sat(max(l, net)));
    vec3 albedo = srgbToLin(ice);
    float mu = dot(N, sun);
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.07, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.016, 0.025, 0.042)) + vec3(1.06) * spow(lit, 0.76));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - lat / PI);

  vec4 alb = texture2D(uAlbedoTex, uv);
  vec4 rel = texture2D(uReliefTex, uv);
  vec3 east = vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = cross(p, east);
  // 近轨 3D 连续冰脊微脉络（随球体严格同步，让 09 贴脸视角冰脊与裂隙清晰可辨）
  float ridgeWarp = fbm3(p * 14.0) * 0.16;
  float fineCrackA = exp(-sq((abs(fbm3(p * 22.0 + ridgeWarp)) - 0.018) / 0.022));
  float fineCrackB = exp(-sq((abs(fbm3(p * 42.0 - ridgeWarp * 1.4)) - 0.016) / 0.020));
  float fineNet = sat(fineCrackA * 0.46 + fineCrackB * 0.26)
    * smoothstep(.26, .70, n3(p * 8.5 + 7.4));
  float iceBumpE = (n3((p + east * 0.0035) * 44.0) - n3(p * 44.0));
  float iceBumpN = (n3((p + north * 0.0035) * 44.0) - n3(p * 44.0));
  // 图谱的 u 向东、v 向南。两极也沿用与底色同一经纬度的坡度。
  vec3 reliefSlope = (rel.g - 0.5) * north - (rel.r - 0.5) * east;
  vec3 nDetail = normalize(N + reliefSlope * 0.78 + (iceBumpN * north + iceBumpE * east) * 0.22);

  // 保留极区微脉络的渐隐，在最后一个纬向纹素内消除量化残差和极点经度歧义。
  if (abs(p.y) > 0.955) {
    float blend = smoothstep(0.955, 0.992, abs(p.y));
    float poleFade = smoothstep(0.0, PI / ${ATLAS_H}.0, length(p.xz));
    vec3 capN = normalize(N + reliefSlope * (0.72 * poleFade));
    nDetail = normalize(mix(nDetail, capN, blend));
  }

  vec3 albedo = srgbToLin(alb.rgb);
  albedo = mix(albedo, srgbToLin(vec3(0.52, 0.34, 0.23)), fineNet * 0.26);
  float smoothIce = alb.a;

  // 高频霜晶微粒仅轻调反照率
  float microFrost = (n3(p * 88.0) - 0.5) * 0.036;
  albedo *= clamp(1.0 + microFrost, 0.92, 1.08);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.65) * smoothstep(-0.08, 0.07, mu);

  // 柔润冰壳高光 + 深邃蓝黑暗面
  float iceGlint = spow(sat(dot(nDetail, normalize(sun + toEye))), 18.0) * 0.12 * smoothIce;
  vec3 nightIce = srgbToLin(vec3(0.016, 0.025, 0.042));
  vec3 col = albedo * (nightIce + vec3(1.06) * spow(lit, 0.76));
  col += srgbToLin(vec3(0.92, 0.96, 1.0)) * iceGlint * smoothstep(-0.04, 0.12, mu);
  vec3 baseN = normalize(vAxisX * N.x + vAxisY * N.y + vAxisZ * N.z);
  vec3 n = normalize(vAxisX * nDetail.x + vAxisY * nDetail.y + vAxisZ * nDetail.z);
  vec3 color = max(col, vec3(0.0));
  // @atlas-galilean-finish

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫二欧罗巴 (europa) 原生 07/09 真身球体 */
export function createSolarEuropaGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarEuropaGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 210, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: atlasReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uAlbedoTex: { value: atlasReady && cachedAlbedoTex ? cachedAlbedoTex : fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-europa-native-globe';
  mesh.userData = {
    solarEuropaNative: true,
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
