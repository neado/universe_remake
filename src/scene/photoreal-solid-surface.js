/**
 * 太空摄影级固态天体演化烘焙与实时真阴影渲染引擎（Photoreal Solid Surface Engine V10 · NASA PIA00405 物理校准终极版）
 *
 * V10 针对 NASA Galileo PIA00405 双微距直审暴露的 5 项精细差异逐一清零：
 * 1. 真实 NASA LRO 撞击坑深径比物理校准（彻底告别厚泥巴黑深洞！）：
 *    - 整体坑深下调 ~42%，大中坑以薄刃浅碟平底环形山为主（高地肩并肩密排嵌合），坑缘如蛋壳般脆薄，白天与晨昏皆呈干脆岩石细边而非厚泥塑；
 * 2. 真实 PIA00405「星点微晕小陨石坑」取代规则雪花贴纸 & 彻底清除射线虚线针脚：
 *    - 每一颗“星星一样的小陨石坑”改为 1.5–3px 锐利微核 + 3–7px 不规则柔和冰青/翠青/银白微晕（仅大号年轻坑带极淡毛细断续纤维丝，彻底零对称雪花！）；
 *    - 大射线沿宽扇区随机撒次级微尘，彻底消除直线白点虚线穿帮；
 * 3. 解析连续曲线峭壁月谷（彻底消灭圆刷重叠“拉链蜈蚣”）+ 极纤细蜿蜒月海皱脊（彻底消灭双轨公路线）；
 * 4. 清雅干爽岩石级 4 维矿物光谱：
 *    - 融合实拍图 2 的冷钢蓝静海 × 暖麦金东南高地 × 暗铜澄海，与 NASA PIA00405 干爽微暖银灰粉白高地、淡紫灰、微绿辉石玄武及纵横银白纤维尘网！
 */

const BAKED_CACHE = new Map();

function createPrng(seed) {
  let s = (seed >>> 0) || 0x13579bdf;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1274126177);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise3(x, y, z) {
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

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm2Fast(x, y, z) {
  return valueNoise3(x, y, z) * 0.66
    + valueNoise3(x * 2.17 + 7.4, y * 2.17 - 3.9, z * 2.17 + 11.2) * 0.34;
}

function buildCoarseNoiseGrid(freq, ox, oy, oz, useFbm = false, GW = 256, GH = 128) {
  const data = new Float32Array(GW * GH);
  for (let r = 0; r < GH; r++) {
    const lat = ((r + 0.5) / GH - 0.5) * Math.PI;
    const py = Math.sin(lat);
    const cl = Math.cos(lat);
    const off = r * GW;
    for (let c = 0; c < GW; c++) {
      const lon = ((c + 0.5) / GW - 0.5) * 2 * Math.PI;
      const px = cl * Math.sin(lon);
      const pz = cl * Math.cos(lon);
      data[off + c] = useFbm
        ? fbm2Fast(px * freq + ox, py * freq + oy, pz * freq + oz)
        : valueNoise3(px * freq + ox, py * freq + oy, pz * freq + oz);
    }
  }
  return { data, GW, GH };
}

function sampleCoarse(grid, col, row, W, H) {
  const { data, GW, GH } = grid;
  const gx = ((col + 0.5) / W) * GW - 0.5;
  const gy = ((row + 0.5) / H) * GH - 0.5;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const c0 = ((x0 % GW) + GW) % GW;
  const c1 = (c0 + 1) % GW;
  const r0 = clamp(y0, 0, GH - 1);
  const r1 = clamp(y0 + 1, 0, GH - 1);
  const a = data[r0 * GW + c0];
  const b = data[r0 * GW + c1];
  const c = data[r1 * GW + c0];
  const d = data[r1 * GW + c1];
  return a + (b - a) * fx + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
}

function lonLatToVec(lonDeg, latDeg) {
  const lon = (lonDeg * Math.PI) / 180;
  const lat = (latDeg * Math.PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

function buildTangentBasis(cx, cy, cz) {
  let ux = 0;
  let uy = 1;
  let uz = 0;
  if (Math.abs(cy) > 0.92) {
    ux = 1;
    uy = 0;
  }
  let ex = uy * cz - uz * cy;
  let ey = uz * cx - ux * cz;
  let ez = ux * cy - uy * cx;
  const el = Math.hypot(ex, ey, ez) || 1;
  ex /= el;
  ey /= el;
  ez /= el;
  const nx = cy * ez - cz * ey;
  const ny = cz * ex - cx * ez;
  const nz = cx * ey - cy * ex;
  return [ex, ey, ez, nx, ny, nz];
}

const POLY_LUT_N = 64;
function buildPolyLut(a3, p3, a5, p5, a6, p6, jaggedAmp = 0.024, seedPhase = 0) {
  const lut = new Float32Array(POLY_LUT_N);
  for (let i = 0; i < POLY_LUT_N; i++) {
    const az = (i / POLY_LUT_N) * Math.PI * 2 - Math.PI;
    const jag = jaggedAmp * (0.58 * Math.sin(11 * az + seedPhase) + 0.42 * Math.cos(17 * az - seedPhase * 1.3));
    lut[i] = 1 + a3 * Math.cos(3 * az + p3) + a5 * Math.cos(5 * az + p5) + a6 * Math.cos(6 * az + p6) + jag;
  }
  return lut;
}

const LUNAR_MARIA_BLUEPRINT = [
  // 风暴洋 / 雨海（左半边深铁锈古铜棕 × 暗炭褐 × 破碎多期流舌）
  { lon: -48, lat: 14, rad: 28.5, sx: 0.94, sy: 1.36, rot: -0.18, ti: 0.14, tiVar: 0.36, feoDepth: 0.80, lava: -0.15, rim: 0.08, rimArc: 0.22, lobes: 5, coastJagged: 0.66 },
  { lon: -36, lat: 20, rad: 16.5, sx: 1.10, sy: 1.14, rot: 0.26, ti: 0.56, tiVar: 0.40, feoDepth: 0.72, lava: -0.15, rim: 0.04, rimArc: 0.12, lobes: 4, coastJagged: 0.68 },
  { lon: -50, lat: -11, rad: 19.5, sx: 1.14, sy: 1.08, rot: 0.30, ti: 0.28, tiVar: 0.38, feoDepth: 0.74, lava: -0.14, rim: 0.07, rimArc: 0.18, lobes: 4, coastJagged: 0.66 },
  // 雨海（Mare Imbrium）+ 宏伟东南缘亚平宁/高加索山脉脊链！
  { lon: -16, lat: 33, rad: 22.8, sx: 1.08, sy: 0.96, rot: -0.12, ti: 0.20, tiVar: 0.36, feoDepth: 0.78, lava: -0.16, rim: 0.38, rimArc: 0.96, rimBiasLon: 4, rimBiasLat: 18, lobes: 5, coastJagged: 0.44, sculpture: true },
  { lon: -24, lat: 24, rad: 13.0, sx: 1.15, sy: 0.86, rot: -0.30, ti: 0.58, tiVar: 0.38, feoDepth: 0.68, lava: -0.16, rim: 0.03, rimArc: 0.10, lobes: 4, coastJagged: 0.66 },
  { lon: -32, lat: 44.5, rad: 7.4, sx: 1.06, sy: 0.94, rot: 0.22, ti: 0.38, tiVar: 0.30, feoDepth: 0.74, lava: -0.16, rim: 0.28, rimArc: 0.88, rimBiasLon: -36, rimBiasLat: 50, lobes: 5, coastJagged: 0.34 },
  // 冷海（Mare Frigoris）三段错落破碎浅湾
  { lon: -20, lat: 57.5, rad: 8.6, sx: 1.38, sy: 0.62, rot: 0.16, ti: 0.30, tiVar: 0.34, feoDepth: 0.56, lava: -0.09, rim: 0.0, rimArc: 0.0, lobes: 4, coastJagged: 0.70 },
  { lon: 2, lat: 56.5, rad: 9.2, sx: 1.32, sy: 0.58, rot: -0.22, ti: 0.34, tiVar: 0.36, feoDepth: 0.58, lava: -0.09, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.72 },
  { lon: 24, lat: 53.5, rad: 8.4, sx: 1.34, sy: 0.60, rot: 0.20, ti: 0.32, tiVar: 0.32, feoDepth: 0.54, lava: -0.08, rim: 0.0, rimArc: 0.0, lobes: 4, coastJagged: 0.68 },
  // 云海 / 湿海 / 汽海（犬牙交错的破碎暗褐过渡湾）
  { lon: -16, lat: -19, rad: 15.2, sx: 1.24, sy: 0.92, rot: 0.22, ti: 0.38, tiVar: 0.40, feoDepth: 0.70, lava: -0.14, rim: 0.10, rimArc: 0.34, lobes: 5, coastJagged: 0.68 },
  { lon: -38, lat: -24, rad: 9.4, sx: 1.02, sy: 0.96, rot: 0.0, ti: 0.58, tiVar: 0.32, feoDepth: 0.76, lava: -0.16, rim: 0.16, rimArc: 0.70, lobes: 5, coastJagged: 0.42 },
  { lon: 4, lat: 9, rad: 13.8, sx: 1.28, sy: 0.88, rot: 0.12, ti: 0.36, tiVar: 0.40, feoDepth: 0.52, lava: -0.10, rim: 0.05, rimArc: 0.14, lobes: 5, coastJagged: 0.74 },
  // 澄海（Mare Serenitatis：图 1 标志深烟熏巧克力暖灰大圆海，边缘微冷暗青过渡）
  { lon: 17.5, lat: 26.0, rad: 14.5, sx: 1.03, sy: 0.98, rot: 0.14, ti: 0.24, tiVar: 0.20, feoDepth: 0.92, lava: -0.17, rim: 0.28, rimArc: 0.84, lobes: 5, coastJagged: 0.28, serRimBlue: true },
  // 静海（Mare Tranquillitatis：深邃青石板暗蓝灰 + 像素级犬牙交错半岛孤岛与暖铜流舌！）
  { lon: 29.5, lat: 8.5, rad: 16.0, sx: 1.22, sy: 0.92, rot: -0.32, ti: 0.86, tiVar: 0.34, feoDepth: 0.88, lava: -0.16, rim: 0.08, rimArc: 0.20, lobes: 5, coastJagged: 0.78 },
  { lon: 18.0, lat: 7.0, rad: 11.4, sx: 1.14, sy: 0.88, rot: 0.34, ti: 0.80, tiVar: 0.34, feoDepth: 0.82, lava: -0.16, rim: 0.05, rimArc: 0.15, lobes: 4, coastJagged: 0.78 },
  // 丰富海 / 酒海 / 危海
  { lon: 48.0, lat: -6.0, rad: 14.2, sx: 0.98, sy: 1.22, rot: -0.18, ti: 0.52, tiVar: 0.38, feoDepth: 0.72, lava: -0.15, rim: 0.10, rimArc: 0.36, lobes: 5, coastJagged: 0.70 },
  { lon: 33.5, lat: -15.0, rad: 8.8, sx: 1.04, sy: 0.96, rot: 0.24, ti: 0.42, tiVar: 0.34, feoDepth: 0.72, lava: -0.16, rim: 0.16, rimArc: 0.72, lobes: 5, coastJagged: 0.46 },
  { lon: 56.5, lat: 17.5, rad: 9.8, sx: 1.15, sy: 0.86, rot: 0.10, ti: 0.54, tiVar: 0.24, feoDepth: 0.86, lava: -0.18, rim: 0.26, rimArc: 0.94, lobes: 6, coastJagged: 0.28 },
  { lon: -94, lat: -19, rad: 11.2, sx: 1.00, sy: 1.00, rot: 0.0, ti: 0.54, tiVar: 0.28, feoDepth: 0.80, lava: -0.17, rim: 0.30, rimArc: 0.94, lobes: 6, multiRing: true, coastJagged: 0.30, sculpture: true },
  { lon: 148, lat: 27, rad: 8.6, sx: 1.04, sy: 0.96, rot: 0.3, ti: 0.46, tiVar: 0.28, feoDepth: 0.76, lava: -0.16, rim: 0.20, rimArc: 0.78, lobes: 5, coastJagged: 0.34 },
  { lon: -172, lat: -52, rad: 34.0, sx: 1.08, sy: 0.92, rot: -0.2, ti: 0.36, tiVar: 0.34, feoDepth: 0.28, lava: -0.05, rim: 0.10, rimArc: 0.30, lobes: 5, subtleBasin: true, coastJagged: 0.42 },
];

const LUNAR_MINERAL_PROVINCES = [
  { lon: 15, lat: -13, rad: 10.5, tintShift: +0.50, matBoost: 0.36, feoShift: -0.14 },
  { lon: 7, lat: -21, rad: 8.5, tintShift: +0.46, matBoost: 0.30, feoShift: -0.08 },
  { lon: -5, lat: -46, rad: 10.0, tintShift: +0.52, matBoost: 0.32, feoShift: -0.10 },
  { lon: 12, lat: 69, rad: 20.0, tintShift: +0.40, matBoost: 0.22, feoShift: -0.12 },
  { lon: -26, lat: -23, rad: 9.0, tintShift: +0.40, matBoost: 0.28, feoShift: -0.06 },
  { lon: 42, lat: 25, rad: 18.0, tintShift: -0.36, matBoost: -0.12, feoShift: +0.16 },
  { lon: -3, lat: 19, rad: 15.5, tintShift: -0.34, matBoost: -0.10, feoShift: +0.18 },
  { lon: -34, lat: 32, rad: 22.0, tintShift: -0.40, matBoost: -0.14, feoShift: +0.18 },
  { lon: 34, lat: -36, rad: 32.0, tintShift: -0.34, matBoost: -0.18, feoShift: -0.16 },
];

// V12 标志性复杂大坑（收精哥白尼告别菊花深槽、强化 4 点钟东南紧凑耀眼星云核、彻底零长白线！）
const LUNAR_HERO_CRATERS = [
  { lon: -11, lat: -43, rad: 2.05, depth: 0.148, rim: 0.132, peak: 0.082, fresh: 0.96, excavTint: 0.86, rayCount: 20, rayReach: 24, rayStrength: 0.42, raySeed: 101 },
  { lon: -20, lat: 10, rad: 1.92, depth: 0.134, rim: 0.118, peak: 0.078, fresh: 0.92, excavTint: 0.82, sculptedEjecta: true, rayCount: 20, rayReach: 20, rayStrength: 0.44, raySeed: 202 },
  { lon: -38, lat: 8, rad: 1.16, depth: 0.110, rim: 0.095, peak: 0.040, fresh: 0.92, excavTint: 0.88, rayCount: 12, rayReach: 13, rayStrength: 0.36, raySeed: 303 },
  { lon: -47, lat: 23.5, rad: 1.12, depth: 0.115, rim: 0.098, peak: 0.045, fresh: 0.98, excavTint: 0.96, rayCount: 10, rayReach: 12, rayStrength: 0.48, raySeed: 404 },
  // 4 座标志性暗熔岩平底圆镜大坑（柏拉图、阿基米德、恩底弥翁、格里马尔迪）
  { lon: -9.3, lat: 51.4, rad: 2.45, depth: 0.100, rim: 0.125, peak: 0.0, fresh: 0.16, excavTint: 0.40, darkFloor: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 505 },
  { lon: -4.0, lat: 29.7, rad: 2.15, depth: 0.096, rim: 0.118, peak: 0.0, fresh: 0.14, excavTint: 0.34, darkFloor: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 535 },
  { lon: 57.0, lat: 53.9, rad: 2.65, depth: 0.106, rim: 0.132, peak: 0.0, fresh: 0.14, excavTint: 0.42, darkFloor: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 555 },
  { lon: -68.0, lat: -5.2, rad: 3.10, depth: 0.114, rim: 0.128, peak: 0.0, fresh: 0.14, excavTint: 0.36, darkFloor: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 575 },
  // 东缘与南高地多座标志性年轻辐射坑（4 点钟史蒂文斯区：紧凑耀眼雪白蓬松星云核，绝不拉硬长线！）
  { lon: 46.8, lat: 16.1, rad: 1.02, depth: 0.098, rim: 0.086, peak: 0.030, fresh: 0.98, excavTint: 0.92, rayCount: 12, rayReach: 12, rayStrength: 0.56, raySeed: 606, brightCoreHalo: true },
  { lon: 44.5, lat: -24.0, rad: 1.62, depth: 0.132, rim: 0.114, peak: 0.056, fresh: 1.0, excavTint: 0.88, rayCount: 22, rayReach: 21, rayStrength: 0.94, raySeed: 707, brightCoreHalo: true },
  // 澄海内部若隐若现的极淡短 Bessel 微痕（仅限澄海内部，彻底告别贯穿半球白线！）
  { lon: 16.0, lat: 16.3, rad: 0.82, depth: 0.090, rim: 0.078, peak: 0.024, fresh: 0.90, excavTint: 0.88, rayCount: 6, rayReach: 9, rayStrength: 0.18, raySeed: 722, besselRay: true },
  { lon: 25.8, lat: -11.4, rad: 2.00, depth: 0.132, rim: 0.116, peak: 0.070, fresh: 0.72, excavTint: 0.88, rayCount: 8, rayReach: 10, rayStrength: 0.24, raySeed: 755 },
  { lon: -6.5, lat: -48.5, rad: 1.75, depth: 0.124, rim: 0.106, peak: 0.046, fresh: 0.92, excavTint: 0.94, rayCount: 8, rayReach: 9, rayStrength: 0.24, raySeed: 788 },
  // 北极周边克制短羽晕坑（彻底移除长白线！）
  { lon: -10.5, lat: 73.4, rad: 1.32, depth: 0.114, rim: 0.098, peak: 0.044, fresh: 0.94, excavTint: 0.92, rayCount: 12, rayReach: 15, rayStrength: 0.38, raySeed: 799 },
  { lon: 50.3, lat: 61.8, rad: 0.92, depth: 0.094, rim: 0.082, peak: 0.030, fresh: 0.94, excavTint: 0.94, rayCount: 10, rayReach: 12, rayStrength: 0.34, raySeed: 801 },
  { lon: -14.5, lat: -58.4, rad: 5.0, depth: 0.118, rim: 0.098, peak: 0.0, fresh: 0.06, excavTint: 0.44, ancientWall: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 808 },
  { lon: -11.3, lat: 14.5, rad: 1.62, depth: 0.132, rim: 0.116, peak: 0.062, fresh: 0.20, excavTint: 0.56, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 909 },
  { lon: 103, lat: 36, rad: 1.38, depth: 0.128, rim: 0.108, peak: 0.052, fresh: 0.94, excavTint: 0.90, rayCount: 12, rayReach: 18, rayStrength: 0.36, raySeed: 1010 },
];

/**
 * V10 真实浅碟/脆刃微蜂窝撞击坑内核
 */
function stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, rimH, overwrite, fresh, softness, excavTint, flatRatio = 0.0) {
  const { height, feo, freshBuf, cavity, tintBuf, pinpoint } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const maxAng = radRad * 1.66;
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);

  const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
  const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
  const cRow = clamp(Math.floor((latC / Math.PI + 0.5) * H), 0, H - 1);
  const cCol = ((Math.floor((lonC / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
  const baseH = height[cRow * W + cCol];

  const invRad = 1 / radRad;
  const maxChord2 = maxAng * maxAng;
  const isBrightYoung = fresh > 0.72;
  const youngAmp = isBrightYoung ? (fresh - 0.72) / 0.28 : 0;

  for (let row = rowMin; row <= rowMax; row++) {
    const py = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.08 ? Math.PI : Math.min(Math.PI, maxAng / cl + 0.01);
    const colStart = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
    const colEnd = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
    const rowOff = row * W;

    for (let colRaw = colStart; colRaw <= colEnd; colRaw++) {
      const col = ((colRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const dot = px * cx + py * cy + pz * cz;
      const chord2 = 2 - 2 * dot;
      if (chord2 >= maxChord2) continue;

      const x = Math.sqrt(chord2 > 0 ? chord2 : 0) * invRad;
      const idx = rowOff + col;
      let dh = 0;
      let rimAlbedo = 0;
      let bowlDark = 0;

      if (x < 1.0) {
        let bowl;
        if (flatRatio > 0.1) {
          const wallT = smoothstep(0.66, 0.99, x);
          bowl = 1.0 - wallT * wallT;
        } else {
          const x2 = x * x;
          bowl = 1.0 - x2 * x2 * 0.58 - x2 * 0.42;
        }
        const tRim = (x - 0.97) * 9.0;
        const rimBell = tRim > -1.25 && tRim < 1.25 ? Math.max(0, 1 - tRim * tRim * 0.64) : 0;
        dh = -depth * bowl + rimH * rimBell;
        bowlDark = bowl;
        rimAlbedo = rimBell;
      } else {
        const tOut = (x - 1.0) / 0.66;
        const fall = Math.max(0, 1 - tOut);
        const f3 = fall * fall * fall;
        dh = rimH * f3 * 0.64;
        rimAlbedo = f3 * 0.72;
      }

      const innerClear = x < 0.95 ? (1 - x * x * 0.70) * overwrite : 0;
      height[idx] = height[idx] * (1 - innerClear) + baseH * innerClear + dh;

      if (isBrightYoung && rimAlbedo > 0.05) {
        const wallBright = rimAlbedo * youngAmp * 0.72;
        freshBuf[idx] = Math.min(1.15, freshBuf[idx] + wallBright);
        const tintW = clamp(rimAlbedo * youngAmp * 0.70, 0, 0.76);
        tintBuf[idx] = tintBuf[idx] * (1 - tintW) + excavTint * tintW;
      } else if (x < 1.22) {
        const subtleW = (1 - x / 1.22) * 0.10;
        tintBuf[idx] = tintBuf[idx] * (1 - subtleW) + excavTint * subtleW;
      }

      if (bowlDark > 0.14) {
        cavity[idx] = Math.min(1, cavity[idx] * (1 - innerClear * 0.35) + bowlDark * (0.09 + 0.13 * softness));
      }
      if (isBrightYoung && radRad < 0.0085 && x < 1.15) {
        pinpoint[idx] = Math.min(1, pinpoint[idx] + (1 - x / 1.15) * youngAmp * 0.88);
      }
      if (isBrightYoung && feo[idx] > 0.16 && x < 1.20) {
        feo[idx] = Math.max(0.08, feo[idx] - (1 - x / 1.20) * youngAmp * 0.34);
      }
    }
  }
}

/**
 * V10 真实 LRO 浅碟薄刃复杂大中坑内核
 */
function stampComplexCrater(buf, trig, W, H, params) {
  const {
    cx, cy, cz,
    radRad, depth, rimH, peakH,
    overwrite, fresh, softness, darkFloor,
    walledPlain = false,
    sculptedEjecta = false,
    excavTint = 0.58,
    polyA3, polyP3, polyA5, polyP5, polyA6, polyP6,
    isComplex,
  } = params;

  const { height, feo, ti, freshBuf, cavity, tintBuf, pinpoint } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const maxAng = radRad * (sculptedEjecta ? 3.05 : (isComplex ? 2.05 : 1.78));
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);

  const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
  const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
  const cRow = clamp(Math.floor((latC / Math.PI + 0.5) * H), 0, H - 1);
  const cCol = ((Math.floor((lonC / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
  const baseH = height[cRow * W + cCol];

  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
  const invRad = 1 / radRad;
  const cosMaxAng = Math.cos(maxAng);
  const rimWidth = 0.042 + 0.048 * softness;
  const youngFactor = smoothstep(0.50, 0.96, fresh);
  const polyLut = buildPolyLut(polyA3, polyP3, polyA5, polyP5, polyA6, polyP6, 0.022 + 0.015 * softness, polyP3 * 2.3);
  const lutScale = POLY_LUT_N / (Math.PI * 2);

  for (let row = rowMin; row <= rowMax; row++) {
    const py = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, maxAng / cl + 0.015);
    const colStart = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
    const colEnd = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
    const rowOff = row * W;

    for (let colRaw = colStart; colRaw <= colEnd; colRaw++) {
      const col = ((colRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];

      const dot = px * cx + py * cy + pz * cz;
      if (dot < cosMaxAng) continue;
      const chord2 = Math.max(0, 2 - 2 * dot);
      const ang = chord2 < 0.06 ? Math.sqrt(chord2) * (1 + chord2 / 24) : Math.acos(clamp(dot, -1, 1));

      const dx = px - cx * dot;
      const dy = py - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const lutIdx = Math.floor((az + Math.PI) * lutScale) & (POLY_LUT_N - 1);
      const polyScale = polyLut[lutIdx];
      const x = (ang * invRad) / polyScale;
      const xLim = sculptedEjecta ? 3.00 : 1.98;
      if (x > xLim) continue;

      const idx = rowOff + col;
      let dh = 0;
      let bowlMask = 0;
      let rimMask = 0;
      let ejectaBlanket = 0;

      if (x < 1.0) {
        if (isComplex || walledPlain) {
          const floorStart = walledPlain ? 0.78 : (0.68 - 0.08 * softness);
          const wallRise = smoothstep(floorStart, 0.99, x);
          const terrace1 = (1 - softness * 0.6) * Math.exp(-Math.pow((x - 0.86) / 0.032, 2)) * 0.08;
          const terrace2 = (1 - softness * 0.6) * Math.exp(-Math.pow((x - 0.94) / 0.024, 2)) * 0.055;
          const rimLift = Math.exp(-Math.pow((x - 1.0) / rimWidth, 2)) * rimH;
          let peak = 0;
          if (peakH > 0 && x < 0.28) {
            const pMod = 0.72 + 0.28 * polyLut[(lutIdx * 3) & (POLY_LUT_N - 1)];
            peak = peakH * pMod * Math.exp(-Math.pow(x / 0.11, 2));
          }
          dh = -depth * (1.0 - wallRise * wallRise) + (terrace1 + terrace2) * depth + rimLift + peak;
          bowlMask = 1.0 - smoothstep(floorStart + 0.04, 0.99, x);
          rimMask = Math.exp(-Math.pow((x - 0.96) / (0.042 + 0.028 * softness), 2))
            + (peak > 0.005 ? (peak / Math.max(peakH, 0.03)) * 0.56 : 0);
        } else {
          const x2 = x * x;
          const bowl = 1.0 - x2 * x2 * 0.52 - x2 * 0.48;
          const rimLift = Math.exp(-Math.pow((x - 1.0) / rimWidth, 2)) * rimH;
          dh = -depth * bowl + rimLift;
          bowlMask = bowl;
          rimMask = Math.exp(-Math.pow((x - 0.97) / (0.050 + 0.036 * softness), 2));
        }
      } else {
        const fall = Math.pow(x, -3.60) * (1.0 - smoothstep(xLim - 0.42, xLim, x));
        const rimShoulder = Math.exp(-Math.pow((x - 1.0) / (rimWidth * 1.15), 2));
        let radialGroove = 0;
        if (sculptedEjecta && x < 2.45) {
          const gEnv = smoothstep(1.04, 1.24, x) * (1 - smoothstep(1.75, 2.45, x));
          const groove = Math.sin(23 * az + polyP3) * 0.45 + Math.cos(37 * az - polyP5) * 0.35 + Math.sin(53 * az + x * 4.5) * 0.20;
          radialGroove = groove * rimH * 0.065 * gEnv;
        }
        dh = rimH * (0.60 * rimShoulder + 0.40 * fall) + radialGroove;
        rimMask = rimShoulder * 0.70;
        ejectaBlanket = fall * (0.55 + 0.45 * Math.cos(6 * az + polyP6 * 2.1));
      }

      const innerClear = smoothstep(1.02, 0.60, x) * overwrite;
      const blanketSoften = smoothstep(1.82, 1.02, x) * smoothstep(0.86, 1.04, x) * overwrite * 0.34;
      const refH = height[idx] * (1 - innerClear - blanketSoften) + baseH * (innerClear + blanketSoften);
      height[idx] = refH + dh;

      if (darkFloor && x < 0.88) {
        const df = smoothstep(0.88, 0.68, x);
        feo[idx] = Math.max(feo[idx], df * 0.90);
        ti[idx] = ti[idx] * (1 - df) + 0.42 * df;
        cavity[idx] = Math.min(1, cavity[idx] + df * 0.50);
        height[idx] = height[idx] * (1 - df * 0.84) + (baseH - depth * 0.86) * (df * 0.84);
      } else if (feo[idx] > 0.16 && youngFactor > 0.15 && x < 1.48) {
        const pierce = smoothstep(1.48, 0.86, x) * youngFactor * 0.48;
        feo[idx] = Math.max(0.08, feo[idx] - pierce);
      }

      if (youngFactor > 0.02) {
        const bright = (rimMask * 0.64 + ejectaBlanket * 0.62) * youngFactor;
        freshBuf[idx] = Math.min(1.18, freshBuf[idx] * (1 - innerClear * 0.52) + bright);
        const tintReach = clamp((rimMask * 0.60 + ejectaBlanket * 0.86 + bowlMask * 0.38) * youngFactor, 0, 0.88);
        tintBuf[idx] = tintBuf[idx] * (1 - tintReach) + excavTint * tintReach;
      } else {
        freshBuf[idx] *= 1 - innerClear * 0.48;
      }

      if (bowlMask > 0.05) {
        cavity[idx] = Math.min(1, cavity[idx] * (1 - innerClear * 0.40) + bowlMask * (0.11 + 0.18 * (1 - youngFactor * 0.7)));
      }
      if (youngFactor > 0.45 && radRad < 0.013 && x < 1.25) {
        pinpoint[idx] = Math.min(1, pinpoint[idx] + (1 - x / 1.25) * youngFactor * 0.84);
      }
    }
  }
}

/**
 * V10 真实 NASA PIA00405「星点微晕小陨石坑」（彻底告别几何雪花剪纸！）
 * 物理特征：1.5–3 px 锐利高亮微核 + 3–7 px 柔和不规则晕开的冰青/翠青/银白微星晕（仅极少数较大者带 2–4 缕不规则短绒毛尘尾！）
 */
function stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, radRad, tintMode) {
  const { freshBuf, tintBuf, pinpoint, rayBuf } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);

  const depth = 0.038 + 0.048 * (radRad / 0.006);
  const excavTint = tintMode === 'cyan' ? (0.86 + 0.14 * rng())
    : tintMode === 'emerald' ? (0.74 + 0.12 * rng())
    : (0.60 + 0.18 * rng());
  stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, depth * 0.68, 0.90, 0.96, 0.04, excavTint, 0.0);

  // 用连续 2D 局部球面场画精致锐核 + 丝绒微星晕（彻底无肥大棉球与几何雪花！）
  const haloMax = radRad * (2.2 + 2.4 * Math.pow(rng(), 1.45));
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - haloMax) / Math.PI + 0.5) * H));
  const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + haloMax) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(haloMax);
  const p1 = rng() * 6.28;
  const p2 = rng() * 6.28;
  const p3 = rng() * 6.28;
  const wispCount = 3 + Math.floor(rng() * 3); // 3–5 瓣不对称极柔尘瓣（绝非尖锐直线刺！）
  const peakAmp = 0.52 + 0.44 * rng();

  for (let row = rowMin; row <= rowMax; row++) {
    const py = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.08 ? Math.PI : Math.min(Math.PI, haloMax / cl + 0.01);
    const colStart = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
    const colEnd = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
    const rowOff = row * W;

    for (let colRaw = colStart; colRaw <= colEnd; colRaw++) {
      const col = ((colRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const dot = px * cx + py * cy + pz * cz;
      if (dot < cosMax) continue;
      const ang = Math.sqrt(Math.max(0, 2 - 2 * dot));
      const u = ang / haloMax;
      if (u >= 1.0) continue;

      const dx = px - cx * dot;
      const dy = py - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      // 不对称柔雾尘瓣 + 高频尘屑碎裂（边缘碎裂成微尘，绝无肥大圆饼！）
      const asym = 0.52 + 0.48 * Math.cos(az + p1);
      const petal = 0.44 + 0.36 * Math.cos(wispCount * az + p2) + 0.20 * Math.sin((wispCount + 2) * az + p3);
      const effU = u / Math.max(0.28, asym * petal);
      if (effU >= 1.0) continue;

      const idx = rowOff + col;
      const dustBreak = 0.45 + 0.55 * valueNoise3(px * 135 + p1, py * 135 - p2, pz * 135 + p3);
      const grit = 0.52 + 0.48 * hash3(col, row, Math.floor(p1 * 100));
      const coreGlow = Math.exp(-Math.pow(ang / (radRad * 0.92), 2)) * 0.94;
      const softHalo = Math.pow(1 - effU, 2.65) * 0.56 * grit * dustBreak;
      const val = clamp((coreGlow + softHalo) * peakAmp, 0, 0.92);

      rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - val * 0.72);
      pinpoint[idx] = Math.min(1, pinpoint[idx] + coreGlow * peakAmp * 0.95);
      freshBuf[idx] = Math.min(1.15, freshBuf[idx] + val * 0.36);
      tintBuf[idx] = tintBuf[idx] * (1 - val * 0.78) + excavTint * (val * 0.78);
    }
  }
}

/**
 * V10 连续解析峭壁月谷（彻底消灭圆刷重叠“拉链蜈蚣”！用点到线段解析距离 + 高频峭壁噪声一次成形）
 */
function stampContinuousLunarValley(buf, trig, W, H, startLon, startLat, endLon, endLat, halfWidthDeg, depth) {
  const { height, cavity } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const [ax, ay, az] = lonLatToVec(startLon, startLat);
  const [bx, by, bz] = lonLatToVec(endLon, endLat);
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const ab2 = Math.max(1e-6, abx * abx + aby * aby + abz * abz);
  const hwRad = (halfWidthDeg * Math.PI) / 180;

  const minLat = Math.max(-Math.PI * 0.5, (Math.min(startLat, endLat) * Math.PI) / 180 - hwRad * 2.5);
  const maxLat = Math.min(Math.PI * 0.5, (Math.max(startLat, endLat) * Math.PI) / 180 + hwRad * 2.5);
  const r0 = Math.max(0, Math.floor((minLat / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((maxLat / Math.PI + 0.5) * H));
  const minLon = (Math.min(startLon, endLon) * Math.PI) / 180 - hwRad * 3.5;
  const maxLon = (Math.max(startLon, endLon) * Math.PI) / 180 + hwRad * 3.5;
  const c0 = Math.floor((minLon / (2 * Math.PI) + 0.5) * W);
  const c1 = Math.ceil((maxLon / (2 * Math.PI) + 0.5) * W);

  for (let row = r0; row <= r1; row++) {
    const py = sinLatArr[row];
    const cl = cosLatArr[row];
    const rowOff = row * W;
    for (let cRaw = c0; cRaw <= c1; cRaw++) {
      const col = ((cRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const t = clamp(((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / ab2, 0, 1);
      const qx = ax + abx * t;
      const qy = ay + aby * t;
      const qz = az + abz * t;
      const dist = Math.hypot(px - qx, py - qy, pz - qz);
      const wobble = 1.0 + 0.28 * (valueNoise3(px * 45, py * 45, pz * 45) - 0.5);
      const effHw = hwRad * wobble;
      if (dist >= effHw * 1.4) continue;
      const env = smoothstep(0, 0.16, t) * (1 - smoothstep(0.84, 1, t));
      const prof = 1 - smoothstep(0.35, 1.0, dist / effHw);
      const idx = rowOff + col;
      height[idx] -= depth * prof * env;
      cavity[idx] = Math.min(1, cavity[idx] + prof * env * 0.24);
    }
  }
}

/**
 * 极纤细纤维交错大射线（彻底取消沿射线直线排白点，杜绝“缝纫机针脚虚线”！）
 */
function stampFeatheryEjectaRays(buf, W, H, hero) {
  if (!hero.rayCount || !hero.rayReach) return;
  const rng = createPrng(hero.raySeed);
  const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
  const { rayBuf, freshBuf, tintBuf, pinpoint } = buf;

  const radRad = (hero.rad * Math.PI) / 180;
  const maxReachRad = (hero.rayReach * Math.PI) / 180;
  const avoidAz = rng() * Math.PI * 2;
  const rayTint = hero.excavTint ?? 0.86;

  // 1. 坑周自然蓬松毛糙星云晕（4 点钟史蒂文斯/普罗克洛斯紧凑耀眼蓬松星芒核，无拉长硬线！）
  {
    const coreScale = hero.brightCoreHalo ? 1.42 : 1.0;
    const haloMax = radRad * (4.0 + 3.0 * hero.rayStrength) * coreScale;
    const latC = Math.asin(clamp(cy, -1, 1));
    const lonC = Math.atan2(cx, cz);
    const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - haloMax) / Math.PI + 0.5) * H));
    const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + haloMax) / Math.PI + 0.5) * H));
    for (let row = r0; row <= r1; row++) {
      const lat = ((row + 0.5) / H - 0.5) * Math.PI;
      const cl = Math.cos(lat);
      const sl = Math.sin(lat);
      const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, haloMax / cl + 0.015);
      const c0 = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
      const c1 = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
      const rowOff = row * W;
      for (let cRaw = c0; cRaw <= c1; cRaw++) {
        const col = ((cRaw % W) + W) % W;
        const lon = ((col + 0.5) / W - 0.5) * 2 * Math.PI;
        const px = cl * Math.sin(lon);
        const pz = cl * Math.cos(lon);
        const dot = px * cx + sl * cy + pz * cz;
        const ang = Math.sqrt(Math.max(0, 2 - 2 * dot));
        if (ang > haloMax || ang < radRad * 0.75) continue;
        const t = (ang - radRad * 0.75) / (haloMax - radRad * 0.75);
        const dustCloud = valueNoise3(px * 44 + hero.raySeed, sl * 44, pz * 44 - hero.raySeed) * 0.62
          + hash3(col, row, hero.raySeed) * 0.38;
        const coreBoost = hero.brightCoreHalo ? (0.48 + 0.68 * Math.pow(1 - t, 1.35)) : 1.0;
        const val = clamp(Math.pow(1 - t, 1.95) * smoothstep(0.20, 0.84, dustCloud) * hero.rayStrength * 0.68 * coreBoost, 0, 0.94);
        if (val > 0.01) {
          const idx = rowOff + col;
          rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - val);
          if (hero.brightCoreHalo) {
            freshBuf[idx] = Math.min(1.18, freshBuf[idx] + val * 0.62 * Math.pow(1 - t, 1.5));
          }
          tintBuf[idx] = tintBuf[idx] * (1 - val * 0.52) + rayTint * (val * 0.52);
        }
      }
    }
  }

  // 2. V11 极淡宽泛蓬松羽状微烟射线（大幅减短降显、高散射碎裂、彻底消灭硬细长白线！）
  const totalRays = hero.besselRay ? hero.rayCount + 1 : hero.rayCount;
  for (let r = 0; r < totalRays; r++) {
    const isBesselLine = Boolean(hero.besselRay && r === hero.rayCount);
    const az = isBesselLine ? 1.44 : ((r / hero.rayCount) * Math.PI * 2 + (rng() - 0.5) * 0.42);
    if (!isBesselLine) {
      const diffAvoid = Math.atan2(Math.sin(az - avoidAz), Math.cos(az - avoidAz));
      if (Math.abs(diffAvoid) < 0.58 && rng() < 0.78) continue;
    }

    const isSuperRay = !isBesselLine && (r % 5 === 0);
    const reach = isBesselLine
      ? (11.5 * Math.PI) / 180
      : maxReachRad * (isSuperRay ? (0.62 + 0.34 * rng()) : (0.14 + 0.42 * Math.pow(rng(), 1.55)));
    const baseWidth = isBesselLine
      ? 0.0046
      : (0.0055 + 0.0110 * rng()) * (isSuperRay ? 1.05 : 0.90);
    const strength = isBesselLine
      ? 0.16
      : hero.rayStrength * (isSuperRay ? (0.28 + 0.18 * rng()) : (0.14 + 0.22 * rng()));
    const curveRate = isBesselLine ? 0.04 : (rng() - 0.5) * 0.36;

    const dx = Math.cos(az) * ex + Math.sin(az) * nx;
    const dy = Math.cos(az) * ey + Math.sin(az) * ny;
    const dz = Math.cos(az) * ez + Math.sin(az) * nz;
    const sx = -Math.sin(az) * ex + Math.cos(az) * nx;
    const sy = -Math.sin(az) * ey + Math.cos(az) * ny;
    const sz = -Math.sin(az) * ez + Math.cos(az) * nz;

    const puffs = Math.max(18, Math.ceil(reach * W * (isBesselLine ? 0.14 : 0.11)));
    for (let k = 1; k <= puffs; k++) {
      const t = (k - 0.5 + (isBesselLine ? (rng() - 0.5) * 0.35 : (rng() - 0.5) * 0.72)) / puffs;
      if (t <= 0 || t >= 1) continue;
      if (!isBesselLine && rng() < 0.32) continue;

      const dist = radRad * 1.15 + t * reach;
      const cosD = Math.cos(dist);
      const sinD = Math.sin(dist);
      const spread = baseWidth * (isBesselLine ? (0.9 + 1.2 * t) : (0.65 + 2.8 * t));
      const lateral = curveRate * t * t * reach * 0.65 + (rng() - 0.5) * spread * (isBesselLine ? 0.9 : 2.15);

      let px = cx * cosD + (dx + sx * lateral) * sinD;
      let py = cy * cosD + (dy + sy * lateral) * sinD;
      let pz = cz * cosD + (dz + sz * lateral) * sinD;
      const pl = Math.hypot(px, py, pz) || 1;
      px /= pl; py /= pl; pz /= pl;

      const env = smoothstep(0.0, 0.10, t) * Math.pow(1 - t, isBesselLine ? 1.45 : 2.10);
      const puffW = spread * (isBesselLine ? 1.15 : (0.65 + 1.05 * rng()));
      const puffAmp = strength * env * (isBesselLine ? 0.30 : (0.24 + 0.68 * rng()) * 0.34);

      const lat = Math.asin(clamp(py, -1, 1));
      const lon = Math.atan2(px, pz);
      const cosLat = Math.max(0.08, Math.cos(lat));
      const cRow = (lat / Math.PI + 0.5) * H;
      const cCol = (lon / (2 * Math.PI) + 0.5) * W;
      const radPixY = Math.max(1, Math.ceil((puffW / Math.PI) * H));
      const radPixX = Math.max(1, Math.ceil((puffW / (2 * Math.PI * cosLat)) * W));

      const r0 = Math.max(0, Math.floor(cRow - radPixY));
      const r1 = Math.min(H - 1, Math.ceil(cRow + radPixY));
      const c0 = Math.floor(cCol - radPixX);
      const c1 = Math.ceil(cCol + radPixX);

      for (let rr = r0; rr <= r1; rr++) {
        const dyN = (rr + 0.5 - cRow) / radPixY;
        const dy2 = dyN * dyN;
        if (dy2 >= 1) continue;
        const rowOff = rr * W;
        for (let ccRaw = c0; ccRaw <= c1; ccRaw++) {
          const dxN = (ccRaw + 0.5 - cCol) / radPixX;
          const d2 = dxN * dxN + dy2;
          if (d2 >= 1) continue;
          const cc = ((ccRaw % W) + W) % W;
          const speckle = isBesselLine ? 0.85 : (0.44 + 0.56 * hash3(cc, rr, r * 19 + k));
          const wSoft = Math.pow(1 - d2, 2.0) * speckle;
          const idx = rowOff + cc;
          const add = puffAmp * wSoft;
          rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - clamp(add, 0, 0.55));
          freshBuf[idx] = Math.min(1.1, freshBuf[idx] + add * 0.18);
          tintBuf[idx] = tintBuf[idx] * (1 - add * 0.42) + rayTint * (add * 0.42);
        }
      }

      // 宽扇区随机微撒少量远端次级尘点（大散射半径 ±16 px，绝不成直线缝纫机虚线！）
      if (!isBesselLine && rng() < 0.055 && t > 0.12) {
        const pr = clamp(Math.floor(cRow + (rng() - 0.5) * 28), 0, H - 1);
        const pc = ((Math.floor(cCol + (rng() - 0.5) * 32) % W) + W) % W;
        pinpoint[pr * W + pc] = Math.min(1, pinpoint[pr * W + pc] + 0.35 + 0.45 * rng());
        tintBuf[pr * W + pc] = Math.min(1, tintBuf[pr * W + pc] * 0.45 + 0.55 * rayTint);
      }
    }
  }
}

/**
 * V10 2048×1024 NASA PIA00405 真实物理校准演化烘焙器
 */
function bakeLunarEvolutionMaps(THREE, config = {}) {
  const W = config.width || 2048;
  const H = config.height || 1024;
  const seed = config.seed ?? 0x4c554e50;
  const cacheKey = `${config.preset || 'sol-moon-v10'}:${seed}:${W}x${H}`;
  if (BAKED_CACHE.has(cacheKey)) {
    return BAKED_CACHE.get(cacheKey);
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

  const gLow = buildCoarseNoiseGrid(2.6, 3.2, -1.4, 5.1, false);
  const gMid = buildCoarseNoiseGrid(15.0, 1.1, 6.3, -2.8, false);
  const gFeo = buildCoarseNoiseGrid(4.5, 8.1, -3.6, 2.2, true);
  const gMin = buildCoarseNoiseGrid(5.2, -4.7, 9.3, -1.8, true);
  const gCoast = buildCoarseNoiseGrid(7.6, 2.4, -5.1, 3.8, true);
  const gShoal = buildCoarseNoiseGrid(15.2, -3.3, 4.9, -6.2, true);
  const gSharp = buildCoarseNoiseGrid(38.0, 4.1, -2.9, 6.5, false, 512, 256);

  // ------------------------------------------------------------------
  // 阶段 0：2K 浅起伏干爽斜长岩古高地基底
  // ------------------------------------------------------------------
  for (let r = 0; r < H; r++) {
    const py = sinLatArr[r];
    const cl = cosLatArr[r];
    const rowOff = r * W;
    for (let c = 0; c < W; c++) {
      const pz = cl * cosLonArr[c];
      const idx = rowOff + c;
      const nLow = sampleCoarse(gLow, c, r, W, H);
      const nMid = sampleCoarse(gMid, c, r, W, H);
      const nFeo = sampleCoarse(gFeo, c, r, W, H);
      const nMin = sampleCoarse(gMin, c, r, W, H);
      const nFine = sampleCoarse(gShoal, c, r, W, H);
      const microHash = hash3(c >> 1, r >> 1, 73);

      height[idx] = 0.16 - 0.06 * pz - 0.03 * py + 0.10 * (nLow - 0.5)
        + (nMid - 0.5) * 0.052 + (nFine - 0.5) * 0.026 + (microHash - 0.5) * 0.009;
      feo[idx] = clamp(0.05 + smoothstep(0.30, 0.88, nFeo) * 0.28, 0.02, 0.38);
      ti[idx] = clamp(0.22 + 0.52 * nMin, 0.05, 0.92);
      tintBuf[idx] = clamp(0.45 + (nMin - 0.5) * 0.38 + (nFine - 0.5) * 0.24, 0.08, 0.92);
      cavity[idx] = smoothstep(0.44, 0.86, 1 - nMid) * 0.14;
    }
  }

  // ------------------------------------------------------------------
  // 阶段 1：肩并肩密排的真实 LRO 浅碟脆刃饱和高地（中等浅碟坑数量翻倍至 960 座，坑深校准 -42%！）
  // ------------------------------------------------------------------
  const makeComplexBatch = (radMin, radMax, powExp, count, softRange, depthScale, freshProb, walledProb, overwriteBase) => {
    for (let i = 0; i < count; i++) {
      const u1 = rng();
      const u2 = rng();
      const z = 2 * u1 - 1;
      const phi = u2 * Math.PI * 2;
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      const cx = rr * Math.cos(phi);
      const cy = z;
      const cz = rr * Math.sin(phi);

      const tSize = Math.pow(rng(), powExp);
      const radDeg = radMin + (radMax - radMin) * tSize;
      const radRad = (radDeg * Math.PI) / 180;
      const isComplex = radDeg >= 1.35;
      const isWalledPlain = radDeg >= 1.55 && rng() < walledProb;
      const isYoung = rng() < freshProb;
      const softness = isYoung ? (0.05 + 0.16 * rng()) : (softRange[0] + (softRange[1] - softRange[0]) * rng());
      const erosionMul = 1.0 - 0.48 * softness;
      // V10 真实 LRO 浅碟深径比：坑更浅阔、壁更脆薄，彻底消除厚泥巴黑洞！
      const baseDepth = isWalledPlain
        ? (0.056 + 0.058 * Math.sqrt(radDeg / 5.0))
        : isComplex
          ? (0.068 + 0.072 * Math.sqrt(radDeg / 5.0))
          : (0.032 + 0.064 * (radDeg / 1.40));
      const depth = baseDepth * depthScale * erosionMul * (0.75 + 0.50 * rng());
      const rimH = depth * (isWalledPlain ? (0.72 + 0.24 * rng()) : (0.62 + 0.24 * rng()));
      const peakH = (isComplex && !isWalledPlain && radDeg > 2.0 && softness < 0.55 && rng() < 0.62)
        ? depth * (0.36 + 0.24 * rng())
        : (isWalledPlain && rng() < 0.30 ? depth * 0.26 : 0);
      const fresh = isYoung ? (0.74 + 0.26 * rng()) : (0.03 + 0.15 * rng());
      const excavTint = isYoung ? (0.78 + 0.20 * rng()) : (0.18 + 0.46 * rng());

      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz,
        radRad, depth, rimH, peakH,
        overwrite: overwriteBase * (0.68 + 0.32 * rng()),
        fresh,
        softness,
        darkFloor: false,
        walledPlain: isWalledPlain,
        excavTint,
        polyA3: (rng() - 0.5) * (0.095 + 0.04 * softness), polyP3: rng() * Math.PI * 2,
        polyA5: (rng() - 0.5) * 0.068, polyP5: rng() * Math.PI * 2,
        polyA6: (rng() - 0.5) * 0.052, polyP6: rng() * Math.PI * 2,
        isComplex,
      });

      if (isWalledPlain && rng() < 0.45) {
        const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
        const subCount = 1 + Math.floor(rng() * 3);
        for (let s = 0; s < subCount; s++) {
          const sa = rng() * Math.PI * 2;
          const sd = radRad * (0.20 + 0.66 * rng());
          let sx = cx + (Math.cos(sa) * ex + Math.sin(sa) * nx) * sd;
          let sy = cy + (Math.cos(sa) * ey + Math.sin(sa) * ny) * sd;
          let sz = cz + (Math.cos(sa) * ez + Math.sin(sa) * nz) * sd;
          const sl = Math.hypot(sx, sy, sz) || 1;
          sx /= sl; sy /= sl; sz /= sl;
          const sr = radRad * (0.13 + 0.22 * rng());
          stampMicroCraterFast(buf, trig, W, H, sx, sy, sz, sr, depth * 0.66, depth * 0.44, 0.85, 0.14, 0.18, 0.48, 0.25);
        }
      }
    }
  };

  const makeFastMicroBatch = (radMin, radMax, powExp, count, softRange, depthScale, freshProb, flatProb, overwriteBase) => {
    for (let i = 0; i < count; i++) {
      const u1 = rng();
      const u2 = rng();
      const z = 2 * u1 - 1;
      const phi = u2 * Math.PI * 2;
      const rr = Math.sqrt(Math.max(0, 1 - z * z));
      const cx = rr * Math.cos(phi);
      const cy = z;
      const cz = rr * Math.sin(phi);

      const tSize = Math.pow(rng(), powExp);
      const radDeg = radMin + (radMax - radMin) * tSize;
      const radRad = (radDeg * Math.PI) / 180;
      const isYoung = rng() < freshProb;
      const softness = isYoung ? (0.05 + 0.16 * rng()) : (softRange[0] + (softRange[1] - softRange[0]) * rng());
      const depth = (0.026 + 0.058 * (radDeg / 1.15)) * depthScale * (1 - 0.42 * softness) * (0.72 + 0.56 * rng());
      const rimH = depth * (0.64 + 0.24 * rng());
      const fresh = isYoung ? (0.76 + 0.24 * rng()) : (0.04 + 0.18 * rng());
      const excavTint = isYoung ? (0.78 + 0.20 * rng()) : (0.20 + 0.46 * rng());
      const flatRatio = rng() < flatProb ? 0.55 : 0.0;

      stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, rimH, overwriteBase, fresh, softness, excavTint, flatRatio);
    }
  };

  // 第 1A 层：远古超大型浅平底巨环山（120 座，82% Walled Plains！）
  makeComplexBatch(3.2, 8.8, 2.2, 120, [0.46, 0.88], 1.0, 0.02, 0.82, 0.78);
  for (const hero of LUNAR_HERO_CRATERS) {
    if (!hero.ancientWall) continue;
    const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad: (hero.rad * Math.PI) / 180,
      depth: hero.depth,
      rimH: hero.rim,
      peakH: 0,
      overwrite: 0.84,
      fresh: hero.fresh,
      softness: 0.36,
      darkFloor: false,
      walledPlain: true,
      excavTint: hero.excavTint,
      polyA3: 0.06, polyP3: 0.9, polyA5: -0.045, polyP5: 2.4, polyA6: 0.032, polyP6: 1.1,
      isComplex: true,
    });
  }
  // 第 1B 层：肩并肩密排的中型浅平底脆刃高地坑（加量至 1320 座，唤醒东南与南部高地满屏细密清晰小环山！）
  makeComplexBatch(0.92, 3.2, 1.88, 1320, [0.18, 0.76], 1.10, 0.04, 0.66, 0.74);
  // 第 1C 层：清晰立体脆刃小坑群（加密至 6400 座，混合平底碟坑与锐利针孔碗，彻底告别亮面光滑蛋壳感！）
  makeFastMicroBatch(0.36, 1.05, 1.62, 6400, [0.10, 0.68], 1.16, 0.03, 0.40, 0.66);
  // 第 1D 层：极密针孔微蜂窝坑阵（15,000 座！）
  makeFastMicroBatch(0.13, 0.40, 1.52, 15000, [0.08, 0.66], 1.12, 0.02, 0.16, 0.54);

  // 第 1E 层：8 条极克制次级连珠坑链（仅放高纬与背侧，绝不在正面月海边界切出人工点虚线！）
  for (let ch = 0; ch < 8; ch++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    let cx = rr * Math.cos(phi);
    let cy = z;
    let cz = rr * Math.sin(phi);
    if (cz > 0.35 && Math.abs(cy) < 0.65) cz = -cz; // 避开正面主视角月海边界
    const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
    const dirA = rng() * Math.PI * 2;
    const dx = Math.cos(dirA) * ex + Math.sin(dirA) * nx;
    const dy = Math.cos(dirA) * ey + Math.sin(dirA) * ny;
    const dz = Math.cos(dirA) * ez + Math.sin(dirA) * nz;
    const chainLen = 4 + Math.floor(rng() * 4);
    const baseRadDeg = 0.22 + 0.28 * rng();
    for (let k = 0; k < chainLen; k++) {
      const stepAng = ((k * baseRadDeg * 1.75) * Math.PI) / 180;
      let px = cx + dx * stepAng;
      let py = cy + dy * stepAng;
      let pz = cz + dz * stepAng;
      const pl = Math.hypot(px, py, pz) || 1;
      px /= pl; py /= pl; pz /= pl;
      const rRad = (baseRadDeg * (0.72 + 0.50 * rng()) * Math.PI) / 180;
      const dp = 0.032 + 0.022 * rng();
      stampMicroCraterFast(buf, trig, W, H, px, py, pz, rRad, dp, dp * 0.60, 0.80, 0.12, 0.18, 0.50, 0.15);
    }
  }

  // ------------------------------------------------------------------
  // 阶段 2：巨型撞击盆地 + 放射雕槽 + 极克制蜿蜒皱脊（彻底消灭双轨公路线！）
  // ------------------------------------------------------------------
  const preparedBasins = LUNAR_MARIA_BLUEPRINT.map((b, bi) => {
    const [cx, cy, cz] = lonLatToVec(b.lon, b.lat);
    const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
    let rbx = 0, rby = 0, rbz = 0;
    const hasRimBias = b.rimBiasLon != null;
    if (hasRimBias) {
      const [bx, by, bz] = lonLatToVec(b.rimBiasLon, b.rimBiasLat);
      const dx = bx - cx;
      const dy = by - cy;
      const dz = bz - cz;
      const dl = Math.hypot(dx, dy, dz) || 1;
      rbx = dx / dl; rby = dy / dl; rbz = dz / dl;
    }
    return {
      ...b,
      cx, cy, cz, ex, ey, ez, nx, ny, nz,
      radRad: (b.rad * Math.PI) / 180,
      cosR: Math.cos(b.rot),
      sinR: Math.sin(b.rot),
      hasRimBias, rbx, rby, rbz,
      phaseA: bi * 1.73 + 0.4,
      phaseB: bi * 2.91 + 1.2,
      colShift: (bi * 173) % W,
      rowShift: (bi * 67) % H,
    };
  });

  for (let bi = 0; bi < preparedBasins.length; bi++) {
    const b = preparedBasins[bi];
    const maxScale = Math.max(b.sx, b.sy);
    const maxAng = b.radRad * maxScale * (b.sculpture ? 2.08 : (b.multiRing ? 1.85 : 1.62));
    const latC = Math.asin(clamp(b.cy, -1, 1));
    const lonC = Math.atan2(b.cx, b.cz);
    const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
    const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
    const cosMax = Math.cos(maxAng);
    const jagged = b.coastJagged ?? 0.40;
    const feoTarget = b.feoDepth ?? 0.85;
    const tiVar = b.tiVar ?? 0.34;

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
        const dot = px * b.cx + py * b.cy + pz * b.cz;
        if (dot < cosMax) continue;

        const chord2 = Math.max(0, 2 - 2 * dot);
        const ang = chord2 < 0.06 ? Math.sqrt(chord2) * (1 + chord2 / 24) : Math.acos(clamp(dot, -1, 1));
        const dx = px - b.cx * dot;
        const dy = py - b.cy * dot;
        const dz = pz - b.cz * dot;
        const txRaw = dx * b.ex + dy * b.ey + dz * b.ez;
        const tyRaw = dx * b.nx + dy * b.ny + dz * b.nz;
        const tx = (txRaw * b.cosR + tyRaw * b.sinR) / b.sx;
        const ty = (-txRaw * b.sinR + tyRaw * b.cosR) / b.sy;
        const az = Math.atan2(ty, tx);
        const effAng = Math.hypot(tx, ty);
        const scaledDist = ang > 1e-5 ? (ang * (effAng / Math.max(1e-5, Math.hypot(txRaw, tyRaw)))) : 0;

        const cSh = (col + b.colShift) % W;
        const coastFbm = sampleCoarse(gCoast, cSh, row, W, H) - 0.5;
        const shoalNoise = sampleCoarse(gShoal, col, row, W, H);
        // 像素级高精 3D 分形海岸碎裂噪声（512×256 查表加速，尖锐犬牙交错且烘焙速度提升 2×！）
        const sharpCoast = sampleCoarse(gSharp, cSh, (row + b.rowShift) % H, W, H) - 0.5;
        const lobeMod = 1.0 + 0.08 * Math.cos(b.lobes * az + b.phaseA) + 0.045 * Math.sin((b.lobes + 2) * az + b.phaseB)
          + coastFbm * jagged + (shoalNoise - 0.5) * 0.18 + sharpCoast * (0.12 + 0.16 * jagged);
        const s = scaledDist / (b.radRad * Math.max(0.50, lobeMod));
        if (s > (b.sculpture ? 2.02 : (b.multiRing ? 1.82 : 1.56))) continue;

        const idx = rowOff + col;
        const hOld = height[idx];

        // 巨盆放射雕刻纹（克制自然，增强高地方向性岩石纹路！）
        if (b.sculpture && s > 1.05 && s < 2.00) {
          const scEnv = smoothstep(1.05, 1.18, s) * (1 - smoothstep(1.55, 2.00, s));
          const groove = Math.sin(38 * az + b.phaseA) * 0.42 + Math.cos(67 * az - b.phaseB) * 0.34 + Math.sin(105 * az + s * 6.0) * 0.24;
          height[idx] += groove * 0.032 * scEnv * (0.45 + 0.55 * shoalNoise);
        }

        if (b.rim > 0 && s > 0.86 && s < 1.38) {
          let arcMask = 0.40 + 0.60 * smoothstep(0.15, 0.85, 0.5 + 0.5 * Math.cos(2 * az + b.phaseB));
          if (b.hasRimBias) {
            const align = (dx * b.rbx + dy * b.rby + dz * b.rbz) / Math.max(1e-5, Math.hypot(dx, dy, dz));
            arcMask = Math.max(arcMask * 0.28, smoothstep(-0.12, 0.72, align));
          }
          const peakJitter = 0.46 + 0.54 * shoalNoise;
          const ridgeProf = Math.exp(-Math.pow((s - 1.05) / 0.095, 2));
          height[idx] += b.rim * ridgeProf * arcMask * b.rimArc * peakJitter;
          if (b.multiRing) {
            const outerRing = Math.exp(-Math.pow((s - 1.44) / 0.085, 2));
            height[idx] += b.rim * 0.68 * outerRing * peakJitter;
          }
        }

        if (s < 1.28) {
          if (b.subtleBasin) {
            const bc = 1 - smoothstep(0.84, 1.04, s);
            height[idx] -= 0.07 * bc;
            feo[idx] = Math.max(feo[idx], bc * 0.28);
            continue;
          }
          const basinCore = 1.0 - smoothstep(0.76, 1.03, s + (shoalNoise - 0.5) * 0.24 + sharpCoast * 0.16);
          const islandCut = smoothstep(0.62, 0.80, shoalNoise + sharpCoast * 0.35) * smoothstep(0.24, 0.94, s) * (jagged > 0.50 ? 0.82 : 0.28);

          const excavatedH = hOld - 0.28 * smoothstep(1.06, 0.72, s);
          const peakProtrude = smoothstep(0.08, 0.22, excavatedH - b.lava) * smoothstep(0.36, 0.96, s);
          const flood = clamp(basinCore * (1.0 - peakProtrude * 0.90) * (1.0 - islandCut), 0, 1);

          const marginStain = (1 - smoothstep(0.84, 1.26, s)) * smoothstep(0.28, 0.78, shoalNoise + sharpCoast * 0.3) * (0.48 * feoTarget);
          if (marginStain > 0.01 && flood < 0.52) {
            feo[idx] = Math.max(feo[idx], marginStain);
            ti[idx] = ti[idx] * (1 - marginStain * 0.55) + b.ti * (marginStain * 0.55);
          }

          if (flood > 0.01) {
            // 极柔和蜿蜒月海皱脊（大幅增扭曲 + 降幅 60%，彻底消灭双轨公路线！）
            const wAngle = s * 6.5 + (shoalNoise - 0.5) * 4.8 + coastFbm * 3.5;
            const wrinkle = Math.exp(-Math.pow(Math.sin(wAngle) / 0.22, 2)) * smoothstep(0.28, 0.72, s) * (1 - smoothstep(0.80, 0.94, s)) * 0.0055 * (0.35 + 0.65 * shoalNoise);
            const ghostCarry = clamp(excavatedH - b.lava, -0.12, 0.10) * 0.10;
            const targetH = b.lava + ghostCarry + wrinkle;
            height[idx] = hOld * (1 - flood) + targetH * flood;

            const flowDepthJitter = 0.88 + 0.24 * sampleCoarse(gMin, cSh, row, W, H);
            const targetFeo = clamp(feoTarget * flowDepthJitter, 0.42, 0.98);
            feo[idx] = clamp(feo[idx] * (1 - flood) + targetFeo * flood, 0, 1);
            freshBuf[idx] *= 1 - flood * 0.92;
            cavity[idx] *= 1 - flood * 0.82;

            const flowPatch = sampleCoarse(gCoast, col, (row + b.rowShift) % H, W, H);
            // 澄海标志性外缘冷青暗玄武环带（复现原图 1 澄海独有特征！）
            const serRimBoost = b.serRimBlue ? smoothstep(0.68, 0.96, s) * 0.30 : 0.0;
            const localTi = clamp(b.ti + serRimBoost + (flowPatch - 0.5) * tiVar, 0.03, 0.98);
            const chemBlend = smoothstep(0.10, 0.48, flood);
            ti[idx] = ti[idx] * (1 - chemBlend) + localTi * chemBlend;
            tintBuf[idx] = tintBuf[idx] * (1 - chemBlend * 0.78) + (0.36 + 0.32 * localTi) * (chemBlend * 0.78);
          }
        }
      }
    }
  }

  // 解析连续峭壁阿尔卑斯月谷（纤细克制、零圆刷锯齿！）
  stampContinuousLunarValley(buf, trig, W, H, -1.5, 47.0, 5.5, 50.8, 0.36, 0.052);
  stampContinuousLunarValley(buf, trig, W, H, 43.0, -35.0, 52.5, -43.5, 0.48, 0.044);

  // ------------------------------------------------------------------
  // 阶段 2B：写入真实矿物地质省
  // ------------------------------------------------------------------
  for (let pi = 0; pi < LUNAR_MINERAL_PROVINCES.length; pi++) {
    const mp = LUNAR_MINERAL_PROVINCES[pi];
    const [cx, cy, cz] = lonLatToVec(mp.lon, mp.lat);
    const radRad = (mp.rad * Math.PI) / 180;
    const maxAng = radRad * 1.45;
    const latC = Math.asin(clamp(cy, -1, 1));
    const lonC = Math.atan2(cx, cz);
    const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
    const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
    const cosMax = Math.cos(maxAng);
    const pShift = (pi * 211) % W;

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
        const ang = Math.sqrt(Math.max(0, 2 - 2 * dot));
        const patchN = sampleCoarse(gShoal, (col + pShift) % W, row, W, H);
        const s = ang / (radRad * (0.72 + 0.58 * patchN));
        if (s >= 1.0) continue;
        const w = Math.pow(1 - s * s, 1.55) * (0.45 + 0.55 * patchN);
        const idx = rowOff + col;
        tintBuf[idx] = clamp(tintBuf[idx] + mp.tintShift * w, 0.02, 0.98);
        if (mp.matBoost > 0) {
          freshBuf[idx] = clamp(freshBuf[idx] + mp.matBoost * w * (1 - feo[idx] * 0.65), 0, 1.15);
        } else {
          freshBuf[idx] = Math.max(0, freshBuf[idx] * (1 + mp.matBoost * w));
        }
        feo[idx] = clamp(feo[idx] + mp.feoShift * w * (1 - feo[idx] * 0.6), 0.02, 0.98);
      }
    }
  }

  // ------------------------------------------------------------------
  // 阶段 3：后月海精致锐坑 + 标志性大坑 + 280 座自然柔和「星点微晕小陨石坑」+ 针尖星尘
  // ------------------------------------------------------------------
  for (let i = 0; i < 860; i++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const cx = rr * Math.cos(phi);
    const cy = z;
    const cz = rr * Math.sin(phi);

    const lat = Math.asin(clamp(cy, -1, 1));
    const lon = Math.atan2(cx, cz);
    const row = clamp(Math.floor((lat / Math.PI + 0.5) * H), 0, H - 1);
    const col = ((Math.floor((lon / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
    const inMare = feo[row * W + col] > 0.52;
    if (inMare && rng() > 0.36) continue;

    const radDeg = inMare
      ? (0.14 + 0.70 * Math.pow(rng(), 2.3))
      : (0.20 + 1.45 * Math.pow(rng(), 2.1));
    const isComplex = radDeg >= 1.25;
    const depth = (0.060 + 0.072 * (radDeg / 1.5)) * (0.80 + 0.40 * rng());
    const isFresh = rng() < (inMare ? 0.24 : 0.14);
    const freshVal = isFresh ? (0.76 + 0.24 * rng()) : (0.08 + 0.18 * rng());
    const excavTint = isFresh ? (0.84 + 0.16 * rng()) : (0.34 + 0.30 * rng());

    if (radDeg < 0.70) {
      stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, (radDeg * Math.PI) / 180, depth, depth * 0.68, 0.88, freshVal, 0.06, excavTint, 0.14);
    } else {
      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz,
        radRad: (radDeg * Math.PI) / 180,
        depth,
        rimH: depth * 0.68,
        peakH: isComplex ? depth * 0.36 : 0,
        overwrite: 0.90,
        fresh: freshVal,
        softness: 0.05 + 0.14 * rng(),
        darkFloor: false,
        walledPlain: radDeg > 1.40 && rng() < 0.42,
        excavTint,
        polyA3: (rng() - 0.5) * 0.055, polyP3: rng() * Math.PI * 2,
        polyA5: (rng() - 0.5) * 0.042, polyP5: rng() * Math.PI * 2,
        polyA6: (rng() - 0.5) * 0.030, polyP6: rng() * Math.PI * 2,
        isComplex,
      });
    }
  }

  for (const hero of LUNAR_HERO_CRATERS) {
    if (hero.ancientWall) continue;
    const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad: (hero.rad * Math.PI) / 180,
      depth: hero.depth,
      rimH: hero.rim,
      peakH: hero.peak,
      overwrite: 0.94,
      fresh: hero.fresh,
      softness: hero.darkFloor ? 0.16 : 0.05,
      darkFloor: Boolean(hero.darkFloor),
      walledPlain: Boolean(hero.darkFloor),
      sculptedEjecta: Boolean(hero.sculptedEjecta),
      excavTint: hero.excavTint,
      polyA3: 0.052, polyP3: hero.raySeed * 0.31,
      polyA5: 0.038, polyP5: hero.raySeed * 0.77,
      polyA6: 0.026, polyP6: hero.raySeed * 1.19,
      isComplex: true,
    });
    stampFeatheryEjectaRays(buf, W, H, hero);
  }

  // V12 静海南缘笛卡尔冰青高地微星集群（复现原图 1 静海下方晶莹浅蓝亮坑簇！）
  for (let i = 0; i < 24; i++) {
    const lon = 8 + (rng() - 0.5) * 18;
    const lat = -16 + (rng() - 0.5) * 16;
    const [cx, cy, cz] = lonLatToVec(lon, lat);
    const radDeg = 0.09 + 0.17 * Math.pow(rng(), 2.0);
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, 'cyan');
  }

  // V12 320 座真实「精致星点柔晕小陨石坑」（零肥大棉球与雪花贴纸，如星空碎钻点缀暗海与高地！）
  for (let i = 0; i < 320; i++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const cx = rr * Math.cos(phi);
    const cy = z;
    const cz = rr * Math.sin(phi);
    const lat = Math.asin(clamp(cy, -1, 1));
    const lon = Math.atan2(cx, cz);
    const row = clamp(Math.floor((lat / Math.PI + 0.5) * H), 0, H - 1);
    const col = ((Math.floor((lon / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
    const inMare = feo[row * W + col] > 0.48;
    const radDeg = 0.095 + 0.225 * Math.pow(rng(), 2.25);
    const tintRoll = rng();
    const tintMode = inMare
      ? (tintRoll < 0.52 ? 'cyan' : (tintRoll < 0.80 ? 'emerald' : 'silver'))
      : (tintRoll < 0.46 ? 'cyan' : 'silver');
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, tintMode);
  }

  // 全星 ~4200 颗 1–2 px 针尖微坑星尘
  for (let i = 0; i < 4200; i++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const lat = Math.asin(clamp(z, -1, 1));
    const lon = Math.atan2(rr * Math.cos(phi), rr * Math.sin(phi));
    const row = clamp(Math.floor((lat / Math.PI + 0.5) * H), 0, H - 1);
    const col = ((Math.floor((lon / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
    const idx = row * W + col;
    const inMare = feo[idx] > 0.55;
    if (inMare && rng() > 0.14) continue;
    const amp = (0.28 + 0.72 * Math.pow(rng(), 1.6)) * (inMare ? 0.78 : 1.0);
    pinpoint[idx] = Math.min(1, pinpoint[idx] + amp);
    if (rng() < 0.66) {
      tintBuf[idx] = clamp(tintBuf[idx] * 0.35 + 0.65 * (0.84 + 0.16 * rng()), 0, 1);
    }
    const halo = amp * 0.28;
    const cL = (col - 1 + W) % W;
    const cR = (col + 1) % W;
    pinpoint[row * W + cL] = Math.min(1, pinpoint[row * W + cL] + halo);
    pinpoint[row * W + cR] = Math.min(1, pinpoint[row * W + cR] + halo);
    if (row > 0) pinpoint[(row - 1) * W + col] = Math.min(1, pinpoint[(row - 1) * W + col] + halo);
    if (row < H - 1) pinpoint[(row + 1) * W + col] = Math.min(1, pinpoint[(row + 1) * W + col] + halo);
  }

  // ------------------------------------------------------------------
  // 阶段 4：打包 2048×1024 HalfFloat topoTex + RGBA8 detailTex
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

  const topoTex = new THREE.DataTexture(
    topoData,
    W,
    H,
    THREE.RGBAFormat,
    useHalfFloat ? THREE.HalfFloatType : THREE.FloatType,
  );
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

  const bundle = { topoTex, detailTex, width: W, height: H };
  BAKED_CACHE.set(cacheKey, bundle);
  return bundle;
}

const PHOTOREAL_SOLID_VERTEX = /* glsl */ `
  uniform vec3 uSunDir;
  varying vec3 vLocalPos;
  varying vec3 vLocalSun;
  varying vec3 vLocalEye;
  varying vec3 vWorldPos;

  void main() {
    vec3 localDir = normalize(position);
    vLocalPos = localDir;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;

    vec3 mx = normalize(modelMatrix[0].xyz);
    vec3 my = normalize(modelMatrix[1].xyz);
    vec3 mz = normalize(modelMatrix[2].xyz);
    vec3 sunW = normalize(uSunDir);
    vec3 eyeW = normalize(cameraPosition - wp.xyz);
    vLocalSun = normalize(vec3(dot(mx, sunW), dot(my, sunW), dot(mz, sunW)));
    vLocalEye = normalize(vec3(dot(mx, eyeW), dot(my, eyeW), dot(mz, eyeW)));

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PHOTOREAL_SOLID_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uTopoTex;
  uniform sampler2D uDetailTex;
  uniform vec3 uSunDir;
  uniform vec3 uStarTint;
  uniform float uMineralBoost;
  uniform float uEarthshine;
  uniform float uHeightScale;
  uniform int uViewMode;

  varying vec3 vLocalPos;
  varying vec3 vLocalSun;
  varying vec3 vLocalEye;
  varying vec3 vWorldPos;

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

  // V10 真实浅碟薄刃微坑 + 自然柔和星点微晕小坑（彻底消灭几何雪花！）
  vec4 microCraterLayer(vec3 p, float freq) {
    vec3 q = p * freq;
    vec3 g = floor(q);
    vec3 f = fract(q);
    float hSum = 0.0;
    float starSum = 0.0;
    float darkSum = 0.0;
    float cyanSum = 0.0;
    for (int z = -1; z <= 1; z++) {
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec3 o = vec3(float(x), float(y), float(z));
          vec3 cell = g + o;
          vec3 r = h33(cell);
          if (r.z < 0.24) continue;
          vec3 diff = o + 0.30 + 0.40 * r - f;
          float d = length(diff);
          float rad = 0.085 + 0.105 * fract(r.x * 7.3);
          float ageRand = fract(r.y * 9.3 + r.x * 3.1);
          float isStarYoung = smoothstep(0.90, 0.99, ageRand);
          float maxR = rad * (isStarYoung > 0.05 ? 1.42 : 1.26);
          if (d < min(maxR, 0.285)) {
            float u = d / rad;
            float edgeZero = smoothstep(1.26, 1.01, u);
            float isFlat = step(0.52, fract(r.z * 5.3));
            if (u < 1.0) {
              float u2 = u * u;
              float bowl = mix(1.0 - u2 * u2 * 0.56 - u2 * 0.44, 1.0 - smoothstep(0.62, 0.99, u), isFlat);
              float rim = exp(-pow((u - 0.96) / 0.080, 2.0));
              hSum += (-0.78 * bowl + 0.48 * rim) * rad;
              darkSum = max(darkSum, bowl * 0.18);
            } else if (u < 1.26) {
              float rimOut = exp(-pow((u - 1.0) / 0.11, 2.0)) * edgeZero;
              hSum += 0.30 * rimOut * rad;
            }
            // 自然柔和星点微晕（针尖亮核 + 不规则柔和星云晕，彻底告别对称尖刺雪花！）
            if (isStarYoung > 0.02) {
              vec3 dn = diff / max(d, 1e-4);
              float ang = atan(dn.y + dn.z * 0.37, dn.x - dn.z * 0.41);
              float softLobe = 0.55 + 0.28 * cos(ang * 3.0 + r.y * 12.0) + 0.17 * sin(ang * 2.0 - r.z * 9.0);
              float coreDot = exp(-u * u * 3.8);
              float softGlow = exp(-pow(u / max(0.45, 0.92 * softLobe), 2.0)) * 0.46 * smoothstep(0.285, 0.12, d);
              float sVal = clamp(coreDot * 0.92 + softGlow, 0.0, 1.0) * isStarYoung;
              float isCyan = smoothstep(0.32, 0.78, fract(r.z * 7.1));
              starSum = max(starSum, sVal);
              cyanSum = max(cyanSum, sVal * isCyan);
            }
          }
        }
      }
    }
    return vec4(hSum, starSum, darkSum, cyanSum);
  }

  void tangentFrame(vec3 p, out vec3 east, out vec3 north) {
    vec3 up = abs(p.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    east = normalize(cross(up, p));
    north = cross(p, east);
  }

  void main() {
    vec3 p = normalize(vLocalPos);
    vec3 L = normalize(vLocalSun);
    vec3 V = normalize(vLocalEye);

    vec2 uv0 = dirToUv(p);
    vec4 topo = texture2D(uTopoTex, uv0);
    vec4 det = texture2D(uDetailTex, uv0);

    float h0 = topo.r;
    float feoRaw = clamp(topo.g, 0.0, 1.0);
    float tiRaw = clamp(topo.b, 0.0, 1.0);
    float fresh = clamp(topo.a, 0.0, 1.2);

    float cavityDark = det.r;
    float excavTint = det.g;
    float pinpointBright = det.b;
    float rayFilament = det.a;

    // 1. 多频 3D 球面矿物斑驳与干爽极细风化岩石粉
    float pxSpan = clamp(length(fwidth(p)) * 0.55, 0.0006, 0.0055);
    float hiFade = 1.0 - smoothstep(0.0026, 0.0064, pxSpan);

    float broadMottle = n3(p * 11.0 + vec3(3.1, 7.4, 2.8));
    float midColorPatch = n3(p * 19.0 + vec3(11.3, -4.6, 8.2));
    float fineSpot = n3(p * 44.0 + vec3(4.2, 1.7, 8.9));
    float fineHueSpot = n3(p * 56.0 - vec3(9.4, 6.1, -3.5));
    float microMottle = n3(p * 118.0 - vec3(6.1, 3.4, 2.2));
    float ultraPowder = n3(p * 270.0 + vec3(9.3, 5.1, 7.6)) * hiFade + 0.5 * (1.0 - hiFade);
    float mineralDust = broadMottle * 0.15 + fineSpot * 0.28 + microMottle * 0.33 + ultraPowder * 0.24;

    // 2. V12 三频无限分辨率高锐浅碟微坑（48 + 96 + 185 无缝衔接 2K 烘焙坑，彻底消灭 2.4x 放大软模糊边！）
    vec4 mcMid = microCraterLayer(p + vec3(-3.1, 4.2, -1.5), 48.0);
    vec4 mcA = microCraterLayer(p, 96.0);
    vec4 mcBRaw = hiFade > 0.05 ? microCraterLayer(p + vec3(2.7, -1.9, 4.3), 185.0) : vec4(0.0);
    float mareSmooth = smoothstep(0.40, 0.80, feoRaw);
    float microCraterMask = 1.0 - 0.85 * mareSmooth;
    float mcStarBright = clamp(mcA.y * 0.52 + mcBRaw.y * hiFade * 0.54, 0.0, 1.0) * (1.0 - 0.58 * mareSmooth);
    float mcDark = clamp(mcMid.z * 0.72 + mcA.z * 0.78 + mcBRaw.z * hiFade * 0.68, 0.0, 1.0) * microCraterMask;
    float mcCyan = clamp(mcA.w * 0.78 + mcBRaw.w * hiFade * 0.68, 0.0, 1.0) * (1.0 - 0.48 * mareSmooth);

    // 3. V12 频段分离高通脆壁法线 + 三频无限分辨率锐雕
    vec3 east, north;
    tangentFrame(p, east, north);
    float eps = max(pxSpan, 0.00085);
    float hE = sampleHeight(normalize(p + east * eps));
    float hW = sampleHeight(normalize(p - east * eps));
    float hN = sampleHeight(normalize(p + north * eps));
    float hS = sampleHeight(normalize(p - north * eps));
    vec3 fineGrad = (east * (hE - hW) + north * (hN - hS)) / (2.0 * eps);

    // 低通大尺度坡度（约 5.2× 采样跨度），减去它即得到纯高频环形山脆壁斜率！
    float epsC = max(eps * 5.2, 0.0056);
    float hEc = sampleHeight(normalize(p + east * epsC));
    float hWc = sampleHeight(normalize(p - east * epsC));
    float hNc = sampleHeight(normalize(p + north * epsC));
    float hSc = sampleHeight(normalize(p - north * epsC));
    vec3 lowGrad = (east * (hEc - hWc) + north * (hNc - hSc)) / (2.0 * epsC);
    vec3 hpCraterGrad = fineGrad - lowGrad * 0.84;

    float mEps0 = 0.0014;
    float mcE0 = microCraterLayer(normalize(p + east * mEps0) + vec3(-3.1, 4.2, -1.5), 48.0).x;
    float mcN0 = microCraterLayer(normalize(p + north * mEps0) + vec3(-3.1, 4.2, -1.5), 48.0).x;
    vec2 mcDiff0 = clamp(vec2(mcE0 - mcMid.x, mcN0 - mcMid.x) / mEps0, vec2(-15.0), vec2(15.0));

    float mEps = 0.00082;
    float mcE = microCraterLayer(normalize(p + east * mEps), 96.0).x;
    float mcN = microCraterLayer(normalize(p + north * mEps), 96.0).x;
    vec2 mcDiff = clamp(vec2(mcE - mcA.x, mcN - mcA.x) / mEps, vec2(-16.0), vec2(16.0));
    float mEps2 = 0.00046;
    vec2 mcDiff2 = vec2(0.0);
    if (hiFade > 0.1) {
      float mcE2 = microCraterLayer(normalize(p + east * mEps2) + vec3(2.7, -1.9, 4.3), 185.0).x;
      float mcN2 = microCraterLayer(normalize(p + north * mEps2) + vec3(2.7, -1.9, 4.3), 185.0).x;
      mcDiff2 = clamp(vec2(mcE2 - mcBRaw.x, mcN2 - mcBRaw.x) / mEps2, vec2(-14.0), vec2(14.0)) * hiFade;
    }
    float gritE = (n3((p + east * 0.0016) * 230.0) - n3((p - east * 0.0016) * 230.0));
    float gritN = (n3((p + north * 0.0016) * 230.0) - n3((p - north * 0.0016) * 230.0));
    vec3 microGrad = (east * (mcDiff0.x * 0.064 + mcDiff.x * 0.082 + mcDiff2.x * 0.062) + north * (mcDiff0.y * 0.064 + mcDiff.y * 0.082 + mcDiff2.y * 0.062)) * microCraterMask
      + (east * gritE + north * gritN) * (1.0 - 0.72 * mareSmooth) * 2.85 * hiFade;

    float mu = dot(p, L);
    float nv = max(0.025, dot(p, V));
    // 低频盆地山坡白天压平防泥巴；高频环形山脆刃与三频微坑全昼面保持幸运成像叠加般的清脆锐度！
    float lowRake = mix(0.18, 1.30, 1.0 - smoothstep(0.02, 0.56, max(0.0, mu)));
    float hpRake  = mix(0.98, 1.66, 1.0 - smoothstep(0.04, 0.80, max(0.0, mu)));
    float microRake = mix(1.16, 1.92, 1.0 - smoothstep(0.04, 0.88, max(0.0, mu)));
    vec3 totalGrad = lowGrad * lowRake + hpCraterGrad * hpRake + microGrad * microRake;
    float gradLen = length(totalGrad);
    vec3 clampedGrad = gradLen > 1e-5 ? totalGrad * min(gradLen, 36.0) / gradLen : vec3(0.0);
    vec3 nDet = normalize(p - clampedGrad * (uHeightScale * 1.72));

    // 4. 16 步精细短起距球面高度场自投影
    float castShadow = 1.0;
    if (mu > -0.05 && mu < 0.66) {
      vec3 sunTangRaw = L - p * mu;
      float sunTangLen = length(sunTangRaw);
      if (sunTangLen > 1e-4) {
        vec3 sunTang = sunTangRaw / sunTangLen;
        float tanElev = max(-0.030, mu) / max(0.04, sunTangLen);
        float jitter = ign(gl_FragCoord.xy);
        float maxOcc = 0.0;
        for (int k = 1; k <= 16; k++) {
          float fk = (float(k) - 0.55 + jitter * 0.55) / 16.0;
          float s = 0.00050 + 0.030 * fk * fk;
          vec3 pStep = normalize(p + sunTang * s);
          float hStep = sampleHeight(pStep);
          float rayH = h0 + (tanElev * s + 0.5 * s * s) / max(0.001, uHeightScale);
          float penumbra = 0.0085 + s * 0.56;
          float occ = (hStep - rayH) / penumbra;
          maxOcc = max(maxOcc, occ);
        }
        float shadowBandFade = 1.0 - smoothstep(0.40, 0.66, mu);
        castShadow = 1.0 - smoothstep(0.02, 0.85, maxOcc) * shadowBandFade;
      }
    }

    // =========================================================================
    // 5. V11 顶级天文摄影 4 维矿物光谱（精准对标实拍图 1 古铜暖沙金 × 深青石板静海 × 烟熏暖棕澄海！）
    // =========================================================================
    float boost = (uViewMode == 1) ? 0.14 : uMineralBoost;

    float feo = clamp(feoRaw + (fineSpot - 0.5) * 0.19 + (midColorPatch - 0.5) * 0.12, 0.0, 1.0);
    float localTint = clamp(excavTint + (midColorPatch - 0.5) * 0.30 + (fineHueSpot - 0.5) * 0.28, 0.0, 1.0);
    float pyroxeneTint = smoothstep(0.54, 0.86, n3(p * 8.2 + vec3(14.1, -6.3, 5.2)));

    // --- 5A. 高地底色：压实惨奶白为图 1 同款高级温润古铜暖沙金 × 微玫瑰灰褐 × 成团冷冰青挖掘斑！---
    vec3 hlWarmGold    = vec3(0.448, 0.346, 0.242); // 图 1 东南高地同款温润古铜暖沙金（彻底压实不泛惨奶白！）
    vec3 hlRoseTerra   = vec3(0.398, 0.308, 0.264); // 东北/北部高地微玫瑰暖褐灰
    vec3 hlSilverAsh   = vec3(0.408, 0.394, 0.382); // 干爽中性斜长岩银灰
    vec3 hlIceCyan     = vec3(0.378, 0.492, 0.578); // 晶莹冰青蓝新鲜挖掘浅雾斑

    vec3 highlandCol = mix(hlWarmGold, hlSilverAsh, smoothstep(0.32, 0.68, localTint));
    float terraMask = smoothstep(0.48, 0.14, localTint) * (0.45 + 0.55 * midColorPatch);
    highlandCol = mix(highlandCol, hlRoseTerra, terraMask * 0.68);
    float cyanSpotMask = smoothstep(0.60, 0.90, localTint) * (0.42 + 0.58 * fineHueSpot);
    highlandCol = mix(highlandCol, hlIceCyan, clamp(cyanSpotMask * 0.80, 0.0, 0.78));

    vec3 hlNeutral = vec3(0.415, 0.410, 0.406);
    highlandCol = mix(hlNeutral, highlandCol, 0.16 + 0.84 * boost);
    // 强化高频风化岩石颗粒微肌理，让亮面高地像真实银盐照片般细碎扎实！
    float grainContrast = 0.68 + 0.58 * mineralDust + (ultraPowder - 0.5) * 0.14;
    highlandCol *= grainContrast;

    // --- 5B. 宽阔破碎过渡台地（暗古铜褐 / 暖焦糖铁灰 / 橄榄辉石灰 / 暗青石板灰，彻底消灭剪纸边界！）---
    vec3 transWarmRust = vec3(0.252, 0.184, 0.144);
    vec3 transOliveAsh = vec3(0.206, 0.214, 0.194);
    vec3 transDustGrey = vec3(0.228, 0.216, 0.218);
    vec3 transSlateBlu = vec3(0.172, 0.208, 0.258);
    float transTi = clamp(tiRaw * 0.64 + localTint * 0.36 + (fineHueSpot - 0.5) * 0.26, 0.0, 1.0);
    vec3 transCol = mix(transWarmRust, transDustGrey, smoothstep(0.18, 0.54, transTi));
    transCol = mix(transCol, transOliveAsh, pyroxeneTint * 0.34);
    transCol = mix(transCol, transSlateBlu, smoothstep(0.54, 0.88, transTi));
    transCol = mix(vec3(0.224, 0.222, 0.222), transCol, 0.16 + 0.84 * boost);
    transCol *= 0.74 + 0.46 * mineralDust;

    // --- 5C. 深邃玄武岩月海（深古铜铁锈棕 × 烟熏巧克力澄海 × 沉稳青石板暗蓝灰静海，彻底告别蓝油漆补丁！）---
    float mareDepthVar = n3(p * 9.5 + vec3(6.4, 2.2, 8.7)) * 0.50 + fineSpot * 0.50;
    float mareFlowWave = n3(p * 16.0 - vec3(3.2, 8.5, 1.7));
    vec3 mareRustCopper = vec3(0.168, 0.106, 0.076); // 图 1 左半边风暴洋/雨海标志深古铜铁锈棕！
    vec3 mareSmokeChoc  = vec3(0.126, 0.108, 0.098); // 图 1 澄海标志深烟熏巧克力暖棕灰！
    vec3 mareOliveBas   = vec3(0.112, 0.122, 0.108);
    vec3 mareCharcoal   = vec3(0.098, 0.100, 0.112);
    vec3 mareSlateBlue  = vec3(0.088, 0.114, 0.162); // 图 1 静海同款沉稳深青石板蓝灰（去玩具蓝饱和感！）
    vec3 mareDeepIndigo = vec3(0.068, 0.084, 0.132);

    float effTi = clamp(tiRaw * 0.80 + mareFlowWave * 0.26 - 0.05 + (fineHueSpot - 0.5) * 0.16, 0.0, 1.0);
    vec3 mareMineral = mix(mareRustCopper, mareSmokeChoc, smoothstep(0.08, 0.32, effTi));
    mareMineral = mix(mareMineral, mareCharcoal, smoothstep(0.30, 0.56, effTi));
    mareMineral = mix(mareMineral, mareOliveBas, pyroxeneTint * 0.30 * (1.0 - smoothstep(0.62, 0.88, effTi)));
    mareMineral = mix(mareMineral, mareSlateBlue, smoothstep(0.54, 0.82, effTi));
    mareMineral = mix(mareMineral, mareDeepIndigo, smoothstep(0.82, 0.98, effTi) * (0.4 + 0.6 * (1.0 - mareDepthVar)));
    mareMineral = mix(mareMineral * 0.78, mareMineral * 1.18, smoothstep(0.16, 0.84, mareDepthVar));
    vec3 mareCol = mix(vec3(0.110, 0.110, 0.114), mareMineral, 0.16 + 0.84 * boost);
    mareCol *= 0.82 + 0.34 * (microMottle * 0.55 + fineSpot * 0.45);

    // --- 5D. 像素级高精碎裂海岸 FeO 混合（告别水彩模糊边，拉出实拍级尖锐犬牙交错海岸线！）---
    float sharpFeoJitter = (fineSpot - 0.5) * 0.18 + (microMottle - 0.5) * 0.14;
    float feoSharp = clamp(feo + sharpFeoJitter, 0.0, 1.0);
    float wTrans = smoothstep(0.14, 0.42, feoSharp);
    float wMare  = smoothstep(0.46, 0.72, feoSharp);
    vec3 albedo = mix(highlandCol, transCol, wTrans);
    albedo = mix(albedo, mareCol, wMare);

    // --- 5E. 亮面细坑微影 + 极克制羽状星云溅射（局部耀眼星云核、绝无贯穿长白线！）---
    albedo *= 1.0 - 0.25 * clamp(cavityDark * 1.12 + mcDark * 0.54, 0.0, 1.0) * (1.0 - 0.46 * wMare);

    vec3 freshWarm = vec3(0.72, 0.66, 0.60);
    vec3 freshEmerald = vec3(0.56, 0.76, 0.76);
    vec3 freshCyan = vec3(0.56, 0.74, 0.86);
    vec3 freshPure = vec3(0.86, 0.86, 0.88);
    vec3 freshColor = mix(freshWarm, freshEmerald, smoothstep(0.48, 0.72, localTint) * boost);
    freshColor = mix(freshColor, freshCyan, smoothstep(0.70, 0.92, localTint) * boost);
    freshColor = mix(freshColor, freshPure, smoothstep(0.78, 1.06, fresh));

    float wallMask = clamp(fresh * (0.34 + 0.26 * microMottle), 0.0, 0.72);
    albedo = mix(albedo, freshColor, wallMask);

    // 极大克制的羽状微尘溅射毯（彻底告别长白线，仅保留 4 点钟与年轻坑紧凑蓬松星云晕！）
    float rayTex = rayFilament * (0.50 + 0.56 * (fineSpot * 0.44 + microMottle * 0.56));
    vec3 rayDust = mix(vec3(0.76, 0.73, 0.69), mix(vec3(0.64, 0.78, 0.80), vec3(0.68, 0.80, 0.90), smoothstep(0.72, 0.94, localTint)), 0.50 * boost * smoothstep(0.50, 0.90, localTint));
    float rayAlpha = clamp(rayTex * mix(0.48, 0.30, wMare), 0.0, 0.62);
    albedo = mix(albedo, rayDust, rayAlpha);

    // GPU 程序化自然星点微晕小坑（克制晶莹星点点缀暗海与高地，不杂乱不过白！）
    vec3 gpuStarCol = mix(vec3(0.80, 0.78, 0.76), mix(vec3(0.56, 0.78, 0.82), vec3(0.58, 0.76, 0.92), smoothstep(0.5, 0.9, fineHueSpot)), boost * clamp(mcCyan / max(mcStarBright, 0.01), 0.0, 1.0));
    albedo = mix(albedo, gpuStarCol, clamp(mcStarBright * 0.48, 0.0, 0.60));

    float gpuPinpoint = smoothstep(0.895, 0.968, n3(p * 215.0 + vec3(1.7, 8.2, 3.4))) * hiFade * mix(0.36, 0.12, wMare);
    float pin = clamp(pinpointBright * 0.66 + gpuPinpoint, 0.0, 0.78);
    vec3 pinCol = mix(vec3(0.84, 0.82, 0.79), vec3(0.68, 0.86, 0.96), smoothstep(0.54, 0.86, localTint) * boost);
    albedo = mix(albedo, pinCol, pin);

    // 6. 无大气月壤 Hapke / Lommel-Seeliger 太空光学 + 全昼面高通微浮雕锐显！
    float nl = max(0.0, dot(nDet, L));
    float nlMacro = max(0.0, mu);
    float ls = nl / max(0.024, nl + 0.78 * nv);
    float lsMacro = nlMacro / max(0.024, nlMacro + 0.78 * nv);
    float phaseCos = max(0.0, dot(L, V));
    float oppSurge = 1.0 + 0.14 * pow(phaseCos, 5.0);

    float termCut = smoothstep(-0.020, 0.034, mu);
    // 关键：把全昼面高频环形山细壁浮雕对比一直保留到 mu = 0.96，彻底告别蛋壳光滑亮面！
    float microPop = mix(0.38, 0.88, smoothstep(0.95, 0.06, mu)) * clamp(nl - nlMacro, -0.45, 0.56);

    float direct = max(0.0, (0.76 * ls + 0.22 * nl + 0.04 * lsMacro + microPop)) * oppSurge * castShadow * termCut;
    vec3 litCol = albedo * uStarTint * (direct * 1.62);

    // 7. 柔和冷灰母星地照夜面
    float nightMask = 1.0 - smoothstep(-0.05, 0.14, mu);
    vec3 nightBase = mix(vec3(0.13, 0.135, 0.148), albedo, 0.68);
    vec3 earthshineCol = nightBase * vec3(0.82, 0.87, 0.96) * uEarthshine * (0.48 + 0.52 * nv) * nightMask;

    vec3 col = litCol + earthshineCol;

    if (uViewMode == 2) {
      col = albedo * (0.90 + 0.10 * nv);
    } else if (uViewMode == 3) {
      float hn = clamp((h0 + 0.28) / 0.72, 0.0, 1.0);
      vec3 hypso = mix(vec3(0.09, 0.18, 0.46), vec3(0.18, 0.66, 0.74), smoothstep(0.0, 0.36, hn));
      hypso = mix(hypso, vec3(0.86, 0.78, 0.34), smoothstep(0.34, 0.68, hn));
      hypso = mix(hypso, vec3(0.92, 0.36, 0.22), smoothstep(0.66, 0.88, hn));
      hypso = mix(hypso, vec3(0.96, 0.94, 0.92), smoothstep(0.86, 1.0, hn));
      col = hypso * (0.20 + 0.86 * (0.65 * ls + 0.35 * nl) * castShadow * termCut);
    }

    col = min(col, vec3(0.84));

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createPhotorealSolidGlobe(THREE, radius, config = {}) {
  const baked = bakeLunarEvolutionMaps(THREE, config);
  const sunInit = new THREE.Vector3(-0.56, 0.42, 0.71).normalize();
  const starTint = new THREE.Color(config.starTint || '#fffaf0');

  const uniforms = {
    uTopoTex: { value: baked.topoTex },
    uDetailTex: { value: baked.detailTex },
    uSunDir: { value: sunInit.clone() },
    uLight: { value: sunInit.clone() },
    uStarTint: { value: starTint },
    uMineralBoost: { value: config.mineralBoost ?? 1.0 },
    uEarthshine: { value: config.earthshine ?? 0.088 },
    uHeightScale: { value: config.heightScale ?? 0.0048 },
    uViewMode: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PHOTOREAL_SOLID_VERTEX,
    fragmentShader: PHOTOREAL_SOLID_FRAGMENT,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 96), material);
  mesh.name = config.name || 'photoreal-solid-globe';
  mesh.userData.photorealUniforms = uniforms;
  return { mesh, uniforms, baked };
}

export function makePhotorealMoonGlobe(THREE, radius, options = {}) {
  const group = new THREE.Group();
  group.name = options.name || 'sol-moon-photoreal-group';

  const { mesh, uniforms } = createPhotorealSolidGlobe(THREE, radius, {
    preset: 'sol-moon-lro-mineral-v12',
    seed: options.seed ?? 0x4c554e52,
    width: options.width ?? 2048,
    height: options.height ?? 1024,
    mineralBoost: options.mineralBoost ?? 1.0,
    earthshine: options.earthshine ?? 0.088,
    heightScale: options.heightScale ?? 0.0046,
    starTint: options.starTint || '#fffbf2',
    name: 'sol-moon-photoreal-mesh',
  });

  if (options.alignGalleryCamera !== false) {
    mesh.rotation.y = options.initialYaw ?? 0.62;
    mesh.rotation.x = options.initialPitch ?? -0.14;
  }
  group.add(mesh);

  const MODE_MAP = {
    mineral: 0,
    natural: 1,
    albedo: 2,
    elevation: 3,
  };

  group.userData.galleryModes = {
    label: '月球观测模式',
    options: [
      { id: 'mineral', label: '冷蓝暖褐矿物增强' },
      { id: 'natural', label: '自然银灰写实' },
      { id: 'albedo', label: '纯净反照率' },
      { id: 'elevation', label: 'LRO 激光高程' },
    ],
    current: 'mineral',
    set(id) {
      uniforms.uViewMode.value = MODE_MAP[id] ?? 0;
      this.current = id;
    },
  };

  group.userData.photorealUniforms = uniforms;
  group.userData.moonMesh = mesh;

  return {
    group,
    mesh,
    uniforms,
    update(_elapsed, sunDir) {
      if (sunDir) {
        uniforms.uSunDir.value.copy(sunDir).normalize();
        uniforms.uLight.value.copy(uniforms.uSunDir.value);
      }
    },
  };
}
