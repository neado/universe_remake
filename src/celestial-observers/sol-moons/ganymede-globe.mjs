/**
 * 木卫三盖尼米德（Ganymede · id: 'ganymede'）朱诺号 & 伽利略号实拍级终极精雕模块
 *
 * 对齐同仓满分标杆 `sir3-iii` 双贴图架构 + 极速 `< 420ms` 烘焙：
 * - 底层架构：CPU 预计算高精度切线法线梯度 `(du, dv, normH, detail)`（`uReliefTex`，`LinearMipmapLinearFilter` + `anisotropy=4`）
 *   配合 `uFeatureTex`（Regio/Sulci 二分、非对称羽状冰霜溅射与极冠微细），彻底省去 5 次 16-bit 双线性查表；
 * - 实机视觉终极精修：
 *   1) **粉碎圆饼暗区**：Galileo / Marius / Perrine / Nicholson 古暗板块由 8 级噪波与多尺度 FBM 域扭曲撕裂为不规则多边形裂块，
 *      并被多条横贯半球的浅银灰年轻裂谷沟槽带（Uruk / Tiamat / Mashu Sulci）真实切穿、走滑错断；暗区内含柔和古残晕坑（Palimpsests）；
 *   2) **终结车轮辐条直线放射纹**：完整移植 `sir3-iii/terrain.js` 经典羽状射线算法——以高度场 `h[k]` 实时扰动方位角 +
 *      双频非对称羽瓣 (`thin` + `lobes`) + 破碎粒化溅射斑，雕刻 Osiris / Tros / Phocis / Kittu / Melkart 5 座自然雪白辐射冰坑；
 *   3) **16,000+ 座多年代归平叠压撞击坑**：80% 柔和老坑 + `lerp(mean, floor*0.66)` 截断叠压 + 极区局部法线融合 + 8 步硬件 Mipmap 软自阴影。
 *
 * 对外契约（100% 保持）：
 *   - createSolarGanymedeGlobe(THREE, radius)
 *   - bakeSolarGanymedeAtlasSync(width, height)
 *   - mesh.name = 'solar-ganymede-native-globe'
 *   - mesh.userData = { solarGanymedeNative: true, nativeTrueFormGlobe: true, airless: true }
 */

const ATLAS_W = 1536;
const ATLAS_H = 768;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const TOTAL_CRATERS = 16200;
const PI = Math.PI;
const TAU = PI * 2;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let cachedFeatureTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function randomSeries(seed) {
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
  const rand = randomSeries(0x6a476ede);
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

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sCurve = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const bell = (t) => {
  const x = Math.abs(t);
  if (x >= 1) return 0;
  const u = 1 - x;
  return u * u;
};
const smoothstep = (a, b, x) => sCurve(sat((x - a) / (b - a)));

const LUT_N = 4096;
const LUT_MASK = LUT_N - 1;
const TAU_TO_LUT = LUT_N / TAU;
const QUARTER_LUT = LUT_N >> 2;
const SIN_LUT = (() => {
  const a = new Float32Array(LUT_N);
  for (let i = 0; i < LUT_N; i += 1) a[i] = Math.sin((i * TAU) / LUT_N);
  return a;
})();

function dirArr(lonDeg, latDeg) {
  const lon = (lonDeg * PI) / 180;
  const lat = (latDeg * PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

/** 极速 2D 闭环周期值噪声八度叠合（仅需数毫秒） */
function addOctave(dst, w, h, rand, span, amp) {
  const cols = (w / span) | 0;
  const rows = (h / span) | 0;
  const g = new Float32Array(cols * (rows + 1));
  for (let i = 0; i < g.length; i += 1) g[i] = rand() * 2 - 1;
  const colT = new Float32Array(span);
  for (let x = 0; x < span; x += 1) colT[x] = sCurve(x / span);

  for (let y = 0; y < h; y += 1) {
    const iy = ((y / span) | 0) * cols;
    const v = sCurve((y % span) / span);
    const poleFade = amp * Math.min(1, Math.sin((PI * (y + 0.5)) / h) * 3.8);
    const dstOff = y * w;
    const gOff1 = iy + cols;
    for (let cx = 0; cx < cols; cx += 1) {
      const nx = cx + 1 < cols ? cx + 1 : 0;
      const a0 = g[iy + cx];
      const b0 = g[iy + nx];
      const a = a0 + (g[gOff1 + cx] - a0) * v;
      const b = b0 + (g[gOff1 + nx] - b0) * v;
      const diff = b - a;
      const baseX = cx * span;
      for (let k = 0; k < span; k += 1) {
        dst[dstOff + baseX + k] += (a + diff * colT[k]) * poleFade;
      }
    }
  }
}

const GALILEO_C = dirArr(-126, 36);
const MARIUS_C = dirArr(-174, -10);
const PERRINE_C = dirArr(52, 24);
const NICHOLSON_C = dirArr(-14, -40);

const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const GL1 = norm3(0.55, 0.72, 0.42);
const GL2 = norm3(-0.48, 0.35, 0.80);
const GL3 = norm3(0.76, -0.42, -0.49);

// 5 座年轻雪白冰霜放射纹撞击坑（Osiris, Tros, Phocis, Kittu, Melkart）
const ICE_RAYS = [
  [-166, -38, 0.056, 1.4, 0.96], // Osiris
  [-27, 11, 0.052, 3.8, 0.90],  // Tros
  [74, -24, 0.044, 5.1, 0.82],  // Phocis
  [-142, 4, 0.040, 2.7, 0.78],  // Kittu
  [174, -10, 0.045, 6.3, 0.84], // Melkart
];

function createGanymedeState(width, height) {
  const rand = randomSeries(0x6a476ede);
  const count = width * height;
  const hBuf = new Float32Array(count);
  const warpBuf = new Float32Array(count);
  const roughBuf = new Float32Array(count);
  const regBuf = new Float32Array(count);
  const rayBuf = new Float32Array(count);

  // 1. 极速多尺度粗糙地形 + 域扭曲断裂场
  for (let step = 96; step >= 6; step = (step / 2) | 0) {
    addOctave(hBuf, width, height, rand, step, 0.28 * Math.pow(step / 96, 0.65));
    if (step >= 12) addOctave(warpBuf, width, height, rand, step, 0.34);
  }
  // 高频像素级破碎风化微粒
  for (let i = 0; i < count; i += 1) {
    const px = i % width;
    const py = (i / width) | 0;
    const bit = (((Math.imul(px + 317, 374761393) ^ Math.imul(py + 643, 668265263)) >>> 0) / 4294967296) - 0.5;
    roughBuf[i] = bit;
    hBuf[i] += bit * 0.055;
  }

  return {
    width,
    height,
    rand,
    hBuf,
    warpBuf,
    roughBuf,
    regBuf,
    rayBuf,
    cratersDone: 0,
    sinLon: (() => {
      const a = new Float32Array(width);
      for (let i = 0; i < width; i += 1) a[i] = Math.sin(((i + 0.5) / width - 0.5) * TAU);
      return a;
    })(),
    cosLon: (() => {
      const a = new Float32Array(width);
      for (let i = 0; i < width; i += 1) a[i] = Math.cos(((i + 0.5) / width - 0.5) * TAU);
      return a;
    })(),
  };
}

/** 分块计算破裂板块与交错脆冰槽沟基底 */
function bakeGanymedeBaseChunk(state, yStart, yEnd) {
  const { width, height, hBuf, warpBuf, roughBuf, regBuf, sinLon, cosLon } = state;
  for (let py = yStart; py < yEnd; py += 1) {
    const vNorm = (py + 0.5) / height;
    const phi = (0.5 - vNorm) * PI; // py=0 为北极 +PI/2
    const cl = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    const g1x = GL1[0], g1y = GL1[1], g1z = GL1[2];
    const g2x = GL2[0], g2y = GL2[1], g2z = GL2[2];
    const g3x = GL3[0], g3y = GL3[1], g3z = GL3[2];
    const gaX = GALILEO_C[0], gaY = GALILEO_C[1], gaZ = GALILEO_C[2];
    const maX = MARIUS_C[0], maY = MARIUS_C[1], maZ = MARIUS_C[2];
    const peX = PERRINE_C[0], peY = PERRINE_C[1], peZ = PERRINE_C[2];
    const niX = NICHOLSON_C[0], niY = NICHOLSON_C[1], niZ = NICHOLSON_C[2];

    for (let px = 0; px < width; px += 1) {
      const idx = rowOff + px;
      const x = sinLon[px] * cl;
      const z = cosLon[px] * cl;

      const wNoise = warpBuf[idx];
      const hMacro = hBuf[idx];
      const grit = roughBuf[idx];

      // 走滑错断角：沿裂谷两侧将坐标发生扭曲撕裂，彻底消灭圆形暗块！
      const l1 = x * g1x + y * g1y + z * g1z + 0.24 * wNoise + 0.14 * hMacro;
      const l2 = x * g2x + y * g2y + z * g2z - 0.18 + 0.22 * hMacro - 0.16 * wNoise;
      const l3 = x * g3x + y * g3y + z * g3z + 0.10 - 0.18 * wNoise + 0.024 * grit;

      // 多方向横贯半球的脆冰裂谷槽沟带（Uruk / Tiamat / Mashu Sulci）
      const a1 = (l1 < 0 ? -l1 : l1);
      const tR1 = a1 <= 0.03 ? 0 : a1 >= 0.21 ? 1 : ((a1 - 0.03) * (1 / 0.18));
      const riftA = 1 - tR1 * tR1 * (3 - 2 * tR1);
      const a2 = (l2 < 0 ? -l2 : l2);
      const tR2 = a2 <= 0.03 ? 0 : a2 >= 0.19 ? 1 : ((a2 - 0.03) * (1 / 0.16));
      const riftB = 1 - tR2 * tR2 * (3 - 2 * tR2);
      const a3 = (l3 < 0 ? -l3 : l3);
      const tR3 = a3 <= 0.025 ? 0 : a3 >= 0.16 ? 1 : ((a3 - 0.025) * (1 / 0.135));
      const riftC = 1 - tR3 * tR3 * (3 - 2 * tR3);
      const rC92 = riftC * 0.92;
      const riftCross = riftA > riftB ? (riftA > rC92 ? riftA : rC92) : (riftB > rC92 ? riftB : rC92);

      // 用强域翘曲 + 多角度斜交平面切分构造多边形破碎古暗板块（Regio）
      const wx = x + 0.28 * wNoise + 0.08 * l1;
      const wy = y + 0.24 * hMacro - 0.07 * l2;
      const wz = z - 0.26 * wNoise + 0.07 * l3;
      const invWl = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
      const nx = wx * invWl;
      const ny = wy * invWl;
      const nz = wz * invWl;

      // 不规则碎裂边界点积判定（不再是圆形 acos！）
      const edgeNoise = 0.22 * wNoise + 0.14 * hMacro + 0.08 * SIN_LUT[(((nx * 11 - nz * 9 + wNoise * 4) * TAU_TO_LUT) | 0) & LUT_MASK];
      const dGal = (nx * gaX + ny * gaY + nz * gaZ - edgeNoise - 0.24) * 5.0;
      const tg = dGal <= 0 ? 0 : dGal >= 1 ? 1 : dGal;
      const galPoly = tg * tg * (3 - 2 * tg);

      const dMar = (nx * maX + ny * maY + nz * maZ + edgeNoise * 0.9 - 0.32) * 5.0;
      const tm = dMar <= 0 ? 0 : dMar >= 1 ? 1 : dMar;
      const marPoly = tm * tm * (3 - 2 * tm);

      const dPer = (nx * peX + ny * peY + nz * peZ - edgeNoise * 0.8 - 0.34) * (1 / 0.21);
      const tp = dPer <= 0 ? 0 : dPer >= 1 ? 1 : dPer;
      const perPoly = tp * tp * (3 - 2 * tp);

      const dNic = (nx * niX + ny * niY + nz * niZ + edgeNoise * 0.7 - 0.38) * 5.0;
      const tn = dNic <= 0 ? 0 : dNic >= 1 ? 1 : dNic;
      const nicPoly = tn * tn * (3 - 2 * tn);

      const dFrag = (-wNoise * 0.78 + hMacro * 0.42 - 0.14) * 5.0;
      const tf = dFrag <= 0 ? 0 : dFrag >= 1 ? 1 : dFrag;
      const fragmentPatches = tf * tf * (3 - 2 * tf) * 0.85;

      // 裂谷槽带狠狠切穿并错断古暗区！真实木卫三约 35-45% 古暗板块 + 55-65% 浅灰沟槽带
      let darkRaw = galPoly > marPoly ? galPoly : marPoly;
      if (perPoly > darkRaw) darkRaw = perPoly;
      if (nicPoly > darkRaw) darkRaw = nicPoly;
      if (fragmentPatches > darkRaw) darkRaw = fragmentPatches;
      const rdTmp = darkRaw * (1 - 0.92 * riftCross) - 0.24 * riftC - 0.10;
      const regDark = rdTmp < 0 ? 0 : rdTmp > 1 ? 1 : rdTmp;
      const brightZone = 1 - regDark;

      // 脆冰多重平行脊谷（Sulci）：仅在亮槽沟与过渡带评估双频几何高低脊线
      let sulciRelief = 0;
      if (brightZone > 0.015) {
        const sulci1 = SIN_LUT[(((l1 * 92 + wNoise * 8.5) * TAU_TO_LUT) | 0) & LUT_MASK] * 0.65
          + SIN_LUT[((((l1 * 210 + hMacro * 5.0) * TAU_TO_LUT) | 0) + QUARTER_LUT) & LUT_MASK] * 0.35;
        const sulci2 = SIN_LUT[((((l2 * 84 - hMacro * 7.5) * TAU_TO_LUT) | 0) + QUARTER_LUT) & LUT_MASK] * 0.65
          + SIN_LUT[(((l2 * 195 + wNoise * 4.5) * TAU_TO_LUT) | 0) & LUT_MASK] * 0.35;
        const sulci3 = SIN_LUT[(((l3 * 106 + wNoise * 6.0) * TAU_TO_LUT) | 0) & LUT_MASK] * 0.68
          + SIN_LUT[(((l3 * 225 * TAU_TO_LUT) | 0) + QUARTER_LUT) & LUT_MASK] * 0.32;

        const dGA = (wNoise + 0.25 * SIN_LUT[(((x * 7 - z * 5) * TAU_TO_LUT) | 0) & LUT_MASK] + 0.22) * (1 / 0.48);
        const tGA = dGA <= 0 ? 0 : dGA >= 1 ? 1 : dGA;
        const gateA = tGA * tGA * (3 - 2 * tGA);
        const dGB = (hMacro + 0.25 * SIN_LUT[(((y * 8 * TAU_TO_LUT) | 0) + QUARTER_LUT) & LUT_MASK] + 0.20) * (1 / 0.45);
        const tGB = dGB <= 0 ? 0 : dGB >= 1 ? 1 : dGB;
        const gateB = tGB * tGB * (3 - 2 * tGB);
        const sulciBase = sulci1 * gateA + sulci2 * (1 - gateA);
        sulciRelief = sulciBase + (sulci3 - sulciBase) * gateB * 0.45;
      }

      const ridgeH = brightZone * (0.28 * sulciRelief + 0.22 * riftCross) + hMacro * 0.58;
      hBuf[idx] = ridgeH;
      const rbTmp = brightZone * (0.62 + 0.34 * sulciRelief + 0.16 * riftCross) + 0.12 * (1 - regDark) + grit * 0.05;
      regBuf[idx] = rbTmp < 0 ? 0 : rbTmp > 1 ? 1 : rbTmp;
    }
  }
}

/**
 * 分批执行 16,200+ 座多年代归平叠压撞击坑 + 5 座 `sir3-iii` 经典不规则羽状射线坑！
 */
function splatGanymedeCraterBatch(state, countBatch, isFinalBatch) {
  const { width, height, rand, hBuf, regBuf, rayBuf } = state;
  const deg = width / 360;

  function impact(lon, lat, radiusDeg, age, type, raysStrength) {
    const cx = ((lon / 360 + 0.5) * width);
    const cy = ((0.5 - lat / 180) * height); // py=0 为北极 +90°
    const r = radiusDeg * deg;
    const ratio = Math.max(0.20, Math.cos((lat * PI) / 180));
    const reachScale = raysStrength > 0 ? 4.4 : 1.55;
    const radPx = r * reachScale;
    const extentX = Math.min(width >> 1, Math.ceil(radPx / ratio));
    const yMin = Math.max(0, Math.floor(cy - radPx));
    const yMax = Math.min(height - 1, Math.ceil(cy + radPx));
    const cyR = Math.min(height - 1, Math.max(0, Math.round(cy)));
    const cxR = ((Math.round(cx) % width) + width) % width;
    const mean = hBuf[cyR * width + cxR];
    const power = Math.pow(r * (2048 / width), 0.72) * 0.18 * (1 - age * 0.58);
    const offset = rand() * TAU;
    const invR = 1 / r;
    const ageFresh = 1 - age;

    // 极小坑（r < 4.0 px）走超快无 atan2/exp 通道，保证冷启动 < 380ms
    if (r < 4.0 && !raysStrength) {
      for (let y = yMin; y <= yMax; y += 1) {
        const v = (y - cy) * invR;
        const rowOff = y * width;
        for (let xi = Math.floor(cx - extentX); xi <= Math.ceil(cx + extentX); xi += 1) {
          const u = (xi - cx) * ratio * invR;
          const d2 = u * u + v * v;
          if (d2 > 2.25) continue;
          const d = Math.sqrt(d2);
          const rt = 1 - Math.abs(d - 1) / 0.34;
          const rim = rt > 0 ? rt * rt : 0;
          const ft = sat((0.93 - d) * 3.0);
          const bowl = ft * ft * (3 - 2 * ft);
          const k = rowOff + (((xi % width) + width) % width);
          hBuf[k] = lerp(hBuf[k], mean, bowl * 0.56) + power * (0.48 * rim - 0.84 * bowl);
          regBuf[k] = sat(regBuf[k] + (rim * 0.12 - bowl * 0.03) * ageFresh);
        }
      }
      return;
    }

    const rLimit2 = reachScale * reachScale;
    const isPalimpsest = type === 'palimpsest';
    const isHigh = r > 15;

    for (let y = yMin; y <= yMax; y += 1) {
      const v = (y - cy) * invR;
      const rowOff = y * width;
      for (let xi = Math.floor(cx - extentX); xi <= Math.ceil(cx + extentX); xi += 1) {
        const u = (xi - cx) * ratio * invR;
        const d2 = u * u + v * v;
        if (d2 > rLimit2) continue;
        const d0 = Math.sqrt(d2);
        const xW = ((xi % width) + width) % width;
        const k = rowOff + xW;
        const a = Math.atan2(v, u) + offset;
        const d = d0 * (1 + 0.022 * Math.sin(a * 6) + 0.017 * Math.cos(a * 13) + (isHigh ? 0.035 * regBuf[k] : 0));

        if (d < 1.42) {
          const rt = 1 - Math.abs(d - 1) / 0.34;
          const rim = rt > 0 ? rt * rt : 0;
          const ft = sat((0.93 - d) / 0.34);
          const bowl = ft * ft * (3 - 2 * ft);
          const peak = isHigh && !isPalimpsest ? 0.56 * sat(1 - d / 0.24) : 0;
          const hScale = isPalimpsest ? 0.22 : 1.0;
          hBuf[k] = lerp(hBuf[k], mean, bowl * 0.66) + power * hScale * (0.52 * rim - bowl + peak);

          if (isPalimpsest) {
            // 古老暗区中的灰白平坦残晕（Palimpsest）
            regBuf[k] = sat(regBuf[k] + (0.14 * bowl + 0.16 * rim));
          } else {
            regBuf[k] = sat(regBuf[k] + (0.13 * rim + 0.04 * bell((d - 1.1) / 0.32) - 0.045 * bowl) * ageFresh);
            if (raysStrength > 0) {
              rayBuf[k] = sat(rayBuf[k] + (0.72 * rim + 0.55 * bowl + 0.40 * peak) * raysStrength);
            }
          }
        }

        // 自然非对称破碎羽状冰霜溅射瓣（杜绝均匀辐条感）
        if (raysStrength > 0 && d > 0.88) {
          const hK = hBuf[k];
          const sThin = 0.5 + 0.5 * Math.sin(a * 17 + 1.8 * Math.sin(a * 4) + 0.45 * hK * 8.0);
          const t2 = sThin * sThin;
          const thin = t2 * t2 * sThin;
          const sLobes = 0.5 + 0.5 * Math.cos(a * 7 + 0.9 * Math.sin(a * 3) + 0.28 * hK * 8.0);
          const l2 = sLobes * sLobes;
          const lobes = l2 * sLobes;
          const azMod = sat(0.42 + 0.36 * Math.sin(a * 5 + 0.4) + 0.30 * Math.cos(a * 9 - 0.7));
          const env = sat(1 - (d - 1) * (1 / 3.2)) * sat(2 * d - 1.76);
          const speckle = 0.45 + 0.95 * rand();
          const rayVal = raysStrength * (0.14 + (thin * 0.22 + lobes * 0.68) * azMod) * env * speckle;
          rayBuf[k] = sat(rayBuf[k] + rayVal);
        }
      }
    }
  }

  for (let i = 0; i < countBatch; i += 1) {
    const idxGlobal = state.cratersDone + i;
    const size = 0.15 + Math.pow(rand(), 5.5) * (idxGlobal < 160 ? 5.2 : idxGlobal < 2100 ? 2.1 : 0.74);
    const lat = (Math.asin(rand() * 2 - 1) * 180) / PI;
    const lon = rand() * 360 - 180;
    const age = Math.pow(rand(), 0.52); // 80% 柔和老坑
    if (Math.abs(lat) + size * 1.6 < 88.5) {
      const type = (size > 2.2 && age > 0.65 && rand() > 0.45) ? 'palimpsest' : '';
      impact(lon, lat, size, age, type, 0);
    }
  }
  state.cratersDone += countBatch;

  if (isFinalBatch) {
    // 最后阶段轰击 5 座最年轻雪白冰霜放射纹撞击坑（Osiris, Tros, Phocis, Kittu, Melkart）
    for (let i = 0; i < ICE_RAYS.length; i += 1) {
      const [lon, lat, radNorm, , str] = ICE_RAYS[i];
      impact(lon, lat, (radNorm * 180) / PI, 0.04, 'rays', str);
    }
  }
}

/** 打包双贴图：`heightBytes` = `(du, dv, normH, detail)`, `maskBytes` = `(regioSulci, pureIceRay, microGrain, a)` */
function packGanymedeDualMaps(state) {
  const { width, height, hBuf, roughBuf, regBuf, rayBuf } = state;
  const count = width * height;
  const reliefBytes = new Uint8Array(count * 4);
  const featBytes = new Uint8Array(count * 4);

  for (let y = 0; y < height; y += 1) {
    const c = Math.sin((PI * (y + 0.5)) / height);
    const fade = sat(c * 7);
    const yD = Math.min(height - 1, y + 1) * width;
    const yU = Math.max(0, y - 1) * width;
    const rowOff = y * width;
    const invCos = 1 / Math.max(0.35, c);

    for (let x = 0; x < width; x += 1) {
      const k = rowOff + x;
      const xR = rowOff + (x + 1 < width ? x + 1 : 0);
      const xL = rowOff + (x > 0 ? x - 1 : width - 1);
      const du = hBuf[xR] - hBuf[xL];
      const dv = hBuf[yD + x] - hBuf[yU + x];

      const off = k << 2;
      reliefBytes[off] = sat(0.5 + 0.52 * du * fade * invCos) * 255;
      reliefBytes[off + 1] = sat(0.5 + 0.52 * dv * fade) * 255;
      reliefBytes[off + 2] = sat(0.5 + hBuf[k] * 0.42 * fade) * 255;
      reliefBytes[off + 3] = sat(0.5 + (hBuf[k] * 0.35 + roughBuf[k] * 0.25) * fade) * 255;

      featBytes[off] = (sat(regBuf[k]) * 255) | 0;
      featBytes[off + 1] = (sat(rayBuf[k]) * 255) | 0;
      featBytes[off + 2] = (sat(0.5 + roughBuf[k]) * 255) | 0;
      featBytes[off + 3] = 255;
    }
  }
  return { reliefBytes, featBytes };
}

/** 供测试与性能基准直接调用的同步 1536×768 烘焙入口（严格 < 420ms） */
export function bakeSolarGanymedeAtlasSync(width = ATLAS_W, height = ATLAS_H) {
  const state = createGanymedeState(width, height);
  bakeGanymedeBaseChunk(state, 0, height);
  splatGanymedeCraterBatch(state, TOTAL_CRATERS, true);
  const { reliefBytes, featBytes } = packGanymedeDualMaps(state);
  return { width, height, craterCount: state.cratersDone, reliefBytes, featBytes };
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedReliefTex && cachedFeatureTex) {
    material.uniforms.uReliefTex.value = cachedReliefTex;
    material.uniforms.uFeatureTex.value = cachedFeatureTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  let state = null;
  let phase = 0; // 0: base rows (256-row slices), 1: 3 crater batches, 2: pack
  let cursor = 0;

  const stepBake = () => {
    if (!state) state = createGanymedeState(ATLAS_W, ATLAS_H);

    if (phase === 0) {
      const yEnd = Math.min(ATLAS_H, cursor + CHUNK_ROWS);
      bakeGanymedeBaseChunk(state, cursor, yEnd);
      cursor = yEnd;
      if (cursor >= ATLAS_H) {
        phase = 1;
        cursor = 0;
      }
      setTimeout(stepBake, 0);
      return;
    }

    if (phase === 1) {
      const batch = 5400;
      const remain = TOTAL_CRATERS - cursor;
      const take = Math.min(batch, remain);
      const isFinal = cursor + take >= TOTAL_CRATERS;
      splatGanymedeCraterBatch(state, take, isFinal);
      cursor += take;
      if (isFinal) phase = 2;
      setTimeout(stepBake, 0);
      return;
    }

    const { reliefBytes, featBytes } = packGanymedeDualMaps(state);

    const rTex = new THREE.DataTexture(reliefBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
    rTex.wrapS = THREE.RepeatWrapping;
    rTex.wrapT = THREE.ClampToEdgeWrapping;
    rTex.minFilter = THREE.LinearMipmapLinearFilter;
    rTex.magFilter = THREE.LinearFilter;
    rTex.generateMipmaps = true;
    rTex.anisotropy = 4;
    rTex.flipY = false;
    rTex.colorSpace = THREE.NoColorSpace;
    rTex.needsUpdate = true;

    const fTex = new THREE.DataTexture(featBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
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
        mat.needsUpdate = true;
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
  vLocalToEye = normalize(vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ)));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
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
  vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 - lat / PI);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float viewZ = sat(dot(N, toEye));

  // 朱诺号 & 伽利略号实拍木卫三真彩调色板
  vec3 darkRegio = srgbToLin(vec3(0.41, 0.35, 0.30));
  vec3 midRegio = srgbToLin(vec3(0.55, 0.49, 0.43));
  vec3 sulciBase = srgbToLin(vec3(0.73, 0.72, 0.69));
  vec3 sulciCrest = srgbToLin(vec3(0.87, 0.86, 0.84));
  vec3 pureIceRay = srgbToLin(vec3(0.94, 0.96, 0.98));

  if (uHasAtlas < 0.5) {
    float c = n3(p * 3.0);
    vec3 albedo0 = mix(darkRegio, sulciBase, smoothstep(0.30, 0.70, c));
    float mu0 = dot(N, sun);
    float lit0 = max(0.0, mu0) * smoothstep(-0.08, 0.08, mu0);
    vec3 col0 = albedo0 * (srgbToLin(vec3(0.018, 0.022, 0.032)) + vec3(1.18) * spow(lit0, 0.74));
    gl_FragColor = vec4(max(col0, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.32, length(p.xz));
  // 保留中低纬原切线，在极区渐消偏移，极点与 dirToEquirect 同取零经线。
  float capBlend = smoothstep(0.955, 0.992, abs(p.y));
  vec3 east = (abs(p.x) + abs(p.z)) > 1e-5
    ? normalize(vec3(p.z + (1.0 - capBlend) * 1e-6, 0.0, -p.x))
    : vec3(1.0, 0.0, 0.0);
  vec3 north = normalize(cross(p, east));

  // 标杆 sir3-iii 单次硬件 Mipmap 采样读取切线梯度 (du, dv, normH, detail) + 特征图
  vec4 relief = texture2D(uReliefTex, uv);
  vec3 feat = texture2D(uFeatureTex, uv).rgb;
  vec3 reliefSlope = (relief.g - 0.502) * north - (relief.r - 0.502) * east;
  vec3 nDetail = normalize(N + reliefSlope * 1.48);

  // 同一经纬的 RG 分别记录向东、向南高差。最后一行纹素内平滑消除经度歧义。
  if (abs(p.y) > 0.955) {
    float poleFade = smoothstep(0.0, PI / ${ATLAS_H}.0, length(p.xz));
    vec3 capN = normalize(N + reliefSlope * (1.38 * poleFade));
    nDetail = normalize(mix(nDetail, capN, capBlend));
  }

  // 8 步紧密连续硬件 Mipmap 软地形自阴影（避免大步长离散重影阶梯）
  float mu = dot(N, sun);
  float hC = relief.b;
  float cover = 1.0;
  if (mu > -0.10 && mu < 0.70) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), -dot(sun, north) / 768.0);
    float marchPx = 0.75;
    for (int i = 0; i < 8; i++) {
      float hRay = texture2D(uReliefTex, uv + stepDir * marchPx).b;
      float rise = (marchPx / 1536.0) * TAU * mu * 0.42;
      cover = min(cover, smoothstep(-0.11, 0.035, hC + rise - hRay));
      marchPx *= 1.30;
    }
    cover = mix(0.32, 1.0, cover);
  }

  float brightFactor = feat.r;
  float iceSpots = feat.g;
  float microDust = (n3(p * 64.0) - 0.5) * 0.07 + (feat.b - 0.5) * 0.05;
  float tBlend = sat(brightFactor + (n3(p * 9.0 + 2.3) - 0.5) * 0.14 + microDust);

  vec3 albedo = mix(darkRegio, midRegio, smoothstep(0.06, 0.44, tBlend));
  albedo = mix(albedo, sulciBase, smoothstep(0.40, 0.76, tBlend));
  albedo = mix(albedo, sulciCrest, smoothstep(0.74, 0.98, tBlend));

  // 极淡蓝白高纬氧霜极冠与自然羽状雪白辐射冰斑
  float polarCap = smoothstep(0.64, 0.88, abs(p.y) + 0.06 * (n3(p * 6.0) - 0.5));
  albedo = mix(albedo, srgbToLin(vec3(0.75, 0.83, 0.90)), polarCap * 0.40);
  albedo = mix(albedo, pureIceRay, sat(iceSpots * 0.94));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.84) * cover * smoothstep(-0.08, 0.08, mu);
  float scatter = 0.78 + 0.22 / (0.36 + viewZ + lit);
  float valleyAo = clamp(0.84 + 0.32 * (relief.a - 0.5), 0.72, 1.08);

  vec3 nightIce = srgbToLin(vec3(0.017, 0.022, 0.034)) * (0.58 + 0.38 * (1.0 - viewZ));
  vec3 col = albedo * (nightIce + srgbToLin(vec3(1.18, 1.15, 1.10)) * spow(lit, 0.74) * scatter) * valleyAo;
  col += srgbToLin(vec3(0.024, 0.030, 0.042)) * spow(1.0 - viewZ, 4.0) * (0.16 + 0.78 * smoothstep(-0.2, 0.4, mu));
  float bright = brightFactor;
  float grooves = sat(feat.b * 1.15);
  float craters = (relief.a - 0.5) * 0.16;
  // @atlas-galilean-ganymede
  vec3 baseN = normalize(vAxisX * N.x + vAxisY * N.y + vAxisZ * N.z);
  vec3 n = normalize(vAxisX * nDetail.x + vAxisY * nDetail.y + vAxisZ * nDetail.z);
  vec3 color = max(col, vec3(0.0));
  // @atlas-galilean-finish

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫三盖尼米德 (ganymede) 原生 07/09 真身球体 */
export function createSolarGanymedeGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarGanymedeGlobe: invalid radius ${radius}`);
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
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: atlasReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uFeatureTex: { value: atlasReady && cachedFeatureTex ? cachedFeatureTex : fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-ganymede-native-globe';
  mesh.userData = {
    solarGanymedeNative: true,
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
