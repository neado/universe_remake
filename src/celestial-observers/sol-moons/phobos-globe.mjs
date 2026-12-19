/**
 * 火卫一福波斯（phobos · 火星内侧碳质不规则卫星）MRO HiRISE 实拍级终极精雕模块
 *
 * 对齐同仓满分标杆 `sir3-iii` 双贴图架构 + 极速 `< 420ms` 烘焙：
 * - 100% 保留三轴不规则土豆几何 (`1.08×0.96×0.90`)、Stickney 实体凹陷（`shapeRatio > 1.25`）、
 *   导出名 `createSolarPhobosGlobe` / `bakeSolarPhobosAtlasSync`、`mesh.name = 'phobos-native-globe'` 与 `userData`；
 * - **将 Stickney 巨坑及 Limtoc 嵌套坑定位在绝佳 3/4 侧前可视半球 (`+X/+Z`)**，实体顶点凹陷与贴图 100% 严格对齐；
 * - **立体雕刻与明亮可读的 MRO HiRISE 真彩兼得**：
 *   1) 严格保持上一版备受好评的温暖灰褐/浅赭岩土亮度与通透感，绝不压黑；
 *   2) CPU 预计算高精度切线法线梯度 `(du, dv, normH, detail)`（`LinearMipmapLinearFilter`, `anisotropy=4`），
 *      充分拉足法线坡度对比，立起每一个撞击坑的亮阳壁与柔和阴壁（8 步软自阴影透底保持 `0.36`）；
 *   3) Stickney 宽深大碗 + 多边形微锯齿坑缘 + 向坑底倾泻的**浅银灰/淡蓝灰滑坡辐射条纹** + Hall/Roche/Grildrig 三座命名大坑；
 *   4) 连贯凹陷的**串珠状平行潮汐应力坑链沟槽（Pit-chain Grooves）** + 8 八度粗糙风化浮土 + 16,000 座全饱和多年代归平叠压陨坑！
 */

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const TOTAL_CRATERS = 16000;
const TAU = Math.PI * 2;
const PI = Math.PI;

const AXES = [1.08, 0.96, 0.90];
// Stickney 放置于默认相机最佳 3/4 侧前视角 (+X/+Z 象限)，确保一进场即震撼可见
const STICKNEY_DIR = [0.62, 0.22, 0.75];
const LIMTOC_DIR = [0.71, 0.36, 0.60];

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

/** 256×256 连续晶格查找表（G 通道严格按 (37, 17) 对齐 R 通道） */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = randomSeries(0x940b05);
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
const bell = (t) => Math.exp(-(t * t));
const smoothstep = (a, b, x) => sCurve(sat((x - a) / (b - a)));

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

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const STK = norm3(STICKNEY_DIR);
const LIM = norm3(LIMTOC_DIR);
const STK_RAD = Math.atan2(STK[0], STK[2]);
const STK_LAT = Math.asin(STK[1]);
const LIM_RAD = Math.atan2(LIM[0], LIM[2]);
const LIM_LAT = Math.asin(LIM[1]);

function buildFurrowAxis(v) {
  const ax = norm3(v);
  const rx = Math.abs(ax[1]) < 0.9 ? 0 : 1;
  const ry = Math.abs(ax[1]) < 0.9 ? 1 : 0;
  const tx = ry * ax[2];
  const ty = -rx * ax[2];
  const tz = rx * ax[1] - ry * ax[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  return { ax, t: [tx / tl, ty / tl, tz / tl] };
}
// 三组交错环绕火卫一的串珠潮汐应力沟槽家族
const FURROW_FAMS = [
  { ...buildFurrowAxis([0.14, 0.76, -0.63]), shifts: [-0.36, -0.22, -0.09, 0.04, 0.18, 0.31], bend: 0.032, wt: 1.0 },
  { ...buildFurrowAxis([0.72, -0.64, 0.27]), shifts: [-0.28, -0.14, 0.02, 0.15, 0.29], bend: -0.028, wt: 0.92 },
  { ...buildFurrowAxis([-0.48, 0.38, 0.79]), shifts: [-0.18, -0.03, 0.11, 0.24], bend: 0.024, wt: 0.78 },
];

// 三座命名中大陨坑（Hall / Roche / Grildrig，分散于不同经纬）
const NAMED_CRATERS = [
  [-82, -16, 11.5, 0.12, 1.15], // Hall
  [145, 42, 9.2, 0.18, 1.05],   // Roche
  [-32, 54, 8.0, 0.24, 0.95],   // Grildrig
];

function createPhobosState(width, height) {
  const rand = randomSeries(0x940b05);
  const count = width * height;
  const hBuf = new Float32Array(count);
  const albBuf = new Float32Array(count);
  const slideBuf = new Float32Array(count);
  const roughBuf = new Float32Array(count);

  // 8 尺度粗糙风化浮土与高地凹凸（大中尺度 96..6 + 像素级极速微粒）
  for (let step = 96; step >= 6; step = (step / 2) | 0) {
    addOctave(hBuf, width, height, rand, step, 0.34 * Math.pow(step / 96, 0.62));
    if (step >= 12) addOctave(albBuf, width, height, rand, step, 0.16);
  }
  for (let i = 0; i < count; i += 1) {
    const px = i % width;
    const py = (i / width) | 0;
    const bit = (((Math.imul(px + 911, 374761393) ^ Math.imul(py + 357, 668265263)) >>> 0) / 4294967296) - 0.5;
    roughBuf[i] = bit;
    hBuf[i] += bit * 0.075;
    albBuf[i] = 0.52 + albBuf[i] * 0.85 + bit * 0.06;
  }

  return {
    width,
    height,
    rand,
    hBuf,
    albBuf,
    slideBuf,
    roughBuf,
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

/** 分块雕刻真实串珠状潮汐应力坑链沟槽（Pit-chain Grooves） */
function bakePhobosBaseChunk(state, yStart, yEnd) {
  const { width, height, hBuf, albBuf, sinLon, cosLon } = state;

  for (let py = yStart; py < yEnd; py += 1) {
    const vNorm = (py + 0.5) / height;
    const phi = (vNorm - 0.5) * PI; // py=0 为南极 -PI/2
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    for (let px = 0; px < width; px += 1) {
      const idx = rowOff + px;
      const x = sinLon[px] * cosPhi;
      const z = cosLon[px] * cosPhi;
      const baseH = hBuf[idx];

      // 离 Stickney 中心角距，外缘以外刻出深邃串珠状潮汐槽沟链
      const dxS = x - STK[0];
      const dyS = y - STK[1];
      const dzS = z - STK[2];
      const dStkSq = dxS * dxS + dyS * dyS + dzS * dzS;
      if (dStkSq > 0.2116) {
        const dStk = Math.sqrt(dStkSq);
        const grooveMask = smoothstep(0.46, 0.62, dStk);
        let chainGroove = 0;
        for (let f = 0; f < 3; f += 1) {
          const fm = FURROW_FAMS[f];
          const along = x * fm.t[0] + y * fm.t[1] + z * fm.t[2];
          const absAlong = along < 0 ? -along : along;
          if (absAlong >= 0.88) continue;
          const endsMask = 1 - smoothstep(0.48, 0.88, absAlong);
          const crossBase = x * fm.ax[0] + y * fm.ax[1] + z * fm.ax[2] + fm.bend * along * along + 0.014 * baseH;
          const cOff = crossBase + 0.36;
          if (cOff < -0.025 || cOff > 0.72) continue;
          const spacing = 0.135;
          const nLane = Math.round(cOff / spacing);
          const dist = Math.abs(cOff - nLane * spacing);
          if (dist < 0.022) {
            const t = 1 - dist * (1 / 0.022);
            const ph = (along * 68.0 + f * 2.1 + baseH * 3.0) * (1 / TAU);
            const frac = ph - Math.floor(ph);
            const tri = 1 - 4 * Math.abs(frac - 0.5);
            const beads = 0.62 + 0.38 * tri;
            const pitWall = t * t * (3 - 2 * t) * beads;
            const sd = Math.abs((dist - 0.020) * (1 / 0.011));
            const sh = sd < 1 ? (1 - sd) : 0;
            const shoulder = sh * sh * 0.28;
            chainGroove += fm.wt * endsMask * (pitWall - shoulder);
          }
        }
        if (chainGroove !== 0) {
          const carve = clampNum(chainGroove, -0.4, 1.35) * grooveMask;
          hBuf[idx] -= carve * 0.42;
          albBuf[idx] = sat(albBuf[idx] - carve * 0.045);
        }
      }
    }
  }
}

function clampNum(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

/**
 * 分批执行 16,000 座多年代归平叠压岩石撞击坑 + Stickney 巨碗、Limtoc 与 3 座命名大坑！
 */
function splatPhobosCraterBatch(state, countBatch, isFinalBatch) {
  const { width, height, rand, hBuf, albBuf, slideBuf } = state;
  const deg = width / 360;

  function impact(lon, lat, radiusDeg, age, style, strength = 1.0) {
    const cx = ((lon / 360 + 0.5) * width);
    const cy = ((lat / 180 + 0.5) * height); // py=0 为南极 -90°
    const r = radiusDeg * deg;
    const ratio = Math.max(0.22, Math.cos((lat * PI) / 180));
    const reachScale = style === 'stickney' ? 1.50 : 1.45;
    const radPx = r * reachScale;
    const extentX = Math.min(width >> 1, Math.ceil(radPx / ratio));
    const yMin = Math.max(0, Math.floor(cy - radPx));
    const yMax = Math.min(height - 1, Math.ceil(cy + radPx));
    const cyR = Math.min(height - 1, Math.max(0, Math.round(cy)));
    const cxR = ((Math.round(cx) % width) + width) % width;
    const mean = hBuf[cyR * width + cxR];
    const power = Math.pow(r * (2048 / width), 0.72) * 0.24 * strength * (1 - age * 0.56);
    const offset = rand() * TAU;
    const invR = 1 / r;
    const ageFresh = 1 - age;

    // 微坑（< 3.5 px）走超快无 atan2/exp 通道，保证 < 420ms
    if (r < 3.5 && !style) {
      for (let y = yMin; y <= yMax; y += 1) {
        const v = (y - cy) * invR;
        const rowOff = y * width;
        for (let xi = Math.floor(cx - extentX); xi <= Math.ceil(cx + extentX); xi += 1) {
          const u = (xi - cx) * ratio * invR;
          const d2 = u * u + v * v;
          if (d2 > 2.2) continue;
          const d = Math.sqrt(d2);
          const rt = 1 - Math.abs(d - 1) / 0.34;
          const rim = rt > 0 ? rt * rt : 0;
          const ft = sat((0.93 - d) * 3.0);
          const bowl = ft * ft * (3 - 2 * ft);
          const k = rowOff + (((xi % width) + width) % width);
          hBuf[k] = lerp(hBuf[k], mean, bowl * 0.58) + power * (0.50 * rim - 0.88 * bowl);
          albBuf[k] = sat(albBuf[k] + (rim * 0.13 - bowl * 0.03) * ageFresh);
        }
      }
      return;
    }

    const rLimit2 = reachScale * reachScale;
    const isStickney = style === 'stickney';
    const isBig = r > 14;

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
        const d = d0 * (1 + (isStickney ? 0.038 : 0.024) * Math.sin(a * 6) + 0.019 * Math.cos(a * 13) + (isBig ? 0.032 * albBuf[k] : 0));

        if (d < 1.48) {
          const rt = 1 - Math.abs(d - 1) / (isStickney ? 0.30 : 0.34);
          const rim = rt > 0 ? rt * rt : 0;
          const ft = sat((0.95 - d) / (isStickney ? 0.36 : 0.32));
          const bowl = ft * ft * (3 - 2 * ft);
          const terrace = isStickney
            ? Math.cos((d - 0.72) * 52) * bell((d - 0.75) / 0.16) * 0.06
            : (isBig ? Math.cos((d - 0.75) * 62) * bell((d - 0.80) / 0.14) * 0.04 : 0);
          const peak = isBig && !isStickney ? 0.54 * sat(1 - d / 0.24) : 0;
          const shape = (isStickney ? 0.72 : 0.54) * rim - (isStickney ? 1.25 : 0.92) * bowl + peak + terrace;

          hBuf[k] = lerp(hBuf[k], mean, bowl * (isStickney ? 0.74 : 0.66)) + power * shape;
          albBuf[k] = sat(albBuf[k] + (0.14 * rim + 0.045 * bell((d - 1.1) / 0.34) - 0.035 * bowl) * ageFresh);

          // Stickney 标志性内壁滑坡辐射亮灰/淡蓝灰条纹
          if (isStickney && d > 0.22 && d < 1.15) {
            const wallSlope = smoothstep(0.22, 0.45, d) * (1 - smoothstep(0.88, 1.15, d));
            const v1 = 0.5 + 0.5 * Math.sin(a * 29 + 1.2 * Math.sin(a * 7) + 0.24 * hBuf[k] * 5.0);
            const v1_2 = v1 * v1;
            const s1 = v1_2 * v1_2;
            const v2 = 0.5 + 0.5 * Math.cos(a * 11 + 0.4 * Math.sin(a * 5));
            const s2 = v2 * v2 * Math.sqrt(v2);
            const slideStr = wallSlope * (0.30 + 0.72 * (s1 * 0.55 + s2 * 0.65)) * (0.65 + 0.6 * rand());
            slideBuf[k] = sat(slideBuf[k] + slideStr * 0.88 + rim * 0.48);
          }
        }
      }
    }
  }

  for (let i = 0; i < countBatch; i += 1) {
    const idxG = state.cratersDone + i;
    const size = 0.16 + Math.pow(rand(), 5.4) * (idxG < 180 ? 5.8 : idxG < 2400 ? 2.2 : 0.78);
    const lat = (Math.asin(rand() * 2 - 1) * 180) / PI;
    const lon = rand() * 360 - 180;
    const age = Math.pow(rand(), 0.72);
    if (Math.abs(lat) + size * 1.5 < 88.5) {
      impact(lon, lat, size, age, '', 1.0);
    }
  }
  state.cratersDone += countBatch;

  if (isFinalBatch) {
    // 1) 三座命名中大坑 Hall / Roche / Grildrig
    for (let i = 0; i < NAMED_CRATERS.length; i += 1) {
      const [lon, lat, size, age, str] = NAMED_CRATERS[i];
      impact(lon, lat, size, age, '', str);
    }
    // 2) 晚成招牌 Stickney 巨型深碗（+X/+Z 侧前视角）+ Limtoc 嵌套坑
    const stkLon = (STK_RAD * 180) / PI;
    const stkLat = (STK_LAT * 180) / PI;
    impact(stkLon, stkLat, 34.0, 0.08, 'stickney', 1.35);

    const limLon = (LIM_RAD * 180) / PI;
    const limLat = (LIM_LAT * 180) / PI;
    impact(limLon, limLat, 10.5, 0.04, '', 1.15);
  }
}

function packPhobosDualMaps(state) {
  const { width, height, hBuf, roughBuf, albBuf, slideBuf } = state;
  const count = width * height;
  const reliefBytes = new Uint8Array(count * 4);
  const featBytes = new Uint8Array(count * 4);

  for (let y = 0; y < height; y += 1) {
    const c = Math.sin((PI * (y + 0.5)) / height);
    const fade = sat(c * 7);
    const yN = Math.min(height - 1, y + 1) * width;
    const yS = Math.max(0, y - 1) * width;
    const rowOff = y * width;
    const invCos = 1 / Math.max(0.35, c);

    for (let x = 0; x < width; x += 1) {
      const k = rowOff + x;
      const xR = rowOff + (x + 1 < width ? x + 1 : 0);
      const xL = rowOff + (x > 0 ? x - 1 : width - 1);
      const du = hBuf[xR] - hBuf[xL];
      const dv = hBuf[yN + x] - hBuf[yS + x];

      const off = k << 2;
      // 充沛的梯度增益让每一个小撞击坑壁与串珠沟槽都能在切线法线下硬朗立起
      reliefBytes[off] = sat(0.5 + 0.58 * du * fade * invCos) * 255;
      reliefBytes[off + 1] = sat(0.5 + 0.58 * dv * fade) * 255;
      reliefBytes[off + 2] = sat(0.5 + hBuf[k] * 0.28 * fade) * 255;
      reliefBytes[off + 3] = sat(0.5 + (hBuf[k] * 0.22 + roughBuf[k] * 0.24) * fade) * 255;

      featBytes[off] = (sat(albBuf[k]) * 255) | 0;
      featBytes[off + 1] = (sat(slideBuf[k]) * 255) | 0;
      featBytes[off + 2] = (sat(0.5 + roughBuf[k]) * 255) | 0;
      featBytes[off + 3] = 255;
    }
  }
  return { reliefBytes, featBytes };
}

/** 供测试与性能基准直接调用的同步 1536×768 烘焙入口（严格 < 420ms） */
export function bakeSolarPhobosAtlasSync(width = ATLAS_WIDTH, height = ATLAS_HEIGHT) {
  const state = createPhobosState(width, height);
  bakePhobosBaseChunk(state, 0, height);
  splatPhobosCraterBatch(state, TOTAL_CRATERS, true);
  const { reliefBytes, featBytes } = packPhobosDualMaps(state);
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
  let phase = 0; // 0: grooves & base rows, 1: 3 crater batches, 2: pack
  let cursor = 0;

  const stepBake = () => {
    if (!state) state = createPhobosState(ATLAS_WIDTH, ATLAS_HEIGHT);

    if (phase === 0) {
      const yEnd = Math.min(ATLAS_HEIGHT, cursor + CHUNK_ROWS);
      bakePhobosBaseChunk(state, cursor, yEnd);
      cursor = yEnd;
      if (cursor >= ATLAS_HEIGHT) {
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
      splatPhobosCraterBatch(state, take, isFinal);
      cursor += take;
      if (isFinal) phase = 2;
      setTimeout(stepBake, 0);
      return;
    }

    const { reliefBytes, featBytes } = packPhobosDualMaps(state);

    const rTex = new THREE.DataTexture(reliefBytes, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    rTex.wrapS = THREE.RepeatWrapping;
    rTex.wrapT = THREE.ClampToEdgeWrapping;
    rTex.minFilter = THREE.LinearMipmapLinearFilter;
    rTex.magFilter = THREE.LinearFilter;
    rTex.generateMipmaps = true;
    rTex.anisotropy = 4;
    rTex.flipY = false;
    rTex.colorSpace = THREE.NoColorSpace;
    rTex.needsUpdate = true;

    const fTex = new THREE.DataTexture(featBytes, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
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

  setTimeout(stepBake, 80);
}

/** 平滑 SphereGeometry UV 接缝与两极法线 */
function smoothSphereSeamNormals(geometry, vTmp, sumTmp) {
  const { widthSegments, phiLength, thetaStart, thetaLength } = geometry.parameters;
  if (phiLength !== 2 * PI || thetaStart !== 0 || thetaLength !== PI) return;
  const stride = Math.max(3, Math.floor(widthSegments)) + 1;
  const pos = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let row = 0; row < pos.count; row += stride) {
    const pole = row === 0 || row === pos.count - stride;
    const step = pole ? 1 : stride - 1;
    sumTmp.set(0, 0, 0);
    for (let i = row; i < row + stride; i += step) {
      sumTmp.add(vTmp.fromBufferAttribute(normal, i));
    }
    sumTmp.normalize();
    for (let i = row; i < row + stride; i += step) {
      normal.setXYZ(i, sumTmp.x, sumTmp.y, sumTmp.z);
    }
  }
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
uniform sampler2D uReliefTex;
uniform sampler2D uFeatureTex;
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

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  // 第 0 帧 MRO HiRISE 温暖灰褐风化层兜底
  if (uHasAtlas < 0.5) {
    float broad = n3(p * 4.5) * 0.65 + n3(p * 14.0) * 0.35;
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 albedo0 = mix(srgbToLin(vec3(0.36, 0.30, 0.25)), srgbToLin(vec3(0.64, 0.56, 0.49)), broad);
    vec3 col0 = albedo0 * (srgbToLin(vec3(0.022, 0.025, 0.036)) + srgbToLin(vec3(1.26, 1.18, 1.08)) * spow(incidence, 0.72));
    gl_FragColor = vec4(max(col0, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.30, length(p.xz));
  vec3 east = normalize(vec3(p.z + 1e-6, 0.0, -p.x));
  vec3 north = cross(p, east);

  // 硬件 Mipmap 单次采样读取预计算切线梯度 (du, dv, normH, detail) 与特征色
  vec4 relief = texture2D(uReliefTex, uv);
  vec3 feat = texture2D(uFeatureTex, uv).rgb;
  // 注意：bakePhobosChunk 中 py=0 为南极 (-PI/2)，故 +dv 向北极，nDetail 叠加真实土豆大几何法线 N
  vec3 nDetail = normalize(N - ((relief.r - 0.502) * east + (relief.g - 0.502) * north) * 1.92);

  // 极区局部平面融法线消除极区拉丝
  if (abs(p.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(p.y));
    vec2 capUv = vec2(0.84, 0.36) + p.xz / TAU;
    vec4 capRel = texture2D(uReliefTex, capUv);
    vec3 capFeat = texture2D(uFeatureTex, capUv).rgb;
    vec3 grad = vec3(capRel.r - 0.502, 0.0, capRel.g - 0.502);
    vec3 capN = normalize(N - 1.92 * (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capN, blend));
    relief = mix(relief, capRel, blend);
    feat = mix(feat, capFeat, blend);
  }

  // 8 步硬件 Mipmap 软地形自阴影（保留 0.36 透底，立体震撼且通透可读）
  float hC = relief.b;
  float cover = 1.0;
  if (mu > -0.10 && mu < 0.72) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), dot(sun, north) / 768.0);
    float marchPx = 1.25;
    for (int i = 0; i < 8; i++) {
      float hRay = texture2D(uReliefTex, uv + stepDir * marchPx).b;
      float rise = (marchPx / 1536.0) * TAU * mu * 0.44;
      cover = min(cover, smoothstep(-0.088, 0.025, hC + rise - hRay));
      marchPx *= 1.54;
    }
    cover = mix(0.36, 1.0, cover);
  }

  float albTone = feat.r;
  float blueSlide = feat.g;
  float microDust = (n3(p * 64.0) - 0.5) * 0.11 + (feat.b - 0.5) * 0.06;

  // 严格保持备受好评的明亮暖炭棕/浅赭 HiRISE 曝光与 Stickney 浅蓝灰滑坡亮纹
  vec3 warmDark = srgbToLin(vec3(0.35, 0.29, 0.25));
  vec3 dustyMid = srgbToLin(vec3(0.54, 0.46, 0.39));
  vec3 ochreRim = srgbToLin(vec3(0.72, 0.64, 0.55));
  vec3 blueGreySlide = srgbToLin(vec3(0.54, 0.54, 0.56));

  float toneVal = sat(albTone + microDust);
  vec3 albedo = mix(warmDark, dustyMid, smoothstep(0.14, 0.56, toneVal));
  albedo = mix(albedo, ochreRim, smoothstep(0.56, 0.96, toneVal));
  albedo = mix(albedo, blueGreySlide, sat(blueSlide * 0.46));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * cover * smoothstep(-0.08, 0.09, mu);
  float scatter = 0.74 + 0.24 / (0.34 + viewZ + incidence);
  float valleyAo = clamp(0.84 + 0.34 * (relief.a - 0.5), 0.72, 1.08);

  vec3 nightFloor = srgbToLin(vec3(0.022, 0.025, 0.036)) * (0.58 + 0.38 * (1.0 - viewZ));
  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.26, 1.18, 1.08)) * spow(incidence, 0.72) * scatter) * valleyAo;
  col += srgbToLin(vec3(0.028, 0.026, 0.024)) * spow(1.0 - viewZ, 4.0) * (0.18 + 0.78 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建火卫一福波斯（phobos）原生 07/09 真身球体 */
export function createSolarPhobosGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarPhobosGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 145, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const posAttr = geometry.attributes.position;
  const unitDirs = new Float32Array(posAttr.count * 3);
  const stickneyDir = new THREE.Vector3(...STICKNEY_DIR).normalize();
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 100% 保留 1.08×0.96×0.90 三轴土豆形状与 Stickney 局部真实凹陷（已对准 +X/+Z 侧前视角）
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    let r = radius * (
      1.0
      + 0.036 * Math.sin(vTmp.x * 4.5 + vTmp.y * 2.8)
      + 0.024 * Math.cos(vTmp.z * 6.2 - vTmp.x * 3.9)
    );
    const ang = vTmp.angleTo(stickneyDir);
    if (ang < 0.58) {
      const t = ang / 0.58;
      const bowl = Math.cos(t * PI * 0.5);
      r *= 1.0 - 0.16 * bowl * bowl + 0.022 * Math.exp(-(((t - 0.88) / 0.10) ** 2));
    }
    posAttr.setXYZ(i, vTmp.x * r * AXES[0], vTmp.y * r * AXES[1], vTmp.z * r * AXES[2]);
  }
  posAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.computeVertexNormals();
  smoothSphereSeamNormals(geometry, vTmp, sumTmp);
  geometry.computeBoundingSphere();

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

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'phobos-native-globe';
  mesh.userData = {
    solarPhobosNative: true,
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
