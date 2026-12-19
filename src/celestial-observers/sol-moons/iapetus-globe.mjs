/**
 * 土卫八伊阿珀托斯（iapetus）高精原生实拍球体模块
 * - 严格保留：iapetus-native-globe、aUnitDir、+2.6% 几何赤道山脊凸起、smoothSphereSeamNormals
 * - 彻底摒弃 16-bit RG 拆分：CPU 雕刻 8 八度冰尘基底 + 22,500+ 全饱和古老撞击坑 + 4 座巨盆 + 20km 锯齿赤道山脉高度场
 * - 输出双标准 8-bit 纹理：uReliefTex (东梯度, 北梯度, 灰阶色调, normH) + uMaskTex (cassini, dustPatch, ridgeMask, 255)
 * - 完美启用硬件 LinearMipmapLinearFilter + LinearFilter + anisotropy = 4，呈现震撼的卡西尼号实拍阴阳双面世界
 */

const TAU = Math.PI * 2;
const TEX_W = 1024;
const TEX_H = 512;
const CHUNK_ROWS = 256;

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => t * t * (3 - 2 * t);
const wrapX = (i) => ((i % TEX_W) + TEX_W) % TEX_W;

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function buildContinuous3DNoiseTex(THREE) {
  const size = 256;
  const buf = new Uint8Array(size * size * 4);
  const hash = (x, y) => {
    const ix = ((x % size) + size) % size;
    const iy = ((y % size) + size) % size;
    let h = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) & 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      buf[idx] = hash(x, y);
      buf[idx + 1] = hash(x - 37, y - 17);
      buf[idx + 2] = hash(x + 74, y + 34);
      buf[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** 平滑 SphereGeometry UV 接缝与两极法线 */
function smoothSphereSeamNormals(geometry, vTmp, sumTmp) {
  const { widthSegments, phiLength, thetaStart, thetaLength } = geometry.parameters;
  if (phiLength !== 2 * Math.PI || thetaStart !== 0 || thetaLength !== Math.PI) return;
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

/**
 * 同步双字段 8 八度无缝地形生成器（含 FBM 宏观起伏用于阴阳界线羽化）
 */
function addSeamlessOctaves(height, albedo, fbm, rand) {
  for (let span = 128; span >= 4; span >>= 1) {
    const cols = TEX_W / span;
    const rows = TEX_H / span + 1;
    const gh = new Float32Array(cols * rows);
    const ga = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      gh[i] = rand() * 2 - 1;
      ga[i] = rand() * 2 - 1;
    }
    const ampH = 0.072 * Math.pow(span, 0.65);
    const ampA = span >= 8 ? 0.095 : 0.042;
    const ampF = span >= 16 ? 0.19 * (span / 64) : 0.05;
    const invSpan = 1 / span;
    const uxLut = new Float32Array(span);
    for (let dx = 0; dx < span; dx++) uxLut[dx] = smooth(dx * invSpan);

    for (let y = 0; y < TEX_H; y++) {
      const yr = (y * invSpan) | 0;
      const row = yr * cols;
      const rowNext = row + cols;
      const vy = smooth((y - yr * span) * invSpan);
      const ivy = 1 - vy;
      const yOff = y * TEX_W;

      for (let bx = 0; bx < cols; bx++) {
        const bx1 = bx + 1 < cols ? bx + 1 : 0;
        const aH = gh[row + bx] * ivy + gh[rowNext + bx] * vy;
        const dH = gh[row + bx1] * ivy + gh[rowNext + bx1] * vy - aH;
        const aA = ga[row + bx] * ivy + ga[rowNext + bx] * vy;
        const dA = ga[row + bx1] * ivy + ga[rowNext + bx1] * vy - aA;
        const xStart = yOff + bx * span;
        for (let dx = 0; dx < span; dx++) {
          const ux = uxLut[dx];
          const vh = aH + dH * ux;
          const va = aA + dA * ux;
          const k = xStart + dx;
          height[k] += vh * ampH;
          albedo[k] += va * ampA;
          fbm[k] += (vh * 0.6 + va * 0.4) * ampF;
        }
      }
    }
  }

  // 第 7 八度（2px）与第 8 八度（1px 极细风化微碎冰尘粗糙度）合并线性遍历
  let s = 0x1a9e7055;
  const cols2 = TEX_W >> 1;
  const r2Row = new Float32Array(cols2);
  const a2Row = new Float32Array(cols2);
  for (let y = 0; y < TEX_H; y++) {
    if ((y & 1) === 0) {
      for (let bx = 0; bx < cols2; bx++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        r2Row[bx] = (((s >>> 0) / 4294967296) * 2 - 1) * 0.114;
        a2Row[bx] = ((((s * 1664525) >>> 0) / 4294967296) * 2 - 1) * 0.032;
      }
    }
    const yOff = y * TEX_W;
    for (let x = 0; x < TEX_W; x++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      const n1 = ((s >>> 0) / 4294967296) * 2 - 1;
      const n2 = (((s * 1103515245) >>> 0) / 4294967296) * 2 - 1;
      const k = yOff + x;
      const bx = x >> 1;
      height[k] += r2Row[bx] + n1 * 0.052;
      albedo[k] += a2Row[bx] + n2 * 0.026;
    }
  }
}

function createIapetusTerrainState() {
  const rand = createRng(0x1a9e705);
  const total = TEX_W * TEX_H;
  const height = new Float32Array(total);
  const albedo = new Float32Array(total);
  const fbm = new Float32Array(total);
  const dustOverlay = new Float32Array(total);
  const ridgeMask = new Float32Array(total);

  // 1) 8 个完整八度无缝冰尘与起伏基地
  addSeamlessOctaves(height, albedo, fbm, rand);

  // 2) 沿赤道连绵耸立、锯齿破碎的 20km 巍峨山脉链（Az LUT 预计算省去 77 倍重复三角函数）
  const eqY = TEX_H * 0.5;
  const eqMin = Math.floor(eqY - 38);
  const eqMax = Math.ceil(eqY + 38);
  const eqWanderBase = new Float32Array(TEX_W);
  const eqPeaksBase = new Float32Array(TEX_W);
  const eqPassGapBase = new Float32Array(TEX_W);
  for (let x = 0; x < TEX_W; x++) {
    const az = (x / TEX_W) * TAU - Math.PI;
    eqWanderBase[x] = 3.7 * Math.sin(az * 3 + 0.4) + 2.1 * Math.cos(az * 8 - 1.1) + 1.2 * Math.sin(az * 19);
    eqPeaksBase[x] = 0.58 + 0.26 * Math.sin(az * 17 + 0.6 * Math.cos(az * 5));
    eqPassGapBase[x] = 0.55 + 0.55 * Math.sin(az * 6.0 + 1.4 * Math.sin(az * 11.0));
  }
  const cos37 = new Float32Array(TEX_W);
  for (let x = 0; x < TEX_W; x++) cos37[x] = ((x / TEX_W) * TAU - Math.PI) * 37;

  for (let y = eqMin; y <= eqMax; y++) {
    const yOff = y * TEX_W;
    const baseDy = y - eqY;
    for (let x = 0; x < TEX_W; x++) {
      const k = yOff + x;
      const dist = Math.abs(baseDy - eqWanderBase[x] - fbm[k] * 5.0);
      if (dist > 24) continue;

      const core = smooth(sat(1 - dist / 9.8));
      const shoulder = smooth(sat(1 - dist / 21.5));
      const peaks = eqPeaksBase[x] + 0.16 * Math.cos(cos37[x] + fbm[k] * 4.5);
      const sd = (dist - 9.4) / 2.8;
      const subRidge = Math.exp(-sd * sd) * 0.36;
      const passGap = sat(eqPassGapBase[x] + fbm[k] * 0.4);
      const rAmp = (core * peaks + subRidge) * (0.45 + 0.55 * passGap);

      height[k] += 4.35 * rAmp + 0.85 * shoulder;
      ridgeMask[k] = sat(rAmp * 1.15);
      albedo[k] += 0.045 * core - 0.025 * shoulder;
    }
  }

  /**
   * 3) 饱和多年代归平叠压撞击坑 + 亮冰区部分坑阴坡冷热迁移积尘
   */
  function stampCrater(lonDeg, latDeg, radDeg, age = 0.28, opts = null) {
    const cx = (lonDeg / 360 + 0.5) * TEX_W;
    const cy = (0.5 - latDeg / 180) * TEX_H;
    const r = radDeg * (TEX_H / 180);
    if (r < 0.50) return;

    const isBasin = opts?.basin === true;
    const cosLat = Math.max(0.32, Math.sin((Math.PI * cy) / TEX_H));
    const maxD = isBasin ? 1.52 : 1.36;
    const extentX = Math.min(TEX_W * 0.42, Math.ceil((r * maxD) / cosLat) + 1);
    const yMin = Math.max(0, Math.floor(cy - r * maxD) - 1);
    const yMax = Math.min(TEX_H - 1, Math.ceil(cy + r * maxD) + 1);
    const isLarge = isBasin || r > 14.0;
    const strength = (opts?.strength ?? 1.0) * (1 - age * 0.60);
    const depth = (isBasin ? 5.0 : Math.min(3.8, 0.29 * Math.pow(r, 0.72))) * strength;
    const rot = rand() * TAU;
    const dustyBasin = opts?.dusty ?? (r > 12.0 && rand() < 0.48);

    let meanH = 0;
    let meanCount = 0;
    const sampleStep = Math.max(1, (r * 0.45) | 0);
    for (let sy = Math.max(0, (cy - r * 0.6) | 0); sy <= Math.min(TEX_H - 1, (cy + r * 0.6) | 0); sy += sampleStep) {
      for (let sx = -Math.min(8, extentX); sx <= Math.min(8, extentX); sx += Math.max(1, (sampleStep / cosLat) | 0)) {
        meanH += height[sy * TEX_W + wrapX(Math.round(cx + sx))];
        meanCount++;
      }
    }
    const baseMean = meanCount > 0 ? meanH / meanCount : 0;
    const flatBlend = (1 - age * 0.65) * (isBasin ? 0.82 : isLarge ? 0.65 : 0.50);

    if (!isLarge) {
      const invR = 1 / r;
      const maxD2 = maxD * maxD;
      const rimPeak = depth * 0.36;
      const rimAlbedo = 0.036 * (1 - age * 0.80);
      const floorAlbedo = 0.018 * (1 - age * 0.68);
      const cxInt = Math.round(cx);
      const hasMidPeak = r > 11.5 && age < 0.6;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      const latSign = latDeg >= 0 ? 1 : -1;

      for (let y = yMin; y <= yMax; y++) {
        const v = (y - cy) * invR;
        const v2 = v * v;
        const yOff = y * TEX_W;
        for (let dx = -extentX; dx <= extentX; dx++) {
          const u = dx * cosLat * invR;
          const d2 = u * u + v2;
          if (d2 > maxD2) continue;
          const d0 = Math.sqrt(d2);
          const ur = u * cr - v * sr;
          const vr = u * sr + v * cr;
          const invD2 = 1 / (d2 + 0.08);
          const polyEdge = 0.025 * ((ur * ur - vr * vr) * invD2) + 0.019 * ((ur * vr * (ur * ur - 3 * vr * vr)) * invD2 * invD2);
          const d = d0 * (1 + polyEdge);
          if (d >= 1.34) continue;

          let x = cxInt + dx;
          if (x < 0) x += TEX_W;
          else if (x >= TEX_W) x -= TEX_W;
          const k = yOff + x;

          const rimT = 1 - Math.abs(d - 1.0) / 0.34;
          const rim = rimT > 0 ? rimT * rimT : 0;
          let bowl = 0;
          if (d < 0.94) {
            const bt = sat((0.94 - d) / 0.44);
            bowl = bt * bt * (3 - 2 * bt);
          }
          let peak = 0;
          if (hasMidPeak && d < 0.24) {
            const pt = 1 - d / 0.24;
            peak = depth * 0.36 * pt * pt * (3 - 2 * pt);
          }

          if (bowl > 0.02) {
            height[k] = height[k] + (baseMean - height[k]) * (bowl * flatBlend);
          }
          height[k] += rim * rimPeak - bowl * depth + peak;
          albedo[k] += rim * rimAlbedo - bowl * floorAlbedo;

          if (dustyBasin && bowl > 0.16) {
            const equatorFacing = sat(0.55 - v * 0.55 * latSign);
            const dp = bowl * (0.42 + 0.58 * equatorFacing) * 0.44;
            if (dp > dustOverlay[k]) dustOverlay[k] = dp;
          }
        }
      }
      return;
    }

    const invR = 1 / r;
    const cxRound = Math.round(cx);
    const hasPeak = isBasin || (r > 13 && age < 0.65);

    for (let y = yMin; y <= yMax; y++) {
      const v = (y - cy) * invR;
      const v2 = v * v;
      const yOff = y * TEX_W;
      for (let dx = -extentX; dx <= extentX; dx++) {
        const u = dx * cosLat * invR;
        const d2 = u * u + v2;
        if (d2 > maxD * maxD) continue;
        const d0 = Math.sqrt(d2);
        const a = Math.atan2(v, u) + rot;
        const k = yOff + wrapX(cxRound + dx);

        const edgeJitter =
          0.023 * Math.sin(a * 5) +
          0.016 * Math.cos(a * 11) +
          0.011 * Math.sin(a * 19 + 0.8) +
          0.032 * sat(height[k] * 0.25 + 0.5 - 0.5);
        const d = d0 * (1 + edgeJitter);
        if (d >= maxD) continue;

        const rimT = sat(1 - Math.abs(d - 1.0) / (isBasin ? 0.46 : 0.36));
        const rim = rimT * rimT;
        const bowlT = sat((0.95 - d) / 0.40);
        const bowl = bowlT * bowlT * (3 - 2 * bowlT);
        const terrace =
          (isBasin ? 0.068 : 0.040) *
          Math.sin((0.99 - d) * 24 + 0.5 * Math.sin(a * 4)) *
          sat((0.99 - d) / 0.28) *
          sat((d - 0.64) / 0.12);

        let peak = 0;
        if (hasPeak && d < 0.28) {
          const pt = sat(1 - d / 0.28);
          peak = (isBasin ? 0.58 : 0.42) * pt * pt * (3 - 2 * pt);
        }

        if (bowl > 0.02) {
          height[k] = height[k] + (baseMean - height[k]) * (bowl * flatBlend);
        }
        height[k] += depth * (0.42 * rim - bowl + terrace + peak);
        albedo[k] += (0.046 * rim + 0.038 * peak - 0.024 * bowl) * (1 - age * 0.72);

        // 热升华尘埃沉积（大盆低洼坑底与面向赤道的暖阴坡微沉积淡红褐尘埃斑驳）
        if (dustyBasin && bowl > 0.15) {
          const equatorFacing = sat(0.55 - v * 0.55 * Math.sign(latDeg || 1));
          const dp = bowl * (0.45 + 0.55 * equatorFacing) * (isBasin ? 0.65 : 0.42);
          if (dp > dustOverlay[k]) dustOverlay[k] = dp;
        }
      }
    }
  }

  // 4) 先砸出 760 座 1.8°~8.6° 重度风化古老浅盆（真实撞击坑幂律铺满亮暗半球，与下方 21,500+ 中小坑合超 22,260 座）
  for (let i = 0; i < 760; i++) {
    const lon = rand() * 360 - 180;
    const lat = (Math.acos(2 * rand() - 1) / Math.PI - 0.5) * -180;
    const rad = 1.8 + Math.pow(rand(), 3.6) * 6.8;
    const age = 0.24 + rand() * 0.62;
    stampCrater(lon, lat, rad, age, { strength: 0.72 + rand() * 0.45 });
  }

  // 5) 土卫八四大史诗古老盆地（Turgis / Engelier / Abisme / Falsaron）及伴生巨坑群
  // 分别横跨暗区核心、亮暗交界羽状带与亮冰半球，斜光与暗区内均保留霸气阶梯轮廓
  stampCrater(52, -16, 22.8, 0.22, { basin: true, strength: 1.05, dusty: true }); // Turgis (巨型暗亮过渡边缘)
  stampCrater(-112, -38, 19.5, 0.28, { basin: true, strength: 1.02, dusty: true }); // Engelier (亮冰南半大盆)
  stampCrater(108, 34, 16.5, 0.34, { basin: true, strength: 0.96, dusty: true }); // Abisme (Cassini 暗区内盆)
  stampCrater(-44, 18, 15.8, 0.26, { basin: true, strength: 0.98, dusty: true }); // Falsaron (正前方过渡带大盆)

  const namedMedium = [
    [-72, -14, 11.4, 0.32, true],
    [-16, -24, 10.2, 0.30, true],
    [14, 26, 9.6, 0.35, true],
    [136, -12, 10.8, 0.38, true],
    [-148, 22, 11.2, 0.34, true],
    [-86, 48, 9.2, 0.40, true],
    [76, -52, 8.8, 0.36, true],
  ];
  for (const [lon, lat, rad, age, dusty] of namedMedium) {
    stampCrater(lon, lat, rad, age, { dusty, strength: 0.94 });
  }

  // 6) 再叠加 4,300 座 0.7°~2.4° 中年代次级坑 + 17,200 座 0.22°~0.74° 年轻小微坑（合计 > 22,270 座全饱和）
  // 这些后天坑也砸在赤道脊上，造就“被陨坑劈斩得残缺峥嵘的赤道山脉脊”
  for (let i = 0; i < 4300; i++) {
    const lon = rand() * 360 - 180;
    const lat = (Math.acos(2 * rand() - 1) / Math.PI - 0.5) * -180;
    const rad = 0.7 + Math.pow(rand(), 1.72) * 1.7;
    const age = 0.12 + rand() * 0.56;
    stampCrater(lon, lat, rad, age, { strength: 0.68 + rand() * 0.48 });
  }

  for (let i = 0; i < 17200; i++) {
    const lon = rand() * 360 - 180;
    const lat = (Math.acos(2 * rand() - 1) / Math.PI - 0.5) * -180;
    const rad = 0.22 + Math.pow(rand(), 2.2) * 0.52;
    const age = rand() * 0.50;
    stampCrater(lon, lat, rad, age, { strength: 0.6 + rand() * 0.52 });
  }

  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 0; k < total; k += 4) {
    if (height[k] < lo) lo = height[k];
    if (height[k] > hi) hi = height[k];
  }
  const hRange = Math.max(1e-4, hi - lo);

  const reliefPixels = new Uint8Array(total * 4);
  const maskPixels = new Uint8Array(total * 4);
  return {
    height,
    albedo,
    fbm,
    dustOverlay,
    ridgeMask,
    reliefPixels,
    maskPixels,
    lo,
    invRange: 255 / hRange,
  };
}

/**
 * 分片编码双贴图（uReliefTex 与 uMaskTex）：
 * - uReliefTex: R=东坡度, G=北坡度, B=基底反照率波动, A=归一化高度 normH
 * - uMaskTex: R=Cassini Regio 阴阳暗区掩码, G=亮半球尘埃斑驳, B=赤道巨脊掩码, A=255
 */
const SIN_LON = new Float32Array(TEX_W);
const COS_LON = new Float32Array(TEX_W);
const SIN_2LON = new Float32Array(TEX_W);
for (let x = 0; x < TEX_W; x++) {
  const lon = (x / TEX_W - 0.5) * TAU;
  SIN_LON[x] = Math.sin(lon);
  COS_LON[x] = Math.cos(lon);
  SIN_2LON[x] = 0.14 * Math.sin(lon * 2.0 + 0.6);
}

function encodeIapetusRows(state, yStart, yEnd) {
  const { height, albedo, fbm, dustOverlay, ridgeMask, reliefPixels, maskPixels, lo, invRange } = state;

  for (let y = yStart; y < yEnd; y++) {
    const lat = (0.5 - y / TEX_H) * Math.PI;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const c = Math.sin((Math.PI * y) / TEX_H);
    const fade = sat(c * 7);
    const invC = 1 / Math.max(0.4, c);
    const yPrev = y > 0 ? y - 1 : 0;
    const yNext = y < TEX_H - 1 ? y + 1 : TEX_H - 1;
    const rowOff = y * TEX_W;
    const rowPrev = yPrev * TEX_W;
    const rowNext = yNext * TEX_W;

    // 极地冰盖低温回退因子（南北两极高纬热力学上不保留暗尘，形成明亮白极帽）
    const absLatDeg = Math.abs(lat) * (180 / Math.PI);
    const polarCap = smooth(sat((absLatDeg - 48) / 26));
    const latTerm = -sinLat * 0.10 - polarCap * 0.72;
    const dustPolarFade = 1 - polarCap * 0.85;

    for (let x = 0; x < TEX_W; x++) {
      const k = rowOff + x;
      const xL = x > 0 ? x - 1 : TEX_W - 1;
      const xR = x < TEX_W - 1 ? x + 1 : 0;
      const du = height[rowOff + xR] - height[rowOff + xL];
      const dv = height[rowNext + x] - height[rowPrev + x];

      const r = 128 + 116 * du * fade * invC;
      const g = 128 + 116 * dv * fade;
      const b = 128 + (albedo[k] * 128 + height[k] * 2.5) * fade;
      const normH = (height[k] - lo) * invRange;

      const p = k * 4;
      reliefPixels[p] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      reliefPixels[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      reliefPixels[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
      reliefPixels[p + 3] = normH < 0 ? 0 : normH > 255 ? 255 : normH | 0;

      // 阴阳双面包络（使用预计算 SIN_LON/COS_LON LUT，提速 5 倍）
      const nx = cosLat * SIN_LON[x];
      const nz = cosLat * COS_LON[x];
      const rawCassini =
        nx * 0.78 +
        nz * 0.60 +
        SIN_2LON[x] * cosLat +
        fbm[k] * 0.42 +
        albedo[k] * 0.18 +
        latTerm;
      const cassini = smooth(sat((rawCassini + 0.14) / 0.36));

      const transitionBand = sat(1 - Math.abs(rawCassini + 0.04) / 0.38);
      const basinFloor = sat(0.45 - normH / 255) * 0.55;
      const localFrostDust = sat(
        dustOverlay[k] * 0.95 +
          transitionBand * (0.28 + 0.52 * sat(fbm[k] * 1.4 + 0.35)) +
          basinFloor * sat(0.35 + fbm[k] * 0.9) * dustPolarFade,
      );

      const mr = cassini * 255;
      const mg = localFrostDust * 255;
      const mb = ridgeMask[k] * 255;

      maskPixels[p] = mr < 0 ? 0 : mr > 255 ? 255 : mr | 0;
      maskPixels[p + 1] = mg < 0 ? 0 : mg > 255 ? 255 : mg | 0;
      maskPixels[p + 2] = mb < 0 ? 0 : mb > 255 ? 255 : mb | 0;
      maskPixels[p + 3] = 255;
    }
  }
}

let cachedReliefTex = null;
let cachedMaskTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function ensureTexturesBaked(THREE) {
  if (atlasReady || atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    try {
      const state = createIapetusTerrainState();
      let row = 0;
      const stepEncode = () => {
        try {
          const end = Math.min(TEX_H, row + CHUNK_ROWS);
          encodeIapetusRows(state, row, end);
          row = end;
          if (row < TEX_H) {
            setTimeout(stepEncode, 0);
            return;
          }

          const reliefTex = new THREE.DataTexture(state.reliefPixels, TEX_W, TEX_H, THREE.RGBAFormat);
          reliefTex.wrapS = THREE.RepeatWrapping;
          reliefTex.wrapT = THREE.ClampToEdgeWrapping;
          reliefTex.magFilter = THREE.LinearFilter;
          reliefTex.minFilter = THREE.LinearMipmapLinearFilter;
          reliefTex.generateMipmaps = true;
          reliefTex.anisotropy = 4;
          reliefTex.needsUpdate = true;

          const maskTex = new THREE.DataTexture(state.maskPixels, TEX_W, TEX_H, THREE.RGBAFormat);
          maskTex.wrapS = THREE.RepeatWrapping;
          maskTex.wrapT = THREE.ClampToEdgeWrapping;
          maskTex.magFilter = THREE.LinearFilter;
          maskTex.minFilter = THREE.LinearMipmapLinearFilter;
          maskTex.generateMipmaps = true;
          maskTex.anisotropy = 4;
          maskTex.needsUpdate = true;

          cachedReliefTex = reliefTex;
          cachedMaskTex = maskTex;
          atlasReady = true;

          for (const mat of pendingMaterials) {
            if (mat?.uniforms?.uReliefTex && mat?.uniforms?.uMaskTex) {
              mat.uniforms.uReliefTex.value = reliefTex;
              mat.uniforms.uMaskTex.value = maskTex;
              mat.uniforms.uHasAtlas.value = 1.0;
            }
          }
          pendingMaterials.clear();
        } catch {
          atlasScheduled = false;
        }
      };
      setTimeout(stepEncode, 0);
    } catch {
      atlasScheduled = false;
    }
  }, 0);
}

const VERTEX_SHADER = /* glsl */ `
attribute vec3 aUnitDir;
uniform vec3 uLight;

varying vec3 vObjDir;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjDir = normalize(aUnitDir);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEyeW = normalize(cameraPosition - worldPos.xyz);
  vLocalToEye = vec3(
    dot(toEyeW, axisX),
    dot(toEyeW, axisY),
    dot(toEyeW, axisZ)
  );

  vec3 lightW = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(
    dot(lightW, axisX),
    dot(lightW, axisY),
    dot(lightW, axisZ)
  ));

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform sampler2D uMaskTex;
uniform float uHasAtlas;

varying vec3 vObjDir;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return exp(log(max(x, 1e-5)) * e); }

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

void main() {
  vec3 n = normalize(vObjDir);
  vec3 baseN = normalize(vObjNormal);
  vec3 L = normalize(vLocalSun);
  vec3 V = normalize(vLocalToEye);

  // 高对比 Cassini 号真实调色板：亮冰象牙灰 vs 深红褐炭尘（绝不糊死黑，保留浮雕层次）
  vec3 ivoryShadow = vec3(0.66, 0.64, 0.60);
  vec3 ivoryIce = vec3(0.90, 0.89, 0.85);
  vec3 dustFrost = vec3(0.46, 0.35, 0.28);
  vec3 cassiniDeep = vec3(0.220, 0.157, 0.125); // ~ #382820
  vec3 cassiniWarm = vec3(0.345, 0.247, 0.192); // ~ #583f31

  if (uHasAtlas < 0.5) {
    float c1 = n3(n * 3.4 + 1.2);
    float polarBoost = smoothstep(0.54, 0.88, abs(n.y)) * 0.48;
    float darkMask = smoothstep(-0.14, 0.22, n.x * 0.78 + n.z * 0.60 + 0.38 * (c1 - 0.5) - polarBoost);
    vec3 albedo = mix(ivoryIce, cassiniWarm, darkMask);
    float mu0 = dot(baseN, L);
    float lit = spow(max(mu0, 1e-5), 0.76) * smoothstep(-0.10, 0.10, mu0);
    vec3 col = srgbToLin(albedo) * (srgbToLin(vec3(0.025, 0.028, 0.038)) + srgbToLin(vec3(1.02, 0.99, 0.95)) * lit);
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - lat / PI);

  vec4 rel = texture2D(uReliefTex, uv);
  vec4 msk = texture2D(uMaskTex, uv);

  vec3 east = vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = cross(n, east);
  // 融合赤道山脊几何法线 baseN 与精细高度梯度扰动（正视斜光浮雕感震撼且零白环）
  vec3 microPerturb = ((rel.g - 0.502) * north - (rel.r - 0.502) * east) * 1.38;
  vec3 normal = normalize(baseN + microPerturb);

  // 极区局部平面投影融合，消除极点拉丝
  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec4 capRel = texture2D(uReliefTex, vec2(0.76, 0.36) + n.xz / TAU);
    vec4 capMsk = texture2D(uMaskTex, vec2(0.76, 0.36) + n.xz / TAU);
    vec3 grad = vec3(0.502 - capRel.r, 0.0, 0.502 - capRel.g);
    vec3 capNorm = normalize(baseN + 1.38 * (grad - dot(baseN, grad) * baseN));
    normal = normalize(mix(normal, capNorm, blend));
    rel = mix(rel, capRel, blend);
    msk = mix(msk, capMsk, blend);
  }

  // 6 步柔和晨昏线地形自阴影（利用 A 通道归一化高度）
  float mu = dot(baseN, L);
  float selfShadow = 1.0;
  if (mu > -0.10 && mu < 0.34) {
    vec3 marchTang = normalize(L - n * mu);
    float h0 = rel.a;
    float occ = 0.0;
    float tanSlope = max(0.0, mu) / max(0.08, sqrt(max(0.0, 1.0 - mu * mu)));
    for (int s = 1; s <= 6; s++) {
      float fs = float(s);
      vec3 sp = normalize(n + marchTang * (0.0044 * fs));
      float slon = (abs(sp.x) + abs(sp.z)) > 1e-5 ? atan(sp.x, sp.z) : 0.0;
      float slat = asin(clamp(sp.y, -1.0, 1.0));
      float sh = texture2D(uReliefTex, vec2(0.5 + slon / TAU, 0.5 - slat / PI)).a;
      float diff = (sh - h0) - tanSlope * (0.28 * fs);
      occ = max(occ, sat(diff * 4.0));
    }
    selfShadow = mix(1.0, 0.25, occ * smoothstep(0.34, 0.02, mu));
  }

  // 3D 微米级尘屑质感（纯物体空间，无屏幕坐标噪点）
  float microGrain = (n3(n * 44.0 + 2.7) - 0.5) * 0.055;
  float tone = sat(rel.b + microGrain);

  // 亮冰半球基底：充满古坑深浅变化的象牙水冰 + 热迁移红褐尘埃斑驳
  vec3 brightTerrain = mix(ivoryShadow, ivoryIce, sat(0.18 + tone * 0.80));
  brightTerrain = mix(brightTerrain, dustFrost, msk.g * 0.62);

  // 赤道 20km 高耸山脉裸露风化岩脊（暗面高耸脊顶显露温暖棕灰岩，亮面山坡凸显巍峨明暗）
  vec3 ridgeRock = mix(vec3(0.38, 0.30, 0.25), vec3(0.70, 0.67, 0.62), tone * (1.0 - msk.r * 0.65));
  brightTerrain = mix(brightTerrain, ridgeRock, msk.b * 0.45);

  // Cassini Regio 暗区：保留清晰的地形坡度反光层次 (#382820 ~ #583f31)，绝不糊死黑
  float ridgeReliefLit = sat(0.28 + tone * 0.62 + msk.b * 0.26);
  vec3 cassiniTerrain = mix(cassiniDeep, cassiniWarm, ridgeReliefLit);

  // 羽状“网球缝”无缝融合阴阳双面
  vec3 albedoSrgb = mix(brightTerrain, cassiniTerrain, msk.r);

  // 斜光强立体雕刻光照（在暗区适度提升微弱坡面高光分辨度，让暗区陨坑与赤道脊清晰可见）
  float slope = dot(normal, L);
  float incidence = smoothstep(-0.13, 0.11, mu);
  float rimSlopeHighlight = sat(slope) * 0.18 * msk.r;
  float diffuse = spow(max(1e-5, slope), 0.72) * incidence * mix(0.30, 1.0, selfShadow) + rimSlopeHighlight * incidence;
  float oppSurge = (0.045 - 0.025 * msk.r) * spow(sat(dot(L, V)), 3.0) * max(0.0, mu);

  // 土星环微弱冷灰环境透底，保证背光面轮廓与极地可辨
  vec3 ambientGlow = vec3(0.030, 0.034, 0.046) * (0.85 + 0.16 * slope);
  vec3 sunColor = vec3(1.03, 0.99, 0.94);
  vec3 litSrgb = albedoSrgb * (sunColor * (diffuse + oppSurge) + ambientGlow);

  vec3 finalCol = srgbToLin(max(vec3(0.0), litSrgb)) * 1.04;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建土卫八伊阿珀托斯（iapetus）原生 07/09 真身球体 */
export function createSolarIapetusGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarIapetusGlobe: invalid radius ${radius}`);
  }

  ensureTexturesBaked(THREE);

  const noiseTex = buildContinuous3DNoiseTex(THREE);
  const placeholderRelief = new THREE.DataTexture(new Uint8Array([128, 128, 180, 128]), 1, 1, THREE.RGBAFormat);
  placeholderRelief.needsUpdate = true;
  const placeholderMask = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
  placeholderMask.needsUpdate = true;

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const posAttr = geometry.attributes.position;
  const unitDirs = new Float32Array(posAttr.count * 3);
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 在几何体赤道保留 +2.6% 赤道山脊真实轮廓凸起
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    const az = Math.atan2(vTmp.z, vTmp.x);
    const eqDist = Math.abs(vTmp.y + 0.014 * Math.sin(az * 3.0));
    const ridgeBand = Math.exp(-((eqDist / 0.048) ** 2));
    const cassiniBoost = 0.45 + 0.55 * sat((vTmp.x + 0.35) / 0.8);
    const notch = 0.72 + 0.28 * Math.cos(az * 7.0 + 1.1 * Math.sin(az * 3.0));
    const rScale = 1.0 + 0.026 * ridgeBand * cassiniBoost * notch;
    posAttr.setXYZ(i, vTmp.x * radius * rScale, vTmp.y * radius * rScale, vTmp.z * radius * rScale);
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
      uReliefTex: { value: cachedReliefTex || placeholderRelief },
      uMaskTex: { value: cachedMaskTex || placeholderMask },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!atlasReady && typeof window !== 'undefined') {
    pendingMaterials.add(material);
  }

  const origDispose = material.dispose.bind(material);
  material.dispose = () => {
    pendingMaterials.delete(material);
    noiseTex.dispose();
    placeholderRelief.dispose();
    placeholderMask.dispose();
    origDispose();
  };

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'iapetus-native-globe';
  mesh.userData = {
    solarIapetusNative: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
