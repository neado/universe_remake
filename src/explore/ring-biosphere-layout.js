/**
 * 奥尼尔 28,000 × 2,800 km（严格 1:10 宽径比）「隐于自然的超级文明」水陆高程场 & 高清地球级 PBR/LOD 材质
 * 95% 纯净有机自然山海（海洋峡湾、蜿蜒大河、阿尔卑斯雪峰、原始林海与野花草原）× 5% 极简白玉神迹科技
 * 坐标系：R_IN = 1390, HALF_W = 140 (y ∈ [-140, +140], 宽度 2,800 km, 1 unit = 10 km)
 */

import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';

export const RING_BIOSPHERE_SPEC = {
  R_IN: 1390,
  HALF_W: 140,
  WIDTH_KM: 2800,
  WAVE_CYCLES: 18,
  PRIMARY_AMP_Y: 82.0,
  SECONDARY_AMP_Y: 108.0,
  RIM_EDGE_Y: 134.0,
};

const TAU = Math.PI * 2;
const REPEAT_U = 6;
const CYCLES_PER_TILE = RING_BIOSPHERE_SPEC.WAVE_CYCLES / REPEAT_U; // 3 cycles per tile

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

export function evalSineRibbonY(theta, phase = 0, amp = RING_BIOSPHERE_SPEC.PRIMARY_AMP_Y) {
  return amp * Math.sin(theta * RING_BIOSPHERE_SPEC.WAVE_CYCLES + phase);
}

function wrapDeltaTheta(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

// ---------------------------------------------------------------------------
// 快速确定性 3D Value Noise & FBM（以柱面坐标采样，天然保证 0° 与 360° 100% 无缝）
// ---------------------------------------------------------------------------
function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = lerp(n000, n100, ux);
  const nx10 = lerp(n010, n110, ux);
  const nx01 = lerp(n001, n101, ux);
  const nx11 = lerp(n011, n111, ux);
  return lerp(lerp(nx00, nx10, uy), lerp(nx01, nx11, uy), uz);
}

function fbm3(x, y, z, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise3(x * freq, y * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function seededUnit(idx) {
  const x = Math.sin(idx * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 采样奥尼尔 1,500 km 环内任意 (theta, y) 处的连续水陆高程与生态分区。
 * 使用 repeat=6 的周期柱面映射，保证 0°/360° 100% 无缝且与 2048×1024 贴图像素级对齐。
 */
export function sampleTerrainAt(theta, y) {
  const { R_IN, HALF_W, WAVE_CYCLES, PRIMARY_AMP_Y, SECONDARY_AMP_Y } = RING_BIOSPHERE_SPEC;
  const thTile = theta * REPEAT_U; // 6-fold seamless harmonic coordinate
  const cx = Math.cos(thTile);
  const sz = Math.sin(thTile);
  const ny = clamp(y / HALF_W, -1, 1);
  const absY = Math.abs(y);

  const nMacro = fbm3(cx * 2.1 + 1.3, sz * 2.1 - 0.7, ny * 2.6, 3);
  const nDetail = fbm3(cx * 5.8 - 2.1, sz * 5.8 + 1.4, ny * 6.4, 2);
  const nFine = noise3(cx * 13.5 + 0.8, sz * 13.5 - 1.1, ny * 14.5);
  const ridge = 1.0 - Math.abs(nDetail * 2.0 - 1.0);

  // 1. 连续高程场 [0, 1]：中央低地易成海湾，南北高地 [92..130] 隆起连绵雪峰山脉
  const latMountain = smoothstep(absY, 88.0, 126.0) * 0.44;
  const centralSeaDip = (1.0 - smoothstep(absY, 18.0, 72.0)) * 0.17;
  const sinePocket = Math.cos(theta * WAVE_CYCLES) * 0.08 * (1.0 - smoothstep(absY, 34.0, 90.0));
  const elevation = clamp(0.24 + nMacro * 0.46 + ridge * 0.16 + latMountain - centralSeaDip - sinePocket, 0, 1);

  // 2. 南北边缘冰蓝护盾区 (|y| >= 131.0)
  if (absY >= 131.0) {
    return {
      zone: 'rim',
      elevation,
      oceanDepth: 0,
      isWater: false,
      distToSine: Math.abs(absY - 134.0),
      mountainFactor: 0,
      cityFactor: 0,
      farmlandFactor: 0,
      forestFactor: 0,
    };
  }

  // 3. 正弦母线距离 & 交汇节点都会中心
  const yPriA = evalSineRibbonY(theta, 0, PRIMARY_AMP_Y);
  const yPriB = evalSineRibbonY(theta, Math.PI, PRIMARY_AMP_Y);
  const ySec = evalSineRibbonY(theta, Math.PI * 0.5, SECONDARY_AMP_Y);
  const distToSine = Math.min(Math.abs(y - yPriA), Math.abs(y - yPriB), Math.abs(y - ySec), absY);

  const step = Math.PI / WAVE_CYCLES;
  const wrappedTh = ((theta % TAU) + TAU) % TAU;
  const nearestIdx = Math.round(wrappedTh / step);
  const crossTheta = (nearestIdx * step) % TAU;
  const dCross = Math.hypot(wrapDeltaTheta(theta, crossTheta) * R_IN, y);

  // 4. 发源于南北雪峰的蜿蜒大河（每个 tile 2 条主河，分别从南/北高地流向中央内海）
  const tilePhase = ((theta * REPEAT_U) % TAU + TAU) % TAU;
  const riverMouthA = 1.45 + 0.38 * Math.sin(ny * 5.2 + nMacro * 3.0);
  const riverMouthB = 4.65 + 0.38 * Math.cos(ny * 4.8 - nMacro * 3.0);
  const dRivA = Math.abs(wrapDeltaTheta(tilePhase, riverMouthA)) * (R_IN / REPEAT_U);
  const dRivB = Math.abs(wrapDeltaTheta(tilePhase, riverMouthB)) * (R_IN / REPEAT_U);
  const inRiverSpan = absY > 10.0 && absY < 120.0;
  const dRiver = Math.min(dRivA, dRivB);
  const isRiver = inRiverSpan && dRiver < 3.4;

  const isOcean = elevation < 0.36;
  const oceanDepth = isOcean ? clamp((0.36 - elevation) / 0.36, 0, 1) : 0;

  let zone = 'farmland';
  if (isOcean) {
    zone = 'ocean';
  } else if (isRiver) {
    zone = 'river';
  } else if (dCross < 6.2) {
    zone = 'hub';
  } else if (dCross < 13.5 && elevation >= 0.38) {
    zone = 'city';
  } else if (elevation >= 0.63 || (absY >= 92.0 && elevation >= 0.50)) {
    zone = 'mountain';
  } else if (elevation >= 0.48 || absY >= 72.0 || (nDetail > 0.58 && elevation >= 0.41)) {
    zone = 'forest';
  } else {
    // 取消生硬拼布农田：低平河谷转为有机野花草原与林间苔藓，保留少量隐居微光聚落标签兼容
    zone = nFine > 0.78 ? 'village' : 'farmland';
  }

  return {
    zone,
    elevation: Number(elevation.toFixed(4)),
    oceanDepth: Number(oceanDepth.toFixed(4)),
    isWater: zone === 'ocean' || zone === 'river',
    distToSine: Number(distToSine.toFixed(3)),
    mountainFactor: zone === 'mountain' ? clamp((elevation - 0.50) / 0.50, 0, 1) : 0,
    cityFactor: zone === 'hub' || zone === 'city' ? clamp(1.0 - dCross / 13.5, 0, 1) : 0,
    farmlandFactor: zone === 'farmland' || zone === 'village' ? 1 : 0,
    forestFactor: zone === 'forest' ? 1 : 0,
    organicBlend: Number(nFine.toFixed(4)),
  };
}

/**
 * 保留并适配 1,500 km 宽度的主要海湾/港湾中心列表，供建筑/交通与导航引用。
 */
export function generateBiosphereBasins() {
  const { WAVE_CYCLES, PRIMARY_AMP_Y } = RING_BIOSPHERE_SPEC;
  const halfCycles = WAVE_CYCLES * 2;
  const halfStep = Math.PI / WAVE_CYCLES;
  const basins = [];

  for (let k = 0; k < halfCycles; k += 1) {
    const sgn = k % 2 === 0 ? 1 : -1;
    const thetaCenter = ((k + 0.5) * halfStep) % TAU;
    const rSeed = seededUnit(k * 7 + 1);
    const rSeed2 = seededUnit(k * 13 + 3);

    const radiusPrimary = 22.0 + rSeed * 6.0;
    const yPrimary = sgn * (PRIMARY_AMP_Y * 0.55 + (rSeed - 0.5) * 6.0);
    basins.push({
      id: `basin-pri-${k}`,
      theta: Number(thetaCenter.toFixed(6)),
      y: Number(yPrimary.toFixed(3)),
      radiusWorld: Number(radiusPrimary.toFixed(3)),
      parkRadiusWorld: Number((radiusPrimary * 1.28).toFixed(3)),
      isPrimary: true,
      cycleIndex: Math.floor(k / 2),
    });

    const thetaSmall = (thetaCenter + halfStep * 0.36) % TAU;
    const radiusSmall = 12.5 + rSeed2 * 4.0;
    const ySmall = -sgn * (40.0 + (rSeed2 - 0.5) * 6.0);
    basins.push({
      id: `basin-sub-${k}`,
      theta: Number(thetaSmall.toFixed(6)),
      y: Number(ySmall.toFixed(3)),
      radiusWorld: Number(radiusSmall.toFixed(3)),
      parkRadiusWorld: Number((radiusSmall * 1.28).toFixed(3)),
      isPrimary: false,
      cycleIndex: Math.floor(k / 2),
    });
  }
  return basins;
}

/**
 * 生成双正弦与中轴线 y=0 交汇的黄金都会枢纽与大气冷凝节点。
 */
export function generateCrossingNodes() {
  const { WAVE_CYCLES } = RING_BIOSPHERE_SPEC;
  const totalCrossings = WAVE_CYCLES * 2;
  const step = Math.PI / WAVE_CYCLES;
  const nodes = [];

  for (let i = 0; i < totalCrossings; i += 1) {
    const theta = (i * step) % TAU;
    const isMajorHub = i % 2 === 0;
    nodes.push({
      id: `crossing-${i}`,
      theta: Number(theta.toFixed(6)),
      y: 0,
      isMajorHub,
      isCondenser: !isMajorHub,
    });
  }
  return nodes;
}

/**
 * 扫描海湾与河口三角洲窄口，生成供 3D 跨海悬索大桥 (Arch_SuspensionBridge) 使用的桥位坐标。
 */
export function generateBridgeSites() {
  const { R_IN } = RING_BIOSPHERE_SPEC;
  const sites = [];
  const candidates = 72;
  for (let i = 0; i < candidates; i += 1) {
    const theta = (i / candidates) * TAU;
    for (const yTry of [-36, 0, 36]) {
      const sample = sampleTerrainAt(theta, yTry);
      if (sample.zone === 'ocean' || sample.zone === 'river') {
        // 寻找两侧存在陆地/海岸的适宜跨海窄口
        const left = sampleTerrainAt(theta - 0.012, yTry);
        const right = sampleTerrainAt(theta + 0.012, yTry);
        const top = sampleTerrainAt(theta, yTry + 12);
        const bot = sampleTerrainAt(theta, yTry - 12);
        if (!left.isWater || !right.isWater) {
          sites.push({
            id: `bridge-${sites.length}`,
            theta: Number(theta.toFixed(5)),
            y: yTry,
            spanWorld: Number((0.024 * R_IN).toFixed(2)),
            angleRad: 0, // 沿环切向跨越海峡
            kind: sample.zone === 'river' ? 'river-bridge' : 'bay-bridge',
          });
          break;
        }
        if (!top.isWater || !bot.isWater) {
          sites.push({
            id: `bridge-${sites.length}`,
            theta: Number(theta.toFixed(5)),
            y: yTry,
            spanWorld: 22.0,
            angleRad: Math.PI * 0.5, // 沿轴向跨越河口
            kind: sample.zone === 'river' ? 'river-bridge' : 'bay-bridge',
          });
          break;
        }
      }
    }
    if (sites.length >= 24) break;
  }
  return sites;
}

/**
 * 向后兼容 + 1,500 km 活体地形分区查询，确保 3D 建筑、乡村、森林、雪山 100% 精准落位。
 */
export function queryBiosphereZone(theta, y, basins = null) {
  const t = sampleTerrainAt(theta, y);
  const { R_IN } = RING_BIOSPHERE_SPEC;
  let nearestBasin = null;
  let minWaterEdge = Infinity;
  if (Array.isArray(basins) && basins.length) {
    for (let i = 0; i < basins.length; i += 1) {
      const b = basins[i];
      const d = Math.hypot(wrapDeltaTheta(theta, b.theta) * R_IN, y - b.y);
      const edge = d - b.radiusWorld;
      if (edge < minWaterEdge) {
        minWaterEdge = edge;
        nearestBasin = b;
      }
    }
  }
  return {
    zone: t.zone,
    elevation: t.elevation,
    isWater: t.isWater,
    oceanDepth: t.oceanDepth,
    nearestBasin,
    distToWaterEdge: minWaterEdge,
    distToSine: t.distToSine,
  };
}

const WALL_WIDTH = 2048;
const WALL_HEIGHT = 1024;

// The offline build evaluates this deterministic field once. The unbundled
// preview uses the same sampler, including the individual windows and snow line.
export function bakeRingTerrain() {
  const w = WALL_WIDTH;
  const h = WALL_HEIGHT;
  const [dB, dE, dR] = Array.from({ length: 3 }, () => new Uint8ClampedArray(w * h * 4));
  const { HALF_W } = RING_BIOSPHERE_SPEC;
  const tileThetaSpan = TAU / REPEAT_U;

  for (let py = 0; py < h; py += 1) {
    const v = py / (h - 1);
    const yWorld = (v - 0.5) * (HALF_W * 2);
    for (let px = 0; px < w; px += 1) {
      const u = px / w;
      const theta = u * tileThetaSpan;
      const t = sampleTerrainAt(theta, yWorld);

      let r = 20, g = 34, b = 48;
      let er = 4, eg = 7, eb = 12;
      let rough = 180;

      if (t.zone === 'rim') {
        r = 16; g = 30; b = 52;
        er = 8; eg = 22; eb = 44;
        rough = 110;
      } else if (t.zone === 'ocean' || t.zone === 'river') {
        const depth = t.zone === 'river' ? 0.32 : t.oceanDepth;
        if (depth < 0.08 && t.zone === 'ocean') {
          // 岸边金白沙滩 -> 浅滩绿松石过渡
          const k = depth / 0.08;
          r = lerp(218, 42, k);
          g = lerp(204, 176, k);
          b = lerp(164, 178, k);
          rough = Math.round(lerp(150, 32, k));
        } else {
          // 浅滩翡翠绿松石 -> 深海湛蓝
          const k = clamp((depth - 0.08) / 0.72, 0, 1);
          r = lerp(34, 10, k);
          g = lerp(158, 56, k);
          b = lerp(176, 118, k);
          er = lerp(10, 4, k);
          eg = lerp(42, 18, k);
          eb = lerp(64, 40, k);
          rough = 26;
        }
      } else if (t.zone === 'mountain') {
        // 连绵阿尔卑斯雪峰：深绿针叶林线 -> 灰褐裸岩 -> 柔和渐变皑皑雪顶（无突兀白边）
        const el = t.elevation;
        const snowMix = smoothstep(el, 0.72, 0.90);
        const rockMix = smoothstep(el, 0.50, 0.72);
        const rockR = lerp(34, 108, rockMix);
        const rockG = lerp(74, 102, rockMix);
        const rockB = lerp(46, 98, rockMix);
        r = lerp(rockR, 238, snowMix);
        g = lerp(rockG, 243, snowMix);
        b = lerp(rockB, 250, snowMix);
        rough = Math.round(lerp(220, 185, snowMix));
        // 山腰悬崖岩壁处极精致稀疏的暖金「嵌山居住穹窗微光」
        if (el >= 0.55 && el <= 0.73) {
          const cliffWin = ((px * 2654435761 ^ py * 2246822519) & 1023);
          if (cliffWin < 3) {
            er = 250; eg = 208; eb = 128;
          }
        }
      } else if (t.zone === 'forest') {
        // 广袤原始针叶/阔叶林海：深冷杉绿、青翠苔藓绿与秋金微光有机过渡
        const org = t.organicBlend;
        r = lerp(22, 42, org);
        g = lerp(72, 108, org);
        b = lerp(38, 52, org);
        rough = 225;
      } else if (t.zone === 'hub' || t.zone === 'city') {
        // 双正弦交汇海湾/河口枢纽：洁净白玉基底 + 极精致优雅的暖金圣殿微光（告别杂乱灰块）
        r = lerp(42, 62, t.cityFactor);
        g = lerp(54, 72, t.cityFactor);
        b = lerp(68, 86, t.cityFactor);
        rough = 124;
        const lit = ((px * 2654435761 ^ py * 2246822519) & 127);
        if (lit < 9) {
          er = lit % 3 === 0 ? 158 : 252;
          eg = lit % 3 === 0 ? 220 : 216;
          eb = lit % 3 === 0 ? 255 : 142;
        }
      } else {
        // 彻底移除生硬拼布棋盘格农田：多层有机 FBM 渐变混合翠绿高山草甸与温柔金黄野花原野
        const org = t.organicBlend;
        const micro = (((px * 73 ^ py * 37) & 15) / 15) * 0.12;
        const meadowT = clamp(org + micro - 0.06, 0, 1);
        r = lerp(52, 146, meadowT);
        g = lerp(108, 142, meadowT);
        b = lerp(54, 72, meadowT);
        rough = 216;
        if (t.zone === 'village' && ((px * 43 ^ py * 29) & 255) === 0) {
          er = 242; eg = 198; eb = 118;
        }
      }

      const idx = (py * w + px) * 4;
      dB[idx] = clamp(Math.round(r), 0, 255);
      dB[idx + 1] = clamp(Math.round(g), 0, 255);
      dB[idx + 2] = clamp(Math.round(b), 0, 255);
      dB[idx + 3] = 255;

      dE[idx] = clamp(Math.round(er), 0, 255);
      dE[idx + 1] = clamp(Math.round(eg), 0, 255);
      dE[idx + 2] = clamp(Math.round(eb), 0, 255);
      dE[idx + 3] = 255;

      dR[idx] = rough;
      dR[idx + 1] = rough;
      dR[idx + 2] = rough;
      dR[idx + 3] = 255;
    }
  }

  return [dB, dE, dR];
}

// Inflate only on entry to the home system. Do not retain raw terrain pixels
// when the player leaves the ring.
function decodeLayer(encoded) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded);
  const bytes = atob(encoded);
  const data = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
  return data;
}

export async function prepareRingTerrain() {
  const packed = globalThis.__ATLAS_RING_TERRAIN__;
  if (!packed || typeof DecompressionStream === 'undefined') return null;
  try {
    return await Promise.all(packed.map(async encoded => {
      const layer = new Blob([decodeLayer(encoded)]).stream().pipeThrough(new DecompressionStream('deflate'));
      const pixels = await new Response(layer).arrayBuffer();
      if (pixels.byteLength !== WALL_WIDTH * WALL_HEIGHT * 4) throw new Error('Invalid ring terrain layer');
      return new Uint8ClampedArray(pixels);
    }));
  } catch {
    // Older browsers may expose the stream API without supporting deflate.
    return null;
  }
}

function readRingTerrain() {
  const packed = globalThis.__ATLAS_RING_TERRAIN__;
  if (!packed) return bakeRingTerrain();
  return packed.map(encoded => {
    const pixels = new Uint8Array(WALL_WIDTH * WALL_HEIGHT * 4);
    unzlibSync(decodeLayer(encoded), pixels);
    return new Uint8ClampedArray(pixels.buffer);
  });
}

export function createHarmonicInnerWallMaterial(THREE, terrain = null) {
  const w = WALL_WIDTH;
  const h = WALL_HEIGHT;
  const { HALF_W, PRIMARY_AMP_Y, SECONDARY_AMP_Y, RIM_EDGE_Y } = RING_BIOSPHERE_SPEC;
  const tileThetaSpan = TAU / REPEAT_U;
  const [gb, ge, gr] = (terrain ?? readRingTerrain()).map(pixels => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.putImageData(new ImageData(pixels, w, h), 0, 0);
    return ctx;
  });

  // 叠绘地形感知的纤细香槟金丝走廊、中轴微光脊与南北冰蓝护盾双缘
  // 水面段自动隐退（避免刺眼荧光黄带横切海洋与湖泊），陆地/枢纽段以低饱和细金丝优雅融于生态
  const yToPy = (yW) => ((yW + HALF_W) / (HALF_W * 2)) * h;
  const drawTerrainAwareSine = (phase, amp, landAlphaB, landAlphaE, lw) => {
    const steps = 480;
    let prevPx = 0;
    let prevPy = yToPy(amp * Math.sin(phase));
    for (let s = 1; s <= steps; s += 1) {
      const u = s / steps;
      const theta = u * tileThetaSpan;
      const yW = amp * Math.sin(u * CYCLES_PER_TILE * TAU + phase);
      const px = u * w;
      const py = yToPy(yW);
      const t = sampleTerrainAt(theta, yW);
      const waterFade = (t.isWater || t.zone === 'ocean' || t.zone === 'river') ? 0.08 : (t.zone === 'hub' || t.zone === 'city' ? 1.0 : 0.42);
      const aB = (landAlphaB * waterFade).toFixed(3);
      const aE = (landAlphaE * waterFade).toFixed(3);
      if (waterFade > 0.05) {
        gb.strokeStyle = `rgba(232, 212, 168, ${aB})`;
        gb.lineWidth = lw;
        gb.beginPath();
        gb.moveTo(prevPx, prevPy);
        gb.lineTo(px, py);
        gb.stroke();

        ge.strokeStyle = `rgba(246, 206, 128, ${aE})`;
        ge.lineWidth = Math.max(0.9, lw * 0.85);
        ge.beginPath();
        ge.moveTo(prevPx, prevPy);
        ge.lineTo(px, py);
        ge.stroke();
      }
      prevPx = px;
      prevPy = py;
    }
  };

  drawTerrainAwareSine(0, PRIMARY_AMP_Y, 0.56, 0.30, 1.7);
  drawTerrainAwareSine(Math.PI, PRIMARY_AMP_Y, 0.56, 0.30, 1.7);
  drawTerrainAwareSine(Math.PI * 0.5, SECONDARY_AMP_Y, 0.34, 0.16, 1.1);

  const midPy = yToPy(0);
  const midSteps = 320;
  for (let s = 1; s <= midSteps; s += 1) {
    const u0 = (s - 1) / midSteps;
    const u1 = s / midSteps;
    const t = sampleTerrainAt(((u0 + u1) * 0.5) * tileThetaSpan, 0);
    const waterFade = (t.isWater || t.zone === 'ocean' || t.zone === 'river') ? 0.12 : (t.zone === 'hub' || t.zone === 'city' ? 0.85 : 0.36);
    const x0 = u0 * w;
    const x1 = u1 * w;
    for (const [ctx, col, lw] of [
      [gb, `rgba(238, 218, 174, ${(0.52 * waterFade).toFixed(3)})`, 1.4],
      [ge, `rgba(248, 210, 134, ${(0.28 * waterFade).toFixed(3)})`, 1.2],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, midPy - 1.5);
      ctx.lineTo(x1, midPy - 1.5);
      ctx.moveTo(x0, midPy + 1.5);
      ctx.lineTo(x1, midPy + 1.5);
      ctx.stroke();
    }
  }

  for (const rimY of [-RIM_EDGE_Y, RIM_EDGE_Y]) {
    const py = yToPy(rimY);
    for (const [ctx, col, lw] of [[gb, '#7ae0ff', 5.0], [ge, '#56ccf2', 6.0]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }
  }

  const mkTex = (canvas, srgb = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(REPEAT_U, 1);
    tex.anisotropy = 16;
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const mapTex = mkTex(gb.canvas, true);
  const emiTex = mkTex(ge.canvas, true);
  const rghTex = mkTex(gr.canvas, false);

  const uniforms = {
    uTime: { value: 0 },
    uCamDist: { value: 120 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: mapTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: emiTex,
    emissiveIntensity: 0.92,
    roughnessMap: rghTex,
    roughness: 0.78,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uCamDist = uniforms.uCamDist;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vHarmonicUv;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvHarmonicUv = uv;`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uCamDist;\nvarying vec2 vHarmonicUv;`)
      .replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        float pulseWave = 0.90 + 0.14 * sin(vHarmonicUv.x * 18.0 - uTime * 1.25);
        totalEmissiveRadiance *= pulseWave;

        // 极远景 Macro LOD (900..2200)：平滑融合为湛蓝内海 × 翡翠大陆 × 暖金脉络 × 冰蓝双缘丝绒玉带
        float macroLod = smoothstep(900.0, 2200.0, uCamDist);
        float centerDist = abs(vHarmonicUv.y - 0.5);
        float oceanBand = exp(-pow(centerDist / 0.18, 2.0));
        float landBand = exp(-pow((centerDist - 0.24) / 0.12, 2.0));
        float rimSilk = smoothstep(0.43, 0.48, centerDist);

        vec3 macroDiffuse = mix(vec3(0.08, 0.22, 0.36), vec3(0.14, 0.34, 0.22), landBand);
        macroDiffuse = mix(macroDiffuse, vec3(0.12, 0.16, 0.22), rimSilk);
        vec3 macroEmissive = vec3(0.06, 0.20, 0.38) * oceanBand * 0.45
          + vec3(0.58, 0.44, 0.20) * exp(-pow(centerDist / 0.05, 2.0)) * 0.55
          + vec3(0.28, 0.78, 0.98) * rimSilk * 0.90;

        diffuseColor.rgb = mix(diffuseColor.rgb, macroDiffuse, macroLod * 0.72);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, macroEmissive, macroLod * 0.78);
        `,
      );
  };
  material.customProgramCacheKey = () => 'oneill-1500km-living-world-v1';

  return {
    material,
    uniforms,
    textures: { map: mapTex, emissiveMap: emiTex, roughnessMap: rghTex },
    update(elapsed = 0, camDistToRing = 120) {
      uniforms.uTime.value = Number.isFinite(elapsed) ? elapsed : 0;
      uniforms.uCamDist.value = Number.isFinite(camDistToRing) ? camDistToRing : 120;
    },
    dispose() {
      mapTex.dispose();
      emiTex.dispose();
      rghTex.dispose();
      material.dispose();
    },
  };
}
