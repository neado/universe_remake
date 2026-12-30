/**
 * 木卫三 Ganymede。主图谱、近轨与展厅共用的程序球体。
 * 以 Galileo / Voyager 影像中的明暗分区、沟槽和射纹为形态参照。
 * 坑位、颜色与起伏来自固定种子的模型，图集不包含实测影像或测量高程。
 * uReliefTex 存放东西向、南北向高差、高度及撞击掩膜。
 * uFeatureTex 存放亮纹、冰射纹、细粒噪声和沟槽走向权重。
 */

const ATLAS_W = 1536;
const ATLAS_H = 768;
export const ganymedeAtlasSize = Object.freeze({ width: ATLAS_W, height: ATLAS_H });
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const TOTAL_CRATERS = 16200;
const CELL_COLS = 128, CELL_ROWS = 64;
const WALL_REACH = 1.5;
const PI = Math.PI;
const TAU = PI * 2;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let cachedFeatureTex = null;
let cachedWallTex = null;
let atlasReady = false;
let atlasScheduled = false;
let globeUsers = 0;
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

function groove(phase, secondary) {
  const first = SIN_LUT[((phase * TAU_TO_LUT) | 0) & LUT_MASK];
  const second = SIN_LUT[(((secondary * TAU_TO_LUT) | 0) + QUARTER_LUT) & LUT_MASK];
  return .68 * first + .32 * second;
}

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

// The baker uses integer sample positions. In texture space those are texel
// centres, half a texel beyond the nominal model coordinates.
const rayCentres = new Float32Array(ICE_RAYS.flatMap(([lon, lat, radius, , strength]) => [
  .5 + lon / 360 + .5 / ATLAS_W, .5 - lat / 180 + .5 / ATLAS_H, radius, strength,
]));
// Centre the local tangent plane on the same texel as the ray profile.
// Subtracting two equirectangular UVs after asin/atan loses fine positions
// at maximum zoom and can shift the same tiny fragment across renderers.
const rayOrigins = new Float32Array(ICE_RAYS.flatMap((_, i) => {
  const lon = (rayCentres[i * 4] - .5) * 2 * PI;
  const lat = (.5 - rayCentres[i * 4 + 1]) * PI;
  return [Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)];
}));
const rayAngles = new Float32Array(ICE_RAYS.length);

function createGanymedeState(width, height, angles = null) {
  const rand = randomSeries(0x6a476ede);
  const count = width * height;
  const hBuf = new Float32Array(count);
  const warpBuf = new Float32Array(count);
  const weatherBuf = new Float32Array(count);
  const roughBuf = new Float32Array(count);
  const regBuf = new Float32Array(count);
  const rayBuf = new Float32Array(count);

  // 1. 极速多尺度粗糙地形 + 域扭曲断裂场
  for (let step = 96; step >= 6; step = (step / 2) | 0) {
    addOctave(hBuf, width, height, rand, step, 0.28 * Math.pow(step / 96, 0.65));
    if (step >= 12) addOctave(warpBuf, width, height, rand, step, 0.34);
  }
  // Give weathering its own stream so it cannot move the seeded craters.
  // An axis-wise XOR hash used to leave a repeating diamond lattice here.
  const weather = randomSeries(0xc34fd921);
  for (let step = 32; step >= 2; step >>= 1) {
    addOctave(weatherBuf, width, height, weather, step, .36 * (step / 32) ** .42);
  }
  for (let i = 0; i < count; i += 1) {
    roughBuf[i] = weather() - .5;
  }

  return {
    width,
    height,
    rand,
    angles,
    // The synchronous atlas-only export doesn't need the magnification table.
    walls: angles ? [] : null,
    hBuf,
    warpBuf,
    weatherBuf,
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
  const { width, height, hBuf, warpBuf, weatherBuf, roughBuf, regBuf, sinLon, cosLon } = state;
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
      const weather = weatherBuf[idx];
      const grit = roughBuf[idx] * Math.min(1, cl * 4);

      // The broad terrain boundary can meander much further than an individual
      // fault. Following that boundary for each crest produced closed contours.
      const d1 = x * g1x + y * g1y + z * g1z;
      const d2 = x * g2x + y * g2y + z * g2z - 0.18;
      const d3 = x * g3x + y * g3y + z * g3z + 0.10;
      const l1 = d1 + 0.24 * wNoise + 0.14 * hMacro;
      const l2 = d2 + 0.22 * hMacro - 0.16 * wNoise;
      const l3 = d3 - 0.18 * wNoise + 0.024 * weather;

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

      // Broad bright and dark regions are model masks, not measured coverage.
      let darkRaw = galPoly > marPoly ? galPoly : marPoly;
      if (perPoly > darkRaw) darkRaw = perPoly;
      if (nicPoly > darkRaw) darkRaw = nicPoly;
      if (fragmentPatches > darkRaw) darkRaw = fragmentPatches;
      const rdTmp = darkRaw * (1 - 0.92 * riftCross) - 0.24 * riftC - 0.10;
      const regDark = rdTmp < 0 ? 0 : rdTmp > 1 ? 1 : rdTmp;
      const brightZone = 1 - regDark;

      // Break up each family of parallel grooves where the local fault changes
      // direction. Different periods keep the smaller ridges out of phase.
      const shift = wNoise * 2.2 + hMacro * 1.8 + weather * 1.4;
      const laneA = groove(d1 * 172 + shift, d1 * 306 + weather * 3.2);
      const laneB = groove(d2 * 139 - shift, d2 * 259 + wNoise * 3.6);
      const laneC = groove(d3 * 197 + shift, d3 * 327 - hMacro * 3.8);
      const directionA = smoothstep(-.12, .12, riftA - riftB + .52 * wNoise);
      const directionC = smoothstep(-.15, .15, riftC - Math.max(riftA, riftB) + .46 * hMacro);
      const faults = lerp(lerp(laneB, laneA, directionA), laneC, directionC);
      const grooves = faults * (.26 + .74 * smoothstep(-.35, .26, weather + .45 * wNoise));
      hBuf[idx] = brightZone * (.117 * grooves + .15 * riftCross)
        + hMacro * .55 + weather * .18 + grit * .044;
      // Ice colour is not a contour map. Mottled dark regions retain their
      // own reflectance variation even where the relief is nearly flat.
      regBuf[idx] = sat(brightZone * (.67 + .14 * riftCross + .078 * grooves)
        + .036 + weather * .18 + hMacro * .095 + grit * .05);
      // Reuse this row's spent weather values to carry the signed fault
      // direction into the impact pass. Zero denotes an interruption.
      weatherBuf[idx] = lerp(2 * directionA - 1, -1, directionC)
        * smoothstep(.18, .78, brightZone) * (.58 + .42 * riftCross);
    }
  }
}

/**
 * 分批执行 16,200+ 座多年代归平叠压撞击坑 + 5 座 `sir3-iii` 经典不规则羽状射线坑！
 */
function splatGanymedeCraterBatch(state, countBatch, isFinalBatch) {
  const { width, height, rand, hBuf, regBuf, rayBuf, weatherBuf: faultBuf, warpBuf: impactBuf } = state;
  // Terrain generation has finished with the warp field. Reuse its allocation
  // for the guide so no atlas, texture or extra full-sized array is needed.
  if (state.cratersDone === 0) impactBuf.fill(0);
  const deg = width / 360;

  function impact(lon, lat, radiusDeg, age, type, raysStrength, rayIndex = -1) {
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
    if (state.angles && rayIndex >= 0) state.angles[rayIndex] = offset;
    const invR = 1 / r;
    const ageFresh = 1 - age;
    if (state.walls && rayIndex < 0 && r >= 1.5) {
      // Same equirectangular ellipse as the splat, including its texel origin.
      // Keep deposition order so later impacts also cut earlier walls.
      state.walls.push([(cx + .5) / width, (cy + .5) / height, r, ratio,
        offset, ageFresh, type === 'palimpsest' ? .22 : 1, r > 15 ? 1 : 0]);
    }
    // Avoid highlighting unresolved sub-texel pits or elongated polar noise.
    const trace = smoothstep(1.15, 3.2, r) * (.70 + .30 * ageFresh);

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
          faultBuf[k] *= smoothstep(.78, 1.36, d);
          impactBuf[k] = Math.max(impactBuf[k], trace * (.82 * bowl + rim));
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
          if (raysStrength > 0) {
            // Fractured floor and a low, offset central uplift. Exposed ice
            // survives in irregular sectors instead of tracing the whole rim.
            const grit = state.roughBuf[k];
            const blocks = Math.sin(7.3 * u + 1.2 * Math.sin(5 * v) + offset)
              * Math.cos(6.6 * v - .8 * Math.cos(4 * u));
            const uplift = bell(Math.hypot((u - .09) * .92, (v + .07) * 1.15) / .43);
            const survival = smoothstep(-.62, .62, Math.sin(a * 4 + .6) + .62 * Math.cos(a * 9) + .4 * grit);
            const floor = (.16 * blocks + .08 * grit - .68) * bowl + .46 * uplift;
            hBuf[k] = lerp(hBuf[k], mean, bowl * .42) + power * ((.25 + .18 * survival) * rim + floor);
            const exposed = (.19 + .54 * survival) * rim + (.46 + .16 * blocks + .11 * grit) * bowl;
            rayBuf[k] = sat(rayBuf[k] + (exposed + .23 * uplift) * raysStrength);
          } else {
            const peak = isHigh && !isPalimpsest ? 0.56 * sat(1 - d / 0.24) : 0;
            const hScale = isPalimpsest ? 0.22 : 1.0;
            hBuf[k] = lerp(hBuf[k], mean, bowl * 0.66) + power * hScale * (0.52 * rim - bowl + peak);
          }
          faultBuf[k] *= smoothstep(.82, 1.38, d);
          impactBuf[k] = Math.max(impactBuf[k], trace * (isPalimpsest ? .55 : 1.0)
            * (.82 * bowl + .83 * rim + .27 * smoothstep(.0, .45, d) * (1 - smoothstep(.84, 1.12, d))));

          if (isPalimpsest) {
            // 古老暗区中的灰白平坦残晕（Palimpsest）
            regBuf[k] = sat(regBuf[k] + (0.14 * bowl + 0.16 * rim));
          } else {
            regBuf[k] = sat(regBuf[k] + (0.13 * rim + 0.04 * bell((d - 1.1) / 0.32) - 0.045 * bowl) * ageFresh);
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
      impact(lon, lat, (radNorm * 180) / PI, 0.04, 'rays', str, i);
    }
  }
}

/** 打包双贴图。特征图 A 中的 128 表示无细沟，两端表示两组不同走向。 */
function packGanymedeDualMaps(state) {
  const { width, height, hBuf, roughBuf, regBuf, rayBuf, weatherBuf: faultBuf, warpBuf: impactBuf } = state;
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
      reliefBytes[off + 3] = Math.round(255 * sat(impactBuf[k]));

      featBytes[off] = (sat(regBuf[k]) * 255) | 0;
      featBytes[off + 1] = (sat(rayBuf[k]) * 255) | 0;
      featBytes[off + 2] = (sat(0.5 + roughBuf[k]) * 255) | 0;
      featBytes[off + 3] = Math.round(128 + 127 * faultBuf[k]);
    }
  }
  return { reliefBytes, featBytes };
}

/** 供数值回归与性能基准调用，正式入口按阶段异步生成同一对纹理。 */
export function bakeSolarGanymedeAtlasSync(width = ATLAS_W, height = ATLAS_H) {
  const state = createGanymedeState(width, height);
  bakeGanymedeBaseChunk(state, 0, height);
  splatGanymedeCraterBatch(state, TOTAL_CRATERS, true);
  const { reliefBytes, featBytes } = packGanymedeDualMaps(state);
  return { width, height, craterCount: state.cratersDone, reliefBytes, featBytes };
}

function makeAtlasTexture(THREE, bytes) {
  const texture = new THREE.DataTexture(bytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.userData.shared = true;
  texture.needsUpdate = true;
  return texture;
}

// Fetch only those profile records that overlap a 12 × 12 texel cell.
function makeWallTexture(THREE, walls) {
  const bins = Array.from({ length: CELL_COLS * CELL_ROWS }, () => []);
  let slots = bins.length;
  for (const wall of walls) {
    const [u, v, r, ratio] = wall;
    const dv = (WALL_REACH * r + .001) / ATLAS_H;
    const du = dv * .5 / ratio;
    const x0 = Math.floor((u - du) * CELL_COLS), x1 = Math.floor((u + du) * CELL_COLS);
    const y0 = Math.max(0, Math.floor((v - dv) * CELL_ROWS));
    const y1 = Math.min(CELL_ROWS - 1, Math.floor((v + dv) * CELL_ROWS));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      bins[y * CELL_COLS + (x + CELL_COLS) % CELL_COLS].push(wall);
      slots += 2;
    }
  }
  const rows = Math.ceil(slots / CELL_COLS);
  const data = new Float32Array(CELL_COLS * rows * 4);
  let cursor = bins.length;
  for (let i = 0; i < bins.length; i++) {
    data[4 * i] = cursor;
    data[4 * i + 1] = bins[i].length;
    for (const wall of bins[i]) {
      data.set(wall, 4 * cursor);
      cursor += 2;
    }
  }
  const texture = new THREE.DataTexture(data, CELL_COLS, rows, THREE.RGBAFormat, THREE.FloatType);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.userData.shared = true;
  texture.needsUpdate = true;
  return texture;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedReliefTex && cachedFeatureTex) {
    if (globeUsers === 0) {
      cachedReliefTex.needsUpdate = true;
      cachedFeatureTex.needsUpdate = true;
      cachedWallTex.needsUpdate = true;
    }
    material.uniforms.uReliefTex.value = cachedReliefTex;
    material.uniforms.uFeatureTex.value = cachedFeatureTex;
    material.uniforms.uWallTex.value = cachedWallTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  let state = null;
  let phase = 0; // 0: base rows (256-row slices), 1: 3 crater batches, 2: pack
  let cursor = 0;

  const bakeChunk = () => {
    if (!state) state = createGanymedeState(ATLAS_W, ATLAS_H, rayAngles);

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

    const rTex = makeAtlasTexture(THREE, reliefBytes);
    const fTex = makeAtlasTexture(THREE, featBytes);
    cachedWallTex = makeWallTexture(THREE, state.walls);

    cachedReliefTex = rTex;
    cachedFeatureTex = fTex;
    atlasReady = true;
    atlasScheduled = false;

    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uReliefTex.value = rTex;
        mat.uniforms.uFeatureTex.value = fTex;
        mat.uniforms.uWallTex.value = cachedWallTex;
        mat.uniforms.uHasAtlas.value = 1.0;
      }
    }
    pendingMaterials.clear();
  };

  const stepBake = () => {
    if (!pendingMaterials.size) {
      atlasScheduled = false;
      return;
    }
    try {
      bakeChunk();
    } catch (error) {
      // Keep the preview bound. A later opening can start a fresh bake.
      atlasScheduled = false;
      console.warn('Ganymede atlas generation failed', error);
    }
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
uniform vec4 uRayCentres[${ICE_RAYS.length}];
uniform vec3 uRayOrigins[${ICE_RAYS.length}];
uniform float uRayAngles[${ICE_RAYS.length}];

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
  // Some calls are inside the per-cell impact loop. The lookup has no mips.
  #if __VERSION__ >= 300
  vec2 rg = textureLod(uNoiseTex, uv, 0.0).rg;
  #else
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  #endif
  return mix(rg.x, rg.y, f.z);
}

// Sample a broad, worn ice shoulder and a narrower, recessed floor.
// Apply the same profile to the centre and both flanks. Varying the
// separation with pixel scale prevents sub-pixel grooves from sparkling.
float sulcusProfile(float v) {
  return .57 * v + .31 * (smoothstep(-.21, .085, v) - .57)
       - .16 * (1.0 - smoothstep(.0, .17, abs(v + .15)));
}

vec2 iceRidge(vec3 q, float pitch) {
  if (pitch >= .64) return vec2(0.);
  float radius = .145 + .46 * pitch;
  vec3 dx = vec3(radius, 0., 0.);
  float h = sulcusProfile(n3(q) - .5);
  float dh = sulcusProfile(n3(q + dx) - .5) - sulcusProfile(n3(q - dx) - .5);
  return vec2(h, dh * (.5 / radius)) * (1. - smoothstep(.14, .64, pitch));
}

// Scalar relief and its two exact partials in local coordinates. The same
// derivatives turn the normals with an ice bed, or light a broken floor.
vec3 reliefPatch(vec2 q, float seed) {
  vec2 cell = floor(q);
  vec2 f = fract(q);
  vec2 t = f * f * (3. - 2. * f);
  vec2 dt = 6. * f * (1. - f);
  float a = n3(vec3(cell, seed));
  float b = n3(vec3(cell + vec2(1., 0.), seed));
  float c = n3(vec3(cell + vec2(0., 1.), seed));
  float d = n3(vec3(cell + vec2(1.), seed));
  vec2 row = mix(vec2(a,c), vec2(b,d), t.x);
  return vec3(mix(row.x, row.y, t.y) - .5,
              dt.x * mix(b - a, d - c, t.y), dt.y * (row.y - row.x));
}

// Adjacent patches record different amounts of strain. Thin ribs terminate
// against a broken scarp, or spread out where an older bed is exposed.
// Return tone and both local slopes. Each octave uses stable body coordinates.
vec3 sulcusBeds(vec2 st, float scale, float seed, float footprint) {
  float pitch = scale * footprint;
  if (pitch >= .58) return vec3(0.);
  vec2 q = st * scale;
  // Slip varies across a few neighbouring ribs. Displace a bounded distance
  // in bed widths, never rotate the absolute position by a changing angle.
  vec2 rate = vec2(.082, .13);
  vec3 slip = reliefPatch(q * rate + vec2(seed, .37), seed + 4.3);
  float spanShift = 3.35;
  // Displace the ends as well as the flanks. Otherwise separate ribs still
  // begin and terminate on the same rows of the along-strike noise.
  vec2 dragRate = vec2(.19, .075);
  vec3 drag = reliefPatch(q * dragRate + vec2(.23, seed), seed + 17.62);
  q += vec2(spanShift * slip.x, 2.6 * drag.x);
  vec2 skew = slip.yz * rate * spanShift;
  vec2 stretch = drag.yz * dragRate * 2.6;
  float fold = n3(vec3(q * vec2(.18, .10), seed)) - .5;
  float drift = n3(vec3(q * vec2(.36, .21), seed + 12.1)) - .5;
  float bank = n3(vec3(q * vec2(.72, .47), seed + 7.2)) - .5;
  float cut = n3(vec3(q * vec2(1.78, 1.45), seed + 9.8)) - .5;
  float grit = (n3(vec3(q * vec2(3.3, 3.55), seed + 3.7)) - .5)
             * (1. - smoothstep(.08, .24, pitch));
  vec2 shift = vec2(q.x + .85 * drift + .42 * bank + .17 * cut, q.y);
  vec2 shear = vec2(.63 * shift.x - .74 * q.y, .74 * q.x + .63 * q.y);
  float fracture = n3(vec3(shear * vec2(.49,.16), seed + 15.7)) - .5;
  float gap = fracture + .27 * bank + .116 * cut + .063 * grit;
  float stepWidth = .066 + .25 * pitch;
  float side = smoothstep(-stepWidth, stepWidth, gap);
  float lip = 1. - smoothstep(.0, .112 + .26 * pitch, abs(gap));
  float activeEdge = smoothstep(.04, .31, fold - .64 * drift + .33 * bank);
  float bend = 2.05 * fold + .72 * drift + .33 * bank + .15 * cut + .058 * grit;
  float u = q.x + bend + .90 * activeEdge * side;
  float intact = smoothstep(-.16, .19, drift + .62 * bank - .35 * fold);
  vec2 bed = iceRidge(vec3(u, q.y * .23 + .28 * bank, seed + .13 * cut), pitch);
  float splay = smoothstep(.02, .29, fold + .65 * bank - .25 * cut);
  vec2 shelf = iceRidge(vec3(1.84 * u - .46 * q.y + .73 * drift, .49 * q.y, seed + 14.3), pitch * 2.1);
  float shoulder = (side - .5) * activeEdge;
  float cutSlope = activeEdge * lip * (.74 - 1.48 * side);
  float preserved = smoothstep(-.31, .25, fold - .56 * bank + .43 * drift);
  vec2 relief = bed * (.14 + .56 * intact + .25 * preserved) + shelf * (.39 * splay);
  // Keep only interrupted portions of a winding shear boundary. There is
  // no strip index or fixed repeat distance. The two shoulders weather
  // independently and their slopes turn with the local boundary.
  vec2 shoulderSlope = vec2(0.);
  if (pitch < .31) {
    mat2 trace = mat2(.63, -.18, .14, .28);
    vec3 seam = reliefPatch(trace * q + .37, seed + 31.6);
    seam.yz = seam.yz * trace;
    float rate = length(seam.yz);
    float offset = (seam.x + .156 * bank + .073 * cut + .028 * grit) / max(.14, rate);
    float span = .175 + .112 * fold + .091 * drift + .60 * pitch;
    float d = abs(offset) / span;
    float trough = 1. - smoothstep(.0, 1., d);
    float wear = mix(bank - .55 * cut, drift + .74 * cut, smoothstep(-.55, .55, offset / span));
    float crest = (1. - smoothstep(.0, .84, abs(d - 1.)))
                * smoothstep(-.28, .25, wear + .13 * grit);
    // Let the ridge die at a tight return in the boundary instead of
    // tracing an entire closed contour.
    float fade = smoothstep(-.18, .28, fold - .47 * fracture + .58 * bank - .31 * cut)
               * smoothstep(.052, .225, abs(seam.y) + .21 * rate) * (1. - smoothstep(.05, .31, pitch));
    relief.x += fade * (.32 * crest - .43 * trough);
    shoulderSlope = seam.yz / max(.14, rate) * fade * sign(offset)
                  * (3.15 * d * trough - 1.32 * (d - 1.) * crest);
  }
  float flake = (1. - smoothstep(.055, .23, pitch)) * (.75 * cut + .68 * grit);
  float tone = relief.x + .22 * shoulder - .25 * activeEdge * lip
             + .30 * bank + .23 * fold + .65 * flake;
  vec2 slope = vec2(relief.y + .42 * cutSlope, (.38 * drift + .61 * bank) * relief.y
               - .195 * splay * shelf.y - .51 * cutSlope) + shoulderSlope;
  slope += slope.x * skew + slope.y * stretch;
  return vec3(tone, slope) * (1. - smoothstep(.09, .58, pitch));
}

// Low, irregular plates of refrozen material with pockets of brighter rubble.
// q and px are in crater radii. Return local tone and east/south gradients.
vec3 craterFloor(vec2 q, float px, float angle) {
  vec2 spin = vec2(cos(angle), sin(angle));
  mat2 frame = mat2(spin, -spin.y, spin.x);
  mat2 twist = mat2(.6, .8, -.8, .6);
  vec3 floorIce = vec3(0.);
  float facets = 0.;
  float chips = 0.;
  float scale = 10.;
  float gain = 1.;
  // Carry damage from one scale into the next. Fine rubble accumulates
  // beside older scarps, leaving broader areas of smoother refrozen ice.
  float damage = .62;
  for (int level = 0; level < 7; ++level) {
    float pitch = px * scale;
    if (pitch >= .44) break;
    float seed = angle * 13. + 7.83 * float(level);
    vec2 p = frame * (q * scale) + vec2(seed, 2.7 - seed);
    vec3 lump = reliefPatch(p, seed);
    vec3 shard = reliefPatch(twist * p * 2.24 + 4.23, seed + 6.8);
    shard.yz = (shard.yz * twist) * 2.24;
    float fine = 1. - smoothstep(.045, .22, pitch);
    vec3 field = lump + .36 * fine * shard;
    float rift = field.x + .105;
    float width = .095 + .47 * pitch;
    float crack = 1. - smoothstep(0., width, abs(rift));
    float broken = smoothstep(-.17, .17, shard.x + .33 * lump.x) * fine;
    float apron = 1. - smoothstep(.028, .245, abs(rift));
    float scatter = n3(vec3(.53 * p, seed + 19.8));
    float rubble = smoothstep(.34, .79, .49 * damage + .32 * apron + .37 * scatter);
    float cover = gain * (1. - smoothstep(.08, .44, pitch));
    float tone = .19 * field.x + (.04 + .14 * rubble) * fine * shard.x
               - (.03 + .13 * damage) * broken * crack;
    // A refrozen seam has a recessed side and a brighter shelf. Resolve
    // that pair in reflectance even when the sun flattens the normals.
    // Band-limit the cut by its projected width, not the octave number.
    float span = .039 + .94 * pitch * length(field.yz);
    float seam = rift / span;
    float edgeLight = (1. - smoothstep(.036, .166, pitch)) * (.34 + .66 * rubble);
    float cleft = 1. - smoothstep(.0, 1.22, abs(seam));
    float lip = 1. - smoothstep(.0, 1.66, abs(seam - 1.36));
    // Short exposures only. Tracing an entire height contour would
    // surround even the smooth ice with a continuous dark outline.
    float exposure = smoothstep(.055, .36, abs(shard.x) + .14 * (scatter - .5));
    float contrast = (.091 * lip - .121 * cleft) * exposure + .13 * shard.x;
    vec2 slope = field.yz * (.034 + .031 * rubble + .15 * broken * crack * rift / width);
    // Intersect two offset fractures to leave short, tilted ice fragments.
    // Vary the cut along its length, so there is no regular polygon lattice.
    if (pitch < .19) {
      float turn = angle * .71 + float(level) * 1.41;
      vec2 axis = vec2(cos(turn), sin(turn));
      mat2 shear = mat2(1.32, .32, -.51, .78) * mat2(axis, -axis.y, axis.x);
      vec3 split = reliefPatch(shear * p + .31, seed + 2.3);
      split.yz = split.yz * shear;
      vec3 cut = split + .19 * shard + .26 * lump;
      vec3 side = .75 * lump - .48 * shard;
      side.x += .09;
      float bevel = .082 + .69 * pitch;
      // Round the intersection. The derivative of this smooth minimum is
      // the same blend of both slopes, without a hard normal switch.
      float radius = .115 + .6 * pitch;
      float h = clamp(.5 + .5 * (side.x - cut.x) / radius, 0., 1.);
      vec3 edge = mix(side, cut, h);
      edge.x -= radius * h * (1. - h);
      float u = clamp((edge.x - .033) / bevel, -1., 1.);
      float flank = 1. - abs(u);
      float plate = smoothstep(-1., 1., u);
      float rock = (1. - smoothstep(.036, .19, pitch))
                 * smoothstep(-.31, .055, split.x + .62 * lump.x)
                 * (.08 + 1.13 * rubble);
      // Separate the cut faces from the smooth infill without raising
      // the entire basin or adding a new layer of granular noise.
      float contact = flank * (1. - smoothstep(.0, .82, u));
      tone += rock * (.26 * plate - (.058 + .20 * scatter) * flank - .08 * shard.x);
      float plane = .78 * split.x + .45 * shard.x - .18 * lump.x;
      float slab = smoothstep(-.037 - pitch, .037 + pitch, plane);
      contrast += .097 * (slab - .5) + rock * (.082 * (plate - .5) - .128 * contact);
      // A bright slab still has thin, partly buried fragments. Pick out
      // one side of an existing split, leaving a narrow recess and a
      // broader illuminated face. Do not outline the entire ice plate.
      float resolved = smoothstep(.002, .012, pitch) * (1. - smoothstep(.063, .164, pitch));
      float lipWidth = .036 + pitch * length(.78 * split.yz + .45 * shard.yz - .18 * lump.yz);
      float parting = plane / lipWidth;
      float inset = 1. - smoothstep(.0, 1.32, abs(parting + .35));
      float facet = 1. - smoothstep(.0, 2.05, abs(parting - 1.28));
      float exposed = smoothstep(-.22, .21, side.x - .38 * split.x + .30 * (scatter - .5));
      float splitFace = smoothstep(-.025 - pitch, .025 + pitch, cut.x - .14 * side.x);
      float shadow = splitFace * (1. - slab) * (1. - smoothstep(.16, .43, side.x));
      float fracture = smoothstep(.12, .81, .48 * damage + .55 * apron + .42 * scatter);
      chips += cover * resolved * (.19 + .94 * fracture) * ((.105 * facet - .23 * inset) * exposed
               + .135 * (slab - .5) + .17 * shard.x - .235 * shadow - .092 * contact);
      vec2 face = edge.yz * (.138 * flank) + plate * .038 * split.yz;
      slope += rock * face * inversesqrt(1. + 37. * dot(face, face));
    }
    floorIce += cover * vec3(tone, slope * frame);
    facets += cover * edgeLight * contrast;
    damage = mix(damage, rubble, .60);
    frame = twist * frame;
    scale *= 3.25;
    gain *= .93;
  }
  floorIce.yz *= inversesqrt(1. + 13. * dot(floorIce.yz, floorIce.yz));
  floorIce *= inversesqrt(1. + 4. * dot(floorIce, floorIce));
  // Bound the fine albedo separately. Adding it to the normal limiter
  // would flatten relief at grazing angles and erase the brightest chips.
  floorIce.x += facets * inversesqrt(1. + 12. * facets * facets);
  float pale = smoothstep(-.025, .24, floorIce.x) * (1. - smoothstep(.00042, .0026, px));
  floorIce.x += pale * chips * inversesqrt(1. + 17. * chips * chips);
  return floorIce;
}

// Re-evaluate the same lobed rim, fractured floor and displaced peak as the
// CPU impact pass in local crater radii. Both the ice and relief see the
// same slumps. The small fractures disappear before falling below a pixel.
vec2 rayProfile(vec2 q, float angle, float fine) {
  float a = (abs(q.x) + abs(q.y) > 0.00001 ? atan(q.y, q.x) : 0.0) + angle;
  float scar = n3(vec3(q * 6.3, angle)) - .5;
  float shards = fine * (n3(vec3(q * 16.0, angle + 2.6)) - .5);
  float d = length(q) * (1.0 + .022 * sin(6.0*a) + .017 * cos(13.0*a)
    + .042 * scar + .022 * shards);
  // The inward scarp drops faster than the outer ejecta apron. Round
  // the crest and interrupt the terrace where the wall has slumped.
  float collapse = smoothstep(-.20, .24, scar + .56 * shards + .12 * sin(5.*a));
  float crest = .996 + .025 * scar - .017 * collapse;
  float rim = smoothstep(crest - .169, crest, d)
            * (1. - smoothstep(crest, crest + .208 + .066 * collapse, d));
  float bowl = 1.0 - smoothstep(.59, .93, d);
  float peak = max(0.0, 1.0 - length((q - vec2(.09, -.07)) * vec2(.92, 1.15)) / .43);
  peak *= peak;
  float blocks = sin(7.3*q.x + 1.2*sin(5.0*q.y) + angle) * cos(6.6*q.y - .8*cos(4.0*q.x));
  float exposed = smoothstep(-.62, .62, sin(a*4.0+.6) + .62*cos(a*9.0) + .7*scar)
                * (1. - .53 * collapse);
  float scarp = smoothstep(.53, .72, d) * (1.0 - smoothstep(1.02, 1.22, d));
  float ledge = .776 + .086 * scar + .04 * sin(4. * a) + .028 * shards;
  float bench = (1. - smoothstep(.012, .105, abs(d - ledge))) * collapse;
  float cap = smoothstep(crest - .064, crest, d) * (1. - smoothstep(crest, crest + .083, d));
  float height = (.125 + .106*exposed)*rim + (.16*blocks - .68)*bowl + .46*peak
    + (.11*scar + .055*shards) * bowl + .047*bench;
  float ice = (.026 + .123*exposed)*rim + (.016 + .29*exposed)*cap
    + (.46 + .16*blocks)*bowl + .23*peak
    + (.18*scar + .10*shards) * (bowl + .42*scarp) + .12*bench
    + .078 * scarp * (.28 + collapse);
  return vec2(height, sat(ice));
}

// At high magnification one atlas texel can cover several screen pixels.
// Reconstruct the baker's two angular families out to the end of the
// ejecta, with finer streaks along the flight direction of the debris.
float rayEjecta(vec2 q, float angle, float d, float pixels, vec2 grade, float rise) {
  vec2 radial = q / d;
  float a = atan(q.y, q.x) + angle;
  float drift = n3(vec3(q * 1.8, angle)) - .5;
  float strength = sat(.42 + .36*sin(5.0*a + .4) + .30*cos(9.0*a - .7));
  // Hold the parent directions fixed while individual strands spread,
  // skip over darker terrain and run out at different distances.
  vec2 transverse = vec2(-radial.y, radial.x);
  float source = n3(vec3(12.3 * radial, angle + .83));
  float distanceOut = max(0., d - 1.);
  // A bent envelope of deposits, not a spiral about the impact point.
  // Keep the primary axes. Independent patches deflect and interrupt
  // the finer streaks as they cross the pre-existing surface.
  mat2 turn = mat2(.8, .6, -.6, .8);
  vec2 local = turn * q;
  float spread = smoothstep(1.01, 1.36, d);
  float bend = n3(vec3(local * 1.28, angle + 2.35)) - .5;
  float split = n3(vec3(9.7 * radial, angle + 2.51 * d + 1.6 * bend)) - .5;
  float shift = .028 * drift + spread * (.076 * bend + .054 * split)
              + .021 * (source - .5) * distanceOut;
  // Preserve the ballistic fan. Where its debris settles, shear narrow
  // deposits downslope and leave gaps behind scarps. Inverse sampling
  // moves the source uphill. Limit displacement even on a steep rim.
  float across = dot(grade, transverse);
  float along = dot(grade, radial);
  float shear = .042 * spread * across * inversesqrt(.0025 + across * across);
  float lee = smoothstep(.003, .047, -.73 * rise - .43 * along);
  float ledge = smoothstep(.006, .066, .53 * rise + .49 * along);
  // Fine secondary impacts land in clusters. Their offsets vary along
  // the run and broaden where the surface changes grade.
  float driftFine = n3(vec3(local * 4.23, angle + 3.16 * d)) - .5;
  float chip = n3(vec3(local * 12.7 + 1.28 * bend, angle + d * 5.6)) - .5;
  float scatter = spread * ((.116 + .054 * (lee + ledge)) * driftFine + .046 * chip);
  float landing = a + .68 * shear + scatter;
  float fan = .5 + .5 * cos(7.0 * (a + .52 * shift + .45 * shear - .68 * scatter)
              + .9 * sin(3.0 * a) + .55 * drift);
  float branch = .5 + .5 * sin(17.0 * (landing + .84 * shift) + 1.8 * sin(4.0 * landing) + .96 * drift);
  vec2 trail = radial + transverse * (shift + shear - .39 * scatter);
  float streak = n3(vec3(trail * 23., angle + 1.63 * d + 2.4 * bend));
  float fragments = n3(vec3(17. * turn * trail, angle + 3.54 * d + 1.2 * split));
  float reach = 2.47 + 1.45 * source + .32 * drift + .25 * streak;
  float fade = smoothstep(.96, 1.28, d) * (1. - smoothstep(1.23, reach, d));
  float core = fan * fan * fan;
  float jets = .39 * core + .225 * branch * branch * branch * branch;
  float dust = .071 * (1. - smoothstep(1.0, 2.9, d));
  float fine = 1. - smoothstep(.14, .54, pixels * 58. / d);
  vec2 spray = turn * (trail + transverse * (.035 * driftFine + .013 * split + scatter + .026 * chip));
  // Shift the subsidiary spray in the opposite direction to its parent.
  // A shallow dropout lets separated patches of pale rubble show through.
  vec2 fork = turn * (radial - transverse * (.49 * shift + .039 * split + .025 * driftFine - .42 * shear));
  float flecks = n3(vec3(fork * 47. + 2.7 * q, angle + 8.6 * d + 1.65 * drift));
  float strands = n3(vec3(spray * 55., angle + 7.8 * d + 1.48 * fragments + 1.34 * chip));
  float lines = .365 + .83 * streak + fine * (.58 * (strands - .5) + .20 * (flecks - .5));
  float broken = .31 + .99 * smoothstep(.16, .83, fragments + .23 * drift);
  float powder = (1. - smoothstep(.12, .55, pixels * 93. / d))
               * (n3(vec3(fork * 71. + 11. * local, angle + 15.6 * d + 1.3 * chip)) - .5);
  // Irregular clumps interrupt individual rays. Use a rotated plane with
  // a varying third coordinate so deposits cannot expose grid rows.
  vec2 plane = mat2(.82, .57, -.57, .82) * q;
  float clump = n3(vec3(plane * 7.9 + .42 * drift, angle + 5.8 * d));
  float sprayMask = smoothstep(.16, .86, clump + .27 * powder + .31 * (fragments - .5));
  float branches = strength * jets * max(.08, lines);
  float pockets = smoothstep(.22, .78, clump + .76 * driftFine);
  float dropout = smoothstep(.15, .76, flecks + .48 * powder + .29 * split);
  float deposits = branches * (.42 * broken + .39 * sprayMask + .55 * pockets + .37 * powder);
  deposits *= mix(1., .64 + .68 * dropout, fine);
  deposits += fine * strength * (.032 + .046 * core) * dropout * pockets;
  float shelter = spread * (.76 * lee + .24 * smoothstep(.023, .105, abs(across)));
  deposits *= 1. + spread * .23 * ledge - shelter * (.98 - .36 * pockets);
  // Separate the narrow branches into irregular landings. The broad fan
  // keeps a more continuous mantle underneath.
  float field = .29 * clump + .71 * flecks + .36 * powder - .44 * chip;
  float gaps = smoothstep(.24, .69, field + .24 * split - .21 * lee);
  float secondary = (.017 + .075 * pockets) * smoothstep(.23, .83, field - .53 * driftFine);
  float mantle = 1. - .6 * core;
  float retention = smoothstep(.14, .64, .5 + .95 * chip - .52 * split + .15 * ledge - .26 * lee);
  deposits *= mix(1., .32 + .84 * retention, spread * mantle);
  deposits = mix(deposits, deposits * (.36 + .89 * gaps) + strength * secondary,
                 fine * spread * mantle);
  // Overlapping bright fragments retain the substrate between streaks.
  deposits *= inversesqrt(1. + 1.75 * deposits * deposits);
  return fade * (dust * (.44 + .52 * streak + .38 * clump) + deposits);
}

// Far beyond the continuous blanket, ejecta survives as broad, gracefully
// curved, unequal-length trains of broken feathery patches rather than straight
// spokes or sharp tendrils. Return vec2(distalRays, farBlanket) on the
// spherical tangent plane so close-to-global zoom stays seamless.
vec2 distalIce(vec3 p, vec3 origin, float radius, float angle, float pixels, vec2 grade) {
  vec3 axis = normalize(vec3(origin.z, 0., -origin.x));
  vec2 tangent = vec2(dot(p, axis), dot(p, cross(axis, origin)));
  float chord = length(tangent);
  if (chord < 1e-6) return vec2(0.);
  float d = asin(min(1., chord)) / radius;
  if (d <= 1.06 || d >= 14.2) return vec2(0.);
  vec2 dir = tangent / chord;
  vec2 side = vec2(-dir.y, dir.x);
  vec2 q = d * dir;
  mat2 rotA = mat2(.80, .60, -.60, .80);
  mat2 rotB = mat2(.53, -.85, .85, .53);
  vec2 qw = rotA * q;
  vec2 qw2 = rotB * q;

  // Long-wavelength ballistic curvature + slow S-wave lateral drift (only low
  // spatial frequencies so trajectories sweep smoothly rather than kinking).
  float curveBias = n3(vec3(2.05 * dir, angle + .91)) - .5;
  float slowWave = n3(vec3(qw * .13, angle + 1.37 + .085 * d)) - .5;
  float midWave = n3(vec3(qw2 * .26, angle + 4.12 + .14 * d)) - .5;
  float slope = dot(side, grade);
  float gradeShear = .042 * slope * inversesqrt(.0036 + slope * slope);
  float grow = smoothstep(1.30, 4.40, d);
  float farGrow = smoothstep(2.20, 9.20, d);
  float bendA = grow * (.30 * slowWave + .13 * midWave + gradeShear)
              + farGrow * (.48 * curveBias + .28 * slowWave);
  float cA = cos(bendA), sA = sin(bendA);
  vec2 bDir = vec2(dir.x * cA - dir.y * sA, dir.x * sA + dir.y * cA);

  // Offset secondary plumes sweep along a distinct gentle curve so far streaks
  // splay, stagger en-echelon, and never line up like straight comb teeth.
  float waveB = n3(vec3(qw * .21, angle + 6.42 + .12 * d)) - .5;
  float bendB = grow * (-.24 * slowWave + .26 * waveB + .10 * midWave + .6 * gradeShear)
              + farGrow * (-.34 * curveBias + .24 * waveB);
  float cB = cos(bendB), sB = sin(bendB);
  vec2 bDir2 = vec2(dir.x * cB - dir.y * sB, dir.x * sB + dir.y * cB);

  // Balanced multi-azimuth presence with strong length inequality across sectors.
  float azA = n3(vec3(2.25 * bDir, angle * 1.29 + 1.73));
  float azB = n3(vec3(3.60 * bDir2, angle * 1.63 + 4.27));
  float sectorGain = .44 + .56 * smoothstep(.18, .84, .60 * azA + .40 * azB);

  // Broad, slightly flaring corridors (no razor-thin comb teeth).
  float widen = 1. / (1. + .060 * max(0., d - 2.0));
  float mainField = n3(vec3(4.9 * widen * bDir, angle + .55 + .030 * d))
                  + .42 * (n3(vec3(9.4 * widen * bDir, angle + 2.88 + .055 * d)) - .5);
  float mainPlume = smoothstep(.44, .85, mainField);
  mainPlume = mainPlume * (.28 + .72 * mainPlume);

  float subField = n3(vec3(5.6 * widen * bDir2, angle + 5.14 + .045 * d))
                 + .38 * (n3(vec3(10.6 * widen * bDir2, angle + 8.31 + .085 * d)) - .5);
  float subStream = smoothstep(.47, .86, subField);
  subStream = subStream * (.24 + .76 * subStream);

  // Dramatic unequal runout: a few sweeping plumes extend 9.5-13.8R across
  // surrounding dark terrain, medium corridors reach 5.5-8.5R, short ones 3.4-5R.
  float lenSeedA = n3(vec3(3.05 * bDir, angle + 1.13));
  float lenSeedB = n3(vec3(5.80 * bDir, angle + 3.41));
  float lenNorm = smoothstep(.16, .84, .64 * lenSeedA + .36 * lenSeedB);
  float lenMain = 3.5 + 10.6 * spow(lenNorm, 1.25) * (.58 + .42 * sectorGain);
  float lenSeedSub = n3(vec3(4.10 * bDir2, angle + 7.19));
  float lenSub = 3.3 + 8.6 * spow(smoothstep(.18, .83, lenSeedSub), 1.28);

  // Dissolve each curved corridor into elongated, staggered irregular patches
  // oriented along the curved flow — denser near the apron, increasingly broken
  // into detached patchy trains and scattered frost islands farther out.
  float fine = 1. - smoothstep(.022, .090, pixels);
  float along = d * .56;
  float chain = n3(vec3(8.0 * bDir + .34 * qw, angle + 1.32 * along));
  float wisp = n3(vec3(17.5 * bDir + .88 * qw2, angle + 2.35 * along + 1.05 * chain));
  float clump = n3(vec3(qw * 2.15 + .55 * midWave, angle + 3.71 + .38 * d));
  float breakGap = n3(vec3(qw2 * 3.40 - .45 * slowWave, angle + 5.20 + .52 * d));
  float micro = n3(vec3(qw2 * 6.40, angle + 6.12 + .65 * d));

  float fracMain = sat((d - 2.25) / max(1.8, lenMain - 2.25));
  float mainSig = .36 * chain + .24 * wisp + .24 * clump + .16 * breakGap + .15 * fine * (micro - .5);
  float thrMain = .35 + .33 * fracMain + .06 * smoothstep(4.5, 12.0, d);
  float mainPatch = smoothstep(thrMain - .16, thrMain + .19, mainSig);
  float mainMist = .08 * (1. - smoothstep(.15, .55, fracMain)) * smoothstep(.28, .74, chain);

  float subChain = n3(vec3(10.2 * bDir2 + .42 * qw2, angle + 1.70 * along));
  float fracSub = sat((d - 2.05) / max(1.5, lenSub - 2.05));
  float subSig = .34 * subChain + .28 * clump + .22 * breakGap + .16 * wisp + .14 * fine * (micro - .5);
  float thrSub = .37 + .33 * fracSub + .06 * smoothstep(4.0, 9.8, d);
  float subPatch = smoothstep(thrSub - .15, thrSub + .18, subSig);

  // Off-axis en-echelon secondary frost islands along the sweeping corridors.
  float clusterSig = .48 * clump + .32 * breakGap + .20 * n3(vec3(qw * 4.5 + .85 * bDir, angle + 2.1 * along));
  float clusterBand = smoothstep(.20, .70, mainPlume + .75 * subStream);
  float clusters = clusterBand * smoothstep(.54 + .15 * fracMain, .77 + .12 * fracMain, clusterSig)
                 * smoothstep(2.3, 3.8, d) * (1. - smoothstep(.66 * lenMain, lenMain * 1.06, d));

  float envMain = smoothstep(1.90, 3.45, d) * (1. - smoothstep(.46 * lenMain, lenMain, d));
  float envSub = smoothstep(1.80, 3.15, d) * (1. - smoothstep(.44 * lenSub, lenSub, d));
  // Keep close view airy and translucent; preserve clear sweeping silhouettes at distance.
  float scaleGain = mix(.56, 1.06, smoothstep(.016, .062, pixels));
  float resolvedFar = 1. - smoothstep(.145, .28, pixels);
  float rays = resolvedFar * scaleGain * (
      envMain * sectorGain * mainPlume * (mainMist + .285 * mainPatch)
    + envSub * sectorGain * subStream * (.025 * (1. - fracSub) + .210 * subPatch)
    + .20 * clusters
  );

  // Far-view fragmented apron (1.06R..4.55R) matches ejectaBlanket's 3-4R
  // broken-island silhouette and replaces the coarse baked 7-spoke starfish.
  float apron = 0.;
  if (d < 4.60) {
    float lobe = n3(vec3(3.45 * bDir, angle + .70)) - .5;
    float finger = n3(vec3(8.6 * rotA * bDir, angle + 1.17 * d)) - .5;
    float pool = n3(vec3(qw * 1.45, angle + .85)) - .5;
    float runout = 2.26 * (.72 * lobe + .41 * finger) + .78 * pool + .92 * lobe;
    float apronReach = 3.48 + runout * inversesqrt(1. + 1.56 * runout * runout);
    float fadeOut = smoothstep(-.26, .72, apronReach - d);
    float body = smoothstep(1.04, 1.22, d) * (1. - .50 * smoothstep(1.38, apronReach, d));
    float breakup = smoothstep(1.78, 4.05, d);
    float patches = smoothstep(-.13, .16, .44 * pool + .52 * (clump - .5) + .28 * (breakGap - .5) + .24 * finger + .34 - .60 * breakup);
    float mask = mix(1., patches, smoothstep(1.82, 3.02, d)) * fadeOut;
    apron = resolvedFar * body * mask * clamp(.225 + .12 * pool + .10 * lobe, .07, .30);
  }
  return vec2(rays, apron);
}

// The continuous blanket shares its substrate with the rays but survives
// between them. Return ice coverage, burial and the east/south surface tilt.
vec4 ejectaBlanket(vec2 q, float angle, float d, float pixels, vec2 grade, float rise) {
  vec2 radial = q / d;
  vec2 across = vec2(-radial.y, radial.x);
  mat2 turn = mat2(.8, .6, -.6, .8);
  vec2 st = turn * q;
  float downhill = clamp(-6. * rise - 3. * dot(grade, radial), -.6, .6);
  float drift = n3(vec3(st * 2.42, angle + 1.2)) - .5;
  vec2 bearing = radial + across * (.16 * drift + .23 * dot(grade, across));
  float lobe = n3(vec3(3.45 * bearing, angle + .7)) - .5;
  float finger = n3(vec3(9.3 * turn * bearing, angle + 1.17 * d)) - .5;
  float notches = n3(vec3(st * 8.6, angle + 1.77 * d)) - .5;
  float fine = 1. - smoothstep(.009, .026, pixels);
  // The outer edge is thinner, with lobes of differing lengths. Changes
  // of grade alter the runout without cutting holes next to the rim.
  float flow = .72 * lobe + .41 * finger + .24 * drift + .23 * downhill;
  float front = 1.85 + clamp(flow + .16 * notches * fine, -.45, .62);
  float pool = n3(vec3(st * 1.47 + .46 * drift, angle + .85)) - .5;
  // Artistic runout in crater radii. Correlated lobes carry the thin
  // cover well beyond the raised inner blanket. No concentric cutoff.
  float runout = 2.26 * flow + .78 * pool + .22 * notches + .92 * lobe;
  float tail = 3.39 + runout * inversesqrt(1. + 1.5625 * runout * runout);
  float start = smoothstep(.946, 1.09, d);
  float inner = 1. - smoothstep(1.06, front + .19, d);
  float margin = tail - d;
  float outer = smoothstep(-.16, .27, margin);
  float thin = smoothstep(1.3, tail, d);
  float depth = start * (.51 * inner + .49 * outer * (1. - .57 * thin));
  float toe = 1. - smoothstep(.0, .135 + 2. * pixels, abs(d - front));
  float worn = smoothstep(.16, .81, .47 + .48 * finger + notches);
  vec3 hummock = reliefPatch(st * 15.8 + 1.44 * drift, angle + 2.27);
  vec3 clods = reliefPatch(turn * st * 33.4, angle + 1.6 * notches);
  float rubble = .62 * hummock.x + .38 * clods.x * fine;
  // Energy decays outward across 2.0-4.2R: the continuous inner blanket opens
  // into dark-terrain windows, then fractures into legible irregular frost
  // islands and detached outer patches with soft ragged edges and zero white rim.
  vec2 bed = st * 2.45 + vec2(.92 * finger, .82 * drift);
  vec2 scatterUv = mat2(.54, -.84, .84, .54) * st * 4.45 + vec2(.76 * drift, -.68 * pool);
  float flake = n3(vec3(bed, angle + .82 * d)) - .5;
  float crumb = n3(vec3(scatterUv, angle + 1.45 * d + .88 * flake)) - .5;
  float breakup = smoothstep(1.72, 4.02, d);
  float reserve = .42 * pool + .62 * flake + .32 * crumb + .22 * drift + .20 * notches
                + .11 * downhill + .14 * fine * rubble;
  float softEdge = .105 + .055 * thin + 1.8 * pixels;
  float islands = smoothstep(-softEdge, softEdge, reserve + .36 - .64 * breakup);
  // Legible detached irregular frost patches scattered in the decaying outer apron.
  float patchField = .52 * flake + .50 * crumb + .28 * pool + .20 * lobe + .16 * drift;
  float outlier = smoothstep(-.075, .115, patchField - .15 - .22 * thin)
                * smoothstep(1.92, 2.68, d) * smoothstep(-.26, .42, margin);
  float feather = smoothstep(-.24, .62, margin);
  float retained = clamp(mix(1., islands, smoothstep(1.78, 2.86, d)) * feather + .72 * outlier, 0., 1.);
  float sorted = .14 * pool + .085 * drift + .08 * notches + .13 * rubble;
  // Keep inner and detached-island brightness natural and cohesive without edge halo.
  float tone = depth * clamp(.195 + sorted + .115 * lobe - .030 * thin, .072, .315)
             + .010 * toe * worn * (1. - .65 * breakup);
  // Suppress the substrate under thick deposits, leaving older large
  // structures partially exposed through the thin radial apron.
  float buried = smoothstep(1.04, 1.21, d) * smoothstep(.025, .74, depth + sorted * .48 * outer);
  vec2 tilt = (hummock.yz * turn + .64 * fine * clods.yz * turn * turn)
            * depth * (.041 + .049 * worn);
  tilt += radial * (.031 * depth + .042 * toe * worn * (1. - .55 * breakup));
  return vec4(tone, buried, tilt) * retained;
}

vec2 dirToEquirect(vec3 p) {
  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 - lat / PI);
}

#if __VERSION__ >= 300
uniform highp sampler2D uWallTex;
vec4 wallRecord(int i) {
  return texelFetch(uWallTex, ivec2(i % ${CELL_COLS}, i / ${CELL_COLS}), 0);
}

// q is east/south in units of the original radius. The radial slope is
// positive going up the inner wall, negative going down the outer apron.
// Use a partial slump bench and a weathered crest even in the same crater.
vec2 impactWalls(vec2 uv, float footprint, float zoom, vec3 east, vec3 north,
                 inout vec3 slope) {
  vec2 result = vec2(0.0); // local diffuse adjustment, resolved area
  if (zoom <= 0.0) return result;
  ivec2 cell = min(ivec2(uv * vec2(${CELL_COLS}.0, ${CELL_ROWS}.0)),
                   ivec2(${CELL_COLS-1}, ${CELL_ROWS-1}));
  vec2 bin = texelFetch(uWallTex, cell, 0).xy;
  for (int i = 0; i < int(bin.y); i++) {
    int index = int(bin.x) + i * 2;
    vec4 site = wallRecord(index);
    vec2 delta = uv - site.xy;
    delta.x -= floor(delta.x + .5);
    vec2 q = delta * vec2(${ATLAS_W}.0 * site.w, ${ATLAS_H}.0) / site.z;
    float px = footprint * (${ATLAS_H}.0 / PI) / site.z;
    if (dot(q,q) >= ${WALL_REACH*WALL_REACH} || px >= .18) continue;
    vec4 state = wallRecord(index + 1);
    float dist = length(q);
    float weight = zoom * (1.0 - smoothstep(.073, .18, px))
      * (1.0 - smoothstep(1.14, ${WALL_REACH}, dist));
    float fine = 1.0 - smoothstep(.045, .115, px);
    float large = smoothstep(2.8, 9.0, site.z);
    vec2 radial = q / max(.0001, dist);
    float a = (dist > .0001 ? atan(q.y,q.x) : 0.0) + state.x;
    float scar = n3(vec3(q * 2.8, state.x + 3.1)) - .5;
    float chip = fine * (n3(vec3(q * 8.0, state.x)) - .5);
    // Match the lobes of the baked impact. Include their angular derivative
    // so ledges face their own local slope instead of always facing the centre.
    float lobes = site.z >= 4.0 ? 1.0 : .28;
    float d = dist * (1.0 + lobes * (.022 * sin(6.0*a) + .017 * cos(13.0*a))
      + .072 * scar + .038 * chip);
    float turn = lobes * (.132 * cos(6.0*a) - .221 * sin(13.0*a)) + .35 * chip;
    vec2 facing = radial + turn * vec2(-radial.y, radial.x);
    float intact = smoothstep(-.52, .51, .48 * sin(3.0*a) + .22 * cos(7.0*a) + scar + chip);
    float strength = state.z * (.59 + .41 * state.y) * (.68 + .42 * intact);
    float blur = .015 + .61 * px;
    float toe = .23 + .18 * large + .11 * scar;
    float lip = smoothstep(.928-blur, .97+blur, d);
    float inner = smoothstep(toe, toe + .30, d) * (1.0 - lip);
    float outer = lip * (1.0 - smoothstep(1.0, 1.22 + .15*scar, d));
    float stepAt = .67 + .074 * sin(2.0*a) + .15 * scar + .074 * chip;
    float bench = fine * (.38 + .62*large) * smoothstep(.12, .80, intact)
      * (1.0 - smoothstep(.012, .072+blur, abs(d-stepAt)));
    float upper = smoothstep(stepAt, stepAt+.09+blur, d);
    float rise = inner * (.31 + .19*upper + .15*chip) * (1.0 - .78*bench)
      - outer * (.17 + .14*intact);
    vec2 grad = facing * rise;
    float deposit = 1. - smoothstep(toe - .04, toe + .38, d);
    if (state.w > .5) {
      vec2 centre = q - .048 * vec2(cos(state.x), sin(state.x));
      float r = length(centre);
      grad -= centre / max(r, .0001) * (.24 * smoothstep(.0, .07, r) * (1.0 - smoothstep(.13,.29,r)));
      deposit *= .35 + .65 * smoothstep(.07, .26, r);
    }
    vec3 debris = vec3(0.);
    if (deposit > .0 && px < .044) {
      debris = deposit * craterFloor(q, px, state.x);
      grad += debris.yz;
    }
    vec3 face = (grad.y * north - grad.x * east) * strength;
    // Preserve a narrow crest but round off saturated grazing shadows.
    float scarp = smoothstep(toe, toe + .37, d);
    face *= inversesqrt(1. + 6.3 * scarp * dot(face, face));
    slope = mix(slope, face + slope * (.08 + .15 * (1.0 - scarp)), weight);
    // Broken ice on the high side and slumped, darker talus at the toe.
    float exposure = upper * intact * (.55 + .40*state.y) + .38 * bench;
    float tone = inner * (.29 * exposure - .103 + .12*chip)
      - outer * (.042 + .088 * (1.0-intact)) + .075 * scar + debris.x;
    result.x = mix(result.x, tone * state.z, weight);
    result.y = max(result.y, weight);
  }
  return result;
}
#endif

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float viewZ = sat(dot(N, toEye));

  // 展示色，未经辐射定标。
  vec3 darkRegio = srgbToLin(vec3(0.345, 0.315, 0.292));
  vec3 midRegio = srgbToLin(vec3(0.475, 0.446, 0.406));
  vec3 sulciBase = srgbToLin(vec3(0.605, 0.589, 0.557));
  vec3 sulciCrest = srgbToLin(vec3(0.714, 0.704, 0.682));
  vec3 pureIceRay = srgbToLin(vec3(0.88, 0.895, 0.91));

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

  // The longitude jump is one full wrap. Allowing the automatic LOD calculation
  // to see it makes a dotted stripe of coarsest-mip samples at the antimeridian.
  #if __VERSION__ >= 300
  vec2 uvDx = dFdx(uv), uvDy = dFdy(uv);
  uvDx.x -= floor(uvDx.x + 0.5);
  uvDy.x -= floor(uvDy.x + 0.5);
  vec4 relief = textureGrad(uReliefTex, uv, uvDx, uvDy);
  vec4 features = textureGrad(uFeatureTex, uv, uvDx, uvDy);
  vec3 feat = features.rgb;
  float fault = (features.a * 255.0 - 128.0) / 127.0;
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  #else
  // Legacy WebGL 1 has no core textureGrad.
  vec4 relief = texture2D(uReliefTex, uv);
  vec3 feat = texture2D(uFeatureTex, uv).rgb;
  float fault = (texture2D(uFeatureTex, uv).a * 255.0 - 128.0) / 127.0;
  float footprint = 0.004;
  #endif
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
      #if __VERSION__ >= 300
      float hRay = textureGrad(uReliefTex, uv + stepDir * marchPx, uvDx, uvDy).b;
      #else
      float hRay = texture2D(uReliefTex, uv + stepDir * marchPx).b;
      #endif
      float rise = marchPx * mu * 0.026;
      cover = min(cover, smoothstep(-0.11, 0.035, hC + rise - hRay));
      marchPx *= 1.30;
    }
    cover = mix(mix(0.43, 1.0, cover), 1.0, smoothstep(0.42, 0.70, mu));
  }

  float brightFactor = feat.r;
  float iceSpots = feat.g;
  float zoom = (1.0 - smoothstep(.00120, .00220, footprint))
    * (1.0 - smoothstep(.85, .95, abs(p.y)));
  vec2 walls = vec2(0.0);
  vec4 blanket = vec4(0.);
  #if __VERSION__ >= 300
  if (zoom > 0.0) {
    // Do not magnify sharp single-texel slope changes under resolved ice.
    // The impact pass below still reconstructs the crater walls themselves.
    float resolvedIce = zoom * smoothstep(.30, .66, feat.r) * (1. - smoothstep(.055, .31, iceSpots));
    vec3 slope = reliefSlope * 1.48;
    if (resolvedIce > .0) {
      vec2 broad = textureLod(uReliefTex, uv, 1.25).rg - .502;
      vec3 base = broad.y * north - broad.x * east;
      slope = mix(slope, base * inversesqrt(1. + 166. * dot(base, base)), resolvedIce);
    }
    walls = impactWalls(uv, footprint, zoom, east, north, slope);
    nDetail = normalize(N + slope);
    // Fade the coarse height march where a resolved wall replaces its slope.
    cover = mix(cover, 1.0, .54 * walls.y);
  }
  // Only the derivative-based path can resolve individual landings.
  // Use the atlas height field only. Resolved wall normals are too sharp
  // to steer a deposit and would trace thin arcs around older craters.
  float distantIce = 0.;
  float farApron = 0.;
  float farReplace = 0.;
  if (footprint < .0115) {
    for (int i = 0; i < ${ICE_RAYS.length}; i++) {
      vec4 site = uRayCentres[i];
      vec3 offsetRay = p - uRayOrigins[i];
      float rangeSq = dot(offsetRay, offsetRay) / (site.z * site.z);
      if (rangeSq > 14.4 * 14.4) continue;
      float pixels = footprint / site.z;
      float angle = uRayAngles[i];
      float resolved = 1.0 - smoothstep(.021, .059, pixels);
      if (rangeSq > 1.06 * 1.06 && pixels < .28) {
        vec2 farLayer = distalIce(p, uRayOrigins[i], site.z, angle, pixels, relief.rg - .5);
        float addFar = site.w * farLayer.x;
        distantIce += (1. - .72 * sat(distantIce)) * addFar;
        float farMix = (1. - resolved) * (1. - smoothstep(.145, .28, pixels));
        if (farMix > 0. && rangeSq < 4.5 * 4.5) {
          float approxD = sqrt(rangeSq);
          float outerMask = smoothstep(1.08, 1.32, approxD) * (1. - smoothstep(4.05, 4.45, approxD));
          farReplace = max(farReplace, .94 * farMix * outerMask);
          farApron = max(farApron, site.w * farLayer.y * farMix);
        }
      }
      if (pixels >= .059) continue;
      vec2 delta = uv - site.xy;
      delta.x -= floor(delta.x + .5);
      float ratio = sin((site.y - .5 / ${ATLAS_H}.0) * PI);
      vec2 q = delta * vec2(TAU * ratio, PI) / site.z;
      if (dot(q, q) > 4.4 * 4.4) continue;
      float d = length(q);
      float weight = resolved * (1.0 - smoothstep(1.05, 1.40, d));
      float fine = 1.0 - smoothstep(.011, .025, pixels);
      float ejecta = 0.;
      if (d > .946 && resolved > 0.0) {
        // Compare the landing point with terrain 0.15 radii up-range.
        vec2 upstream = uv - delta * (.15 / d);
        vec3 prior = textureGrad(uReliefTex, upstream, uvDx, uvDy).rgb;
        vec2 substrate = mix(relief.rg, prior.rg, .36) - (127. / 255.);
        vec2 grade = substrate * vec2(cosLat / ratio, 1.);
        if (d < 4.36) {
          vec4 layer = ejectaBlanket(q, angle, d, pixels, grade, relief.b - prior.b);
          blanket = layer * (resolved * site.w);
        }
        ejecta = site.w * rayEjecta(q, angle, d, pixels, grade, relief.b - prior.b);
        float replace = smoothstep(.96, 1.26, d) * (1.0 - smoothstep(4.1, 4.4, d));
        iceSpots = mix(iceSpots, ejecta, .96 * resolved * replace);
      }
      if (weight <= 0.0) continue;
      vec2 profile = rayProfile(q, angle, fine);
      float eps = max(.008, pixels * .72);
      vec2 dx = vec2(eps, 0.0);
      float du = rayProfile(q + dx, angle, fine).x - rayProfile(q - dx, angle, fine).x;
      float dv = rayProfile(q + dx.yx, angle, fine).x - rayProfile(q - dx.yx, angle, fine).x;
      vec3 slope = (.075 / eps) * (dv * north - du * east);
      float flank = smoothstep(.46, .69, d);
      // Worn, tilted fragments sit on the inner wall and crest. Steer
      // the ledges around the pit and break them at local slump scars.
      float brokenWall = smoothstep(.57, .78, d) * (1. - smoothstep(1.04, 1.31, d));
      if (brokenWall > 0.) {
        vec2 radial = q / d;
        float sector = n3(vec3(radial * 7.6, angle + 4.7 * d));
        mat2 frame = mat2(.83,.56,-.56,.83);
        vec3 shelf = reliefPatch(frame * q * 12. + 1.66, angle + 7.1);
        vec2 grad = shelf.yz * frame;
        vec2 stepSlope = grad + .57 * radial * dot(grad, radial);
        float rubble = n3(vec3(radial * 37., angle + d * 16.)) - .5;
        float wear = brokenWall * (.16 + .84 * sector);
        float offset = d - .87 - .18 * shelf.x - .031 * rubble;
        float lip = 1. - smoothstep(.0, .056 + pixels, abs(offset));
        stepSlope -= radial * (lip * offset * 87.);
        slope += .11 * wear * fine * (north * stepSlope.y - east * stepSlope.x);
        profile.y += wear * (.12 * shelf.x + fine * (.097 * rubble + .135 * lip));
      }
      slope *= inversesqrt(1. + 8.65 * flank * dot(slope, slope));
      vec3 detail = normalize(N + slope);
      nDetail = normalize(mix(nDetail, detail, (.84 + .13 * flank) * weight));
      iceSpots = mix(iceSpots, site.w * profile.y + ejecta, (.80 + .15 * flank) * weight);
      walls *= 1.0 - weight;
      // The last five ray impacts cover any older ordinary crater. Add their
      // own floor after that replacement, clear of the rim and ejecta.
      float deposit = weight * (1. - smoothstep(.57, .87, d));
      if (deposit > .0) {
        vec3 origin = uRayOrigins[i];
        vec3 e = normalize(vec3(origin.z, 0., -origin.x));
        vec3 south = cross(e, origin);
        vec3 offset = (p - origin) / site.z;
        vec2 floorPos = vec2(dot(offset, e), dot(offset, south));
        vec3 debris = deposit * craterFloor(floorPos, pixels, angle);
        // Keep the displaced peak's large-scale slope under low illumination.
        float peak = 1. - smoothstep(.055, .28, length(q - vec2(.09, -.07)));
        vec3 incline = debris.y * e + debris.z * south;
        nDetail = normalize(nDetail - (1. - .28 * peak) * (incline - p * dot(p, incline)));
        walls.x += debris.x;
      }
      break;
    }
  }
  iceSpots = mix(iceSpots, farApron, farReplace);
  iceSpots += (1. - .35 * sat(iceSpots)) * distantIce;
  #endif
  iceSpots += (1. - .35 * sat(iceSpots)) * blanket.x;
  // Short dislocations in the old crust also offset the younger ridge sets.
  // A local tangent gradient gives opposite slopes along the fractured edges.
  float bandTone = 0.0;
  float slip = 0.0;
  float crust = zoom * (1.0 - smoothstep(.03, .24, iceSpots))
    * (1.0 - .95 * walls.y) * (1.0 - .9 * relief.a);
  if (crust > 0.0) {
    vec3 sheet = p * 15.5 + vec3(1.8, -7.1, 10.2);
    float breakage = n3(sheet) - .5;
    float activeBand = smoothstep(.42, .68, n3(p.zxy * 22.0 + 3.8));
    float fracture = breakage + .047 * (n3(p * 85.0) - .5)
      + .013 * (n3(p.yzx * 238.0) - .5) * (1. - smoothstep(.00053, .00166, footprint));
    slip = 1.34 * crust * activeBand * smoothstep(-.026, .026, fracture);
    if (abs(fracture) < .082 && activeBand > .0) {
      vec3 dx = .035 * east, dy = .035 * north;
      vec2 grad = vec2(n3(sheet+dx) - n3(sheet-dx), n3(sheet+dy) - n3(sheet-dy));
      float rate = max(.016, length(grad));
      float offset = fracture * (.07 / rate);
      float blur = footprint * 10.0;
      float wear = n3(p.zxy * 94.0 + 2.75);
      float edge = 1.0 - smoothstep(.003, .033 + .047 * wear + blur, abs(offset));
      float strip = crust * activeBand * smoothstep(.016, .043, rate)
        * (1.0 - smoothstep(.045, .082, abs(fracture)));
      strip *= smoothstep(.12, .59, wear + .18 * breakage);
      float tilt = 2.0 * smoothstep(-.014-blur, .014+blur, offset) - 1.0;
      nDetail = normalize(nDetail - (east * grad.x + north * grad.y) / rate
        * (strip * edge * (.017 + .12 * tilt)));
      bandTone = strip * (.052 * edge * tilt - .082 * (1.0 - smoothstep(.0, .026+blur, abs(offset))));
    }
  }

  // Use the signed atlas direction to separate the two generations of ice.
  // Restrict the extra slopes to exposed ice, away from the impact walls.
  float iceBelt = smoothstep(.30, .72, brightFactor)
    * (1. - smoothstep(.04, .38, iceSpots)) * (1. - smoothstep(.82, .95, abs(p.y)));
  float closeDetail = iceBelt * (1. - smoothstep(.00135, .00285, footprint));
  float exposed = closeDetail * (1. - .96 * walls.y) * (1. - .88 * relief.a)
    * smoothstep(.0, .18, abs(fault));
  if (exposed > .001) {
    vec3 axis = normalize(vec3(.68, .62, .19));
    vec3 along = normalize(vec3(-.48, .35, .80));
    float crossLane = dot(p, axis), run = dot(p, along);
    float rake = fault > .0 ? .065 : -.065;
    float curve = 9.2 * run + 1.5 * crossLane;
    float fold = n3(p * 10.) - .5;
    float bend = 3.8 * sin(curve) + 1.15 * fold;
    float lane = 148. * (crossLane + rake * run) + bend + slip;
    float shear = n3(vec3(lane * .27, run * 24., 7.2)) - .5;
    float shift = n3(vec3(lane * .61, run * 54., 14.9)) - .5;
    float spread = n3(vec3(lane * .18, run * 8.9, 8.0)) - .5;
    float leading = lane + 1.44 * shear + .41 * shift;
    float strength = exposed * (.29 + .71 * abs(fault));
    vec3 dir = axis + along * (rake + .236 * cos(curve));
    vec3 across = dir - p * dot(dir, p);
    vec3 tangent = along - p * run;
    vec2 mainBed = iceRidge(vec3(leading, run * 14.2, 3.2 * run - crossLane), footprint * 175.);
    float fork = 24. * run + 3.8 * crossLane + .9 * fold;
    float spur = 1.67 * lane + 2.3 * sin(fork) + spread - .87 * shear;
    float splitting = smoothstep(-.12, .22, shear - .54 * shift + .28 * spread);
    vec2 sideBed = iceRidge(vec3(spur, run * 28., 5.1), footprint * 309.) * splitting;
    mainBed *= (.58 + .42 * smoothstep(-.32, .17, spread + .48 * shift)) * (1. - .34 * splitting);
    vec3 fan = across + tangent * (.22 * cos(fork) - .16 * shear);
    vec3 slope = .39 * mainBed.y * across + .28 * sideBed.y * fan;
    float tone = .48 * mainBed.x + .28 * sideBed.x;

    // Stagger the emergence of the secondary ribs as the footprint shrinks.
    // Smaller beds are oblique to the worn, broader crests beneath them.
    vec2 st = vec2(crossLane + rake * run + .02568 * sin(curve), run);
    vec3 ribs = sulcusBeds(st, 604., 3.7, footprint);
    // Each generation has its own strike. Pull both derivatives back through
    // the same frame used for sampling, including the along-strike slope.
    mat2 fanFrame = mat2(.88, .475, -.475, .88);
    mat2 layerFrame = mat2(.86, -.51, .51, .86);
    mat2 chipFrame = mat2(.985, .17, -.17, .985);
    mat2 frostFrame = mat2(.77, -.638, .638, .77);
    vec3 fans = sulcusBeds(fanFrame * st, 2030., 11.5, footprint);
    vec3 layers = sulcusBeds(layerFrame * st, 6690., 29.8, footprint);
    vec3 chips = sulcusBeds(chipFrame * st, 23600., 42.3, footprint);
    vec3 frost = sulcusBeds(frostFrame * st, 71000., 37.9, footprint);
    fans.yz = fans.yz * fanFrame;
    layers.yz = layers.yz * layerFrame;
    chips.yz = chips.yz * chipFrame;
    frost.yz = frost.yz * frostFrame;
    vec3 micro = .30 * ribs + .245 * fans + .205 * layers + .206 * chips + .172 * frost;
    vec3 bedNormal = across + (.02568 * 1.5 * cos(curve)) * (axis - p * crossLane);
    slope += micro.y * bedNormal + micro.z * tangent;
    tone += 1.57 * micro.x;
    slope *= strength;
    nDetail = normalize(nDetail - slope * inversesqrt(1. + 8.0 * dot(slope, slope)));
    // Crossings retain the tint of the exposed ice even at the darkest toe.
    float pigment = strength * tone;
    bandTone += pigment * inversesqrt(1. + 2.0 * pigment * pigment);
  }
  // A thin, weakly directional veneer is visible even between the belts.
  // It colours weathered ice without raising a second set of sharp slopes.
  if (closeDetail > .0) {
    float wear = .0;
    for (int j = 0; j < 4; ++j) {
      float frequency = 1650. * exp2(float(j) * 1.89);
      float pitch = frequency * footprint;
      if (pitch > .78) break;
      vec3 q = p * frequency;
      float frost = n3(q + .91 * wear) - .5;
      float grain = n3(q.yzx * 1.74 - .63 * frost) - .5;
      wear += (frost + .69 * grain * (1. - smoothstep(.14, .42, pitch)))
            * (1. - smoothstep(.28, .78, pitch));
    }
    bandTone += .103 * closeDetail * wear * (1. - .65 * walls.y);
  }
  if (blanket.x > 0.) {
    float burial = blanket.y;
    walls.x *= 1. - .89 * burial;
    bandTone *= 1. - .87 * burial;
    nDetail = normalize(mix(nDetail, N, .86 * burial) + blanket.z * east - blanket.w * north);
    cover = mix(cover, 1., .82 * burial);
  }
  // Object-space grains stay fixed under rotation. Fade the smallest octaves
  // before they become subpixel in the distant chart.
  float mottling = n3(p * 37.0 + 8.2) - 0.5;
  float frost = (n3(p.zxy * 116.0 + 2.3) - 0.5) * (1.0 - smoothstep(0.004, 0.010, footprint));
  float dust = (n3(p.yzx * 324.0 + 3.6) - 0.5) * (1.0 - smoothstep(0.0016, 0.0048, footprint));
  float grain = (1.0 - .56 * closeDetail) * (1.0 - .61 * zoom);
  float tBlend = sat(0.055 + 0.88 * brightFactor + grain * (mottling * 0.15 + frost * 0.10));

  vec3 albedo = mix(darkRegio, midRegio, smoothstep(0.0, 0.45, tBlend));
  albedo = mix(albedo, sulciBase, smoothstep(0.32, 0.75, tBlend));
  albedo = mix(albedo, sulciCrest, smoothstep(0.69, 1.0, tBlend));

  // 极淡蓝白高纬氧霜极冠与自然羽状雪白辐射冰斑
  float polarCap = smoothstep(0.64, 0.88, abs(p.y) + 0.06 * (n3(p * 6.0) - 0.5));
  albedo = mix(albedo, srgbToLin(vec3(0.65, 0.68, 0.72)), polarCap * 0.40);
  albedo = mix(albedo, pureIceRay, sat(iceSpots * 0.94));
  albedo *= 1.0 + bandTone + walls.x + grain * (0.126 * mottling + 0.15 * frost + 0.14 * dust + 0.066 * (feat.b - 0.5));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.84) * cover * smoothstep(-0.08, 0.08, mu);
  float scatter = 0.78 + 0.22 / (0.36 + viewZ + lit);
  // Reconstruct the old occlusion term from its two existing source channels.
  // The spare relief alpha now contains only deposited impact structures.
  float cavity = (relief.b - .5) * (.35 / .42) + (feat.b - .5) * .25 * sat(length(p.xz) * 7.0);
  cavity *= 1.0 - .61 * walls.y;
  cavity *= 1. - .76 * blanket.y;
  float valleyAo = clamp(0.84 + 0.32 * clamp(cavity, -.5, .5), 0.72, 1.08);

  vec3 nightIce = srgbToLin(vec3(0.017, 0.022, 0.034)) * (0.58 + 0.38 * (1.0 - viewZ));
  vec3 col = albedo * (nightIce + srgbToLin(vec3(1.18, 1.15, 1.10)) * spow(lit, 0.74) * scatter) * valleyAo;
  col += srgbToLin(vec3(0.024, 0.030, 0.042)) * spow(1.0 - viewZ, 4.0) * (0.16 + 0.78 * smoothstep(-0.2, 0.4, mu));
  float bright = brightFactor;
  float grooves = sat(abs(fault));
  float craters = relief.a * .062;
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
  // All missing maps use one placeholder. The material owns these resources,
  // so disposeResource must skip its normal per-uniform disposal.
  noiseTex.userData.shared = fallbackTex.userData.shared = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: atlasReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uFeatureTex: { value: atlasReady && cachedFeatureTex ? cachedFeatureTex : fallbackTex },
      uWallTex: { value: cachedWallTex || fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
      uRayCentres: { value: rayCentres },
      uRayOrigins: { value: rayOrigins },
      uRayAngles: { value: rayAngles },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);
  globeUsers++;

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
    if (--globeUsers === 0) {
      // Keep the CPU bytes for warm reopen, release the maps and lookup table.
      cachedReliefTex?.dispose();
      cachedFeatureTex?.dispose();
      cachedWallTex?.dispose();
    }
  });

  return mesh;
}
