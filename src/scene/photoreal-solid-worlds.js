/**
 * ATLAS DRIFT · V25 通用多态太空摄影级固态天体渲染引擎（Photoreal Solid Worlds Engine）
 *
 * 将月球 V8–V25 验证沉淀的 12 条太空摄影级物理法则全面抽象为多态固态星球引擎，
 * 严守「复用法则、绝不复用皮肤」：
 * - 真实 Pike/Croft 非对称内陡阶梯壁 × x⁻³ 弹道缓外坡 × C¹ 自适应脊顶防走样；
 * - 无截断安全包围盒 + 基于最新 height[idx] 的 C¹ 连续淹没（彻底零 1px 缝纫机锯齿弧）；
 * - 16 步物理太阳仰角球面高度场自投影（mu < 0.48 晨昏刀锋真影 × 昼面零黑线描边，支持双星双色投影）；
 * - Hapke / Lommel-Seeliger 太空平盘光学（彻底去除石膏球暗边与塑料高光，严控防 Bloom 起雾）；
 * - 四频 GPU 无限分辨率非对称微坑（22 / 50 / 115 / 230）+ 高地滑坡微亮细环；
 * - GPU 闭合单位圆 dir2 多态极坐标喷射物流 + 0% 硬归零原色土地天窗 + 阶段 3B 暗晕穿孔嵌入坑；
 * - 5 套截然不同的物理地质演化原型：
 *   1. scorched-obsidian  ：炙烤黑曜/造山/熔岩星（dyson-relay-inner, cygnus-b, crab-anvil, vela-b, bh-lava, proxima-d）
 *   2. cryo-tholin        ：冰岩/托林/欧罗巴冰壳卫星（ghalo-ii, care-i, cfrost-i, mann-i, vegac-i..ii, sir4-i 等）
 *   3. io-sulfur-volcanic ：正统木卫一型硫磺火山卫（vegab-i）
 *   4. exo-regolith       ：系外无大气岩月与水星级富铁断崖岩星（ghalo-i, acen-i/iii, sir3-i..iii, carc/d 等）
 *   5. arid-canyon        ：火星级干旱风蚀峡谷荒漠星（carina-c, gargantua-edmunds）
 */

import { PHOTOREAL_KERNELS } from './photoreal-solid-surface.js';
import { resolveSolidPlanetPhysics } from './planetary-physics-model.js';
import { createFeatheredAtmosphereMesh } from './planetary-physics-engine.js';

const {
  createPrng,
  clamp,
  smoothstep,
  hash3,
  valueNoise3,
  buildCoarseNoiseGrid,
  sampleCoarse,
  lonLatToVec,
  buildTangentBasis,
  stampMicroCraterFast,
  stampComplexCrater,
  stampOrganicStarCrater,
  stampWindowedEjectaHalo,
  stampPostPunchCrater,
} = PHOTOREAL_KERNELS;

const WORLD_BAKED_CACHE = new Map();

function normalizeVec3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

function toHexColor(THREE, input, fallback) {
  return new THREE.Color(input || fallback);
}

/**
 * 通用解析连续构造裂谷 / 大峡谷 / 峭壁山脉链（C¹ 无锯齿、自然蜿蜒、带阶梯断崖与可选最深裂隙微熔岩脉）
 */
function stampTectonicFeature(buf, trig, gSharp, W, H, opts) {
  const {
    startLon, startLat, endLon, endLat,
    halfWidthDeg = 1.6,
    depth = 0.095,
    shoulderH = 0.036,
    wobbleAmp = 0.032,
    wobbleFreq = 11.0,
    isMountainChain = false,
    lavaStrength = 0.0,
    brightWall = 0.22,
    seedPhase = 1.3,
  } = opts;

  const { height, cavity, freshBuf, pinpoint, feo } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const [ax, ay, az] = lonLatToVec(startLon, startLat);
  const [bx, by, bz] = lonLatToVec(endLon, endLat);
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const ab2 = Math.max(1e-6, abx * abx + aby * aby + abz * abz);
  const hwRad = (halfWidthDeg * Math.PI) / 180;
  const padRad = hwRad * 4.6 + wobbleAmp * 1.4;

  const minLat = Math.max(-Math.PI * 0.5, (Math.min(startLat, endLat) * Math.PI) / 180 - padRad);
  const maxLat = Math.min(Math.PI * 0.5, (Math.max(startLat, endLat) * Math.PI) / 180 + padRad);
  const r0 = Math.max(0, Math.floor((minLat / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((maxLat / Math.PI + 0.5) * H));
  // 跨过 ±180° 时保守扫全经度，否则扫局部经度窗
  const spanLonDeg = Math.abs(endLon - startLon);
  const fullLon = spanLonDeg > 130 || Math.max(Math.abs(minLat), Math.abs(maxLat)) > 1.32;
  const minLonRad = (Math.min(startLon, endLon) * Math.PI) / 180 - padRad * 1.6;
  const maxLonRad = (Math.max(startLon, endLon) * Math.PI) / 180 + padRad * 1.6;
  const c0 = fullLon ? 0 : Math.floor((minLonRad / (2 * Math.PI) + 0.5) * W);
  const c1 = fullLon ? (W - 1) : Math.ceil((maxLonRad / (2 * Math.PI) + 0.5) * W);

  // 构造垂直法向量，使裂谷沿切向优雅蛇形弯折而非笔直尺线
  const mid = normalizeVec3(ax + bx, ay + by, az + bz);
  const perp = normalizeVec3(
    aby * mid[2] - abz * mid[1],
    abz * mid[0] - abx * mid[2],
    abx * mid[1] - aby * mid[0],
  );

  for (let row = r0; row <= r1; row++) {
    const py = sinLatArr[row];
    const cl = cosLatArr[row];
    const rowOff = row * W;
    for (let cRaw = c0; cRaw <= c1; cRaw++) {
      const col = ((cRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const tRaw = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / ab2;
      if (tRaw < -0.06 || tRaw > 1.06) continue;
      const t = clamp(tRaw, 0, 1);
      const env = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.84, 1.0, t));
      if (env <= 0.002) continue;

      const nBend = (sampleCoarse(gSharp, (col + Math.floor(seedPhase * 71)) % W, row, W, H) - 0.5);
      const kink = wobbleAmp * (Math.sin(t * wobbleFreq + seedPhase) * 0.55 + nBend * 1.15) * env;
      let qx = ax + abx * t + perp[0] * kink;
      let qy = ay + aby * t + perp[1] * kink;
      let qz = az + abz * t + perp[2] * kink;
      // 必须投影归一化回单位球面！否则长弧中点弦缩入球心内部，dist > effHw 会切掉中段裂谷与山链！
      const ql = Math.hypot(qx, qy, qz) || 1;
      qx /= ql; qy /= ql; qz /= ql;
      const dist = Math.hypot(px - qx, py - qy, pz - qz);

      const nFine = sampleCoarse(gSharp, (col * 2 + 37) % W, (row * 2 + 19) % H, W, H);
      const effHw = hwRad * (0.58 + 0.84 * nFine) * (0.42 + 0.58 * env);
      const u = dist / Math.max(1e-5, effHw);
      if (u >= 3.4) continue;

      const idx = rowOff + col;
      if (isMountainChain) {
        // 连续侵蚀造山褶皱山脉链（主脊陡峰 + 次级侧脊山谷交错）
        const ridgeCore = Math.exp(-Math.pow(u / 0.92, 2));
        const subRidge = Math.exp(-Math.pow((u - 1.38) / 0.58, 2)) * 0.42;
        const peakVar = 0.42 + 0.58 * (0.55 * nFine + 0.45 * valueNoise3(px * 38 + seedPhase, py * 38, pz * 38));
        const lift = depth * (ridgeCore + subRidge) * peakVar * env;
        height[idx] += lift;
        if (brightWall > 0 && ridgeCore > 0.25) {
          freshBuf[idx] = Math.min(0.85, freshBuf[idx] + ridgeCore * peakVar * brightWall * env);
        }
        // 山脊露出古岩，微压玄武覆盖
        if (feo[idx] > 0.25 && ridgeCore > 0.35) {
          feo[idx] = Math.max(0.18, feo[idx] - ridgeCore * 0.32 * env);
        }
      } else {
        // 解析阶梯构造裂谷 / 大峡谷（谷底平坦或V切 + 阶梯断崖 + 隆起肩部）
        const floor = 1.0 - smoothstep(0.32, 1.08, u);
        const terrace = Math.exp(-Math.pow((u - 0.82) / 0.22, 2)) * 0.22;
        const shoulder = Math.exp(-Math.pow((u - 1.48) / 0.56, 2)) * (1.0 - smoothstep(2.6, 3.4, u));
        height[idx] += (-depth * floor + depth * terrace * 0.35 + shoulderH * shoulder) * env * (0.72 + 0.28 * nFine);
        if (floor > 0.05) {
          cavity[idx] = Math.min(0.95, cavity[idx] + floor * 0.48 * env);
        }
        const wallMask = Math.exp(-Math.pow((u - 0.96) / 0.28, 2)) * env;
        if (brightWall > 0 && wallMask > 0.05) {
          freshBuf[idx] = Math.min(0.88, freshBuf[idx] + wallMask * brightWall * (0.65 + 0.35 * nFine));
        }
        // 仅在裂谷最深暗裂隙呈现精致断续岩浆微丝（u < 0.72 抗双线性稀释，绝不成廉价满球霓虹！）
        if (lavaStrength > 0 && u < 0.72) {
          const bead = smoothstep(0.32, 0.84, valueNoise3(px * 40 + seedPhase, py * 40 - seedPhase, pz * 40));
          const fineCrack = 0.45 + 0.55 * nFine;
          const core = (1.0 - smoothstep(0.10, 0.70, u)) * bead * fineCrack * env * lavaStrength;
          if (core > 0.01) {
            pinpoint[idx] = Math.min(1.0, Math.max(pinpoint[idx], core));
          }
        }
      }
    }
  }
}

/**
 * 宽缓盾火山 + 嵌套破火山口 + 局部熔岩湖/硫磺沉降羽晕（带硬归零原色天窗，零正圆红甜甜圈！）
 */
function stampShieldVolcano(buf, trig, gSharp, W, H, rng, opts) {
  const {
    lon, lat,
    shieldRadDeg = 6.5,
    calderaRadDeg = 1.35,
    heightAmp = 0.14,
    calderaDepth = 0.09,
    lavaLake = 0.65,
    plumeReachMul = 2.6,
    plumeTint = 0.82,
    isSulfurPlume = false,
    seedTag = 11,
  } = opts;

  const { height, feo, ti, freshBuf, cavity, tintBuf, pinpoint, rayBuf } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const [cx, cy, cz] = lonLatToVec(lon, lat);
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);

  const shieldRad = (shieldRadDeg * Math.PI) / 180;
  const caldRad = (calderaRadDeg * Math.PI) / 180;
  const maxAng = Math.min(Math.PI * 0.34, shieldRad * Math.max(1.4, Math.min(plumeReachMul, 2.5)));
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(maxAng);
  const windAz = rng() * Math.PI * 2;
  const flowAz = rng() * Math.PI * 2;
  const sc = (seedTag * 89) % W;
  const sr = (seedTag * 53) % H;

  for (let row = r0; row <= r1; row++) {
    const sl = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, maxAng / cl + 0.015);
    const c0 = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
    const c1 = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
    const rowOff = row * W;
    for (let cRaw = c0; cRaw <= c1; cRaw++) {
      const col = ((cRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const dot = px * cx + sl * cy + pz * cz;
      if (dot < cosMax) continue;
      const ang = Math.sqrt(Math.max(0, 2 - 2 * dot));

      const dx = px - cx * dot;
      const dy = sl - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const idx = rowOff + col;
      const nA = sampleCoarse(gSharp, (col + sc) % W, (row + sr) % H, W, H);
      const nB = sampleCoarse(gSharp, (col * 2 + sc) % W, (row * 2 + sr) % H, W, H);

      // 1. 宽缓自然盾火山坡面（彻底移除 cos(5*az) 五爪黑蜘蛛触角！改用极其克制的单向自然薄熔岩舌！）
      const sU = ang / shieldRad;
      if (sU < 1.35) {
        const slope = Math.pow(1.0 - smoothstep(0.0, 1.32, sU), 1.65) * (0.82 + 0.18 * nA);
        height[idx] += heightAmp * slope;
        // 仅沿单一顺坡方向形成柔和不对称熔岩暗舌（绝无对称五爪蜘蛛腿！）
        const dirFlow = smoothstep(0.55, 0.96, Math.cos(az - flowAz + (nA - 0.5) * 1.4));
        if (slope > 0.14 && dirFlow > 0.20 && !isSulfurPlume) {
          feo[idx] = Math.min(0.76, feo[idx] + slope * dirFlow * 0.22 * (0.5 + 0.5 * nB));
        }
      }

      // 2. 紧凑破火山口与暗黑熔岩湖（克制暗度，绝不成黑点硬印章！）
      const cMod = 1.0 + 0.10 * Math.cos(3 * az + seedTag) + 0.06 * Math.sin(2 * az - seedTag);
      const cU = ang / (caldRad * cMod);
      if (cU < 1.45) {
        const bowl = 1.0 - smoothstep(0.46, 1.02, cU);
        const rim = Math.exp(-Math.pow((cU - 1.0) / 0.18, 2));
        height[idx] += (-calderaDepth * bowl + calderaDepth * 0.32 * rim);
        if (bowl > 0.10) {
          cavity[idx] = Math.min(0.86, cavity[idx] + bowl * 0.36);
          if (isSulfurPlume) {
            feo[idx] = Math.min(0.92, feo[idx] + bowl * 0.62);
          } else {
            feo[idx] = Math.min(0.74, feo[idx] + bowl * 0.22);
          }
          ti[idx] = ti[idx] * (1 - bowl * 0.5) + 0.24 * (bowl * 0.5);
        }
        if (lavaLake > 0 && cU < 0.84) {
          const crustCrack = smoothstep(0.38, 0.86, nB * 0.62 + valueNoise3(px * 48 + seedTag, sl * 48, pz * 48) * 0.38);
          const lakeCore = (1.0 - smoothstep(0.22, 0.82, cU)) * (0.28 + 0.72 * crustCrack) * lavaLake;
          pinpoint[idx] = Math.min(1.0, Math.max(pinpoint[idx], lakeCore));
        }
      }

      // 3. 偏心风吹火山灰 / 多色硫磺沉降羽晕（带 0% 硬归零原色天窗！）
      if (plumeReachMul > 1.0) {
        const effReach = Math.min(plumeReachMul, 2.45);
        const windBias = 0.55 + 0.45 * Math.cos(az - windAz);
        const pU = ang / (shieldRad * effReach * (0.55 + 0.65 * windBias));
        if (pU > 0.12 && pU < 1.0) {
          const winThresh = 0.24 + 0.42 * pU;
          const nativeWin = smoothstep(winThresh, winThresh + 0.24, nA * 0.58 + nB * 0.42);
          if (nativeWin > 0.005) {
            const pVal = Math.pow(1.0 - pU, 1.45) * nativeWin * (isSulfurPlume ? 0.66 : 0.24);
            rayBuf[idx] = Math.max(rayBuf[idx], pVal);
            tintBuf[idx] = tintBuf[idx] * (1 - pVal * 0.82) + plumeTint * (pVal * 0.82);
            if (isSulfurPlume) {
              const ringBand = Math.exp(-Math.pow((pU - 0.52) / 0.24, 2));
              freshBuf[idx] = Math.min(0.86, freshBuf[idx] + ringBand * nativeWin * 0.26);
            }
          }
        }
      }
    }
  }
}

/**
 * 冰卫多世代自然起止的扇贝摆线双脊弧（专为欧罗巴/冰壳构造卫烘焙进真实高度场 + 矿脉通道，绝无机械格子网格！）
 */
function stampCycloidIceArc(buf, trig, gSharp, W, H, opts) {
  const {
    axisLon, axisLat, bandLatDeg = 0, arcSpanRad = 1.6, arcCenterAz = 0,
    widthDeg = 0.55, ridgeH = 0.028, stainTint = 0.14, seedPhase = 0.5,
  } = opts;
  const { height, feo, tintBuf, rayBuf, freshBuf } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const [ax, ay, az] = lonLatToVec(axisLon, axisLat);
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(ax, ay, az);
  const targetLat = (bandLatDeg * Math.PI) / 180;
  const wRad = (widthDeg * Math.PI) / 180;

  for (let row = 0; row < H; row++) {
    const py = sinLatArr[row];
    const cl = cosLatArr[row];
    const rowOff = row * W;
    for (let col = 0; col < W; col++) {
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const lat = Math.asin(clamp(px * ax + py * ay + pz * az, -1, 1));
      if (Math.abs(lat - targetLat) > wRad * 7.5 + 0.12) continue;

      const dx = px - ax * (px * ax + py * ay + pz * az);
      const dy = py - ay * (px * ax + py * ay + pz * az);
      const dz = pz - az * (px * ax + py * ay + pz * az);
      const azLocal = Math.atan2(dx * nx + dy * ny + dz * nz, dx * ex + dy * ey + dz * ez);
      const dAz = Math.abs(Math.atan2(Math.sin(azLocal - arcCenterAz), Math.cos(azLocal - arcCenterAz)));
      if (dAz > arcSpanRad * 0.58) continue;

      const arcEnv = 1.0 - smoothstep(arcSpanRad * 0.34, arcSpanRad * 0.56, dAz);
      // 扇贝摆线尖折波形（真实潮汐应力循环轨迹！）
      const cyc = Math.abs(Math.sin(azLocal * 4.5 + seedPhase)) * 0.055;
      const nW = sampleCoarse(gSharp, (col + Math.floor(seedPhase * 97)) % W, row, W, H) - 0.5;
      const d = Math.abs(lat - (targetLat + cyc + nW * 0.045));
      if (d > wRad * 5.2) continue;

      const idx = rowOff + col;
      const u = d / wRad;
      // 中央细裂槽 + 两侧双脊隆起 + 暖赭色盐矿浸染晕（欧罗巴冰卫标志性赤赭交错摆线脉！）
      const groove = Math.exp(-Math.pow(u / 0.48, 2));
      const dblRidge = Math.exp(-Math.pow((u - 1.20) / 0.55, 2));
      const stain = Math.exp(-Math.pow(u / 3.8, 2));
      height[idx] += (-ridgeH * 0.65 * groove + ridgeH * 1.15 * dblRidge) * arcEnv;
      rayBuf[idx] = Math.max(rayBuf[idx], stain * 0.58 * arcEnv);
      feo[idx] = Math.min(0.84, feo[idx] + stain * 0.52 * arcEnv);
      tintBuf[idx] = tintBuf[idx] * (1 - stain * 0.72 * arcEnv) + stainTint * (stain * 0.72 * arcEnv);
      freshBuf[idx] = Math.min(0.85, freshBuf[idx] + dblRidge * 0.26 * arcEnv);
    }
  }
}

/**
 * 通用 V25 多态固态天体演化烘焙器（1024×512 ~0.4s / 1536×768 ~1.0s，缓存复用）
 */
function bakePhotorealSolidWorldMaps(THREE, spec) {
  const W = spec.width || 1024;
  const H = spec.height || 512;
  const seed = (spec.seed ?? 0x574f524c) >>> 0;
  const archetype = spec.archetype || 'exo-regolith';
  const subType = spec.subType || 'default';
  const cacheKey = `v25-world:${archetype}:${subType}:${spec.presetId || ''}:${seed}:${W}x${H}`;
  if (WORLD_BAKED_CACHE.has(cacheKey)) {
    return WORLD_BAKED_CACHE.get(cacheKey);
  }

  const N = W * H;
  const height = new Float32Array(N);
  const feo = new Float32Array(N);
  const ti = new Float32Array(N);
  const freshBuf = new Float32Array(N);
  const cavity = new Float32Array(N);
  const tintBuf = new Float32Array(N);
  const pinpoint = new Float32Array(N);
  const rayBuf = new Float32Array(N);

  const sinLatArr = new Float32Array(H);
  const cosLatArr = new Float32Array(H);
  for (let r = 0; r < H; r++) {
    const lat = ((r + 0.5) / H - 0.5) * Math.PI;
    sinLatArr[r] = Math.sin(lat);
    cosLatArr[r] = Math.cos(lat);
  }
  const sinLonArr = new Float32Array(W);
  const cosLonArr = new Float32Array(W);
  for (let c = 0; c < W; c++) {
    const lon = ((c + 0.5) / W - 0.5) * 2 * Math.PI;
    sinLonArr[c] = Math.sin(lon);
    cosLonArr[c] = Math.cos(lon);
  }
  const trig = { sinLatArr, cosLatArr, sinLonArr, cosLonArr };
  const buf = { height, feo, ti, freshBuf, cavity, tintBuf, pinpoint, rayBuf };
  const rng = createPrng(seed);

  const ox = (rng() - 0.5) * 18;
  const oy = (rng() - 0.5) * 18;
  const oz = (rng() - 0.5) * 18;
  const gLow = buildCoarseNoiseGrid(2.5, ox + 3.2, oy - 1.4, oz + 5.1, false, 192, 96);
  const gMid = buildCoarseNoiseGrid(11.5, ox + 1.1, oy + 6.3, oz - 2.8, false, 192, 96);
  const gFeo = buildCoarseNoiseGrid(4.0, ox + 8.1, oy - 3.6, oz + 2.2, true, 192, 96);
  const gMin = buildCoarseNoiseGrid(5.0, ox - 4.7, oy + 9.3, oz - 1.8, true, 192, 96);
  const gCoast = buildCoarseNoiseGrid(7.2, ox + 2.4, oy - 5.1, oz + 3.8, true, 256, 128);
  const gShoal = buildCoarseNoiseGrid(14.5, ox - 3.3, oy + 4.9, oz - 6.2, true, 256, 128);
  const gSharp = buildCoarseNoiseGrid(34.0, ox + 4.1, oy - 2.9, oz + 6.5, false, 384, 192);

  const phys = spec.physics || {};
  const craterScale = spec.craterDensity ?? (
    archetype === 'io-sulfur-volcanic' ? 0.08
      : archetype === 'scorched-obsidian' ? 0.42
        : archetype === 'arid-canyon' ? 0.55
          : archetype === 'cryo-tholin' ? (subType === 'europa-chaos' ? 0.16 : 0.62)
            : 1.0
  );

  // ------------------------------------------------------------------
  // 阶段 0：行星地壳基底 + 初始多矿物分异
  // ------------------------------------------------------------------
  for (let r = 0; r < H; r++) {
    const py = sinLatArr[r];
    const cl = cosLatArr[r];
    const rowOff = r * W;
    for (let c = 0; c < W; c++) {
      const px = cl * sinLonArr[c];
      const pz = cl * cosLonArr[c];
      const idx = rowOff + c;
      const nLow = sampleCoarse(gLow, c, r, W, H);
      const nMid = sampleCoarse(gMid, c, r, W, H);
      const nFeo = sampleCoarse(gFeo, c, r, W, H);
      const nMin = sampleCoarse(gMin, c, r, W, H);
      const nFine = sampleCoarse(gShoal, c, r, W, H);
      const microHash = hash3(c >> 1, r >> 1, seed & 255);

      if (archetype === 'cryo-tholin') {
        height[idx] = 0.14 + 0.11 * (nLow - 0.5) + 0.045 * (nMid - 0.5) + 0.022 * (nFine - 0.5) + (microHash - 0.5) * 0.008;
        if (subType === 'europa-chaos') {
          // 欧罗巴型冰壳：整体平滑洁净冰原为主，低暗区基底
          feo[idx] = clamp(0.06 + smoothstep(0.55, 0.92, nFeo) * 0.24, 0.03, 0.36);
        } else {
          // 冥卫一/Horizon II 冰岩型：非对称托林暗陆与冷冰高地通过碎裂海岸噪声有机交错（彻底杜绝两头喷漆条带！）
          const tiltAxis = px * 0.52 + py * 0.72 - pz * 0.30;
          const tholinBias = smoothstep(-0.08, 0.58, tiltAxis + (nLow - 0.5) * 0.75 + (nFeo - 0.5) * 0.58 + (nFine - 0.5) * 0.28);
          feo[idx] = clamp(0.08 + tholinBias * 0.74, 0.04, 0.88);
          // 暗托林高原内部隆起真实暗冰断块起伏（打破暗=平！）
          height[idx] += tholinBias * (0.045 + 0.065 * smoothstep(0.32, 0.84, nMid));
        }
        ti[idx] = clamp(0.24 + 0.56 * nMin, 0.05, 0.95);
        tintBuf[idx] = clamp(0.46 + (nMin - 0.5) * 0.42 + (nFine - 0.5) * 0.24, 0.05, 0.95);
      } else if (archetype === 'scorched-obsidian') {
        height[idx] = 0.15 + 0.13 * (nLow - 0.5) + 0.055 * (nMid - 0.5) + 0.024 * (nFine - 0.5) + (microHash - 0.5) * 0.009;
        // 板块分异：古老赤铁/古铜地壳基底 + 局部玄武暗省
        feo[idx] = clamp(0.10 + smoothstep(0.38, 0.86, nFeo) * 0.36, 0.05, 0.52);
        ti[idx] = clamp(0.20 + 0.62 * nMin, 0.05, 0.95);
        tintBuf[idx] = clamp(0.42 + (nMin - 0.5) * 0.44 + (nFine - 0.5) * 0.22, 0.06, 0.94);
      } else if (archetype === 'io-sulfur-volcanic') {
        // 木卫一型：整体宽阔硫磺/SO₂霜平整高原 + 零星隆起断块台地
        height[idx] = 0.12 + 0.075 * (nLow - 0.5) + 0.032 * (nMid - 0.5) + 0.016 * (nFine - 0.5);
        feo[idx] = clamp(0.06 + smoothstep(0.50, 0.88, nFeo) * 0.32, 0.04, 0.42);
        ti[idx] = clamp(0.18 + 0.68 * nMin, 0.04, 0.95);
        tintBuf[idx] = clamp(0.48 + (nMin - 0.5) * 0.48 + (nFine - 0.5) * 0.26, 0.05, 0.95);
      } else if (archetype === 'arid-canyon') {
        // 火星级荒漠星：南高北低二分地形 + 隆起冷青暗玄武高原
        const hemi = -0.07 * py;
        height[idx] = 0.16 + hemi + 0.11 * (nLow - 0.5) + 0.046 * (nMid - 0.5) + 0.020 * (nFine - 0.5);
        const darkShield = smoothstep(0.44, 0.82, nFeo + (nLow - 0.5) * 0.35);
        feo[idx] = clamp(0.08 + darkShield * 0.64, 0.04, 0.82);
        height[idx] += darkShield * 0.038 * (0.4 + 0.6 * nMid); // 打破“深色=低平”：暗玄武可隆起为大瑟提斯级暗高原！
        ti[idx] = clamp(0.26 + 0.54 * nMin, 0.06, 0.94);
        tintBuf[idx] = clamp(0.44 + (nMin - 0.5) * 0.38, 0.08, 0.92);
        // 螺旋冰极帽（写入 pinpoint 供片元渲染高纬亮霜帽）
        const absLat = Math.abs(py);
        const capEdge = 0.87 + 0.055 * (nFine - 0.5) + 0.032 * Math.sin(Math.atan2(px, pz) * 3.0 + absLat * 18.0);
        if (absLat > capEdge) {
          pinpoint[idx] = smoothstep(capEdge, capEdge + 0.055, absLat) * (0.72 + 0.28 * nFine);
        }
      } else {
        // exo-regolith：干爽斜长岩/硅酸盐古高地
        height[idx] = 0.16 + 0.10 * (nLow - 0.5) + 0.050 * (nMid - 0.5) + 0.024 * (nFine - 0.5) + (microHash - 0.5) * 0.009;
        feo[idx] = clamp(0.05 + smoothstep(0.32, 0.88, nFeo) * 0.28, 0.02, 0.40);
        ti[idx] = clamp(0.22 + 0.56 * nMin, 0.05, 0.94);
        tintBuf[idx] = clamp(0.45 + (nMin - 0.5) * 0.40 + (nFine - 0.5) * 0.24, 0.08, 0.92);
      }
      cavity[idx] = smoothstep(0.46, 0.88, 1 - nMid) * 0.12;
    }
  }

  // ------------------------------------------------------------------
  // 阶段 1：真实 Pike/Croft 非对称多级退化高地撞击坑群（空间非均匀集群，绝不均匀撒胡椒面！）
  // ------------------------------------------------------------------
  const clusterSeeds = [];
  for (let k = 0; k < 5; k++) {
    const u1 = rng(), u2 = rng();
    const cz = 2 * u1 - 1;
    const rr = Math.sqrt(Math.max(0, 1 - cz * cz));
    const phi = u2 * Math.PI * 2;
    clusterSeeds.push([rr * Math.cos(phi), cz, rr * Math.sin(phi)]);
  }
  const sampleClusteredDir = () => {
    const u1 = rng(), u2 = rng();
    const cy = 2 * u1 - 1;
    const rr = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = u2 * Math.PI * 2;
    let cx = rr * Math.cos(phi), cz = rr * Math.sin(phi);
    // 55% 概率拉向局部撞击集群中心，形成真实的密集撞击高地与开阔稀疏对比区
    if (rng() < 0.55) {
      const cs = clusterSeeds[Math.floor(rng() * clusterSeeds.length)];
      const pull = 0.28 + 0.45 * rng();
      [cx, , cz] = normalizeVec3(cx + cs[0] * pull, cy + cs[1] * pull, cz + cs[2] * pull);
      const v = normalizeVec3(cx, cy + cs[1] * pull, cz);
      return v;
    }
    return [cx, cy, cz];
  };

  const countScale = (W / 2048) * 0.65 + 0.35; // 1024×512 保持足够密度且秒级烘焙
  const nGiant = Math.round(58 * craterScale * countScale);
  const nMid = Math.round(520 * craterScale * countScale);
  const nSmall = Math.round(2100 * craterScale * countScale);
  const nMicro = Math.round(4200 * craterScale * countScale);

  // 1A: 古老浅平底巨环山
  for (let i = 0; i < nGiant; i++) {
    const [cx, cy, cz] = sampleClusteredDir();
    const radDeg = 3.2 + 5.6 * Math.pow(rng(), 2.1);
    const softness = 0.42 + 0.46 * rng();
    const dp = (0.056 + 0.056 * Math.sqrt(radDeg / 5.0)) * (1 - 0.45 * softness);
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad: (radDeg * Math.PI) / 180,
      depth: dp, rimH: dp * 0.68, peakH: rng() < 0.35 ? dp * 0.26 : 0,
      overwrite: 0.76, fresh: 0.03 + 0.10 * rng(), softness,
      darkFloor: false, walledPlain: rng() < 0.76, excavTint: 0.24 + 0.42 * rng(),
      polyA3: (rng() - 0.5) * 0.11, polyP3: rng() * 6.28,
      polyA5: (rng() - 0.5) * 0.075, polyP5: rng() * 6.28,
      polyA6: (rng() - 0.5) * 0.055, polyP6: rng() * 6.28,
      isComplex: true,
    });
  }
  // 1B: 丰富多态中型坑
  for (let i = 0; i < nMid; i++) {
    const [cx, cy, cz] = sampleClusteredDir();
    const radDeg = 0.90 + 2.45 * Math.pow(rng(), 1.9);
    const isComplex = radDeg >= 1.32;
    const isYoung = rng() < 0.05;
    const softness = isYoung ? (0.06 + 0.14 * rng()) : (0.20 + 0.62 * rng());
    const dp = (0.038 + 0.068 * Math.sqrt(radDeg / 3.4)) * (1 - 0.46 * softness) * (0.76 + 0.48 * rng());
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad: (radDeg * Math.PI) / 180,
      depth: dp, rimH: dp * (0.62 + 0.22 * rng()),
      peakH: (isComplex && radDeg > 1.75 && softness < 0.52 && rng() < 0.50) ? dp * 0.36 : 0,
      overwrite: 0.74, fresh: isYoung ? (0.66 + 0.24 * rng()) : (0.04 + 0.14 * rng()),
      softness, darkFloor: false, walledPlain: radDeg > 1.5 && rng() < 0.38,
      excavTint: isYoung ? (0.74 + 0.22 * rng()) : (0.20 + 0.46 * rng()),
      polyA3: (rng() - 0.5) * 0.095, polyP3: rng() * 6.28,
      polyA5: (rng() - 0.5) * 0.065, polyP5: rng() * 6.28,
      polyA6: (rng() - 0.5) * 0.048, polyP6: rng() * 6.28,
      isComplex,
    });
  }
  // 1C + 1D: 非对称浅碗小坑与微坑群
  for (let i = 0; i < nSmall; i++) {
    const [cx, cy, cz] = sampleClusteredDir();
    const radDeg = 0.36 + 0.72 * Math.pow(rng(), 1.65);
    const softness = 0.14 + 0.60 * rng();
    const dp = (0.026 + 0.054 * (radDeg / 1.1)) * (1 - 0.42 * softness) * (0.75 + 0.50 * rng());
    stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, (radDeg * Math.PI) / 180, dp, dp * 0.64, 0.66, rng() < 0.04 ? 0.76 : 0.10, softness, 0.24 + 0.48 * rng(), rng() < 0.22 ? 0.52 : 0.0);
  }
  for (let i = 0; i < nMicro; i++) {
    const [cx, cy, cz] = sampleClusteredDir();
    const radDeg = 0.16 + 0.26 * Math.pow(rng(), 1.5);
    const softness = 0.10 + 0.55 * rng();
    const dp = (0.022 + 0.036 * (radDeg / 0.42)) * (1 - 0.38 * softness);
    stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, (radDeg * Math.PI) / 180, dp, dp * 0.62, 0.54, rng() < 0.03 ? 0.78 : 0.08, softness, 0.28 + 0.48 * rng(), 0.0);
  }

  // ------------------------------------------------------------------
  // 阶段 2：行星大尺度盆地 / 暗玄武海 / 重塑冰原 / 托林高原（严格 V25 无截断安全包围盒 + 最新 height C¹ 连续淹没！）
  // ------------------------------------------------------------------
  const basins = Array.isArray(spec.basins) && spec.basins.length > 0 ? spec.basins : (() => {
    const list = [];
    const nBasin = archetype === 'io-sulfur-volcanic' ? 3
      : archetype === 'cryo-tholin' ? (subType === 'europa-chaos' ? 2 : 4)
        : archetype === 'scorched-obsidian' ? 5
          : archetype === 'arid-canyon' ? 4
            : 5 + Math.floor(rng() * 3);
    for (let i = 0; i < nBasin; i++) {
      const front = i < Math.min(3, nBasin);
      const lon = front ? (-52 + rng() * 104) : (-180 + rng() * 360);
      const lat = front ? (-36 + rng() * 76) : (-62 + rng() * 124);
      const rad = 11 + rng() * (archetype === 'exo-regolith' ? 18 : 15);
      // 欧罗巴型冰壳不做孤立“蓝泳池圆盆”，而是做碎裂赤赭混沌浮冰区！
      const isEuropaChaosPatch = archetype === 'cryo-tholin' && subType === 'europa-chaos';
      const isIceBasin = archetype === 'cryo-tholin' && !isEuropaChaosPatch && i < 2;
      const isElevatedDark = (archetype === 'scorched-obsidian' || archetype === 'arid-canyon') && i === 1;
      list.push({
        lon, lat, rad: isEuropaChaosPatch ? (9 + rng() * 7) : rad,
        sx: 0.84 + rng() * 0.44,
        sy: 0.78 + rng() * 0.46,
        rot: (rng() - 0.5) * 1.4,
        ti: 0.14 + rng() * 0.76,
        tiVar: 0.24 + rng() * 0.18,
        feoTarget: isIceBasin ? 0.04 : (isEuropaChaosPatch ? 0.64 : (archetype === 'io-sulfur-volcanic' ? 0.62 : (0.72 + rng() * 0.20))),
        lava: isElevatedDark ? +0.11 : (isIceBasin ? -0.10 : (isEuropaChaosPatch ? +0.04 : -0.14)),
        rim: isEuropaChaosPatch ? 0.0 : ((i === 0 || rng() < 0.50) ? (0.12 + rng() * 0.20) : 0.04),
        rimArc: 0.55 + rng() * 0.42,
        lobes: 4 + Math.floor(rng() * 3),
        coastJagged: isEuropaChaosPatch ? 0.78 : (0.50 + rng() * 0.30),
        multiRing: i === 0 && archetype === 'exo-regolith',
        iceResurface: isIceBasin,
        elevatedPlateau: isElevatedDark || isEuropaChaosPatch,
      });
    }
    return list;
  })();

  for (let bi = 0; bi < basins.length; bi++) {
    const b = basins[bi];
    const [cx, cy, cz] = lonLatToVec(b.lon, b.lat);
    const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
    const radRad = (b.rad * Math.PI) / 180;
    const cosR = Math.cos(b.rot || 0);
    const sinR = Math.sin(b.rot || 0);
    const sx = b.sx || 1.0;
    const sy = b.sy || 1.0;
    const jagged = b.coastJagged ?? 0.52;
    const maxScale = Math.max(sx, sy);
    const maxLobe = 1.34 + 0.62 * jagged;
    const maxS = b.multiRing ? 1.84 : 1.46;
    const maxAng = Math.min(Math.PI * 0.94, radRad * maxScale * maxLobe * maxS);
    const latC = Math.asin(clamp(cy, -1, 1));
    const lonC = Math.atan2(cx, cz);
    const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
    const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
    const cosMax = Math.cos(maxAng);
    const phaseA = bi * 1.73 + (seed & 31) * 0.13;
    const phaseB = bi * 2.91 + 1.2;
    const cShift = (bi * 173 + (seed & 255)) % W;
    const rShift = (bi * 67 + ((seed >> 8) & 127)) % H;
    const feoTarget = b.feoTarget ?? 0.86;
    const tiVar = b.tiVar ?? 0.30;

    for (let row = rowMin; row <= rowMax; row++) {
      const py = sinLatArr[row];
      const cl = cosLatArr[row];
      const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, maxAng / cl + 0.02);
      const colStart = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
      const colEnd = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
      const rowOff = row * W;

      for (let colRaw = colStart; colRaw <= colEnd; colRaw++) {
        const col = ((colRaw % W) + W) % W;
        const px = cl * sinLonArr[col];
        const pz = cl * cosLonArr[col];
        const dot = px * cx + py * cy + pz * cz;
        if (dot < cosMax) continue;

        const chord2 = Math.max(0, 2 - 2 * dot);
        const ang = chord2 < 0.06 ? Math.sqrt(chord2) * (1 + chord2 / 24) : Math.acos(clamp(dot, -1, 1));
        const dx = px - cx * dot;
        const dy = py - cy * dot;
        const dz = pz - cz * dot;
        const txRaw = dx * ex + dy * ey + dz * ez;
        const tyRaw = dx * nx + dy * ny + dz * nz;
        const tx = (txRaw * cosR + tyRaw * sinR) / sx;
        const ty = (-txRaw * sinR + tyRaw * cosR) / sy;
        const az = Math.atan2(ty, tx);
        const effAng = Math.hypot(tx, ty);
        const scaledDist = ang > 1e-5 ? (ang * (effAng / Math.max(1e-5, Math.hypot(txRaw, tyRaw)))) : 0;

        const cSh = (col + cShift) % W;
        const coastFbm = sampleCoarse(gCoast, cSh, row, W, H) - 0.5;
        const shoalNoise = sampleCoarse(gShoal, col, row, W, H);
        const sharpCoast = sampleCoarse(gSharp, cSh, (row + rShift) % H, W, H) - 0.5;
        const lobeMod = 1.0 + 0.08 * Math.cos((b.lobes || 5) * az + phaseA) + 0.045 * Math.sin(((b.lobes || 5) + 2) * az + phaseB)
          + coastFbm * jagged + (shoalNoise - 0.5) * 0.18 + sharpCoast * (0.12 + 0.16 * jagged);
        const s = scaledDist / (radRad * Math.max(0.50, lobeMod));
        if (s > (b.multiRing ? 1.82 : 1.44)) continue;

        const idx = rowOff + col;
        const hPre = height[idx];

        // 盆缘环山脉
        if ((b.rim || 0) > 0 && s > 0.70 && s < 1.80) {
          const arcMask = 0.38 + 0.62 * smoothstep(0.15, 0.85, 0.5 + 0.5 * Math.cos(2 * az + phaseB));
          const ridgeProf = Math.exp(-Math.pow((s - 1.05) / 0.095, 2));
          height[idx] += b.rim * ridgeProf * arcMask * (b.rimArc ?? 0.8) * (0.46 + 0.54 * shoalNoise);
          if (b.multiRing) {
            const outerRing = Math.exp(-Math.pow((s - 1.44) / 0.085, 2));
            height[idx] += b.rim * 0.62 * outerRing * (0.46 + 0.54 * shoalNoise);
          }
        }

        if (s < 1.40) {
          const basinCore = 1.0 - smoothstep(0.74, 1.04, s + (shoalNoise - 0.5) * 0.26 + sharpCoast * 0.18);
          // 刺破暗海的古陆孤峰与狭长碎裂半岛（Kipuka 岛山，彻底打破孤立圆黑墨团感！）
          const islandCut = smoothstep(0.54, 0.80, shoalNoise + sharpCoast * 0.38) * smoothstep(0.16, 0.92, s) * (jagged > 0.46 ? 0.88 : 0.36);
          const excavatedH = hPre - (b.elevatedPlateau ? -0.10 : 0.24) * smoothstep(1.08, 0.70, s);
          const peakProtrude = b.elevatedPlateau ? 0 : smoothstep(0.08, 0.24, excavatedH - (b.lava ?? -0.15)) * smoothstep(0.36, 0.96, s);
          const flood = clamp(basinCore * (1.0 - peakProtrude * 0.88) * (1.0 - islandCut), 0, 1);

          // 严格 V25 无锯齿 C¹ 高程淹没（基于最新 height[idx]，且在 s < 1.26 内必然归零！）
          if (s < 1.26) {
            const wAngle = s * 6.5 + (shoalNoise - 0.5) * 4.8 + coastFbm * 3.5;
            const wrinkle = Math.exp(-Math.pow(Math.sin(wAngle) / 0.22, 2)) * smoothstep(0.28, 0.72, s) * (1 - smoothstep(0.80, 0.94, s)) * 0.008 * (0.35 + 0.65 * shoalNoise);
            // 暗色盾高原内部拥有真实多期溢流台地与皱脊高差（打破“暗=死平”！）
            const plateauRelief = b.elevatedPlateau ? (0.08 * (shoalNoise - 0.4) + 0.05 * sharpCoast) : 0;
            const targetH = (b.lava ?? -0.15) + clamp(excavatedH - (b.lava ?? -0.15), -0.10, 0.10) * 0.12 + wrinkle + plateauRelief;
            const smoothBase = 1.0 - smoothstep(0.68, 1.12, s + (shoalNoise - 0.5) * 0.12);
            const smoothProtrude = b.elevatedPlateau ? 0 : smoothstep(0.06, 0.28, excavatedH - (b.lava ?? -0.15)) * smoothstep(0.40, 0.98, s);
            const softHeightFlood = clamp(smoothBase * (1.0 - smoothProtrude * 0.58), 0, 1);
            if (softHeightFlood > 0.0005) {
              height[idx] = height[idx] * (1 - softHeightFlood) + targetH * softHeightFlood;
            }
          }

          if (b.iceResurface) {
            // 冰原重塑盆地（如 Horizon II / 冥王星冷冰盆）：覆盖托林，露出平滑洁净冰青盆地（标注到 rayBuf 低值区间）
            if (flood > 0.01) {
              feo[idx] = feo[idx] * (1 - flood * 0.92) + 0.03 * (flood * 0.92);
              ti[idx] = ti[idx] * (1 - flood * 0.7) + 0.82 * (flood * 0.7);
              tintBuf[idx] = tintBuf[idx] * (1 - flood * 0.85) + 0.88 * (flood * 0.85);
              cavity[idx] *= 1 - flood * 0.82;
            }
          } else {
            // 宽阔有机碎裂过渡丘陵浸染带（把暗海与高地自然揉成连绵大陆与浅湾，彻底消除奶牛黑墨斑边界！）
            const marginStain = (1 - smoothstep(0.70, 1.42, s)) * smoothstep(0.16, 0.78, shoalNoise + sharpCoast * 0.28) * (0.58 * feoTarget);
            if (marginStain > 0.01 && flood < 0.56) {
              feo[idx] = Math.max(feo[idx], marginStain);
            }
            if (flood > 0.01) {
              const flowDepthJitter = 0.88 + 0.24 * sampleCoarse(gMin, cSh, row, W, H);
              const tFeo = clamp(feoTarget * flowDepthJitter, 0.42, 0.98);
              feo[idx] = clamp(feo[idx] * (1 - flood) + tFeo * flood, 0, 1);
              freshBuf[idx] *= 1 - flood * 0.88;
              cavity[idx] *= 1 - flood * 0.76;
              const flowPatch = sampleCoarse(gCoast, col, (row + rShift) % H, W, H);
              const localTi = clamp((b.ti ?? 0.45) + (flowPatch - 0.5) * tiVar, 0.04, 0.96);
              const chemBlend = smoothstep(0.10, 0.48, flood);
              ti[idx] = ti[idx] * (1 - chemBlend) + localTi * chemBlend;
              tintBuf[idx] = tintBuf[idx] * (1 - chemBlend * 0.74) + (0.34 + 0.34 * localTi) * (chemBlend * 0.74);
            }
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 阶段 2B：原型专属地质构造（造山链 / 单主干阶梯裂谷 / 盾火山 / 摆线双脊 / 大峡谷）
  // ------------------------------------------------------------------
  if (Array.isArray(spec.tectonics)) {
    for (const tf of spec.tectonics) {
      stampTectonicFeature(buf, trig, gSharp, W, H, tf);
    }
  } else if (archetype === 'scorched-obsidian') {
    // 2 条弧形板块造山褶皱山脉链 + 1 条斜向蜿蜒古裂谷（带短支岔与极克制深隙热脉）
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: -48 + (rng() - 0.5) * 16, startLat: 36 + (rng() - 0.5) * 12,
      endLon: 18 + (rng() - 0.5) * 18, endLat: -8 + (rng() - 0.5) * 14,
      halfWidthDeg: 3.4, depth: 0.14, isMountainChain: true, brightWall: 0.18, seedPhase: 1.4 + rng() * 4,
    });
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: -10 + (rng() - 0.5) * 14, startLat: -38 + (rng() - 0.5) * 12,
      endLon: 52 + (rng() - 0.5) * 16, endLat: 14 + (rng() - 0.5) * 14,
      halfWidthDeg: 2.8, depth: 0.12, isMountainChain: true, brightWall: 0.14, seedPhase: 3.1 + rng() * 4,
    });
    const rStartLon = -26 + (rng() - 0.5) * 18;
    const rStartLat = -18 + (rng() - 0.5) * 14;
    const rEndLon = rStartLon + 46 + (rng() - 0.5) * 12;
    const rEndLat = rStartLat + 28 + (rng() - 0.5) * 12;
    const lavaLevel = clamp((phys.volcanism ?? 0.65) * 0.92, 0.25, 0.95);
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: rStartLon, startLat: rStartLat, endLon: rEndLon, endLat: rEndLat,
      halfWidthDeg: 1.15, depth: 0.115, shoulderH: 0.044, wobbleAmp: 0.042,
      isMountainChain: false, lavaStrength: lavaLevel, brightWall: 0.22, seedPhase: 2.2 + rng() * 5,
    });
    // 自然阶梯短支岔（绝非对称 X 叉！）
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: (rStartLon + rEndLon) * 0.5, startLat: (rStartLat + rEndLat) * 0.5,
      endLon: rEndLon + 10, endLat: rStartLat - 6,
      halfWidthDeg: 0.78, depth: 0.075, shoulderH: 0.028, wobbleAmp: 0.025,
      isMountainChain: false, lavaStrength: lavaLevel * 0.72, brightWall: 0.16, seedPhase: 5.7 + rng() * 4,
    });
  } else if (archetype === 'cryo-tholin') {
    if (subType === 'europa-chaos') {
      // 欧罗巴系：12 条跨世代自然起止、交错蜿蜒的赤赭扇贝摆线双脊弧（教科书级 Galileo 冰壳网络！）
      for (let a = 0; a < 12; a++) {
        stampCycloidIceArc(buf, trig, gSharp, W, H, {
          axisLon: -180 + rng() * 360,
          axisLat: -55 + rng() * 110,
          bandLatDeg: -26 + rng() * 52,
          arcSpanRad: 1.15 + rng() * 1.25,
          arcCenterAz: (rng() - 0.5) * 6.28,
          widthDeg: 0.48 + rng() * 0.38,
          ridgeH: 0.026 + rng() * 0.020,
          stainTint: 0.12 + rng() * 0.18,
          seedPhase: a * 1.93 + (seed & 15),
        });
      }
    } else {
      // 冥卫一/Horizon II/天卫三系：单条宏伟斜向蜿蜒冰岩大裂谷 + 1 条自然短支岔 + 暗托林高原断块山链
      const lonA = -32 + (rng() - 0.5) * 16;
      const latA = -16 + (rng() - 0.5) * 14;
      const lonB = lonA + 52 + (rng() - 0.5) * 12;
      const latB = latA + 26 + (rng() - 0.5) * 12;
      stampTectonicFeature(buf, trig, gSharp, W, H, {
        startLon: lonA, startLat: latA, endLon: lonB, endLat: latB,
        halfWidthDeg: 1.25, depth: 0.118, shoulderH: 0.048, wobbleAmp: 0.036,
        isMountainChain: false, lavaStrength: 0.0, brightWall: 0.38, seedPhase: 1.8 + rng() * 4,
      });
      stampTectonicFeature(buf, trig, gSharp, W, H, {
        startLon: lonA * 0.4 + lonB * 0.6, startLat: latA * 0.4 + latB * 0.6,
        endLon: lonB + 8, endLat: latA - 4,
        halfWidthDeg: 0.80, depth: 0.072, shoulderH: 0.028, wobbleAmp: 0.024,
        isMountainChain: false, lavaStrength: 0.0, brightWall: 0.28, seedPhase: 4.9 + rng() * 4,
      });
      // 暗托林高原断块山链（类似冥王星诺盖冰山链）
      stampTectonicFeature(buf, trig, gSharp, W, H, {
        startLon: -18 + (rng() - 0.5) * 20, startLat: 24 + (rng() - 0.5) * 14,
        endLon: 44 + (rng() - 0.5) * 18, endLat: 42 + (rng() - 0.5) * 12,
        halfWidthDeg: 2.6, depth: 0.11, isMountainChain: true, brightWall: 0.20, seedPhase: 7.2 + rng() * 4,
      });
    }
  } else if (archetype === 'io-sulfur-volcanic') {
    // 木卫一型：2 座高耸非火山断块山脉（Boösaule Montes 级）
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: -30 + (rng() - 0.5) * 18, startLat: -22 + (rng() - 0.5) * 14,
      endLon: -8 + (rng() - 0.5) * 16, endLat: -6 + (rng() - 0.5) * 14,
      halfWidthDeg: 2.4, depth: 0.135, isMountainChain: true, brightWall: 0.16, seedPhase: 2.6 + rng() * 4,
    });
  } else if (archetype === 'arid-canyon') {
    // 火星级荒漠星：1 条宏伟水手谷级构造大峡谷 + 短支峡
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: -36 + (rng() - 0.5) * 14, startLat: -10 + (rng() - 0.5) * 12,
      endLon: 26 + (rng() - 0.5) * 14, endLat: -16 + (rng() - 0.5) * 12,
      halfWidthDeg: 1.55, depth: 0.128, shoulderH: 0.038, wobbleAmp: 0.032,
      isMountainChain: false, lavaStrength: 0.0, brightWall: 0.18, seedPhase: 3.3 + rng() * 4,
    });
  } else {
    // exo-regolith：1–2 条水星级逆冲大峭壁断崖（Lobate Scarps）
    stampTectonicFeature(buf, trig, gSharp, W, H, {
      startLon: -24 + (rng() - 0.5) * 24, startLat: -28 + (rng() - 0.5) * 20,
      endLon: 18 + (rng() - 0.5) * 24, endLat: 16 + (rng() - 0.5) * 20,
      halfWidthDeg: 1.6, depth: 0.088, isMountainChain: true, brightWall: 0.16, seedPhase: 6.1 + rng() * 4,
    });
  }

  // 火山盾与破火山口（炙烤熔岩星 / 硫磺火山卫 / 荒漠盾火山）
  if (Array.isArray(spec.volcanoes)) {
    for (let vi = 0; vi < spec.volcanoes.length; vi++) {
      stampShieldVolcano(buf, trig, gSharp, W, H, rng, { ...spec.volcanoes[vi], seedTag: 21 + vi * 13 });
    }
  } else if (archetype === 'scorched-obsidian' || archetype === 'io-sulfur-volcanic' || archetype === 'arid-canyon') {
    const isSulfur = archetype === 'io-sulfur-volcanic';
    const isArid = archetype === 'arid-canyon';
    const nVolc = isSulfur ? 6 : (isArid ? 3 : 4);
    for (let vi = 0; vi < nVolc; vi++) {
      const front = vi < 3;
      const lon = front ? (-44 + rng() * 88) : (-160 + rng() * 320);
      const lat = front ? (-32 + rng() * 64) : (-50 + rng() * 100);
      stampShieldVolcano(buf, trig, gSharp, W, H, rng, {
        lon, lat,
        shieldRadDeg: isArid ? (7.5 + rng() * 3.5) : (isSulfur ? (4.5 + rng() * 3.0) : (5.2 + rng() * 2.8)),
        calderaRadDeg: isSulfur ? (1.2 + rng() * 1.1) : (1.0 + rng() * 0.7),
        heightAmp: isSulfur ? 0.065 : (isArid ? 0.145 : 0.115),
        calderaDepth: isSulfur ? 0.085 : 0.092,
        lavaLake: isArid ? 0.0 : clamp((phys.volcanism ?? 0.75) * (isSulfur ? 0.85 : 0.72), 0.15, 0.92),
        plumeReachMul: isSulfur ? (2.6 + rng() * 1.4) : (isArid ? 0.0 : (1.6 + rng() * 0.9)),
        plumeTint: isSulfur ? (0.16 + 0.78 * (vi % 2)) : 0.28,
        isSulfurPlume: isSulfur,
        seedTag: 31 + vi * 17 + (seed & 31),
      });
    }
  }

  // ------------------------------------------------------------------
  // 阶段 3：后盆地年轻辐射大坑（含 0% 硬归零原色土地天窗）+ 阶段 3B 穿孔嵌入坑（含暗晕穿孔坑！）
  // ------------------------------------------------------------------
  const rayHeroes = Array.isArray(spec.rayHeroes) ? spec.rayHeroes : (() => {
    if (archetype === 'io-sulfur-volcanic') return [];
    const cnt = archetype === 'exo-regolith' ? 3 : (archetype === 'cryo-tholin' ? 2 : 1);
    const out = [];
    for (let k = 0; k < cnt; k++) {
      const lon = -40 + k * 34 + (rng() - 0.5) * 18;
      const lat = (k % 2 === 0 ? 1 : -1) * (12 + rng() * 24);
      out.push({
        lon, lat,
        rad: 1.45 + rng() * 0.85,
        depth: 0.102, rim: 0.086, peak: 0.078,
        fresh: archetype === 'scorched-obsidian' ? 0.68 : 0.86,
        excavTint: archetype === 'cryo-tholin' ? 0.96 : (0.76 + rng() * 0.20),
        rayReach: 0.36 + rng() * 0.24,
        rayStrength: archetype === 'arid-canyon' ? 0.32 : (0.62 + rng() * 0.26),
        avoidAz: (rng() - 0.5) * 6.28,
        seedTag: 101 + k * 47 + (seed & 63),
      });
    }
    return out;
  })();

  const protectedCenters = rayHeroes.map((h) => {
    const [hx, hy, hz] = lonLatToVec(h.lon, h.lat);
    return { hx, hy, hz, cosMin: Math.cos(((h.rad * 2.2) * Math.PI) / 180) };
  });
  const isNearProtected = (x, y, z) => {
    for (let k = 0; k < protectedCenters.length; k++) {
      const p0 = protectedCenters[k];
      if (x * p0.hx + y * p0.hy + z * p0.hz > p0.cosMin) return true;
    }
    return false;
  };

  // 后盆地年轻小中坑（含 24 座通用带 0% 硬归零原色天窗的年轻翻土坑）
  const nPost = Math.round(280 * Math.max(0.25, craterScale) * countScale);
  for (let i = 0; i < nPost; i++) {
    const [cx, cy, cz] = sampleClusteredDir();
    if (isNearProtected(cx, cy, cz)) continue;
    const radDeg = 0.20 + 0.98 * Math.pow(rng(), 2.2);
    const dp = (0.044 + 0.062 * (radDeg / 1.18)) * (0.8 + 0.4 * rng());
    const isFresh = rng() < 0.14;
    const freshVal = isFresh ? (0.64 + 0.26 * rng()) : (0.08 + 0.16 * rng());
    const tintV = isFresh ? (0.76 + 0.20 * rng()) : (0.34 + 0.32 * rng());
    if (radDeg < 0.62) {
      stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, (radDeg * Math.PI) / 180, dp, dp * 0.66, 0.88, freshVal, 0.08, tintV, 0.14);
    } else {
      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz,
        radRad: (radDeg * Math.PI) / 180,
        depth: dp, rimH: dp * 0.66, peakH: radDeg > 0.9 ? dp * 0.34 : 0,
        overwrite: 0.90, fresh: freshVal, softness: 0.07 + 0.14 * rng(),
        darkFloor: false, walledPlain: false, excavTint: tintV,
        polyA3: (rng() - 0.5) * 0.055, polyP3: rng() * 6.28,
        polyA5: (rng() - 0.5) * 0.042, polyP5: rng() * 6.28,
        polyA6: (rng() - 0.5) * 0.032, polyP6: rng() * 6.28,
        isComplex: radDeg > 0.85,
      });
    }
  }

  // 写入核心年轻辐射坑（含 0% 硬归零原色天窗薄毯 + 阶段 3B 后撞穿孔/暗晕穿孔嵌入坑！）
  const gpuPlumeSpecs = [];
  for (let hi = 0; hi < rayHeroes.length; hi++) {
    const hero = rayHeroes[hi];
    const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
    const hRad = (hero.rad * Math.PI) / 180;
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad: hRad,
      depth: hero.depth ?? 0.104,
      rimH: hero.rim ?? 0.088,
      peakH: hero.peak ?? 0.082,
      overwrite: 0.94,
      fresh: hero.fresh ?? 0.82,
      softness: 0.05,
      darkFloor: false,
      walledPlain: false,
      sculptedEjecta: true,
      excavTint: hero.excavTint ?? 0.88,
      polyA3: 0.052, polyP3: hero.seedTag * 0.31,
      polyA5: 0.038, polyP5: hero.seedTag * 0.77,
      polyA6: 0.026, polyP6: hero.seedTag * 1.19,
      isComplex: true,
    });
    stampWindowedEjectaHalo(buf, trig, gSharp, W, H, rng, cx, cy, cz, hRad, hero.rayStrength ?? 0.75, hero.excavTint ?? 0.86, hero.seedTag);

    // 阶段 3B：向主坑 2.15R..5.4R 翻土区嵌入清晰独立的穿孔坑与暗晕穿孔坑！
    const [hex, hey, hez, hnx, hny, hnz] = buildTangentBasis(cx, cy, cz);
    const embedCount = 8;
    for (let e = 0; e < embedCount; e++) {
      const eAz = (e / embedCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
      const eDist = hRad * (2.15 + 3.2 * Math.pow(rng(), 0.9));
      const edx = Math.cos(eAz) * hex + Math.sin(eAz) * hnx;
      const edy = Math.cos(eAz) * hey + Math.sin(eAz) * hny;
      const edz = Math.cos(eAz) * hez + Math.sin(eAz) * hnz;
      const [px, py, pz] = normalizeVec3(
        cx * Math.cos(eDist) + edx * Math.sin(eDist),
        cy * Math.cos(eDist) + edy * Math.sin(eDist),
        cz * Math.cos(eDist) + edz * Math.sin(eDist),
      );
      const eRadDeg = 0.22 + 0.36 * Math.pow(rng(), 1.7);
      const isDarkHalo = rng() < 0.38;
      stampPostPunchCrater(buf, trig, gSharp, W, H, rng, px, py, pz, (eRadDeg * Math.PI) / 180, isDarkHalo, hero.seedTag + e * 13);
    }

    if (gpuPlumeSpecs.length < 2) {
      gpuPlumeSpecs.push({
        center: [cx, cy, cz],
        maxR: hero.rayReach ?? 0.46,
        coreR: hRad * 2.1,
        strength: hero.rayStrength ?? 0.72,
        avoidDir: [Math.cos(hero.avoidAz ?? 0.6), Math.sin(hero.avoidAz ?? 0.6)],
        seed: (hero.seedTag % 23) + 1.7,
      });
    }
  }

  // 全盘 20 座中小型通用带 0% 原色天窗翻土坑（岩月与冰岩卫启用，木卫一火山卫跳过）
  if (archetype !== 'io-sulfur-volcanic') {
    const nGenHalo = Math.round(22 * Math.max(0.35, craterScale));
    for (let u = 0; u < nGenHalo; u++) {
      const [cx, cy, cz] = sampleClusteredDir();
      if (isNearProtected(cx, cy, cz)) continue;
      const radDeg = 0.42 + 0.72 * Math.pow(rng(), 1.8);
      const radRad = (radDeg * Math.PI) / 180;
      const dp = 0.044 + 0.056 * (radDeg / 1.15);
      const tintV = archetype === 'cryo-tholin' ? (0.78 + 0.20 * rng()) : (0.56 + 0.36 * rng());
      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz, radRad, depth: dp, rimH: dp * 0.64, peakH: radDeg > 0.86 ? dp * 0.30 : 0,
        overwrite: 0.90, fresh: 0.56 + 0.24 * rng(), softness: 0.08 + 0.14 * rng(),
        darkFloor: false, walledPlain: false, excavTint: tintV,
        polyA3: (rng() - 0.5) * 0.05, polyP3: rng() * 6.28,
        polyA5: (rng() - 0.5) * 0.04, polyP5: rng() * 6.28,
        polyA6: (rng() - 0.5) * 0.03, polyP6: rng() * 6.28,
        isComplex: radDeg > 0.80,
      });
      stampWindowedEjectaHalo(buf, trig, gSharp, W, H, rng, cx, cy, cz, radRad, 0.45 + 0.38 * rng(), tintV, 610 + u);
    }
  }

  // 精致针尖微星（非火山/非荒漠热通道星体启用）
  if (archetype === 'exo-regolith' || archetype === 'cryo-tholin') {
    const nStar = Math.round(85 * Math.max(0.3, craterScale));
    for (let i = 0; i < nStar; i++) {
      const [cx, cy, cz] = sampleClusteredDir();
      const radDeg = 0.065 + 0.115 * Math.pow(rng(), 2.2);
      stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, archetype === 'cryo-tholin' ? 'cyan' : (rng() < 0.55 ? 'cyan' : 'silver'));
    }
  }

  // ------------------------------------------------------------------
  // 阶段 4：打包 HalfFloat topoTex + RGBA8 detailTex
  // ------------------------------------------------------------------
  const toHalf = THREE.DataUtils?.toHalfFloat;
  const useHalfFloat = typeof toHalf === 'function' && THREE.HalfFloatType != null;
  const topoData = useHalfFloat ? new Uint16Array(N * 4) : new Float32Array(N * 4);
  const detailData = new Uint8Array(N * 4);

  for (let i = 0; i < N; i++) {
    const o = i * 4;
    const hVal = clamp(height[i], -1.2, 2.0);
    const fVal = clamp(feo[i], 0, 1);
    const tVal = clamp(ti[i], 0, 1);
    const mVal = clamp(freshBuf[i], 0, 1.2);
    if (useHalfFloat) {
      topoData[o] = toHalf(hVal);
      topoData[o + 1] = toHalf(fVal);
      topoData[o + 2] = toHalf(tVal);
      topoData[o + 3] = toHalf(mVal);
    } else {
      topoData[o] = hVal;
      topoData[o + 1] = fVal;
      topoData[o + 2] = tVal;
      topoData[o + 3] = mVal;
    }
    detailData[o] = Math.round(clamp(cavity[i], 0, 1) * 255);
    detailData[o + 1] = Math.round(clamp(tintBuf[i], 0, 1) * 255);
    detailData[o + 2] = Math.round(clamp(pinpoint[i], 0, 1) * 255);
    detailData[o + 3] = Math.round(clamp(rayBuf[i], 0, 1) * 255);
  }

  const topoTex = new THREE.DataTexture(topoData, W, H, THREE.RGBAFormat, useHalfFloat ? THREE.HalfFloatType : THREE.FloatType);
  topoTex.wrapS = THREE.RepeatWrapping;
  topoTex.wrapT = THREE.ClampToEdgeWrapping;
  topoTex.minFilter = THREE.LinearFilter;
  topoTex.magFilter = THREE.LinearFilter;
  topoTex.generateMipmaps = false;
  topoTex.needsUpdate = true;

  const detailTex = new THREE.DataTexture(detailData, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  detailTex.wrapS = THREE.RepeatWrapping;
  detailTex.wrapT = THREE.ClampToEdgeWrapping;
  detailTex.minFilter = THREE.LinearFilter;
  detailTex.magFilter = THREE.LinearFilter;
  detailTex.generateMipmaps = false;
  detailTex.needsUpdate = true;

  const bundle = { topoTex, detailTex, gpuPlumeSpecs, width: W, height: H };
  WORLD_BAKED_CACHE.set(cacheKey, bundle);
  return bundle;
}

const PHOTOREAL_WORLD_VERTEX = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uLight2;
  varying vec3 vLocalPos;
  varying vec3 vLocalSun;
  varying vec3 vLocalSun2;
  varying vec3 vLocalEye;

  void main() {
    vec3 localDir = normalize(position);
    vLocalPos = localDir;
    vec4 wp = modelMatrix * vec4(position, 1.0);

    vec3 mx = normalize(modelMatrix[0].xyz);
    vec3 my = normalize(modelMatrix[1].xyz);
    vec3 mz = normalize(modelMatrix[2].xyz);
    float l1 = length(uLight);
    vec3 sunW = l1 > 1e-5 ? uLight / l1 : normalize(vec3(-0.68, 0.48, 0.55));
    float l2 = length(uLight2);
    vec3 sunW2 = l2 > 1e-5 ? uLight2 / l2 : normalize(vec3(0.68, -0.32, 0.66));
    vec3 eyeW = normalize(cameraPosition - wp.xyz);

    vLocalSun = normalize(vec3(dot(mx, sunW), dot(my, sunW), dot(mz, sunW)));
    vLocalSun2 = normalize(vec3(dot(mx, sunW2), dot(my, sunW2), dot(mz, sunW2)));
    vLocalEye = normalize(vec3(dot(mx, eyeW), dot(my, eyeW), dot(mz, eyeW)));

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PHOTOREAL_WORLD_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uTopoTex;
  uniform sampler2D uDetailTex;
  uniform float uWeatherTime;
  uniform vec3 uStarTint;
  uniform vec3 uStarTint2;
  uniform float uDualStar;
  uniform float uHeightScale;
  uniform float uEarthshine;
  uniform float uArchetype;        // 0=exo-regolith, 1=scorched-obsidian, 2=cryo-tholin, 3=io-sulfur, 4=arid-canyon
  uniform float uMicroDensity;     // 0.05..1.0 控制 GPU 四频微坑覆盖率
  uniform float uIceGlint;         // 0.0..0.10 仅洁净水冰原微晶高光
  uniform float uLavaGlow;         // 0.0..1.0 熔岩热脉强度
  uniform float uAtmoLimb;         // 0.0..0.45 稀薄大气散射（无大气=0）
  uniform float uSeedOffset;

  // 四维物理矿物色盘（每颗星独立注入，绝不撞脸！）
  uniform vec3 uHighlandA;         // 主高地/洁净冰原/暖金高原
  uniform vec3 uHighlandB;         // 辅高地/玫瑰赤褐/矿脉
  uniform vec3 uTransitionCol;     // 过渡丘陵/暖褐台地
  uniform vec3 uDarkA;             // 主玄武暗海/托林暗陆/深铁岩
  uniform vec3 uDarkB;             // 富钛冷蓝/暗紫玄武/深硫暗流
  uniform vec3 uExcavCol;          // 新鲜挖掘亮岩/洁净蓝白水冰/硫磺羽
  uniform vec3 uLavaCol;           // 熔岩核心色（仅热星有效）
  uniform vec3 uAtmoCol;           // 稀薄晨昏大气色

  // 最多 2 座 GPU 无限分辨率多态极坐标喷射物流中心（长短/深浅/样式不一 + 硬归零原色天窗！）
  uniform vec4 uPlume0Center;      // xyz=center, w=strength
  uniform vec4 uPlume0Params;      // x=maxR, y=coreR, z=avoidX, w=avoidY
  uniform vec4 uPlume1Center;
  uniform vec4 uPlume1Params;

  varying vec3 vLocalPos;
  varying vec3 vLocalSun;
  varying vec3 vLocalSun2;
  varying vec3 vLocalEye;

  const float PI = 3.14159265359;
  const float INV_2PI = 0.15915494309;
  const float INV_PI = 0.31830988618;

  vec2 dirToUv(vec3 p) {
    float u = atan(p.x, p.z) * INV_2PI + 0.5;
    float v = asin(clamp(p.y, -1.0, 1.0)) * INV_PI + 0.5;
    return vec2(u, clamp(v, 0.001, 0.999));
  }

  float sampleHeight(vec3 p) {
    return texture2D(uTopoTex, dirToUv(p)).r;
  }

  float h31(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), f.x);
    float b = mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), f.x);
    float c = mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), f.x);
    float d = mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0, 1.0, 1.0)), f.x);
    return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
  }
  float ign(vec2 fragCoord) {
    return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
  }
  vec3 h33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  void tangentFrame(vec3 p, out vec3 east, out vec3 north) {
    vec3 up = abs(p.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    east = normalize(cross(up, p));
    north = cross(p, east);
  }

  vec2 rot2(vec2 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }

  float ridgedSilk(float v, float sharp) {
    float r = 1.0 - abs(v * 2.0 - 1.0);
    return pow(clamp(r, 0.0, 1.0), sharp);
  }

  // V25 四频 Pike/Croft 非对称无限分辨率 GPU 球面微坑引擎（C¹ 脊顶防锯齿 + 滑坡微亮细环！）
  vec4 microCraterLayer(vec3 p, float freq) {
    vec3 q = p * freq;
    vec3 g = floor(q);
    vec3 f = fract(q);
    float hSum = 0.0;
    float starSum = 0.0;
    float darkSum = 0.0;
    float rimLightSum = 0.0;
    for (int z = -1; z <= 1; z++) {
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec3 o = vec3(float(x), float(y), float(z));
          vec3 cell = g + o;
          vec3 r = h33(cell);
          if (r.z < 0.20) continue;
          vec3 diff = o + 0.22 + 0.56 * r - f;
          float d = length(diff);
          float rad = 0.095 + 0.14 * fract(r.x * 7.3);
          float ageRand = fract(r.y * 9.3 + r.x * 3.1);
          float isStarYoung = smoothstep(0.94, 0.995, ageRand);
          float maxR = rad * 1.48;
          if (d < min(maxR, 0.34)) {
            vec3 dn = diff / max(d, 1e-4);
            float ang = atan(dn.y + dn.z * 0.37, dn.x - dn.z * 0.41);
            float poly = 1.0 + 0.055 * cos(ang * 5.0 + r.x * 11.0) + 0.035 * sin(ang * 3.0 - r.y * 9.0);
            float u = d / (rad * poly);
            float isFlat = step(0.56, fract(r.z * 5.3));
            float crestH = 0.34 * rad;
            float blendOut = smoothstep(0.92, 1.08, u);
            float uc = min(u, 1.0);
            float u2 = uc * uc;
            float bowl = mix(1.0 - u2 * (0.64 + 0.36 * u2), 1.0 - smoothstep(0.54, 1.0, uc), isFlat * 0.65);
            float hIn = -0.72 * bowl * rad + crestH * pow(smoothstep(0.66, 1.0, uc), 1.75);
            float uo = max(u, 1.0);
            float hOut = crestH * pow(uo, -3.0) * smoothstep(1.48, 1.15, uo);
            hSum += mix(hIn, hOut, blendOut);
            darkSum = max(darkSum, bowl * (1.0 - blendOut) * (0.12 + 0.10 * fract(r.y * 3.7)));
            float crispRing = exp(-pow((u - 0.965) / 0.072, 2.0)) * (0.38 + 0.62 * smoothstep(0.22, 0.90, ageRand));
            rimLightSum = max(rimLightSum, crispRing);
            if (isStarYoung > 0.02) {
              float coreDot = exp(-u * u * 8.0);
              float softGlow = exp(-u * u * 2.4) * 0.20 * smoothstep(0.34, 0.12, d);
              starSum = max(starSum, clamp(coreDot * 0.86 + softGlow, 0.0, 1.0) * isStarYoung);
            }
          }
        }
      }
    }
    return vec4(hSum, starSum, darkSum, rimLightSum);
  }

  // 冰原微对流多边形网格（仅在冰岩卫平滑冰原极细腻呈现，类似冥王星斯普特尼克平原）
  float cryoPolygons(vec3 p, float scale) {
    vec3 fp = p * scale;
    vec3 i = floor(fp);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        for (int z = -1; z <= 1; z++) {
          vec3 nb = i + vec3(float(x), float(y), float(z));
          vec3 pt = nb + 0.18 + 0.64 * h33(nb);
          float dd = dot(pt - fp, pt - fp);
          if (dd < d1) { d2 = d1; d1 = dd; }
          else if (dd < d2) { d2 = dd; }
        }
      }
    }
    float edge = sqrt(max(d2, 1e-6)) - sqrt(max(d1, 1e-6));
    return 1.0 - smoothstep(0.016, 0.088, edge);
  }

  // V25 闭合单位圆 dir2 多态极坐标喷射物流（宽烟 × 细丝 × 断簇 + 0% 原色土地天窗！）
  vec2 evalPolarPlume(vec3 p, vec4 centerW, vec4 params, float seed) {
    if (centerW.w <= 0.01) return vec2(0.0);
    vec3 center = normalize(centerW.xyz);
    float maxR = params.x;
    float coreR = params.y;
    float cosD = dot(p, center);
    if (cosD < cos(maxR)) return vec2(0.0);
    float r = acos(clamp(cosD, -1.0, 1.0));
    if (r >= maxR) return vec2(0.0);

    vec3 cE, cN;
    tangentFrame(center, cE, cN);
    vec3 tang = p - center * cosD;
    float tLen = length(tang);
    if (tLen < 1e-5) return vec2(centerW.w, 0.0);
    vec2 dir2 = vec2(dot(tang, cE), dot(tang, cN)) / tLen;

    vec2 forbidDir = normalize(params.zw + vec2(1e-4, 0.0));
    float forbidMask = 1.0 - smoothstep(0.58, 0.94, dot(dir2, forbidDir));

    float reachMul = 0.22 + 0.78 * smoothstep(0.14, 0.88, n3(vec3(dir2 * 4.8, seed + 1.3)) * 0.52 + n3(vec3(dir2 * 13.0, seed + 3.7)) * 0.48);
    float u = r / max(coreR * 1.4, maxR * reachMul);
    if (u >= 1.0) return vec2(0.0);

    float depthAmp = 0.18 + 0.82 * pow(smoothstep(0.16, 0.90, n3(vec3(dir2 * 6.0, seed + 19.4))), 1.3);
    float styleSel = n3(vec3(dir2 * 3.8, seed + 29.7));
    float bend = 0.30 * (sin(r * 13.0 + seed) * 0.55 + (n3(p * 13.0 + vec3(seed)) - 0.5) * 1.6) * r;
    vec2 dirB = rot2(dir2, bend);
    vec2 dirB2 = rot2(dir2, -bend * 0.7);

    float bundleEnv = 0.08 + 0.92 * pow(smoothstep(0.26, 0.86, n3(vec3(dirB * 5.2, seed + 5.1))), 1.45);
    float broadPlume = pow(smoothstep(0.32, 0.88, n3(vec3(dirB * 7.2 + vec2(r * 0.9, -r * 0.6), seed + 3.9))), 1.7);
    float midRidge = ridgedSilk(n3(vec3(dirB * 14.5 + vec2(r * 1.5, -r * 0.9), seed + 7.4)), 5.4);
    float fineRidge = ridgedSilk(n3(vec3(dirB2 * 36.0 + vec2(-r * 2.3, r * 1.8), seed + 11.2)), 7.2);
    float combined = broadPlume * (0.34 + 0.44 * styleSel) + (midRidge * 0.44 + fineRidge * 0.64) * (1.0 - 0.55 * styleSel);

    // 0% 硬归零原色土地天窗
    float winThresh = mix(0.24, 0.58, u);
    float winNoise = n3(p * 24.0 + vec3(seed * 1.9, -seed, seed * 0.7)) * 0.56 + n3(p * 56.0 - vec3(seed, seed * 1.4, -seed)) * 0.44;
    float nativeWin = smoothstep(winThresh, winThresh + 0.24, winNoise);

    float radFade = pow(1.0 - u, 1.32) * smoothstep(coreR * 0.35, coreR * 1.05, r);
    float streaks = clamp(combined * bundleEnv * depthAmp * radFade * forbidMask * (0.18 + 0.82 * nativeWin), 0.0, 1.0) * centerW.w;
    float coreNoise = smoothstep(0.22, 0.86, n3(p * 54.0 + vec3(seed * 2.1)));
    float coreHalo = exp(-pow(r / max(0.010, coreR), 1.65)) * coreNoise * (0.28 + 0.72 * forbidMask) * centerW.w;
    return vec2(coreHalo, streaks);
  }

  // 16 步物理太阳仰角高度场真投影（低角晨昏刀锋影 × 高角零黑线描边！）
  float traceTerrainShadow(vec3 p, vec3 L, float h0, float mu) {
    if (mu <= -0.05 || mu >= 0.48) return 1.0;
    vec3 sunTangRaw = L - p * mu;
    float sunTangLen = length(sunTangRaw);
    if (sunTangLen <= 1e-4) return 1.0;
    vec3 sunTang = sunTangRaw / sunTangLen;
    float tanElev = max(-0.028, mu) / max(0.04, sunTangLen);
    float jitter = ign(gl_FragCoord.xy);
    float maxOcc = 0.0;
    for (int k = 1; k <= 16; k++) {
      float fk = (float(k) - 0.55 + jitter * 0.55) / 16.0;
      float s = 0.00055 + 0.032 * fk * fk;
      vec3 pStep = normalize(p + sunTang * s);
      float hStep = sampleHeight(pStep);
      float rayH = h0 + (tanElev * s + 0.5 * s * s) / max(0.001, uHeightScale);
      float penumbra = 0.011 + s * 0.60 + max(0.0, mu) * 0.058;
      maxOcc = max(maxOcc, (hStep - rayH) / penumbra);
    }
    float shadowBandFade = 1.0 - smoothstep(0.22, 0.48, mu);
    return 1.0 - smoothstep(0.04, 0.88, maxOcc) * shadowBandFade;
  }

  void main() {
    vec3 p = normalize(vLocalPos);
    vec3 L = normalize(vLocalSun);
    vec3 L2 = normalize(vLocalSun2);
    vec3 V = normalize(vLocalEye);
    vec3 pSeed = p + vec3(uSeedOffset * 0.13, -uSeedOffset * 0.19, uSeedOffset * 0.11);

    vec2 uv0 = dirToUv(p);
    vec4 topo = texture2D(uTopoTex, uv0);
    vec4 det = texture2D(uDetailTex, uv0);

    float h0 = topo.r;
    float zoneRaw = clamp(topo.g, 0.0, 1.0);
    float minRaw = clamp(topo.b, 0.0, 1.0);
    float fresh = clamp(topo.a, 0.0, 1.2);

    float cavityDark = det.r;
    float excavTint = det.g;
    float heatOrPin = det.b;
    float plumeOrRidge = det.a;

    float pxSpan = clamp(length(fwidth(p)) * 0.55, 0.0006, 0.0060);
    float hiFade = 1.0 - smoothstep(0.0028, 0.0068, pxSpan);

    // 1. 干爽精细多频 3D 矿物斑驳
    float broadMottle = n3(pSeed * 10.5 + vec3(3.1, 7.4, 2.8));
    float midPatch = n3(pSeed * 19.0 + vec3(11.3, -4.6, 8.2));
    float fineSpot = n3(pSeed * 44.0 + vec3(4.2, 1.7, 8.9));
    float microMottle = n3(pSeed * 116.0 - vec3(6.1, 3.4, 2.2));
    float ultraPowder = n3(pSeed * 255.0 + vec3(9.3, 5.1, 7.6)) * hiFade + 0.5 * (1.0 - hiFade);
    float mineralDust = broadMottle * 0.16 + fineSpot * 0.28 + microMottle * 0.32 + ultraPowder * 0.24;

    // 2. 四频 GPU 无限分辨率非对称微坑（22 / 50 / 115 / 230）
    float smoothZoneMask = smoothstep(0.42, 0.82, zoneRaw);
    float isCryo = step(1.5, uArchetype) * step(uArchetype, 2.5);
    float isSulfur = step(2.5, uArchetype) * step(uArchetype, 3.5);
    float isArid = step(3.5, uArchetype);
    // 冰卫在洁净平滑冰原 (zoneRaw < 0.14) 上稀坑、暗托林高地密坑；岩月/熔岩星在暗海略稀、古高地密坑！
    float cryoPlain = isCryo * (1.0 - smoothstep(0.06, 0.22, zoneRaw));
    float microMask = uMicroDensity * mix(1.0 - 0.72 * smoothZoneMask, 1.0 - 0.78 * cryoPlain, isCryo);

    vec4 mcCoarse = microCraterLayer(pSeed + vec3(1.8, -2.5, 3.3), 22.0);
    vec4 mcMid = microCraterLayer(pSeed + vec3(-3.1, 4.2, -1.5), 50.0);
    vec4 mcA = microCraterLayer(pSeed, 115.0);
    vec4 mcBRaw = hiFade > 0.06 ? microCraterLayer(pSeed + vec3(2.7, -1.9, 4.3), 230.0) : vec4(0.0);

    float mcDark = clamp(mcCoarse.z * 0.78 + mcMid.z * 0.76 + mcA.z * 0.74 + mcBRaw.z * hiFade * 0.58, 0.0, 1.0) * microMask;
    float mcRimBright = clamp(mcCoarse.w * 0.62 + mcMid.w * 0.56 + mcA.w * 0.44 + mcBRaw.w * hiFade * 0.28, 0.0, 1.0) * microMask;
    float mcStarBright = clamp(mcA.y * 0.46 + mcBRaw.y * hiFade * 0.48, 0.0, 1.0) * microMask * (1.0 - isSulfur) * (1.0 - isArid);

    // 冰原细腻对流多边形槽
    float polyGroove = (cryoPlain > 0.08 && hiFade > 0.05) ? cryoPolygons(pSeed, 17.5) * cryoPlain * hiFade * 0.55 : 0.0;

    // 3. 频段分离高通脆壁法线 + 四频微坑梯度
    vec3 east, north;
    tangentFrame(p, east, north);
    float eps = max(pxSpan, 0.0010);
    float hE = sampleHeight(normalize(p + east * eps));
    float hW = sampleHeight(normalize(p - east * eps));
    float hN = sampleHeight(normalize(p + north * eps));
    float hS = sampleHeight(normalize(p - north * eps));
    vec3 fineGrad = (east * (hE - hW) + north * (hN - hS)) / (2.0 * eps);

    float epsC = max(eps * 5.2, 0.0062);
    float hEc = sampleHeight(normalize(p + east * epsC));
    float hWc = sampleHeight(normalize(p - east * epsC));
    float hNc = sampleHeight(normalize(p + north * epsC));
    float hSc = sampleHeight(normalize(p - north * epsC));
    vec3 lowGrad = (east * (hEc - hWc) + north * (hNc - hSc)) / (2.0 * epsC);
    vec3 hpCraterGrad = fineGrad - lowGrad * 0.84;

    float mEpsC = 0.0028;
    float mcEC = microCraterLayer(normalize(p + east * mEpsC) + (pSeed - p) + vec3(1.8, -2.5, 3.3), 22.0).x;
    float mcNC = microCraterLayer(normalize(p + north * mEpsC) + (pSeed - p) + vec3(1.8, -2.5, 3.3), 22.0).x;
    vec2 mcDiffC = clamp(vec2(mcEC - mcCoarse.x, mcNC - mcCoarse.x) / mEpsC, vec2(-16.0), vec2(16.0));

    float mEps0 = 0.0014;
    float mcE0 = microCraterLayer(normalize(p + east * mEps0) + (pSeed - p) + vec3(-3.1, 4.2, -1.5), 50.0).x;
    float mcN0 = microCraterLayer(normalize(p + north * mEps0) + (pSeed - p) + vec3(-3.1, 4.2, -1.5), 50.0).x;
    vec2 mcDiff0 = clamp(vec2(mcE0 - mcMid.x, mcN0 - mcMid.x) / mEps0, vec2(-16.0), vec2(16.0));

    float mEps = 0.00068;
    float mcE = microCraterLayer(normalize(p + east * mEps) + (pSeed - p), 115.0).x;
    float mcN = microCraterLayer(normalize(p + north * mEps) + (pSeed - p), 115.0).x;
    vec2 mcDiff = clamp(vec2(mcE - mcA.x, mcN - mcA.x) / mEps, vec2(-16.0), vec2(16.0));

    float gritE = n3((pSeed + east * 0.0016) * 210.0) - n3((pSeed - east * 0.0016) * 210.0);
    float gritN = n3((pSeed + north * 0.0016) * 210.0) - n3((pSeed - north * 0.0016) * 210.0);
    vec3 microGrad = (east * (mcDiffC.x * 0.145 + mcDiff0.x * 0.125 + mcDiff.x * 0.095)
      + north * (mcDiffC.y * 0.145 + mcDiff0.y * 0.125 + mcDiff.y * 0.095)) * microMask
      + (east * gritE + north * gritN) * (1.0 - 0.65 * smoothZoneMask) * 2.6 * hiFade;

    float mu = dot(p, L);
    float mu2 = dot(p, L2);
    float nv = max(0.025, dot(p, V));

    float effMu = max(max(0.0, mu), uDualStar * max(0.0, mu2));
    float lowRake = mix(0.20, 1.32, 1.0 - smoothstep(0.02, 0.50, effMu));
    float hpRake  = mix(0.68, 1.56, 1.0 - smoothstep(0.04, 0.72, effMu));
    float microRake = mix(1.02, 1.66, 1.0 - smoothstep(0.04, 0.82, effMu));
    vec3 totalGrad = lowGrad * lowRake + hpCraterGrad * hpRake + microGrad * microRake;
    float gradLen = length(totalGrad);
    vec3 clampedGrad = gradLen > 1e-5 ? totalGrad * min(gradLen, 23.0) / gradLen : vec3(0.0);
    vec3 nDet = normalize(p - clampedGrad * (uHeightScale * 1.42));

    // 4. 物理太阳仰角 16 步真投影（支持单星与 cygnus-b 双星独立双色阴影！）
    float castShadow1 = traceTerrainShadow(p, L, h0, mu);
    float castShadow2 = uDualStar > 0.5 ? traceTerrainShadow(p, L2, h0, mu2) : 1.0;

    // 5. 四维物理矿物色彩合成（严防纯灰单调与贴纸色块！）
    float zone = clamp(zoneRaw + (fineSpot - 0.5) * 0.18 + (microMottle - 0.5) * 0.12, 0.0, 1.0);
    float localTint = clamp(excavTint + (midPatch - 0.5) * 0.28 + (fineSpot - 0.5) * 0.22, 0.0, 1.0);
    float minMix = clamp(minRaw + (midPatch - 0.5) * 0.24, 0.0, 1.0);

    vec3 hlCol = mix(uHighlandA, uHighlandB, smoothstep(0.24, 0.78, localTint) * 0.75 + (broadMottle - 0.5) * 0.22);
    hlCol *= 0.76 + 0.44 * mineralDust;
    if (polyGroove > 0.01) {
      hlCol = mix(hlCol, hlCol * vec3(0.84, 0.90, 0.96), polyGroove * 0.45);
    }

    vec3 transCol = mix(uTransitionCol, mix(uHighlandB, uDarkA, 0.45), smoothstep(0.30, 0.78, minMix) * 0.55);
    transCol *= 0.78 + 0.40 * mineralDust;

    vec3 darkCol = mix(uDarkA, uDarkB, smoothstep(0.24, 0.80, minMix));
    // V26 真实行星玄武暗海反照率保底（杜绝“白纸滴黑墨/奶牛黑斑”，保留暗区内部丰富的多矿物纹理与山丘层次！）
    vec3 darkFloor = max(uTransitionCol * 0.38, vec3(0.042, 0.044, 0.052));
    darkCol = max(darkCol, darkFloor);
    darkCol *= 0.78 + 0.44 * (microMottle * 0.50 + fineSpot * 0.35 + broadMottle * 0.15);

    float wTrans = smoothstep(0.10, 0.52, zone);
    float wDark = smoothstep(0.50, 0.86, zone);
    vec3 albedo = mix(hlCol, transCol, wTrans);
    albedo = mix(albedo, darkCol, wDark);

    // 凹坑微沉 + 四频高地滑坡微亮细环（正午强光依然清晰可辨精致环山！）
    albedo *= 1.0 - 0.22 * clamp(cavityDark * 0.95 + mcDark * 0.74, 0.0, 1.0) * (1.0 - 0.46 * wDark);
    vec3 rimCol = mix(albedo * 1.28 + vec3(0.055, 0.050, 0.044), uExcavCol, 0.36);
    albedo = mix(albedo, rimCol, clamp(mcRimBright * 0.46 * (1.0 - 0.65 * wDark), 0.0, 0.42));

    // 新鲜滑坡壁与矿脉（克制自然，绝不成厚白漆甜甜圈！）
    float wallMask = clamp(fresh * (0.28 + 0.20 * microMottle), 0.0, 0.58);
    albedo = mix(albedo, mix(uExcavCol, uHighlandA, 0.28), wallMask);

    // CPU 烘焙带原色天窗的翻土羽毯 / 硫磺羽晕 / 冰双脊染色
    float craterPunchGuard = 1.0 - smoothstep(0.18, 0.54, cavityDark * 1.15);
    if (plumeOrRidge > 0.01) {
      vec3 plumeTarget = isSulfur > 0.5
        ? mix(uHighlandB, uExcavCol, smoothstep(0.35, 0.85, localTint))
        : mix(albedo * 1.32 + vec3(0.045), uExcavCol, 0.54);
      float pAlpha = clamp(plumeOrRidge * (0.64 + 0.36 * fineSpot) * mix(0.62, 0.48, wDark), 0.0, 0.70);
      albedo = mix(albedo, plumeTarget, pAlpha * (isSulfur > 0.5 ? 1.0 : craterPunchGuard));
    }

    // GPU 无限分辨率多态极坐标喷射物流（带 0% 原色天窗 + 穿孔独立坑避让！）
    vec2 p0 = evalPolarPlume(p, uPlume0Center, uPlume0Params, uSeedOffset + 2.3);
    vec2 p1 = evalPolarPlume(p, uPlume1Center, uPlume1Params, uSeedOffset + 7.9);
    float gpuRay = clamp((p0.x * 0.45 + p0.y * 0.88 + p1.x * 0.40 + p1.y * 0.82) * craterPunchGuard, 0.0, 0.86);
    if (gpuRay > 0.005) {
      vec3 rayCol = mix(albedo * 1.38 + vec3(0.06), uExcavCol, 0.64);
      albedo = mix(albedo, rayCol, gpuRay * mix(0.64, 0.58, wDark));
    }

    // 荒漠星极地螺旋白冰帽 & 轻盈顺风沙尘锋面薄纱
    if (isArid > 0.5) {
      if (heatOrPin > 0.02) {
        albedo = mix(albedo, vec3(0.88, 0.90, 0.93), clamp(heatOrPin * 0.88, 0.0, 0.90));
      }
      // 极轻盈顺风沙尘丝带（绝不糊住地表地形）
      float dustStorm = smoothstep(0.68, 0.92, n3(vec3(p.x * 5.2 + uWeatherTime * 0.004, p.y * 11.0, p.z * 5.2))) * (1.0 - abs(p.y) * 0.7);
      albedo = mix(albedo, uHighlandA * 1.16 + vec3(0.06, 0.04, 0.02), dustStorm * 0.24);
    } else if (uLavaGlow <= 0.01) {
      // 无熔岩岩月/冰卫针尖亮核
      float pin = clamp(heatOrPin * 0.50 + mcStarBright * 0.36, 0.0, 0.62);
      albedo = mix(albedo, uExcavCol, pin);
    }

    // 6. 无大气 / 稀薄大气 Hapke + Lommel-Seeliger 太空平盘光学
    float nl1 = max(0.0, dot(nDet, L));
    float nlMacro1 = max(0.0, mu);
    float ls1 = nl1 / max(0.026, nl1 + 0.78 * nv);
    float lsMacro1 = nlMacro1 / max(0.026, nlMacro1 + 0.78 * nv);
    float opp1 = 1.0 + 0.13 * pow(max(0.0, dot(L, V)), 5.0);
    float term1 = smoothstep(-0.024, 0.038, mu);
    float pop1 = mix(0.36, 0.84, smoothstep(0.95, 0.06, mu)) * clamp(nl1 - nlMacro1, -0.44, 0.54);
    float direct1 = max(0.0, 0.74 * ls1 + 0.24 * nl1 + 0.04 * lsMacro1 + pop1) * opp1 * castShadow1 * term1;

    // 主星光谱适度保真：双星时自动做总曝光能量守恒，彻底防止 cygnus-b 高地过曝发白！
    vec3 star1 = mix(vec3(1.0), uStarTint, uDualStar > 0.5 ? 0.68 : 0.56);
    float mainGain = uDualStar > 0.5 ? 1.08 : 1.54;
    vec3 litCol = albedo * star1 * (direct1 * mainGain);

    // 可选双恒星伴星独立光照与真投影（cygnus-b 专属“蓝影暖补 / 暖影冷照”物理！）
    if (uDualStar > 0.5) {
      float nl2 = max(0.0, dot(nDet, L2));
      float nlMacro2 = max(0.0, mu2);
      float ls2 = nl2 / max(0.026, nl2 + 0.78 * nv);
      float term2 = smoothstep(-0.024, 0.038, mu2);
      float pop2 = mix(0.32, 0.78, smoothstep(0.95, 0.06, mu2)) * clamp(nl2 - nlMacro2, -0.44, 0.54);
      float direct2 = max(0.0, 0.72 * ls2 + 0.26 * nl2 + pop2) * castShadow2 * term2;
      vec3 star2 = mix(vec3(1.0), uStarTint2, 0.78);
      litCol += albedo * star2 * (direct2 * 0.66);
    }

    // 洁净水冰原极克制微晶掠角反光（岩石与托林严格哑光=0）
    if (uIceGlint > 0.002) {
      vec3 H1 = normalize(L + V);
      float glint = uIceGlint * pow(max(0.0, dot(nDet, H1)), 64.0) * (1.0 - wDark) * smoothstep(0.05, 0.30, mu) * castShadow1;
      litCol += vec3(0.80, 0.90, 0.98) * star1 * glint;
    }

    // 7. 极克制夜面微光 / 母星地照
    float maxMu = max(mu, uDualStar * mu2);
    float nightMask = 1.0 - smoothstep(-0.05, 0.14, maxMu);
    vec3 nightBase = mix(vec3(0.08, 0.09, 0.11), albedo, 0.55);
    vec3 earthshineCol = nightBase * vec3(0.80, 0.86, 0.96) * uEarthshine * (0.45 + 0.55 * nv) * nightMask;

    // 8. 稀薄大气散射边缘微辉（仅具大气星体启用，无大气星体严格=0杜绝白雾）
    vec3 atmoRimCol = vec3(0.0);
    if (uAtmoLimb > 0.005) {
      float rim = pow(1.0 - nv, 3.6);
      float twi = exp(-pow((maxMu + 0.02) / 0.16, 2.0));
      vec3 sunsetCol = mix(uAtmoCol, vec3(0.92, 0.48, 0.22), 0.52);
      atmoRimCol = mix(uAtmoCol, sunsetCol, twi * 0.65) * rim * (0.012 + 0.42 * smoothstep(-0.06, 0.25, maxMu) + 0.28 * twi) * uAtmoLimb;
    }

    vec3 col = min(litCol + earthshineCol + atmoRimCol, vec3(0.84));

    // 9. 火山/黑曜熔岩星：昼面裂谷深隙极克制炽红细脉 × 晨昏与夜面锐利炽热热流（精准锁定主裂谷与破火山口！）
    if (uLavaGlow > 0.01 && heatOrPin > 0.03) {
      float pulse = 0.93 + 0.07 * sin(uWeatherTime * 1.4 + fineSpot * 6.28);
      float nightAmp = mix(0.46, 2.15, 1.0 - smoothstep(-0.14, 0.34, maxMu));
      vec3 heatLow = uLavaCol * vec3(0.75, 0.28, 0.12);
      vec3 heatMid = uLavaCol * 1.48;
      vec3 heatCore = mix(uLavaCol * 1.82, vec3(2.05, 1.78, 1.35), 0.55);
      vec3 hCol = mix(heatLow, heatMid, smoothstep(0.14, 0.64, heatOrPin));
      hCol = mix(hCol, heatCore, smoothstep(0.64, 0.92, heatOrPin));
      col += hCol * pow(heatOrPin, 1.18) * uLavaGlow * nightAmp * pulse;
    }

    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ARCH_ID_MAP = {
  'exo-regolith': 0,
  'scorched-obsidian': 1,
  'cryo-tholin': 2,
  'io-sulfur-volcanic': 3,
  'arid-canyon': 4,
};

/**
 * 构建一颗 V25 太空摄影级多态固态星球 3D 网格（完整兼容主图谱、探索版、展厅查看器与大气壳）
 */
export function createPhotorealSolidWorld(THREE, radius, config = {}) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createPhotorealSolidWorld: invalid radius ${radius}`);
  }

  const archetype = config.archetype || 'exo-regolith';
  const phys = resolveSolidPlanetPhysics(config.physics || {});
  const seed = (config.seed ?? 0x574f524c) >>> 0;
  const baked = bakePhotorealSolidWorldMaps(THREE, {
    ...config,
    archetype,
    seed,
    physics: phys,
    width: config.width || 1024,
    height: config.height || 512,
  });

  const pal = config.palette || {};
  const defaults = archetype === 'cryo-tholin'
    ? {
        highlandA: '#cadbe4', highlandB: '#a89a86', transitionCol: '#7f7268',
        darkA: '#543528', darkB: '#3a2c2c', excavCol: '#e4f2fb', lavaCol: '#68b8ff', atmoCol: '#88c4ea',
      }
    : archetype === 'scorched-obsidian'
      ? {
          highlandA: '#8e5a3e', highlandB: '#b88356', transitionCol: '#4c3832',
          darkA: '#1d222c', darkB: '#2c2224', excavCol: '#c69a74', lavaCol: '#ff7a1c', atmoCol: '#d89a64',
        }
      : archetype === 'io-sulfur-volcanic'
        ? {
            highlandA: '#d4be6a', highlandB: '#c88432', transitionCol: '#826a3c',
            darkA: '#2c2419', darkB: '#483420', excavCol: '#ece4b4', lavaCol: '#ff8e24', atmoCol: '#d6ca88',
          }
        : archetype === 'arid-canyon'
          ? {
              highlandA: '#d48a54', highlandB: '#a65330', transitionCol: '#764836',
              darkA: '#2c3040', darkB: '#443638', excavCol: '#e6b88e', lavaCol: '#ff7426', atmoCol: '#92bce0',
            }
          : {
              highlandA: '#b9a68c', highlandB: '#9c7f68', transitionCol: '#645c56',
              darkA: '#2a2e36', darkB: '#243044', excavCol: '#dadde2', lavaCol: '#ff8828', atmoCol: '#8ab4d8',
            };

  const sharedLightVec = config.lightVec
    ? config.lightVec.clone().normalize()
    : new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
  const sharedLightUniform = { value: sharedLightVec };
  const secondLightVec = config.lightVec2
    ? config.lightVec2.clone().normalize()
    : new THREE.Vector3(0.68, -0.32, 0.66).normalize();

  const p0 = baked.gpuPlumeSpecs[0];
  const p1 = baked.gpuPlumeSpecs[1];
  const starTintHex = pal.starTint ?? phys.starTint ?? '#fffbf2';
  const starTint2Hex = pal.starTint2 ?? '#ffba7e';

  const uniforms = {
    uTopoTex: { value: baked.topoTex },
    uDetailTex: { value: baked.detailTex },
    // uLight 与 uSunDir 共享同一引用，兼容展厅/主图谱/探索版全链路太阳同步
    uLight: sharedLightUniform,
    uSunDir: sharedLightUniform,
    uLight2: { value: secondLightVec },
    uWeatherTime: { value: 0 },
    uStarTint: { value: toHexColor(THREE, starTintHex, '#fffbf2') },
    uStarTint2: { value: toHexColor(THREE, starTint2Hex, '#ffba7e') },
    uDualStar: { value: config.dualStar ? 1.0 : 0.0 },
    uHeightScale: { value: config.heightScale ?? (archetype === 'io-sulfur-volcanic' ? 0.0040 : 0.0048) },
    uEarthshine: { value: config.earthshine ?? (config.airless ? 0.042 : 0.028) },
    uArchetype: { value: ARCH_ID_MAP[archetype] ?? 0 },
    uMicroDensity: {
      value: config.microDensity ?? (
        archetype === 'io-sulfur-volcanic' ? 0.14
          : archetype === 'cryo-tholin' ? (config.subType === 'europa-chaos' ? 0.24 : 0.78)
            : archetype === 'scorched-obsidian' ? 0.56
              : archetype === 'arid-canyon' ? 0.62
                : 0.94
      ),
    },
    uIceGlint: { value: config.iceGlint ?? (archetype === 'cryo-tholin' ? 0.055 : 0.0) },
    uLavaGlow: {
      value: config.lavaGlow ?? (
        archetype === 'scorched-obsidian' ? clamp((phys.volcanism ?? 0.68) * 0.95, 0.20, 0.95)
          : archetype === 'io-sulfur-volcanic' ? 0.78
            : 0.0
      ),
    },
    uAtmoLimb: {
      value: config.atmoLimb ?? (phys.atmoPressure >= 0.008 ? clamp(0.14 + phys.atmoPressure * 0.42, 0.14, 0.44) : 0.0),
    },
    uSeedOffset: { value: ((seed % 997) / 997) * 29.0 },

    uHighlandA: { value: toHexColor(THREE, pal.highlandA ?? pal.iceClean ?? pal.sandBright ?? pal.highlandBright, defaults.highlandA) },
    uHighlandB: { value: toHexColor(THREE, pal.highlandB ?? pal.mineralTint ?? pal.sandDark ?? pal.rockBare, defaults.highlandB) },
    uTransitionCol: { value: toHexColor(THREE, pal.transitionCol ?? pal.rockBare ?? pal.iceSalt, defaults.transitionCol) },
    uDarkA: { value: toHexColor(THREE, pal.darkA ?? pal.mareDark, defaults.darkA) },
    uDarkB: { value: toHexColor(THREE, pal.darkB ?? pal.tholinDark ?? pal.iceSalt ?? pal.mareDark, defaults.darkB) },
    uExcavCol: { value: toHexColor(THREE, pal.excavCol ?? pal.iceClean ?? pal.highlandBright, defaults.excavCol) },
    uLavaCol: { value: toHexColor(THREE, pal.lavaCol ?? pal.lavaCore, defaults.lavaCol) },
    uAtmoCol: { value: toHexColor(THREE, pal.atmoCol ?? pal.atmoTint, defaults.atmoCol) },

    uPlume0Center: { value: new THREE.Vector4(p0 ? p0.center[0] : 0, p0 ? p0.center[1] : 0, p0 ? p0.center[2] : 1, p0 ? p0.strength : 0) },
    uPlume0Params: { value: new THREE.Vector4(p0 ? p0.maxR : 0.3, p0 ? p0.coreR : 0.05, p0 ? p0.avoidDir[0] : 1, p0 ? p0.avoidDir[1] : 0) },
    uPlume1Center: { value: new THREE.Vector4(p1 ? p1.center[0] : 0, p1 ? p1.center[1] : 0, p1 ? p1.center[2] : 1, p1 ? p1.strength : 0) },
    uPlume1Params: { value: new THREE.Vector4(p1 ? p1.maxR : 0.3, p1 ? p1.coreR : 0.05, p1 ? p1.avoidDir[0] : 1, p1 ? p1.avoidDir[1] : 0) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PHOTOREAL_WORLD_VERTEX,
    fragmentShader: PHOTOREAL_WORLD_FRAGMENT,
  });

  const geometry = new THREE.SphereGeometry(radius, 128, 92);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = config.name || `photoreal-${archetype}-globe`;
  mesh.userData.nativeTrueFormGlobe = true;
  mesh.userData.photorealV25 = true;
  mesh.userData.photorealArchetype = archetype;
  mesh.userData.photorealUniforms = uniforms;
  mesh.userData.starSpectralClass = phys.starSpectralClass;
  mesh.userData.starTint = starTintHex;

  if (config.airless || phys.atmoPressure < 0.005) {
    mesh.userData.airless = true;
  }

  // 有稀薄/中等大气的行星挂接唯一共享羽化大气底座（BackSide + outerSoft 羽化，零硬胶套！）
  if (phys.atmoPressure >= 0.005 && config.attachAtmosphere !== false) {
    const atmoIntensity = config.atmoIntensity ?? Math.min(0.54, 0.16 + Math.pow(Math.min(1.5, phys.atmoPressure + 0.10 * phys.volcanism), 0.45) * 0.30);
    const atmo = createFeatheredAtmosphereMesh(THREE, radius, {
      color: pal.atmoTint ?? defaults.atmoCol,
      sunsetColor: pal.sunsetTint ?? '#dc8450',
      starSpectralClass: phys.starSpectralClass,
      intensity: atmoIntensity,
      thicknessRatio: config.atmoThicknessRatio ?? 1.044,
      name: `${mesh.name}-atmosphere`,
    });
    mesh.add(atmo);
  }

  return mesh;
}
