/**
 * 土卫一（Mimas）高精原生实拍球体模块
 * - 基于 sir3-iii 满分标杆架构：CPU Float32Array 高精度雕刻 8 八度冰尘基底 + 22,600+ 全饱和多年代撞击坑
 * - 中心差分预计算平滑切线梯度编码为标准 8-bit RGBA 浮雕纹理 uReliefTex，彻底杜绝 16-bit Mipmap 进位白环/黑洞 BUG
 * - 安全启用硬件 LinearMipmapLinearFilter + LinearFilter + anisotropy = 4，保留 Herschel 巨盆地与全饱和老化水冰质感
 */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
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
  const count = size * size;
  const buf = new Uint8Array(count * 4);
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
      // 与片元 n3 严格 (37, 17) Z 切片对齐，保证 3D 连续平滑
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

/**
 * 同步双字段无缝值噪声八度叠加：经度周期闭合，极区平滑
 */
function addSeamlessOctaves(height, albedo, rand) {
  // 1) step = 128 -> 4（6 个网格双线性八度，预计算 smooth(ux) LUT，同步写入 height 与 albedo）
  for (let span = 128; span >= 4; span >>= 1) {
    const cols = TEX_W / span;
    const rows = TEX_H / span + 1;
    const gh = new Float32Array(cols * rows);
    const ga = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      gh[i] = rand() * 2 - 1;
      ga[i] = rand() * 2 - 1;
    }
    const ampH = 0.068 * Math.pow(span, 0.64);
    const ampA = span >= 8 ? 0.082 : 0.036;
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
          height[xStart + dx] += (aH + dH * ux) * ampH;
          albedo[xStart + dx] += (aA + dA * ux) * ampA;
        }
      }
    }
  }

  // 2) 第 7 八度（2px）与第 8 八度（1px 微碎冰尘粗糙颗粒），单次线性遍历合并完成
  let s = 0x91e10da5;
  const cols2 = TEX_W >> 1;
  const r2Row = new Float32Array(cols2);
  const a2Row = new Float32Array(cols2);
  for (let y = 0; y < TEX_H; y++) {
    if ((y & 1) === 0) {
      for (let bx = 0; bx < cols2; bx++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        r2Row[bx] = (((s >>> 0) / 4294967296) * 2 - 1) * 0.106;
        a2Row[bx] = ((((s * 1664525) >>> 0) / 4294967296) * 2 - 1) * 0.028;
      }
    }
    const yOff = y * TEX_W;
    for (let x = 0; x < TEX_W; x++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      const n1 = ((s >>> 0) / 4294967296) * 2 - 1;
      const n2 = (((s * 1103515245) >>> 0) / 4294967296) * 2 - 1;
      const k = yOff + x;
      const bx = x >> 1;
      height[k] += r2Row[bx] + n1 * 0.055;
      albedo[k] += a2Row[bx] + n2 * 0.024;
    }
  }
}

function createMimasTerrainState() {
  const rand = createRng(0x4d494d41);
  const total = TEX_W * TEX_H;
  const height = new Float32Array(total);
  const albedo = new Float32Array(total);
  const minH = new Float32Array(total);

  // 8 个完整八度无缝冰尘基底起伏（一直到 1px 微碎冰尘，告别光滑水泥底）
  addSeamlessOctaves(height, albedo, rand);

  // 古老断裂带与凹槽（Mimas 南半球与赤道古老槽沟 Chasmata，柔和真实）
  const rifts = [
    { lon: -65, lat: -18, spanLon: 52, amp: 0.72, tilt: 0.34 },
    { lon: -125, lat: 14, spanLon: 44, amp: 0.56, tilt: -0.28 },
    { lon: 118, lat: -26, spanLon: 48, amp: 0.62, tilt: 0.25 },
  ];
  for (let ri = 0; ri < rifts.length; ri++) {
    const rf = rifts[ri];
    const cx = (rf.lon / 360 + 0.5) * TEX_W;
    const cy = (0.5 - rf.lat / 180) * TEX_H;
    const halfSpan = (rf.spanLon / 360) * TEX_W;
    const yMin = Math.max(0, Math.floor(cy - 44));
    const yMax = Math.min(TEX_H - 1, Math.ceil(cy + 44));
    for (let y = yMin; y <= yMax; y++) {
      const yOff = y * TEX_W;
      for (let dx = -Math.ceil(halfSpan); dx <= Math.ceil(halfSpan); dx++) {
        const x = wrapX(Math.round(cx + dx));
        const k = yOff + x;
        const edgeT = Math.abs(dx) / halfSpan;
        const fade = sat(1 - edgeT * edgeT);
        if (fade <= 0) continue;
        const path =
          y - cy - dx * rf.tilt + 8 * Math.sin(dx * 0.068) + 2.8 * Math.cos(dx * 0.18) + height[k] * 1.1;
        const distG = Math.abs(path);
        if (distG < 12) {
          const trough = smooth(sat(1 - distG / 3.8));
          const shoulder = smooth(sat(1 - Math.abs(distG - 5.2) / 3.4));
          height[k] += fade * (0.48 * shoulder - 1.35 * trough) * rf.amp;
          albedo[k] -= fade * 0.032 * trough * rf.amp;
        }
      }
    }
  }

  /**
   * 通用多年代归平叠压撞击坑
   * - age in [0, 1]：老坑（age 大）深度大幅扁平、坑缘圆滑且几乎不改色
   * - 小坑走无 atan2 快速径向，中大坑带多谐波碎缘与柔和台阶壁
   * - 绝不涂黑坑底/不涂死白外环，一切立体感交由 CPU 中心差分法线 + 斜光自然雕刻
   */
  function stampCrater(lonDeg, latDeg, radDeg, age = 0.25, opts = null) {
    const cx = (lonDeg / 360 + 0.5) * TEX_W;
    const cy = (0.5 - latDeg / 180) * TEX_H;
    const r = radDeg * (TEX_H / 180);
    if (r < 0.50) return;

    const isHerschel = opts?.herschel === true;
    const cosLat = Math.max(0.32, Math.sin((Math.PI * cy) / TEX_H));
    const maxD = isHerschel ? 1.56 : 1.36;
    const extentX = Math.min(TEX_W * 0.42, Math.ceil((r * maxD) / cosLat) + 1);
    const yMin = Math.max(0, Math.floor(cy - r * maxD) - 1);
    const yMax = Math.min(TEX_H - 1, Math.ceil(cy + r * maxD) + 1);

    const isLarge = isHerschel || r > 14.0;
    const strength = (opts?.strength ?? 1.0) * (1 - age * 0.62);
    const depth = (isHerschel ? 5.6 : Math.min(3.8, 0.28 * Math.pow(r, 0.72))) * strength;
    const rot = rand() * TAU;

    // 采样局部基底平均高程用于坑底“归平覆写”（老地形被新坑覆盖后平滑重塑）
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
    const flatBlend = (1 - age * 0.65) * (isHerschel ? 0.88 : isLarge ? 0.68 : 0.52);

    // 高速路径：所有中小坑及中大浅盆（r <= 18px）使用免 atan2 切比雪夫多叶碎缘
    if (!isLarge) {
      const invR = 1 / r;
      const maxD2 = maxD * maxD;
      const rimPeak = depth * 0.36;
      const rimAlbedo = 0.036 * (1 - age * 0.82);
      const floorAlbedo = 0.014 * (1 - age * 0.7);
      const cxInt = Math.round(cx);
      const hasMidPeak = r > 11.5 && age < 0.6;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);

      for (let y = yMin; y <= yMax; y++) {
        const v = (y - cy) * invR;
        const v2 = v * v;
        const yOff = y * TEX_W;
        for (let dx = -extentX; dx <= extentX; dx++) {
          const u = dx * cosLat * invR;
          const d2 = u * u + v2;
          if (d2 > maxD2) continue;
          const d0 = Math.sqrt(d2);
          // 用旋转后切比雪夫多项式构建非圆形天然碎缘，省去 atan2 + 3 次 sin/cos
          const ur = u * cr - v * sr;
          const vr = u * sr + v * cr;
          const invD2 = 1 / (d2 + 0.08);
          const polyEdge = 0.024 * ((ur * ur - vr * vr) * invD2) + 0.018 * ((ur * vr * (ur * ur - 3 * vr * vr)) * invD2 * invD2);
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
        }
      }
      return;
    }

    // 中大型撞击坑 & Herschel 史诗级多阶梯盆地
    const invR = 1 / r;
    const cxRound = Math.round(cx);
    const hasPeak = isHerschel || (r > 13 && age < 0.65);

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

        // 多谐波自然破碎坑缘
        const edgeJitter =
          0.021 * Math.sin(a * 5) +
          0.015 * Math.cos(a * 11) +
          0.010 * Math.sin(a * 19 + 0.7) +
          0.032 * sat(height[k] * 0.25 + 0.5 - 0.5);
        const d = d0 * (1 + edgeJitter);
        if (d >= maxD) continue;

        if (isHerschel) {
          // 宽阔柔和的外缘溅射坡（绝无死白环）
          const outerSlopeT = sat(1 - Math.abs(d - 1.02) / 0.52);
          const outerRim = outerSlopeT * outerSlopeT * (0.85 + 0.15 * Math.cos(a * 7));

          // 3 级宽缓阶梯滑坡内壁
          const wallZone = sat((1.0 - d) / 0.34) * sat((d - 0.58) / 0.08);
          const terrace = 0.075 * Math.sin((1.0 - d) * 28 + 0.5 * Math.sin(a * 4)) * wallZone;

          // 平滑下凹的大盆地坑底
          const bowlT = sat((0.97 - d) / 0.39);
          const bowl = bowlT * bowlT * (3 - 2 * bowlT);

          // 圆润巍峨的中央峰（+ 径向微弱滑坡垄）
          let peak = 0;
          if (d < 0.31) {
            const pt = sat(1 - d / 0.31);
            peak = pt * pt * (3 - 2 * pt) * (0.88 + 0.12 * Math.cos(a * 5 + 0.4));
          }

          if (bowl > 0.02) {
            height[k] = height[k] + (baseMean - height[k]) * (bowl * flatBlend);
          }
          height[k] += depth * (0.42 * outerRim - bowl + terrace + 0.68 * peak);
          // 仅极其克制的冰霜反照率微提亮，绝不过曝涂白
          albedo[k] += 0.045 * outerRim + 0.055 * peak - 0.028 * bowl;
        } else {
          const rimT = sat(1 - Math.abs(d - 1.0) / 0.36);
          const rim = rimT * rimT;
          const bowlT = sat((0.94 - d) / 0.40);
          const bowl = bowlT * bowlT * (3 - 2 * bowlT);
          const terrace =
            r > 12 ? 0.045 * Math.sin((0.98 - d) * 22) * sat((0.98 - d) / 0.25) * sat((d - 0.68) / 0.12) : 0;
          let peak = 0;
          if (hasPeak && d < 0.26) {
            const pt = sat(1 - d / 0.26);
            peak = 0.44 * pt * pt * (3 - 2 * pt);
          }

          if (bowl > 0.02) {
            height[k] = height[k] + (baseMean - height[k]) * (bowl * flatBlend);
          }
          height[k] += depth * (0.40 * rim - bowl + terrace + peak);
          albedo[k] += (0.044 * rim + 0.038 * peak - 0.020 * bowl) * (1 - age * 0.72);
        }
      }
    }
  }

  // 1) 重度风化的极古老大型隐伏盆地（先把底座砸沧桑）
  const ancientBasins = [
    [-95, -24, 15.5, 0.68],
    [138, 28, 13.8, 0.72],
    [-148, 36, 12.6, 0.74],
    [82, -46, 14.2, 0.70],
    [-38, 48, 11.5, 0.75],
    [164, -18, 12.0, 0.68],
    [-16, -62, 13.2, 0.72],
    [52, 58, 11.8, 0.74],
  ];
  for (const [lon, lat, rad, age] of ancientBasins) stampCrater(lon, lat, rad, age);

  // 2) 中等年代大型命名撞击坑群（Odysseus / Arthur / Galahad / Lancelot / Pelias / Morgan 等）
  const namedCraters = [
    [-56, -24, 8.6, 0.38],
    [88, 34, 7.8, 0.42],
    [-112, 16, 7.4, 0.35],
    [-14, -38, 6.8, 0.45],
    [118, -32, 6.5, 0.32],
    [-138, -42, 6.2, 0.48],
    [146, 18, 5.8, 0.36],
    [48, -48, 5.5, 0.40],
    [-82, 54, 5.4, 0.44],
    [6, 46, 5.2, 0.38],
  ];
  for (const [lon, lat, rad, age] of namedCraters) stampCrater(lon, lat, rad, age);

  // 3) 950 座 1.8°~9.0° 古老-中年代饱和大型浅盆（真实撞击坑幂律分布铺满全球，彻底消灭光滑空白）
  for (let i = 0; i < 950; i++) {
    const lon = rand() * 360 - 180;
    const lat = (Math.acos(2 * rand() - 1) / Math.PI - 0.5) * -180;
    const rad = 1.8 + Math.pow(rand(), 3.2) * 7.2;
    const age = 0.24 + rand() * 0.62;
    stampCrater(lon, lat, rad, age, { strength: 0.72 + rand() * 0.45 });
  }

  // 4) 招牌卡西尼号 Herschel 巨型撞击盆地（在老盆地基础上霸气切入，再接受后续中小坑叠压）
  stampCrater(24, 4, 30.5, 0.08, { herschel: true, strength: 1.05 });

  // 5) Herschel 盆地内部和外缘斜坡上的 85 座次级叠压坑
  for (let i = 0; i < 85; i++) {
    const ang = rand() * TAU;
    const rr = Math.pow(rand(), 0.58) * 34;
    const lon = 24 + Math.cos(ang) * rr;
    const lat = 4 + Math.sin(ang) * rr;
    const rad = 0.6 + Math.pow(rand(), 2.4) * 3.8;
    const age = 0.05 + rand() * 0.45;
    stampCrater(lon, lat, rad, age, { strength: 0.75 + rand() * 0.4 });
  }

  // 6) 4,600 座 0.7°~2.4° 中年代次级撞击坑 + 17,200 座 0.22°~0.75° 年轻微坑（合计 > 22,800 座全饱和）
  for (let i = 0; i < 4600; i++) {
    const lon = rand() * 360 - 180;
    const lat = (Math.acos(2 * rand() - 1) / Math.PI - 0.5) * -180;
    const rad = 0.7 + Math.pow(rand(), 1.7) * 1.7;
    const age = 0.12 + rand() * 0.58;
    stampCrater(lon, lat, rad, age, { strength: 0.68 + rand() * 0.46 });
  }

  for (let i = 0; i < 17200; i++) {
    const lon = rand() * 360 - 180;
    const lat = (Math.acos(2 * rand() - 1) / Math.PI - 0.5) * -180;
    const rad = 0.22 + Math.pow(rand(), 2.2) * 0.54;
    const age = rand() * 0.52;
    stampCrater(lon, lat, rad, age, { strength: 0.6 + rand() * 0.55 });
  }

  // 计算高度归一范围用于 A 通道柔边阴影
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 0; k < total; k += 4) {
    if (height[k] < lo) lo = height[k];
    if (height[k] > hi) hi = height[k];
  }
  const hRange = Math.max(1e-4, hi - lo);
  minH[0] = lo;
  minH[1] = 255 / hRange;

  const pixels = new Uint8Array(total * 4);
  return { height, albedo, pixels, lo, invRange: 255 / hRange };
}

/**
 * 分片将高度差分切线梯度与色调编码进标准 8-bit RGBA 浮雕纹理
 * - R = 128 + eastGrad (105*du*fade/max(0.4, c))
 * - G = 128 + northGrad (105*dv*fade)
 * - B = tone (水冰微反照率与大尺度霜尘变化，柔和克制绝不过曝死黑)
 * - A = normH (0..255 归一化高度，用于 6 步柔和晨昏线阴影)
 */
function encodeReliefRows(state, yStart, yEnd) {
  const { height, albedo, pixels, lo, invRange } = state;
  for (let y = yStart; y < yEnd; y++) {
    const c = Math.sin((Math.PI * y) / TEX_H);
    const fade = sat(c * 7);
    const invC = 1 / Math.max(0.4, c);
    const yPrev = y > 0 ? y - 1 : 0;
    const yNext = y < TEX_H - 1 ? y + 1 : TEX_H - 1;
    const rowOff = y * TEX_W;
    const rowPrev = yPrev * TEX_W;
    const rowNext = yNext * TEX_W;

    for (let x = 0; x < TEX_W; x++) {
      const k = rowOff + x;
      const xL = x > 0 ? x - 1 : TEX_W - 1;
      const xR = x < TEX_W - 1 ? x + 1 : 0;
      const du = height[rowOff + xR] - height[rowOff + xL];
      const dv = height[rowNext + x] - height[rowPrev + x];

      const r = 128 + 112 * du * fade * invC;
      const g = 128 + 112 * dv * fade;
      const b = 128 + (albedo[k] * 125 + height[k] * 2.4) * fade;
      const a = (height[k] - lo) * invRange;

      const p = k * 4;
      pixels[p] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      pixels[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      pixels[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
      pixels[p + 3] = a < 0 ? 0 : a > 255 ? 255 : a | 0;
    }
  }
}

let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function ensureReliefBaked(THREE) {
  if (reliefReady || reliefScheduled || typeof window === 'undefined') return;
  reliefScheduled = true;

  // 第一帧延迟极短启动：片1 生成底座与全饱和坑（已足够快），片2..4 分 CHUNK_ROWS=256 编码并上传纹理
  setTimeout(() => {
    try {
      const state = createMimasTerrainState();
      let row = 0;
      const stepEncode = () => {
        try {
          const end = Math.min(TEX_H, row + CHUNK_ROWS);
          encodeReliefRows(state, row, end);
          row = end;
          if (row < TEX_H) {
            setTimeout(stepEncode, 0);
            return;
          }
          const tex = new THREE.DataTexture(state.pixels, TEX_W, TEX_H, THREE.RGBAFormat);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          // 标准 8-bit 梯度浮雕可 100% 安全开启 Mipmap 与线性过滤，零进位白环！
          tex.magFilter = THREE.LinearFilter;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.generateMipmaps = true;
          tex.anisotropy = 4;
          tex.needsUpdate = true;

          cachedReliefTex = tex;
          reliefReady = true;
          for (const mat of pendingMaterials) {
            if (mat?.uniforms?.uReliefTex) {
              mat.uniforms.uReliefTex.value = tex;
              mat.uniforms.uHasRelief.value = 1.0;
            }
          }
          pendingMaterials.clear();
        } catch {
          reliefScheduled = false;
        }
      };
      setTimeout(stepEncode, 0);
    } catch {
      reliefScheduled = false;
    }
  }, 0);
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;

varying vec3 vObjDir;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

void main() {
  vObjDir = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vAxisX = axisX;
  vAxisY = axisY;
  vAxisZ = axisZ;

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEyeW = normalize(cameraPosition - worldPos.xyz);
  vEye = toEyeW;
  vLocalToEye = vec3(
    dot(toEyeW, axisX),
    dot(toEyeW, axisY),
    dot(toEyeW, axisZ)
  );

  vec3 lightW = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.76, 0.28, 0.58));
  vLocalSun = normalize(vec3(
    dot(lightW, axisX),
    dot(lightW, axisY),
    dot(lightW, axisZ)
  ));

  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;
// @atlas-galilean-shader
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjDir;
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
  vec3 L = normalize(vLocalSun);
  vec3 V = normalize(vLocalToEye);

  if (uHasRelief < 0.5) {
    float ndl = max(0.0, dot(n, L));
    float c1 = n3(n * 5.0 + 1.1);
    vec3 iceBase = srgbToLin(vec3(0.68, 0.71, 0.75)) * (0.90 + 0.18 * c1);
    float lit = spow(max(ndl, 1e-5), 0.78) * smoothstep(-0.08, 0.08, ndl);
    vec3 col = iceBase * (srgbToLin(vec3(0.020, 0.025, 0.036)) + srgbToLin(vec3(1.00, 0.99, 0.97)) * lit);
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - lat / PI);
  vec4 data = texture2D(uReliefTex, uv);

  vec3 east = vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = cross(n, east);
  vec3 normal = normalize(n + ((data.g - 0.502) * north - (data.r - 0.502) * east) * 1.28);

  // 极区局部平面投影融合，彻底消除极点压缩拉丝
  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec4 cap = texture2D(uReliefTex, vec2(0.76, 0.36) + n.xz / TAU);
    vec3 grad = vec3(0.502 - cap.r, 0.0, 0.502 - cap.g);
    vec3 capNormal = normalize(n + 1.28 * (grad - dot(n, grad) * n));
    normal = normalize(mix(normal, capNormal, blend));
    data = mix(data, cap, blend);
  }

  // 6 步柔和晨昏线地形自阴影（利用 A 通道归一化高度，最暗透底 0.26，无锯齿）
  float mu = dot(n, L);
  float selfShadow = 1.0;
  if (mu > -0.10 && mu < 0.32) {
    vec3 marchTang = normalize(L - n * mu);
    float h0 = data.a;
    float occ = 0.0;
    float tanSlope = max(0.0, mu) / max(0.08, sqrt(max(0.0, 1.0 - mu * mu)));
    for (int s = 1; s <= 6; s++) {
      float fs = float(s);
      vec3 sp = normalize(n + marchTang * (0.0042 * fs));
      float slon = (abs(sp.x) + abs(sp.z)) > 1e-5 ? atan(sp.x, sp.z) : 0.0;
      float slat = asin(clamp(sp.y, -1.0, 1.0));
      float sh = texture2D(uReliefTex, vec2(0.5 + slon / TAU, 0.5 - slat / PI)).a;
      float diff = (sh - h0) - tanSlope * (0.28 * fs);
      occ = max(occ, sat(diff * 3.8));
    }
    selfShadow = mix(1.0, 0.26, occ * smoothstep(0.32, 0.02, mu));
  }

  // 温和 3D 连续冰尘微粒变化（纯物体空间随球体同步旋转，无屏幕坐标噪点）
  float grain = (n3(n * 42.0 + 3.1) - 0.5) * 0.045;
  float tone = sat(data.b + grain);

  // 卡西尼号冷银灰 / 微蓝白水冰真实质感：暗坑略暖尘灰、高缘微冷纯冰
  vec3 coldDust = vec3(0.45, 0.47, 0.51);
  vec3 icySilver = vec3(0.84, 0.87, 0.90);
  vec3 colorSrgb = mix(coldDust, icySilver, sat(0.20 + tone * 0.78));

  float slope = dot(normal, L);
  float incidence = smoothstep(-0.12, 0.11, mu);
  float diffuse = spow(max(1e-5, slope), 0.72) * incidence * mix(0.32, 1.0, selfShadow);
  float oppSurge = 0.048 * spow(sat(dot(L, V)), 3.2) * max(0.0, mu);

  // 柔和反照、绝不惨白过曝、暗面带淡淡土星环银蓝环境光
  vec3 saturnGlow = vec3(0.028, 0.036, 0.052) * (0.86 + 0.16 * slope);
  vec3 sunColor = vec3(1.02, 0.99, 0.96);
  vec3 litSrgb = colorSrgb * (sunColor * (diffuse + oppSurge) + saturnGlow);

  vec3 finalCol = srgbToLin(max(vec3(0.0), litSrgb)) * 1.02;
  vec3 albedo = srgbToLin(colorSrgb);
  vec3 baseN = normalize(vAxisX * n.x + vAxisY * n.y + vAxisZ * n.z);
  vec3 nW = normalize(vAxisX * normal.x + vAxisY * normal.y + vAxisZ * normal.z);
  vec3 color = finalCol;
  // @atlas-galilean-finish
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createSolarMimasGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarMimasGlobe: invalid radius ${radius}`);
  }

  ensureReliefBaked(THREE);

  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  const noiseTex = buildContinuous3DNoiseTex(THREE);
  const placeholderTex = new THREE.DataTexture(new Uint8Array([128, 128, 180, 128]), 1, 1, THREE.RGBAFormat);
  placeholderTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.76, 0.28, 0.58) },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: cachedReliefTex || placeholderTex },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!reliefReady && typeof window !== 'undefined') {
    pendingMaterials.add(material);
  }

  const origDispose = material.dispose.bind(material);
  material.dispose = () => {
    pendingMaterials.delete(material);
    noiseTex.dispose();
    placeholderTex.dispose();
    origDispose();
  };

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-mimas-native-globe';
  mesh.userData = {
    solarMimasNative: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
