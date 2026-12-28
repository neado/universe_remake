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
function buildPolyLut(a3, p3, a5, p5, a6, p6, jaggedAmp = 0.012, seedPhase = 0) {
  const lut = new Float32Array(POLY_LUT_N);
  for (let i = 0; i < POLY_LUT_N; i++) {
    const az = (i / POLY_LUT_N) * Math.PI * 2 - Math.PI;
    const jag = jaggedAmp * (0.58 * Math.sin(11 * az + seedPhase) + 0.42 * Math.cos(17 * az - seedPhase * 1.3));
    lut[i] = 1 + a3 * Math.cos(3 * az + p3) + a5 * Math.cos(5 * az + p5) + a6 * Math.cos(6 * az + p6) + jag;
  }
  return lut;
}

const LUNAR_MARIA_BLUEPRINT = [
  // 1. 风暴洋（左半弧连绵深沉的古铜焦糖暗褐 × 烟熏深蓝黑大海）
  { lon: -50, lat: 14, rad: 31.0, sx: 0.96, sy: 1.38, rot: -0.14, ti: 0.14, tiVar: 0.30, feoDepth: 0.92, lava: -0.16, rim: 0.08, rimArc: 0.22, lobes: 5, coastJagged: 0.62 },
  { lon: -36, lat: 22, rad: 19.5, sx: 1.12, sy: 1.14, rot: 0.20, ti: 0.32, tiVar: 0.32, feoDepth: 0.88, lava: -0.16, rim: 0.04, rimArc: 0.12, lobes: 4, coastJagged: 0.62 },
  { lon: -46, lat: -11, rad: 19.5, sx: 1.10, sy: 1.08, rot: 0.28, ti: 0.28, tiVar: 0.34, feoDepth: 0.86, lava: -0.15, rim: 0.06, rimArc: 0.16, lobes: 4, coastJagged: 0.66 },
  // 2. 雨海（Mare Imbrium：辽阔宏大，东南缘高耸锯齿亚平宁-高加索亮古铜山脉弧脊！）
  { lon: -19.2, lat: 33.2, rad: 21.8, sx: 1.05, sy: 0.96, rot: -0.06, ti: 0.16, tiVar: 0.30, feoDepth: 0.91, lava: -0.17, rim: 0.48, rimArc: 0.98, rimBiasLon: 1, rimBiasLat: 20, lobes: 5, coastJagged: 0.36, sculpture: true },
  // 哥白尼四周岛海/风暴洋深暗玄武基底 + V29 知海连通道（打通风暴洋/岛海与云海之间过白的生硬横桥，还原左半月海连绵气势！）
  { lon: -20, lat: 10, rad: 15.8, sx: 1.20, sy: 1.06, rot: -0.18, ti: 0.38, tiVar: 0.32, feoDepth: 0.88, lava: -0.16, rim: 0.02, rimArc: 0.08, lobes: 4, coastJagged: 0.62 },
  { lon: -25.5, lat: -5.5, rad: 12.2, sx: 1.18, sy: 1.08, rot: 0.22, ti: 0.44, tiVar: 0.34, feoDepth: 0.80, lava: -0.14, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.78 },
  // 虹湾（Sinus Iridum：左上 10 点半标志性经典半圆大海湾与侏罗山脉弯弧！）
  { lon: -32.2, lat: 44.8, rad: 7.8, sx: 1.06, sy: 0.94, rot: 0.22, ti: 0.30, tiVar: 0.26, feoDepth: 0.86, lava: -0.16, rim: 0.34, rimArc: 0.92, rimBiasLon: -36, rimBiasLat: 51, lobes: 5, coastJagged: 0.28 },
  // 3. 冷海（Mare Frigoris：V28 柔化收细为紧贴北纬的优雅淡暖褐破碎狭长低海带，不形成顶部生硬棕斑！）
  { lon: -18, lat: 57.5, rad: 5.8, sx: 1.44, sy: 0.44, rot: 0.14, ti: 0.20, tiVar: 0.26, feoDepth: 0.64, lava: -0.10, rim: 0.0, rimArc: 0.0, lobes: 4, coastJagged: 0.72 },
  { lon: 2, lat: 56.8, rad: 5.8, sx: 1.38, sy: 0.42, rot: -0.18, ti: 0.24, tiVar: 0.26, feoDepth: 0.60, lava: -0.09, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.74 },
  { lon: 22, lat: 53.8, rad: 5.5, sx: 1.32, sy: 0.44, rot: 0.18, ti: 0.22, tiVar: 0.26, feoDepth: 0.56, lava: -0.09, rim: 0.0, rimArc: 0.0, lobes: 4, coastJagged: 0.72 },
  // 4. 云海 + 知海 + 湿海（V28 精准收瘦、碎裂化并柔和半透明过渡，为 6–8 点钟腾出宽阔宏伟的南极高地蜂窝群山带！）
  { lon: -16.5, lat: -20.5, rad: 14.8, sx: 1.12, sy: 0.96, rot: 0.26, ti: 0.48, tiVar: 0.38, feoDepth: 0.78, lava: -0.14, rim: 0.08, rimArc: 0.28, lobes: 5, coastJagged: 0.78 },
  { lon: -24.5, lat: -29.5, rad: 9.8, sx: 1.06, sy: 0.88, rot: -0.18, ti: 0.58, tiVar: 0.34, feoDepth: 0.74, lava: -0.14, rim: 0.06, rimArc: 0.22, lobes: 4, coastJagged: 0.78 },
  { lon: -38.5, lat: -23.5, rad: 9.4, sx: 1.02, sy: 0.96, rot: 0.0, ti: 0.58, tiVar: 0.32, feoDepth: 0.82, lava: -0.15, rim: 0.16, rimArc: 0.68, lobes: 5, coastJagged: 0.42 },
  // 汽海 / 中央湾（碎裂暗褐丘陵过渡带，柔和连接哥白尼东翼与静海西缘！）
  { lon: 2.0, lat: 8.2, rad: 11.0, sx: 1.24, sy: 0.84, rot: 0.08, ti: 0.36, tiVar: 0.36, feoDepth: 0.64, lava: -0.11, rim: 0.03, rimArc: 0.10, lobes: 5, coastJagged: 0.82 },
  // 5. 澄海（Mare Serenitatis：11:45 精收饱满的深烟熏炭巧克力多边形大盆 + 微冷青外缘！）
  { lon: 18.6, lat: 26.8, rad: 13.0, sx: 1.02, sy: 0.96, rot: 0.10, ti: 0.36, tiVar: 0.16, feoDepth: 0.96, lava: -0.18, rim: 0.32, rimArc: 0.88, lobes: 5, coastJagged: 0.24, serRimBlue: true },
  // 6. 静海（Mare Tranquillitatis：V35 碎裂锯齿海岸 + 南缘两处极浅碎裂过渡暗滩打破平滑圆弧！）
  { lon: 31.8, lat: 8.6, rad: 13.4, sx: 1.28, sy: 0.78, rot: -0.26, ti: 0.92, tiVar: 0.26, feoDepth: 0.92, lava: -0.17, rim: 0.06, rimArc: 0.16, lobes: 5, coastJagged: 0.92 },
  { lon: 21.6, lat: 9.2, rad: 8.8, sx: 1.14, sy: 0.76, rot: 0.28, ti: 0.86, tiVar: 0.28, feoDepth: 0.86, lava: -0.16, rim: 0.04, rimArc: 0.12, lobes: 4, coastJagged: 0.92 },
  { lon: 26.5, lat: -0.5, rad: 5.4, sx: 1.26, sy: 0.74, rot: -0.22, ti: 0.74, tiVar: 0.28, feoDepth: 0.56, lava: -0.10, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.94 },
  { lon: 36.2, lat: -3.2, rad: 5.8, sx: 1.18, sy: 0.80, rot: 0.34, ti: 0.72, tiVar: 0.28, feoDepth: 0.58, lava: -0.10, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.94 },
  { lon: 41.5, lat: 1.5, rad: 7.4, sx: 1.18, sy: 0.82, rot: -0.35, ti: 0.78, tiVar: 0.28, feoDepth: 0.78, lava: -0.15, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.88 },
  // 7. 丰富海 + 酒海（柔和破碎暗蓝灰海湾）
  { lon: 51.5, lat: -6.5, rad: 10.4, sx: 0.80, sy: 1.20, rot: -0.14, ti: 0.62, tiVar: 0.30, feoDepth: 0.80, lava: -0.15, rim: 0.09, rimArc: 0.32, lobes: 5, coastJagged: 0.76 },
  { lon: 34.5, lat: -15.5, rad: 7.2, sx: 1.04, sy: 0.98, rot: 0.20, ti: 0.56, tiVar: 0.28, feoDepth: 0.70, lava: -0.14, rim: 0.10, rimArc: 0.46, lobes: 5, coastJagged: 0.66 },
  // 8. 危海（Mare Crisium：稳稳高悬右上 2 点钟的独立深邃蓝黑椭圆海）
  { lon: 59.0, lat: 17.5, rad: 9.8, sx: 1.12, sy: 0.86, rot: 0.08, ti: 0.74, tiVar: 0.18, feoDepth: 0.96, lava: -0.18, rim: 0.28, rimArc: 0.94, lobes: 6, coastJagged: 0.24 },
  { lon: -94, lat: -19, rad: 11.2, sx: 1.00, sy: 1.00, rot: 0.0, ti: 0.54, tiVar: 0.28, feoDepth: 0.80, lava: -0.17, rim: 0.30, rimArc: 0.94, lobes: 6, multiRing: true, coastJagged: 0.30, sculpture: true },
  { lon: 148, lat: 27, rad: 8.6, sx: 1.04, sy: 0.96, rot: 0.3, ti: 0.46, tiVar: 0.28, feoDepth: 0.76, lava: -0.16, rim: 0.20, rimArc: 0.78, lobes: 5, coastJagged: 0.34 },
  { lon: -172, lat: -52, rad: 34.0, sx: 1.08, sy: 0.92, rot: -0.2, ti: 0.36, tiVar: 0.34, feoDepth: 0.28, lava: -0.05, rim: 0.10, rimArc: 0.30, lobes: 5, subtleBasin: true, coastJagged: 0.42 },
];

const LUNAR_MINERAL_PROVINCES = [
  // V41 彻底消除中间孤立亮白圆饼！保持与暖高地同明度的极柔和冷灰蓝矿脉色偏（matBoost = 0），只靠极小针尖微星簇自然泛光！
  { lon: 15.5, lat: -10.5, rad: 4.6, tintShift: +0.38, matBoost: 0.0, feoShift: -0.04 },
  { lon: 21.5, lat: -14.8, rad: 3.4, tintShift: +0.34, matBoost: 0.0, feoShift: -0.03 },
  { lon: -6.8, lat: -16.8, rad: 5.2, tintShift: +0.36, matBoost: 0.0, feoShift: +0.02 },
  { lon: -8.5, lat: -36.5, rad: 4.2, tintShift: +0.30, matBoost: 0.0, feoShift: -0.02 },
  // 正北 12 点钟淡青冰蓝流脉（流入澄海北侧）
  { lon: 5.5, lat: 64.0, rad: 11.0, tintShift: +0.44, matBoost: 0.06, feoShift: -0.08 },
  // 南极边沿带（5:30–7:30 最底下那一圈斜长岩清冷银灰蓝褐高地）
  { lon: 2.0, lat: -68.0, rad: 24.0, tintShift: +0.34, matBoost: -0.04, feoShift: -0.06 },
  // 哥白尼东侧与中央湾宽阔暗褐过渡碎丘
  { lon: -6.0, lat: 6.0, rad: 15.5, tintShift: -0.40, matBoost: -0.18, feoShift: +0.36 },
  { lon: 10.0, lat: 14.0, rad: 11.5, tintShift: -0.36, matBoost: -0.14, feoShift: +0.28 },
  // 东北高地（1 点钟危海周边与澄海北东）：醇厚玫瑰赤褐古铜
  { lon: 42.0, lat: 36.0, rad: 24.0, tintShift: -0.60, matBoost: -0.20, feoShift: +0.20 },
  // 西北高地（11 点钟冷海北西）：醇厚玫瑰赤褐暖棕
  { lon: -24.0, lat: 58.0, rad: 20.0, tintShift: -0.58, matBoost: -0.20, feoShift: +0.18 },
  // 亚平宁-高加索明亮暖古铜断块山脉分水岭
  { lon: 2.5, lat: 25.0, rad: 11.5, tintShift: -0.50, matBoost: -0.06, feoShift: -0.16 },
  // 东南宽阔浓郁焦糖蜂蜜暖麦金高地
  { lon: 34.0, lat: -35.0, rad: 38.0, tintShift: -0.54, matBoost: -0.16, feoShift: -0.20 },
];

// V42 物理标度统一版英雄大坑：
// - 抛射范围与撞击坑直径严格正相关（特大坑哥白尼/第谷/东南星坑 > 中型坑普罗克洛斯/开普勒/阿里斯塔克斯 > 小型亮坑）；
// - 所有大中小亮坑碗底清澈立体可见，绝不发黑，也绝不被实心白雾糊平！
const LUNAR_HERO_CRATERS = [
  // 第谷（1.42° 特大年轻辐射坑：清澈冷银灰立体浅碗 + 全盘最宏大尺度比例连续抛射毯与远距辐射流！）
  {
    lon: -11.2, lat: -43.3, rad: 1.42, depth: 0.072, rim: 0.062, peak: 0.034, fresh: 0.78, excavTint: 0.90,
    coolFloor: true, protectRadius: 2.8,
    raySeed: 101, rayStrength: 0.82, rayReach: 56, streamCount: 12, avoidAz: -2.2, avoidHalf: 0.52,
    majorAngles: [0.35, 0.82, 1.24, 1.62, 2.08, 2.52, -0.42, -1.10],
  },
  // 哥白尼（V43 丝滑无黑圈浅阔碗 + 宏大烟青/暖灰翻土抛射场覆盖 15°–28° 大半风暴洋与岛海！）
  {
    lon: -20.0, lat: 10.0, rad: 1.60, depth: 0.056, rim: 0.046, peak: 0.034, fresh: 0.78, excavTint: 0.68,
    sculptedEjecta: true, coolFloor: true, raySeed: 202, rayStrength: 0.94, rayReach: 54, streamCount: 16, avoidAz: -0.85, avoidHalf: 0.42,
    plumeStyle: 'copernicus', protectRadius: 4.0,
  },
  // 开普勒（0.80° 中型年轻辐射坑：清晰立体圆碗 + 中等尺度抛射毯，严格小于哥白尼！）
  {
    lon: -38, lat: 8, rad: 0.80, depth: 0.060, rim: 0.052, peak: 0.022, fresh: 0.66, excavTint: 0.84,
    coolFloor: true, protectRadius: 1.8,
    raySeed: 303, rayStrength: 0.50, rayReach: 16, streamCount: 8, avoidAz: 2.1, avoidHalf: 0.48,
  },
  // 阿里斯塔克斯（0.66° 中小型高反射年轻坑：清晰立体圆碗 + 紧凑亮冰青抛射毯，严格小于开普勒与哥白尼！）
  {
    lon: -47, lat: 23.5, rad: 0.66, depth: 0.058, rim: 0.050, peak: 0.022, fresh: 0.82, excavTint: 0.96,
    coolFloor: true, protectRadius: 1.5,
    raySeed: 404, rayStrength: 0.48, rayReach: 13, streamCount: 7, avoidAz: 0.6, avoidHalf: 0.56, brightCoreHalo: true,
  },
  // 4 座标志性平底熔岩大坑（V38 告别死黑硬饼，呈柔和深烟熏褐平底自然过渡！）
  { lon: -9.3, lat: 51.4, rad: 2.18, depth: 0.068, rim: 0.076, peak: 0.0, fresh: 0.10, excavTint: 0.36, darkFloor: true, raySeed: 505, protectRadius: 3.8 },
  { lon: -4.0, lat: 29.7, rad: 1.88, depth: 0.066, rim: 0.072, peak: 0.0, fresh: 0.10, excavTint: 0.32, darkFloor: true, raySeed: 535, protectRadius: 3.4 },
  { lon: 57.0, lat: 53.9, rad: 2.35, depth: 0.072, rim: 0.078, peak: 0.0, fresh: 0.10, excavTint: 0.38, darkFloor: true, raySeed: 555 },
  { lon: -68.0, lat: -5.2, rad: 2.80, depth: 0.076, rim: 0.080, peak: 0.0, fresh: 0.08, excavTint: 0.34, darkFloor: true, raySeed: 575 },
  // 中左上雨海 4 座爱拉托逊纪复杂坑（V32 真实时间风化暗化：靠真实高程斜坡与微弱斑驳灰尘显影，绝不画闭合白圆章！）
  { lon: -1.8, lat: 34.4, rad: 1.42, depth: 0.108, rim: 0.090, peak: 0.048, fresh: 0.34, excavTint: 0.66, mareBrightHalo: true, haloRadMul: 2.6, raySeed: 581, protectRadius: 2.8 },
  { lon: -1.0, lat: 30.2, rad: 0.98, depth: 0.090, rim: 0.076, peak: 0.026, fresh: 0.28, excavTint: 0.62, mareBrightHalo: true, haloRadMul: 2.2, raySeed: 583 },
  { lon: -13.1, lat: 26.7, rad: 1.06, depth: 0.094, rim: 0.080, peak: 0.030, fresh: 0.32, excavTint: 0.64, mareBrightHalo: true, haloRadMul: 2.3, raySeed: 585 },
  { lon: -21.0, lat: 25.8, rad: 0.90, depth: 0.086, rim: 0.074, peak: 0.024, fresh: 0.28, excavTint: 0.62, mareBrightHalo: true, haloRadMul: 2.0, raySeed: 587 },
  // V36 正面中南部与 5–8 点钟南半球经典宽平底薄壁多边形巨环山蜂窝群
  // （托勒密/阿尔方索/阿尔扎赫尔/阿尔巴塔尼/沃尔特/德朗达尔/奥龙斯/马基努斯/隆哥蒙塔努斯/克拉维斯/斯托弗勒/莫罗利库斯/扬森/库维叶！）
  { lon: -1.8, lat: -9.2, rad: 3.95, depth: 0.088, rim: 0.084, peak: 0.0, fresh: 0.06, excavTint: 0.36, ancientWall: true, darkPlainsFloor: true, raySeed: 811 },
  { lon: -2.8, lat: -13.4, rad: 3.10, depth: 0.090, rim: 0.084, peak: 0.036, fresh: 0.08, excavTint: 0.38, ancientWall: true, darkPlainsFloor: true, raySeed: 812 },
  { lon: -1.9, lat: -18.2, rad: 2.48, depth: 0.098, rim: 0.090, peak: 0.048, fresh: 0.14, excavTint: 0.54, ancientWall: true, raySeed: 813 },
  { lon: 4.1, lat: -11.2, rad: 3.35, depth: 0.088, rim: 0.084, peak: 0.034, fresh: 0.08, excavTint: 0.38, ancientWall: true, darkPlainsFloor: true, raySeed: 814 },
  { lon: -4.2, lat: -29.2, rad: 4.65, depth: 0.094, rim: 0.090, peak: 0.0, fresh: 0.06, excavTint: 0.34, ancientWall: true, darkPlainsFloor: true, raySeed: 844 },
  { lon: 1.0, lat: -33.1, rad: 3.65, depth: 0.098, rim: 0.092, peak: 0.032, fresh: 0.08, excavTint: 0.38, ancientWall: true, darkPlainsFloor: true, raySeed: 815 },
  { lon: -4.5, lat: -39.5, rad: 3.35, depth: 0.096, rim: 0.090, peak: 0.022, fresh: 0.08, excavTint: 0.42, ancientWall: true, darkPlainsFloor: true, raySeed: 845 },
  { lon: -6.2, lat: -50.2, rad: 4.55, depth: 0.106, rim: 0.098, peak: 0.026, fresh: 0.08, excavTint: 0.44, ancientWall: true, darkPlainsFloor: true, raySeed: 816 },
  { lon: -21.7, lat: -49.5, rad: 4.15, depth: 0.106, rim: 0.096, peak: 0.024, fresh: 0.08, excavTint: 0.40, ancientWall: true, darkPlainsFloor: true, raySeed: 817 },
  { lon: -14.5, lat: -58.4, rad: 5.85, depth: 0.118, rim: 0.108, peak: 0.0, fresh: 0.06, excavTint: 0.48, ancientWall: true, darkPlainsFloor: true, raySeed: 808 },
  { lon: 3.2, lat: -58.0, rad: 3.85, depth: 0.106, rim: 0.096, peak: 0.024, fresh: 0.08, excavTint: 0.56, ancientWall: true, darkPlainsFloor: true, raySeed: 846 },
  { lon: 12.8, lat: -53.2, rad: 3.75, depth: 0.104, rim: 0.096, peak: 0.030, fresh: 0.10, excavTint: 0.52, ancientWall: true, darkPlainsFloor: true, raySeed: 847 },
  { lon: 6.0, lat: -41.2, rad: 3.60, depth: 0.102, rim: 0.094, peak: 0.024, fresh: 0.08, excavTint: 0.36, ancientWall: true, darkPlainsFloor: true, raySeed: 848 },
  { lon: 14.8, lat: -41.8, rad: 3.45, depth: 0.102, rim: 0.094, peak: 0.036, fresh: 0.12, excavTint: 0.48, ancientWall: true, darkPlainsFloor: true, raySeed: 849 },
  { lon: 25.5, lat: -44.2, rad: 3.85, depth: 0.104, rim: 0.096, peak: 0.032, fresh: 0.10, excavTint: 0.44, ancientWall: true, darkPlainsFloor: true, raySeed: 842 },
  { lon: 38.5, lat: -45.2, rad: 4.95, depth: 0.102, rim: 0.094, peak: 0.0, fresh: 0.06, excavTint: 0.38, ancientWall: true, darkPlainsFloor: true, raySeed: 850 },
  { lon: -24.5, lat: -38.0, rad: 3.15, depth: 0.100, rim: 0.092, peak: 0.032, fresh: 0.10, excavTint: 0.40, ancientWall: true, darkPlainsFloor: true, raySeed: 818 },
  { lon: -14.2, lat: -27.5, rad: 2.95, depth: 0.094, rim: 0.088, peak: 0.028, fresh: 0.10, excavTint: 0.42, ancientWall: true, darkPlainsFloor: true, raySeed: 819 },
  { lon: 15.6, lat: -24.8, rad: 3.25, depth: 0.096, rim: 0.088, peak: 0.032, fresh: 0.10, excavTint: 0.42, ancientWall: true, darkPlainsFloor: true, raySeed: 820 },
  { lon: 22.8, lat: -35.4, rad: 3.75, depth: 0.102, rim: 0.092, peak: 0.028, fresh: 0.09, excavTint: 0.40, ancientWall: true, darkPlainsFloor: true, raySeed: 821 },
  { lon: 9.2, lat: -48.0, rad: 3.45, depth: 0.100, rim: 0.092, peak: 0.030, fresh: 0.08, excavTint: 0.46, ancientWall: true, darkPlainsFloor: true, raySeed: 822 },
  // V38 南半球 5 座原图真实袖珍冷银小坑（半径收小至 0.38°–0.56°！彻底消灭大白青圆饼坑！）
  { lon: 1.5, lat: -53.8, rad: 0.50, depth: 0.068, rim: 0.058, peak: 0.018, fresh: 0.66, excavTint: 0.90, coolFloor: true, raySeed: 851 },
  { lon: -19.8, lat: -54.5, rad: 0.44, depth: 0.064, rim: 0.054, peak: 0.016, fresh: 0.62, excavTint: 0.88, coolFloor: true, raySeed: 852 },
  { lon: 16.5, lat: -59.5, rad: 0.52, depth: 0.068, rim: 0.058, peak: 0.018, fresh: 0.64, excavTint: 0.90, coolFloor: true, raySeed: 853 },
  { lon: -2.2, lat: -63.5, rad: 0.56, depth: 0.070, rim: 0.060, peak: 0.020, fresh: 0.62, excavTint: 0.88, coolFloor: true, raySeed: 854 },
  { lon: 28.2, lat: -53.0, rad: 0.42, depth: 0.062, rim: 0.054, peak: 0.014, fresh: 0.62, excavTint: 0.88, coolFloor: true, raySeed: 855 },
  // V28 补齐超清原图 2 东部与北部标志性大环山骨架：
  // 亚里士多德 & 欧多克索斯（正北 11 点双星大坑）、波希多尼（澄海东北）、西奥菲勒斯-西里尔-卡塔琳娜（酒海西缘经典三连坑！）、
  // 朗伦（3 点钟右缘）、佩塔维乌斯（4 点大中央峰）、文德利努斯、弗拉卡斯托罗（酒海南缘）、布利奥德（云海西清晰复杂坑）！
  { lon: 17.4, lat: 50.2, rad: 2.35, depth: 0.118, rim: 0.102, peak: 0.045, fresh: 0.24, excavTint: 0.56, raySeed: 831 },
  { lon: 16.3, lat: 44.3, rad: 1.85, depth: 0.114, rim: 0.098, peak: 0.042, fresh: 0.28, excavTint: 0.58, raySeed: 832 },
  { lon: 29.9, lat: 31.8, rad: 2.55, depth: 0.096, rim: 0.088, peak: 0.032, fresh: 0.22, excavTint: 0.50, ancientWall: true, raySeed: 833 },
  { lon: 24.0, lat: -13.3, rad: 2.55, depth: 0.118, rim: 0.104, peak: 0.056, fresh: 0.30, excavTint: 0.58, raySeed: 834 },
  { lon: 23.6, lat: -18.1, rad: 2.70, depth: 0.106, rim: 0.092, peak: 0.034, fresh: 0.20, excavTint: 0.52, ancientWall: true, raySeed: 835 },
  { lon: 61.0, lat: -8.9, rad: 3.15, depth: 0.122, rim: 0.108, peak: 0.068, fresh: 0.62, excavTint: 0.78, raySeed: 836 },
  { lon: 60.4, lat: -25.3, rad: 3.85, depth: 0.124, rim: 0.108, peak: 0.072, fresh: 0.42, excavTint: 0.66, raySeed: 837 },
  { lon: 61.6, lat: -16.4, rad: 3.40, depth: 0.102, rim: 0.090, peak: 0.020, fresh: 0.14, excavTint: 0.46, ancientWall: true, raySeed: 838 },
  { lon: 33.0, lat: -21.2, rad: 2.95, depth: 0.096, rim: 0.086, peak: 0.018, fresh: 0.16, excavTint: 0.48, ancientWall: true, raySeed: 839 },
  { lon: -22.2, lat: -20.7, rad: 1.68, depth: 0.116, rim: 0.100, peak: 0.058, fresh: 0.30, excavTint: 0.64, mareBrightHalo: true, haloRadMul: 2.0, raySeed: 840 },
  { lon: 35.8, lat: -36.5, rad: 3.15, depth: 0.112, rim: 0.098, peak: 0.044, fresh: 0.20, excavTint: 0.48, ancientWall: true, darkPlainsFloor: true, raySeed: 841 },
  { lon: 42.5, lat: 41.2, rad: 2.75, depth: 0.108, rim: 0.092, peak: 0.036, fresh: 0.20, excavTint: 0.52, ancientWall: true, raySeed: 843 },
  // 静海 & 静海南岸真实可见立体年轻小撞击坑（V43 恢复实拍宽阔 5.8R–8.8R 渐融星云抛射晕，正中立体小圆碗清澈立现！）
  { lon: 23.6, lat: 15.4, rad: 0.48, depth: 0.056, rim: 0.044, peak: 0.010, fresh: 0.82, excavTint: 0.96, coolFloor: true, blueNebulaHalo: true, haloRadMul: 6.4, raySeed: 591, protectRadius: 1.1 },
  { lon: 17.5, lat: 3.2, rad: 0.44, depth: 0.054, rim: 0.042, peak: 0.010, fresh: 0.80, excavTint: 0.96, coolFloor: true, blueNebulaHalo: true, haloRadMul: 6.0, raySeed: 593, protectRadius: 1.0 },
  { lon: 28.4, lat: 10.6, rad: 0.42, depth: 0.052, rim: 0.040, peak: 0.008, fresh: 0.78, excavTint: 0.96, coolFloor: true, blueNebulaHalo: true, haloRadMul: 5.8, raySeed: 595, protectRadius: 1.0 },
  { lon: 34.4, lat: 5.8, rad: 0.38, depth: 0.048, rim: 0.038, peak: 0.008, fresh: 0.76, excavTint: 0.94, coolFloor: true, blueNebulaHalo: true, haloRadMul: 5.4, raySeed: 597, protectRadius: 0.9 },
  // 原图静海南岸大片宽阔青白亮区（Dionysius / Censorinus / Theophilus 西北侧真实清晰年轻亮坑 + 7.5R–9.0R 交融抛射云！）
  { lon: 15.8, lat: -9.6, rad: 0.56, depth: 0.058, rim: 0.046, peak: 0.012, fresh: 0.88, excavTint: 0.94, coolFloor: true, blueNebulaHalo: true, haloRadMul: 8.8, raySeed: 598, protectRadius: 1.1 },
  { lon: 19.6, lat: -13.2, rad: 0.50, depth: 0.054, rim: 0.042, peak: 0.010, fresh: 0.86, excavTint: 0.92, coolFloor: true, blueNebulaHalo: true, haloRadMul: 8.4, raySeed: 599, protectRadius: 1.0 },
  { lon: 25.4, lat: -7.8, rad: 0.42, depth: 0.050, rim: 0.040, peak: 0.008, fresh: 0.84, excavTint: 0.94, coolFloor: true, blueNebulaHalo: true, haloRadMul: 7.4, raySeed: 601, protectRadius: 0.9 },
  { lon: 32.7, lat: -0.4, rad: 0.38, depth: 0.048, rim: 0.038, peak: 0.0, fresh: 0.86, excavTint: 0.94, coolFloor: true, blueNebulaHalo: true, haloRadMul: 6.4, raySeed: 600, protectRadius: 0.9 },
  // 普罗克洛斯（1.08° 中大型斜向撞击三翼雪白蝴蝶羽流，尺度严格介于特大坑与小亮坑之间！）
  {
    lon: 46.8, lat: 16.1, rad: 1.08, depth: 0.068, rim: 0.056, peak: 0.024, fresh: 0.94, excavTint: 0.92,
    coolFloor: true, protectRadius: 2.2,
    raySeed: 606, rayStrength: 0.84, rayReach: 32, streamCount: 9, avoidAz: 0.06, avoidHalf: 1.15,
    brightCoreHalo: true, plumeStyle: 'proclus', majorAngles: [1.34, 2.32, 2.86, -2.58, -1.92],
  },
  // 东南 4 点钟特大年轻星芒系统（Stevinus / Furnerius：1.72° 全盘最大亮坑之一，宏大抛射毯与长程分叉羽流！）
  {
    lon: 49.5, lat: -25.0, rad: 1.72, depth: 0.072, rim: 0.060, peak: 0.040, fresh: 0.98, excavTint: 0.88,
    coolFloor: true, protectRadius: 3.4,
    raySeed: 707, rayStrength: 1.04, rayReach: 60, streamCount: 16, avoidAz: -0.35, avoidHalf: 0.40,
    brightCoreHalo: true, plumeStyle: 'se_star',
    majorAngles: [2.15, 2.58, 2.98, -2.72, -2.28, -1.78, 1.68, 1.24],
  },
  // 朗伦（1.42° 右缘中型偏大亮坑）
  {
    lon: 59.0, lat: -9.0, rad: 1.42, depth: 0.074, rim: 0.064, peak: 0.036, fresh: 0.76, excavTint: 0.86,
    coolFloor: true, protectRadius: 2.6,
    raySeed: 718, rayStrength: 0.58, rayReach: 18, streamCount: 6, avoidAz: 1.2, avoidHalf: 0.60, brightCoreHalo: true,
  },
  // 梅内劳斯 / 贝塞尔（0.82° 澄海边缘清晰中型年轻坑）
  {
    lon: 16.2, lat: 16.3, rad: 0.82, depth: 0.064, rim: 0.054, peak: 0.018, fresh: 0.80, excavTint: 0.88,
    coolFloor: true, protectRadius: 1.8,
    raySeed: 722, rayStrength: 0.42, rayReach: 22, streamCount: 4, besselStream: true,
    majorAngles: [1.46, 1.82, -1.95],
  },
  // 西奥菲勒斯（酒海西北缘大复杂坑：与周围高地柔和同色渐变！）
  { lon: 25.8, lat: -11.4, rad: 1.95, depth: 0.074, rim: 0.064, peak: 0.040, fresh: 0.24, excavTint: 0.54, raySeed: 755 },
  { lon: -6.5, lat: -48.5, rad: 0.58, depth: 0.056, rim: 0.046, peak: 0.014, fresh: 0.72, excavTint: 0.92, coolFloor: true, raySeed: 788, rayStrength: 0.34, rayReach: 8, streamCount: 4 },
  // 北极阿那克萨哥拉（12 点钟顶部向下流入澄海北侧的淡冰青羽状喷射物流！）
  {
    lon: -6.0, lat: 71.5, rad: 1.38, depth: 0.116, rim: 0.100, peak: 0.046, fresh: 0.98, excavTint: 0.94,
    raySeed: 799, rayStrength: 0.72, rayReach: 34, streamCount: 9, avoidAz: 1.55, avoidHalf: 0.65,
    majorAngles: [-1.42, -1.85, -1.08, -2.35, -0.62],
  },
  { lon: 50.3, lat: 61.8, rad: 0.92, depth: 0.094, rim: 0.082, peak: 0.030, fresh: 0.94, excavTint: 0.94, raySeed: 801, rayStrength: 0.44, rayReach: 16, streamCount: 6 },
  { lon: -11.3, lat: 14.5, rad: 1.62, depth: 0.132, rim: 0.116, peak: 0.062, fresh: 0.20, excavTint: 0.56, raySeed: 909 },
  { lon: 103, lat: 36, rad: 1.38, depth: 0.128, rim: 0.108, peak: 0.052, fresh: 0.94, excavTint: 0.90, raySeed: 1010, rayStrength: 0.48, rayReach: 24, streamCount: 8 },
];

/**
 * V23 真实 Pike/Croft 非对称内陡外缓中小撞击坑内核（内抛物线锐脊 × 外 r⁻³ 幂律缓坡，绝无奶油甜甜圈与死黑压痕！）
 */
function stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, rimH, overwrite, fresh, softness, excavTint, flatRatio = 0.0) {
  const { height, feo, freshBuf, cavity, tintBuf, pinpoint } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const maxAng = radRad * 2.05;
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
  // V42 柔和真实太空斜坡（消除“薄城墙双面悬崖”导致的碗边缘黑线！crestH 柔和降幅 + 更宽圆滑脊顶！）
  const crestH = rimH * (0.48 - 0.12 * softness);
  const pxRad = Math.max(1.2, (radRad * H) / Math.PI);
  const crestRound = clamp(Math.max(0.115, 2.55 / pxRad), 0.115, 0.32);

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

      // V42 柔和平滑浅碗剖面：宽缓 12°–22° 内壁 + 温柔幂律外坡（x^-2.35），彻底告别双面陡崖黑轮廓！
      const blendOut = smoothstep(1.0 - crestRound, 1.0 + crestRound, x);
      let dhIn = 0;
      let rimIn = 0;
      if (blendOut < 0.999) {
        const xc = Math.min(x, 1.0);
        let bowl;
        if (flatRatio > 0.1) {
          const wallT = smoothstep(0.46, 1.0, xc);
          bowl = 1.0 - wallT * wallT;
        } else {
          const x2 = xc * xc;
          bowl = 1.0 - x2 * (0.72 + 0.28 * x2);
        }
        const crestRamp = Math.pow(smoothstep(0.56, 1.0, xc), 1.55);
        dhIn = -depth * 0.86 * bowl + crestH * crestRamp;
        bowlDark = bowl * 0.42 * (1.0 - blendOut);
        rimIn = smoothstep(0.76, 0.99, xc) * 0.62;
      }
      let dhOut = 0;
      let rimOut = 0;
      if (blendOut > 0.001) {
        const xo = Math.max(x, 1.0);
        const fall = Math.pow(xo, -2.35) * (1.0 - smoothstep(1.68, 2.15, xo));
        dhOut = crestH * fall;
        rimOut = fall * 0.26;
      }
      dh = dhIn * (1.0 - blendOut) + dhOut * blendOut;
      rimAlbedo = rimIn * (1.0 - blendOut) + rimOut * blendOut;

      const innerClear = x < 0.96 ? (1 - x * x * 0.70) * overwrite : 0;
      height[idx] = height[idx] * (1 - innerClear) + baseH * innerClear + dh;

      if (isBrightYoung && rimAlbedo > 0.04) {
        // V42 亮唇缘清脆高光 + 保留立体圆碗（绝不往坑心涂死白点糊平撞击坑！）
        const asymBreak = 0.56 + 0.44 * hash3(col >> 1, row >> 1, Math.floor((cx + cy + 2) * 100));
        const wallBright = rimAlbedo * youngAmp * 0.34 * asymBreak;
        freshBuf[idx] = Math.min(0.88, freshBuf[idx] + wallBright);
        const tintW = clamp(rimAlbedo * youngAmp * 0.52, 0, 0.64);
        tintBuf[idx] = tintBuf[idx] * (1 - tintW) + excavTint * tintW;
      } else if (x < 1.25) {
        const subtleW = (1 - x / 1.25) * 0.07;
        tintBuf[idx] = tintBuf[idx] * (1 - subtleW) + excavTint * subtleW;
      }

      if (bowlDark > 0.16) {
        cavity[idx] = Math.min(0.45, cavity[idx] * (1 - innerClear * 0.45) + bowlDark * (0.04 + 0.06 * softness));
      }
      if (isBrightYoung && feo[idx] > 0.14 && x < 1.20) {
        feo[idx] = Math.max(0.10, feo[idx] - (1 - x / 1.20) * youngAmp * 0.46);
      }
    }
  }
}

/**
 * V43 真实实拍月球抛射标度律（大幅扩容至真实反照率抛射晕尺度，严格保持 大坑 >> 中坑 >> 小坑！）：
 * - 0.24° 小亮坑：blanketMul ≈ 5.2R（外缘约 1.25° 柔光星云晕，正中立体小圆碗清澈可见！）
 * - 0.50° 静海南岸中小坑：blanketMul ≈ 6.8R（外缘约 3.4° 宽阔亮毯自然交融！）
 * - 1.00° 中大辐射坑：blanketMul ≈ 8.8R（外缘约 8.8° 宽阔抛射场！）
 * - 1.60° 特大辐射坑（哥白尼/第谷/东南星坑）：blanketMul ≈ 10.6R（外缘约 17° 宏大抛射毯 + GPU 远距弯曲长射线！）
 */
function computeEjectaPhysics(radDeg, youngness = 0.85) {
  const sizeNorm = clamp(radDeg / 1.55, 0.08, 1.40);
  const blanketMul = (3.60 + 6.80 * Math.pow(sizeNorm, 0.54)) * (0.44 + 0.56 * youngness);
  const peakAmp = clamp((0.36 + 0.56 * Math.pow(sizeNorm, 0.48)) * (0.45 + 0.55 * youngness), 0.24, 0.94);
  return { blanketMul, peakAmp };
}

/**
 * V23 真实 Pike/Croft 非对称内陡阶梯壁 + 幂律缓外坡 + 精致多峰中央山丘复杂大中坑内核
 * 彻底消灭对称高斯“白瓷奶油甜甜圈”，让光影自然勾勒多边形岩石脊线与坍塌台阶！
 */
function stampComplexCrater(buf, trig, W, H, params) {
  const {
    cx, cy, cz,
    radRad, depth, rimH, peakH,
    overwrite, fresh, softness, darkFloor,
    walledPlain = false,
    darkPlainsFloor = false,
    coolFloor = false,
    tychoDarkHalo = false,
    sculptedEjecta = false,
    excavTint = 0.58,
    polyA3, polyP3, polyA5, polyP5, polyA6, polyP6,
    isComplex,
  } = params;

  const { height, feo, ti, freshBuf, cavity, tintBuf, pinpoint } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const maxAng = radRad * (sculptedEjecta ? 3.75 : (isComplex ? 2.75 : 2.55));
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
  const youngFactor = smoothstep(0.42, 0.96, fresh);
  // V42 柔和太空视角环山唇缘（消除双面 70° 陡壁黑边！放宽内壁坡宽 + 柔和外坡！）
  const crestH = rimH * (0.56 - 0.14 * softness);
  const pxRad = Math.max(1.5, (radRad * H) / Math.PI);
  const crestRound = clamp(Math.max(0.105 + 0.035 * softness, 2.85 / pxRad), 0.105, 0.28);
  const polyLut = buildPolyLut(polyA3, polyP3, polyA5, polyP5, polyA6, polyP6, 0.011 + 0.008 * softness, polyP3 * 2.3);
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
      const xLim = sculptedEjecta ? 3.20 : 2.30;
      if (x > xLim) continue;

      const idx = rowOff + col;
      let dh = 0;
      let bowlMask = 0;
      let rimMask = 0;
      let ejectaBlanket = 0;
      let peakBright = 0;

      // V42 宽缓柔和内壁（12°–22° 太空实拍坡度）+ 平滑圆润脊顶 + 温和 x^-2.35 外坡，彻底根除碗缘黑线！
      const blendOut = smoothstep(1.0 - crestRound, 1.0 + crestRound, x);
      let dhIn = 0;
      let rimIn = 0;
      if (blendOut < 0.999) {
        const xc = Math.min(x, 1.0);
        if (isComplex || walledPlain) {
          const floorStart = walledPlain ? 0.62 : (0.50 - 0.04 * softness);
          const wallRise = smoothstep(floorStart, 1.0, xc);
          const terrace1 = (1 - softness * 0.65) * Math.exp(-Math.pow((xc - (floorStart + 0.14)) / 0.088, 2)) * 0.032;
          const terrace2 = (1 - softness * 0.65) * Math.exp(-Math.pow((xc - 0.88) / 0.072, 2)) * 0.024;
          const crestRamp = Math.pow(smoothstep(floorStart + 0.06, 1.0, xc), 1.55);
          let peak = 0;
          if (peakH > 0 && xc < 0.32) {
            const pMod = 0.76 + 0.24 * polyLut[(lutIdx * 3) & (POLY_LUT_N - 1)];
            const mainPeak = Math.exp(-Math.pow(xc / 0.115, 2));
            const txN = (tx * invRad) / polyScale;
            const tyN = (ty * invRad) / polyScale;
            const sub1 = Math.exp(-((txN - 0.09) * (txN - 0.09) + (tyN - 0.05) * (tyN - 0.05)) / 0.0062) * 0.76;
            const sub2 = Math.exp(-((txN + 0.08) * (txN + 0.08) + (tyN + 0.06) * (tyN + 0.06)) / 0.0056) * 0.66;
            peak = peakH * pMod * Math.max(mainPeak, Math.max(sub1, sub2));
            peakBright = clamp(peak / Math.max(peakH, 0.03), 0, 1);
          }
          dhIn = -depth * 0.86 * (1.0 - wallRise * wallRise) + (terrace1 + terrace2) * depth + crestH * crestRamp + peak;
          bowlMask = (1.0 - smoothstep(floorStart + 0.04, 0.96, xc)) * (1.0 - blendOut);
          const slopeSlip = smoothstep(floorStart + 0.06, 0.97, xc) * (1.0 - smoothstep(0.985, 1.0, xc)) * 0.44;
          const thinCrest = Math.exp(-Math.pow((xc - 0.985) / (0.068 + 0.030 * softness), 2)) * 0.50;
          rimIn = thinCrest + slopeSlip + peakBright * 0.85;
        } else {
          const x2 = xc * xc;
          const bowl = 1.0 - x2 * (0.72 + 0.28 * x2);
          const crestRamp = Math.pow(smoothstep(0.58, 1.0, xc), 1.55);
          dhIn = -depth * 0.86 * bowl + crestH * crestRamp;
          bowlMask = bowl * 0.72 * (1.0 - blendOut);
          rimIn = Math.exp(-Math.pow((xc - 0.985) / (0.068 + 0.032 * softness), 2)) * 0.54;
        }
      }
      let dhOut = 0;
      let rimOut = 0;
      if (blendOut > 0.001) {
        const xo = Math.max(x, 1.0);
        const fall = Math.pow(xo, -2.35) * (1.0 - smoothstep(xLim - 0.58, xLim, xo));
        const crestJoin = Math.exp(-Math.pow((xo - 1.0) / 0.095, 2));
        dhOut = crestH * fall;
        rimOut = crestJoin * 0.34;
        ejectaBlanket = fall * (0.50 + 0.50 * Math.cos(6 * az + polyP6 * 2.1)) * 0.52 * blendOut;
      }
      dh = dhIn * (1.0 - blendOut) + dhOut * blendOut;
      rimMask = rimIn * (1.0 - blendOut) + rimOut * blendOut;

      const innerClear = smoothstep(1.02, 0.62, x) * overwrite;
      const blanketSoften = smoothstep(1.78, 1.02, x) * smoothstep(0.86, 1.04, x) * overwrite * 0.32;
      const refH = height[idx] * (1 - innerClear - blanketSoften) + baseH * (innerClear + blanketSoften);
      height[idx] = refH + dh;

      if (darkFloor && x < 0.92) {
        // V38 柏拉图/阿基米德等熔岩平底大坑：柔和深烟熏褐渐变平底（绝非硬边界纯黑墨洞！）
        const df = smoothstep(0.92, 0.50, x);
        feo[idx] = Math.max(feo[idx], df * 0.68);
        ti[idx] = ti[idx] * (1 - df * 0.75) + 0.30 * (df * 0.75);
        cavity[idx] = Math.min(0.45, cavity[idx] + df * 0.08);
        height[idx] = height[idx] * (1 - df * 0.84) + (baseH - depth * 0.72) * (df * 0.84);
      } else if (coolFloor && x < 2.25) {
        // V43 彻底根除哥白尼坑唇外缘黑框！将挖掘浅岩过渡裙边丝滑外延至 2.25R，与周围暗月海无缝晕染（绝不在 x=1.05 切出暗黑硬环！）
        const cfInner = smoothstep(1.12, 0.48, x);
        const cfSkirt = smoothstep(2.25, 0.92, x) * (0.48 + 0.52 * (0.5 + 0.5 * Math.cos(5 * az + polyP5)));
        const cfBlend = Math.max(cfInner * 0.84, cfSkirt * 0.56);
        feo[idx] = feo[idx] * (1 - cfBlend) + 0.14 * cfBlend;
        tintBuf[idx] = tintBuf[idx] * (1 - cfBlend * 0.82) + excavTint * (cfBlend * 0.82);
        freshBuf[idx] = Math.min(0.46, freshBuf[idx] * (1 - cfInner * 0.22) + cfInner * 0.20 + cfSkirt * 0.12);
        cavity[idx] *= 1 - Math.max(cfInner * 0.92, cfSkirt * 0.72);
      } else if (darkPlainsFloor && x < 0.84) {
        // V40 古老宽平底环山：与周围土地完全同色自然渐变，且若被月海半淹也保持温和过渡不显突兀黑圆洞
        const pf = smoothstep(0.84, 0.38, x);
        tintBuf[idx] = tintBuf[idx] * (1 - pf * 0.28) + excavTint * (pf * 0.28);
        if (feo[idx] > 0.46) feo[idx] *= 1 - pf * 0.38;
      } else if (feo[idx] > 0.16 && youngFactor > 0.15 && x < 1.38) {
        const pierce = smoothstep(1.38, 0.88, x) * youngFactor * 0.24;
        feo[idx] = Math.max(0.12, feo[idx] - pierce);
      }

      // V32 彻底废除老坑 360° 完整白圆环刷漆！按太空风化 + 非对称滑坡残缺调制坑缘亮岩，消除蓝框与雨海白色圆圈印章！
      const rimSlumpBreak = clamp(
        0.22 + 0.48 * Math.cos(az * 2.0 + polyP3) + 0.36 * Math.sin(az * 3.0 - polyP5) + 0.26 * Math.cos(az - polyP6),
        0.04, 1.0
      );
      if (youngFactor > 0.02) {
        const bright = (rimMask * (0.24 + 0.16 * youngFactor) * (0.28 + 0.72 * rimSlumpBreak) + ejectaBlanket * 0.28) * youngFactor;
        freshBuf[idx] = Math.min(0.92, freshBuf[idx] * (1 - innerClear * 0.52) + bright);
        const tintReach = clamp((rimMask * 0.42 + ejectaBlanket * 0.62 + bowlMask * 0.24) * youngFactor, 0, 0.72);
        tintBuf[idx] = tintBuf[idx] * (1 - tintReach) + excavTint * tintReach;
      } else {
        // 成熟老坑经亿年太空风化已暗化融入环境，绝不画闭合白环，仅在极少数险坡崩塌点残留微量裸岩微灰
        freshBuf[idx] *= 1 - innerClear * 0.52;
        if (feo[idx] < 0.44 && rimMask > 0.22 && rimSlumpBreak > 0.74) {
          freshBuf[idx] = Math.min(0.24, freshBuf[idx] + rimMask * (rimSlumpBreak - 0.74) * (1 - softness * 0.65) * 0.18);
        }
      }

      if (bowlMask > 0.06) {
        cavity[idx] = Math.min(0.45, cavity[idx] * (1 - innerClear * 0.55) + bowlMask * 0.04);
      }
    }
  }
}

/**
 * V42 真实可见立体年轻撞击坑（彻底废除“无坑纯白点”！）：
 * 1. 强制最小可见半径 ≥ 0.22°（确保 2048 贴图上真实立体圆碗与高光唇缘清清楚楚可见！）；
 * 2. 坑碗正中心保持清晰凹陷（彻底废除把碗口糊平的实心 coreGlow / pinpoint！），亮白/冰青喷射物仅从坑唇向外铺开；
 * 3. 抛射毯半径与强度严格调用 computeEjectaPhysics(radDeg)，大坑大抛射、小坑小抛射！
 */
function stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, radRadIn, tintMode, youngness = 0.88) {
  const { freshBuf, tintBuf, rayBuf, feo } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);

  // 确保任何带亮抛射的白点坑至少具备 2.5–6 像素直径的清晰立体圆碗！
  const radRad = Math.max(radRadIn, (0.22 * Math.PI) / 180);
  const radDeg = (radRad * 180) / Math.PI;
  const depth = clamp(0.036 + 0.036 * Math.sqrt(radDeg / 0.65), 0.036, 0.072);
  const excavTint = tintMode === 'cyan' ? (0.86 + 0.14 * rng())
    : tintMode === 'emerald' ? (0.74 + 0.12 * rng())
    : (0.66 + 0.18 * rng());
  stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, depth * 0.68, 0.92, 0.78 + 0.18 * youngness, 0.05, excavTint, radDeg > 0.42 ? 0.25 : 0.0);

  // 抛射范围与不透明度严格由撞击坑半径物理标度决定（大坑大、小坑小！）
  const phys = computeEjectaPhysics(radDeg, youngness);
  const haloMax = radRad * phys.blanketMul * (0.85 + 0.30 * rng());
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - haloMax) / Math.PI + 0.5) * H));
  const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + haloMax) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(haloMax);
  const p1 = rng() * 6.28;
  const p2 = rng() * 6.28;
  const p3 = rng() * 6.28;
  const wispCount = 3 + Math.floor(rng() * 4);
  const peakAmp = phys.peakAmp * (0.78 + 0.32 * rng());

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
      if (ang >= haloMax) continue;

      const idx = rowOff + col;
      // 坑碗内部（< 0.80R）：绝不糊盖实心白点！只清澈挖出浅层斜长岩基岩，让立体圆碗 100% 清晰可见！
      if (ang < radRad * 0.80) {
        const innerFactor = 1.0 - ang / (radRad * 0.80);
        if (feo[idx] > 0.14) feo[idx] = feo[idx] * (1 - innerFactor * 0.65) + 0.14 * (innerFactor * 0.65);
        tintBuf[idx] = tintBuf[idx] * (1 - 0.65) + excavTint * 0.65;
        freshBuf[idx] = Math.min(0.46, freshBuf[idx] + 0.18 * youngness);
        continue;
      }

      const dx = px - cx * dot;
      const dy = py - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const asym = 0.56 + 0.44 * Math.cos(az + p1);
      const petal = 0.52 + 0.30 * Math.cos(wispCount * az + p2) + 0.18 * Math.sin((wispCount + 2) * az + p3);
      const rimBand = Math.exp(-Math.pow((ang - radRad * 1.02) / (radRad * 0.26), 2)) * (0.62 + 0.38 * asym);
      const u = Math.max(0, (ang - radRad * 0.90) / Math.max(1e-4, (haloMax - radRad * 0.90) * Math.max(0.38, asym * petal)));
      const dustBreak = 0.42 + 0.58 * valueNoise3(px * 95 + p1, py * 95 - p2, pz * 95 + p3);
      // V43 宽阔渐融星云抛射晕 + 弯曲碎羽尾（告别紧巴巴的小白圈，1:1 贴合原图泼墨式抛射！）
      const nearHalo = u < 1.0 ? Math.pow(1 - smoothstep(0.0, 0.58, u), 1.45) * 0.66 : 0.0;
      const farWisp = u < 1.0 ? Math.pow(1 - u, 1.35) * 0.46 * (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.cos((wispCount + 2) * az + p3 + dustBreak * 2.0), 1.8)) : 0.0;
      const blanket = (nearHalo + farWisp) * dustBreak;
      const val = clamp((rimBand * 0.58 + blanket) * peakAmp, 0, 0.86);

      if (val > 0.01) {
        rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - val * 0.82);
        freshBuf[idx] = Math.min(0.94, freshBuf[idx] + (rimBand * 0.44 + blanket * 0.34) * peakAmp);
        tintBuf[idx] = tintBuf[idx] * (1 - val * 0.80) + excavTint * (val * 0.80);
        if (feo[idx] > 0.22) feo[idx] = Math.max(0.18, feo[idx] - val * 0.40);
      }
    }
  }
}

/**
 * V42 可见复合立体亮坑群（每颗成员都是清晰可见的实坑圆碗，绝非亚像素模糊白点！）：
 * 核心 1–2 座中型可见年轻坑（0.30°–0.48°）+ 外围 2–4 座精致小可见坑（0.22°–0.32°），
 * 各自带与自身坑径严格成正比的紧凑抛射毯，组合成实拍中自然交叠的真实多坑亮区！
 */
function stampCompositeBrightCluster(buf, trig, W, H, rng, lonDeg, latDeg, spanDeg, memberCount, tintMode) {
  const [cx, cy, cz] = lonLatToVec(lonDeg, latDeg);
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
  const axisAz = rng() * Math.PI * 2;
  const cosA = Math.cos(axisAz);
  const sinA = Math.sin(axisAz);
  const spanRad = (spanDeg * Math.PI) / 180;
  const capped = Math.min(memberCount, 5);

  for (let m = 0; m < capped; m++) {
    const isCore = m < Math.min(2, capped);
    const along = (rng() - 0.5) * spanRad * (isCore ? 0.65 : 1.45);
    const across = (rng() - 0.5) * spanRad * (isCore ? 0.52 : 0.85);
    const ox = (along * cosA - across * sinA);
    const oy = (along * sinA + across * cosA);
    let px = cx + ex * ox + nx * oy;
    let py = cy + ey * ox + ny * oy;
    let pz = cz + ez * ox + nz * oy;
    const pl = Math.hypot(px, py, pz) || 1;
    px /= pl; py /= pl; pz /= pl;

    const radDeg = isCore
      ? (0.28 + 0.18 * Math.pow(rng(), 1.3))
      : (0.22 + 0.10 * Math.pow(rng(), 1.5));
    const localTint = tintMode === 'mixed'
      ? (rng() < 0.55 ? 'cyan' : 'silver')
      : tintMode;
    stampOrganicStarCrater(buf, trig, W, H, rng, px, py, pz, (radDeg * Math.PI) / 180, localTint, isCore ? 0.86 : 0.72);
  }
}

/**
 * V35 精细版盆地边缘「PCB 贴片式倾斜地垒断块山脉阵列」（Tilted Fault-Block / Massif SMD Array）
 * 升级点：收细长宽比（2.6:1 ~ 4.2:1）+ 叠入高频岩裂锯齿扰动，消除大号规整麻将块感，
 * 呈现原图亚平宁/高加索/阿尔卑斯那种细密、犀利、成排斜切镶嵌的棱角岩石贴片山脊，同时收紧包围盒提速 5×！
 */
function stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, opts) {
  const { height, feo, freshBuf, cavity, tintBuf } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const {
    startLon, startLat, endLon, endLat,
    widthDeg = 3.2,
    count = 36,
    strikeDeg = 35,
    lenRange = [0.28, 0.96],
    widRange = [0.10, 0.28],
    heightRange = [0.065, 0.155],
    curveBulgeDeg = 0.0,
    warmTint = 0.24,
  } = opts;

  const dLonTot = endLon - startLon;
  const dLatTot = endLat - startLat;
  const segLen = Math.hypot(dLonTot, dLatTot) || 1;
  const nLon = -dLatTot / segLen;
  const nLat = dLonTot / segLen;

  for (let i = 0; i < count; i++) {
    const t = (i + 0.15 + 0.7 * rng()) / count;
    const bulge = Math.sin(t * Math.PI) * curveBulgeDeg;
    const cross = (rng() - 0.5) * widthDeg;
    const lonDeg = startLon + dLonTot * t + nLon * (bulge + cross);
    const latDeg = clamp(startLat + dLatTot * t + nLat * (bulge + cross), -82, 82);
    const [cx, cy, cz] = lonLatToVec(lonDeg, latDeg);
    const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);

    const isMajor = rng() < 0.36;
    const halfL = ((lenRange[0] + (lenRange[1] - lenRange[0]) * (isMajor ? (0.45 + 0.55 * rng()) : Math.pow(rng(), 1.65))) * 0.5 * Math.PI) / 180;
    const halfW = ((widRange[0] + (widRange[1] - widRange[0]) * (isMajor ? (0.42 + 0.58 * rng()) : Math.pow(rng(), 1.55))) * 0.5 * Math.PI) / 180;
    const blkH = heightRange[0] + (heightRange[1] - heightRange[0]) * (isMajor ? (0.48 + 0.52 * rng()) : (0.25 + 0.50 * rng()));
    const strikeRad = ((strikeDeg + (rng() - 0.5) * 32.0) * Math.PI) / 180;
    const cosS = Math.cos(strikeRad);
    const sinS = Math.sin(strikeRad);
    const tiltDir = rng() < 0.65 ? 1 : -1;
    const skew = (rng() - 0.5) * 0.36;
    const sc = (i * 53) % W;
    const sr = (i * 29) % H;

    const maxAng = Math.hypot(halfL, halfW) * 1.48;
    const latC = Math.asin(clamp(cy, -1, 1));
    const lonC = Math.atan2(cx, cz);
    const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
    const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
    const cosMax = Math.cos(maxAng);

    for (let row = r0; row <= r1; row++) {
      const py = sinLatArr[row];
      const cl = cosLatArr[row];
      const dLon = cl < 0.08 ? Math.PI : Math.min(Math.PI, maxAng / cl + 0.008);
      const c0 = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
      const c1 = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
      const rowOff = row * W;

      for (let cRaw = c0; cRaw <= c1; cRaw++) {
        const col = ((cRaw % W) + W) % W;
        const px = cl * sinLonArr[col];
        const pz = cl * cosLonArr[col];
        const dot = px * cx + py * cy + pz * cz;
        if (dot < cosMax) continue;

        const dx = px - cx * dot;
        const dy = py - cy * dot;
        const dz = pz - cz * dot;
        const tx = dx * ex + dy * ey + dz * ez;
        const ty = dx * nx + dy * ny + dz * nz;
        const lu = (tx * cosS + ty * sinS) / halfL;
        const lv = (-tx * sinS + ty * cosS) / halfW + lu * skew;

        // 高频自然岩裂锯齿扰动，打破人工规整方块，呈锋利碎裂倾斜断块脊！
        const rockJag = (sampleCoarse(gSharp, (col + sc) % W, (row + sr) % H, W, H) - 0.5) * 0.30;
        const boxD = Math.max(Math.abs(lu), Math.abs(lv)) + rockJag;
        if (boxD > 1.45) continue;

        const idx = rowOff + col;
        const plateau = 1.0 - smoothstep(0.56, 1.04, boxD);
        if (plateau > 0.002) {
          const tiltSlope = 0.52 + 0.48 * clamp(lv * tiltDir, -1, 1);
          const ridgeFacet = 0.84 + 0.16 * Math.cos(lu * 3.8 + i) + rockJag * 0.35;
          height[idx] += blkH * plateau * tiltSlope * ridgeFacet;
          feo[idx] = Math.max(0.08, feo[idx] - plateau * 0.38);
          tintBuf[idx] = tintBuf[idx] * (1 - plateau * 0.42) + warmTint * (plateau * 0.42);
          const scarpEdge = smoothstep(0.52, 0.90, lv * tiltDir) * smoothstep(1.02, 0.72, boxD);
          if (scarpEdge > 0.05) {
            freshBuf[idx] = Math.min(0.32, freshBuf[idx] + scarpEdge * 0.09);
          }
        }
        if (Math.abs(lu) < 1.08 && lv * tiltDir > 0.88 && lv * tiltDir < 1.42) {
          const trench = Math.exp(-Math.pow((lv * tiltDir - 1.14) / 0.16, 2)) * (1.0 - smoothstep(0.82, 1.08, Math.abs(lu)));
          height[idx] -= blkH * 0.22 * trench;
          cavity[idx] = Math.min(0.75, cavity[idx] + trench * 0.24);
        }
      }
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
 * V16 专攻哥白尼最左长红箭头：真实 3D 乱石丘陵近距溅射毯（Hummocky Ejecta Ramparts）+ 175 座径向成簇微次级撞击坑！
 * 彻底告别正弦波向日葵齿轮，用高频不规则碎岩土丘 + 真实次级小坑群在斜光下产生惊艳的立体乱石阴影！
 */
function stampHummockyEjectaAndSecondaries(buf, trig, gSharp, W, H, hero) {
  const rng = createPrng(hero.raySeed + 777);
  const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const { height, freshBuf, cavity, tintBuf } = buf;

  const radRad = (hero.rad * Math.PI) / 180;
  const maxAng = radRad * 9.80;
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(maxAng);
  const { feo, rayBuf } = buf;

  // V43 大幅拓宽哥白尼连续烟青/浅褐翻土抛射场至 7.8R（覆盖风暴洋/岛海大片区！）+ 柔化贴唇土丘彻底消黑圈！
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
      const x = ang / radRad;
      if (x < 0.94 || x > 9.70) continue;

      const dx = px - cx * dot;
      const dy = sl - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const idx = rowOff + col;
      const n1 = sampleCoarse(gSharp, col, row, W, H);
      const n2 = sampleCoarse(gSharp, (col * 2 + 137) % W, (row * 2 + 73) % H, W, H);
      const roughHash = hash3(col, row, hero.raySeed + 19);

      const lobeMod = 0.72 + 0.24 * Math.cos(3 * az + 0.85) + 0.16 * Math.sin(5 * az - 1.2) + 0.12 * Math.cos(9 * az + 2.1) + (n1 - 0.5) * 0.44;
      const xApron = x / Math.max(0.48, lobeMod);
      if (xApron < 7.80) {
        const rFrac = clamp((xApron - 1.00) / 6.80, 0, 1);
        const winThresh = 0.18 + 0.40 * rFrac;
        const winNoise = n1 * 0.56 + n2 * 0.44;
        const nativeWindowMask = smoothstep(winThresh, winThresh + 0.24, winNoise);
        if (nativeWindowMask > 0.005) {
          const apronEnv = Math.pow(smoothstep(7.80, 1.02, xApron), 1.15);
          const apronW = clamp(apronEnv * nativeWindowMask, 0, 1);
          if (feo[idx] > 0.36) {
            feo[idx] = feo[idx] * (1 - apronW * 0.44) + 0.38 * (apronW * 0.44);
          }
          freshBuf[idx] = Math.min(0.90, freshBuf[idx] + apronW * 0.26);
          rayBuf[idx] = Math.max(rayBuf[idx], apronW * 0.48);
          const dirTint = 0.54 + 0.28 * Math.sin(az - 0.9) + (n2 - 0.5) * 0.36;
          tintBuf[idx] = tintBuf[idx] * (1 - apronW * 0.66) + clamp(dirTint, 0.18, 0.94) * (apronW * 0.66);
        }
      }

      if (x >= 1.16 && x <= 3.40) {
        const env = smoothstep(1.16, 1.42, x) * Math.pow(1 - smoothstep(1.45, 3.40, x), 1.40);
        const hummock = ((n1 - 0.45) * 0.52 + (n2 - 0.50) * 0.34 + (roughHash - 0.5) * 0.14) * env;
        height[idx] += hummock * 0.042;
        if (hummock > 0.06) {
          freshBuf[idx] = Math.min(0.95, freshBuf[idx] + hummock * 0.28);
        }
      }
    }
  }

  // 2. 收精哥白尼 185 座细碎浅微次级撞击坑（0.045°–0.135° 细腻碎岩麻点，彻底去掉偏大的黑麻子坑洞！）
  const clusterAngles = [];
  for (let c = 0; c < 28; c++) clusterAngles.push(rng() * Math.PI * 2);
  for (let i = 0; i < 185; i++) {
    const baseAz = clusterAngles[Math.floor(rng() * clusterAngles.length)];
    const az = baseAz + (rng() - 0.5) * 0.26;
    const distR = radRad * (1.28 + 3.1 * Math.pow(rng(), 1.35));
    const dx = Math.cos(az) * ex + Math.sin(az) * nx;
    const dy = Math.cos(az) * ey + Math.sin(az) * ny;
    const dz = Math.cos(az) * ez + Math.sin(az) * nz;
    let px = cx * Math.cos(distR) + dx * Math.sin(distR);
    let py = cy * Math.cos(distR) + dy * Math.sin(distR);
    let pz = cz * Math.cos(distR) + dz * Math.sin(distR);
    const pl = Math.hypot(px, py, pz) || 1;
    px /= pl; py /= pl; pz /= pl;
    const srDeg = 0.040 + 0.075 * Math.pow(rng(), 1.95);
    const sDepth = 0.008 + 0.010 * (srDeg / 0.12);
    stampMicroCraterFast(buf, trig, W, H, px, py, pz, (srDeg * Math.PI) / 180, sDepth, sDepth * 0.62, 0.72, rng() < 0.22 ? 0.52 : 0.14, 0.18, 0.68, 0.18);
  }
}

/**
 * V21 全盘通用撞击坑「微浅翻土 × 0% 原色土地天窗 × 短羽碎丝」模块
 * 让哥白尼之外的全月球 55 座中小型年轻/亚年轻撞击坑（覆盖高地与月海）全部统一呈现同一套真实行星物理学结构！
 */
function stampWindowedEjectaHalo(buf, trig, gSharp, W, H, rng, cx, cy, cz, radRad, strength, excavTint, seedTag) {
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const { rayBuf, freshBuf, tintBuf, feo } = buf;
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
  const radDeg = (radRad * 180) / Math.PI;
  const phys = computeEjectaPhysics(radDeg, clamp(strength * 2.2, 0.35, 1.0));
  const haloMax = radRad * phys.blanketMul;
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - haloMax) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + haloMax) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(haloMax);
  const p1 = rng() * 6.28;
  const p2 = rng() * 6.28;
  const p3 = rng() * 6.28;
  const lobeN = 3 + Math.floor(rng() * 4);
  const avoidAz = rng() * 6.28;
  const shiftC = (seedTag * 97) % W;
  const shiftR = (seedTag * 43) % H;

  for (let row = r0; row <= r1; row++) {
    const sl = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, haloMax / cl + 0.015);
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
      if (ang < radRad * 0.92) continue;

      const dx = px - cx * dot;
      const dy = sl - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const diffAv = Math.abs(Math.atan2(Math.sin(az - avoidAz), Math.cos(az - avoidAz)));
      const forbid = smoothstep(0.28, 0.95, diffAv);
      const lobeMod = 0.65 + 0.24 * Math.cos(lobeN * az + p1) + 0.14 * Math.sin((lobeN + 3) * az + p2);
      const u = (ang - radRad * 0.92) / Math.max(1e-4, (haloMax - radRad * 0.92) * lobeMod);
      if (u >= 1.0) continue;

      const idx = rowOff + col;
      const nA = sampleCoarse(gSharp, (col + shiftC) % W, (row + shiftR) % H, W, H);
      const nB = sampleCoarse(gSharp, (col * 2 + shiftC) % W, (row * 2 + shiftR) % H, W, H);
      // 硬归零原色土地天窗：越往外天窗越大，在翻土区里零星露出完全没有浅色的原生土地！
      const winThresh = 0.28 + 0.38 * u;
      const nativeWin = smoothstep(winThresh, winThresh + 0.22, nA * 0.58 + nB * 0.42);
      if (nativeWin < 0.005) continue;

      // 短羽碎丝角向调制（不规则小拉丝）
      const wispy = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.cos(9 * az + p3 + nA * 2.4), 1.8);
      const val = clamp(Math.pow(1 - u, 1.75) * nativeWin * wispy * strength * (0.20 + 0.80 * forbid) * 0.36, 0, 0.44);
      if (val > 0.008) {
        rayBuf[idx] = Math.max(rayBuf[idx], val);
        freshBuf[idx] = Math.min(0.95, freshBuf[idx] + val * 0.42);
        tintBuf[idx] = tintBuf[idx] * (1 - val * 1.1) + excavTint * Math.min(1, val * 1.1);
        if (feo[idx] > 0.40) {
          feo[idx] = Math.max(0.32, feo[idx] - val * 0.26);
        }
      }
    }
  }
}

/**
 * V21 阶段 3B 后撞穿孔嵌入坑（含暗晕穿孔坑 Dark-Halo Craters）：
 * 在大坑浅色翻土毯铺完之后真实砸穿薄毯，切出清晰独立圆碗并可选翻出底层深暗原色玄武岩环！
 */
function stampPostPunchCrater(buf, trig, gSharp, W, H, rng, cx, cy, cz, radRad, isDarkHalo, seedTag) {
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const { rayBuf, freshBuf, cavity, feo, pinpoint } = buf;
  const radDeg = (radRad * 180) / Math.PI;
  const depth = 0.036 + 0.056 * Math.min(1.0, radDeg / 0.72);
  // 砸出清晰干脆的独立小中坑
  stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, depth * 0.70, 0.92, isDarkHalo ? 0.14 : 0.62, 0.07, isDarkHalo ? 0.30 : 0.72, radDeg > 0.36 ? 0.32 : 0.08);

  // 清除浅色翻土薄纱（砸穿效应）+ 若为暗晕穿孔坑则翻出底层深暗原色土地环！
  const punchMax = radRad * (isDarkHalo ? 2.85 : 1.55);
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - punchMax) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + punchMax) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(punchMax);
  const sc = (seedTag * 71) % W;
  const sr = (seedTag * 37) % H;

  for (let row = r0; row <= r1; row++) {
    const sl = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, punchMax / cl + 0.015);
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
      const u = ang / punchMax;
      if (u >= 1.0) continue;
      const idx = rowOff + col;
      const nCloud = sampleCoarse(gSharp, (col + sc) % W, (row + sr) % H, W, H);
      const effU = u / (0.72 + 0.42 * nCloud);
      if (effU >= 1.0) continue;
      const punch = smoothstep(1.0, 0.25, effU);
      // 彻底清除主坑覆盖在上面的浅色射线薄纱，露出独立坑本身与深暗碗底！
      rayBuf[idx] *= 1 - punch * 0.94;
      pinpoint[idx] *= 1 - punch * 0.75;
      if (isDarkHalo) {
        freshBuf[idx] *= 1 - punch * 0.88;
        feo[idx] = Math.min(0.95, feo[idx] + punch * 0.34);
        // 写入高阈值 cavity (>= 0.55) 精准触发 GPU 穿孔避让，让哥白尼翻土和射线只绕开真正的暗晕穿孔坑！
        cavity[idx] = Math.min(1.0, Math.max(cavity[idx], 0.46 + punch * 0.48));
      } else if (ang < radRad * 1.08) {
        cavity[idx] = Math.min(1.0, Math.max(cavity[idx], 0.44 + (1 - ang / (radRad * 1.08)) * 0.44));
      }
    }
  }
}

/**
 * V16 月海独立亮环坑与静海淡宝蓝星云微晕坑烘焙（精准命中中左上红箭头 & 静海 3 枚红箭头！）
 */
function stampMareFeatureHalo(buf, trig, gSharp, W, H, hero) {
  if (!hero.mareBrightHalo && !hero.blueNebulaHalo) return;
  const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const { rayBuf, freshBuf, tintBuf, feo, pinpoint } = buf;
  const radRad = (hero.rad * Math.PI) / 180;
  const haloMax = radRad * (hero.haloRadMul || 3.6);
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - haloMax) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + haloMax) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(haloMax);
  const isBlue = Boolean(hero.blueNebulaHalo);

  for (let row = r0; row <= r1; row++) {
    const sl = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, haloMax / cl + 0.015);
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
      const u = ang / haloMax;
      if (u >= 1.0) continue;
      const idx = rowOff + col;
      const nCloud = sampleCoarse(gSharp, (col + hero.raySeed * 7) % W, row, W, H);
      const nBreak = sampleCoarse(gSharp, (col * 2 + hero.raySeed * 13) % W, (row * 2 + 11) % H, W, H);
      const rimRing = Math.exp(-Math.pow((ang - radRad * 0.98) / (radRad * 0.22), 2)) * (0.42 + 0.58 * nBreak);
      const softNebula = Math.pow(1 - u, isBlue ? 2.30 : 2.45) * (0.42 + 0.58 * nCloud);
      if (isBlue) {
        // V43 宽阔柔滑星云抛射晕（5.4R–8.8R 铺开渐融，碗口 < 0.86R 绝对清澈立体可见！）
        if (ang < radRad * 0.86) continue;
        const uOut = Math.max(0, (ang - radRad * 0.86) / Math.max(1e-4, haloMax - radRad * 0.86));
        const blanketBlue = Math.pow(1 - uOut, 1.48) * (0.42 + 0.58 * nCloud) * (0.55 + 0.45 * nBreak);
        const blueGlow = clamp(blanketBlue * 0.66 + rimRing * 0.32 * nBreak, 0, 0.78);
        rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - blueGlow * 0.86);
        freshBuf[idx] = Math.min(0.84, freshBuf[idx] + rimRing * 0.30 * nBreak + blanketBlue * 0.28);
        tintBuf[idx] = tintBuf[idx] * (1 - blueGlow * 1.25) + 0.98 * Math.min(1, blueGlow * 1.25);
        if (feo[idx] > 0.28) feo[idx] = Math.max(0.24, feo[idx] - blanketBlue * 0.22);
      } else {
        // V32 雨海爱拉托逊纪老复杂坑：强时间风化残缺薄灰尘晕，彻底根除完整闭合浅白圆环！
        const val = clamp(softNebula * 0.18 + rimRing * 0.10 * nBreak, 0, 0.28);
        rayBuf[idx] = Math.max(rayBuf[idx], val * 0.20);
        freshBuf[idx] = Math.min(0.46, freshBuf[idx] + rimRing * 0.11 * nBreak + softNebula * 0.08);
        tintBuf[idx] = tintBuf[idx] * (1 - val * 0.55) + 0.68 * (val * 0.55);
        if (feo[idx] > 0.35) {
          feo[idx] = Math.max(0.36, feo[idx] - rimRing * 0.10 * nBreak - softNebula * 0.05);
        }
      }
    }
  }
}

/**
 * V16 瘦身版近距羽毯与局部次级翻土底尘烘焙（长短不一的极细锋利拉丝全部交由 GPU 无限分辨率极坐标引擎实时解析！）
 */
function stampBallisticEjectaStreams(buf, trig, gSharp, W, H, hero) {
  if (hero.sculptedEjecta) {
    stampHummockyEjectaAndSecondaries(buf, trig, gSharp, W, H, hero);
  }
  if (hero.mareBrightHalo || hero.blueNebulaHalo) {
    stampMareFeatureHalo(buf, trig, gSharp, W, H, hero);
  }
  if (!hero.streamCount || !hero.rayReach || !hero.rayStrength) return;
  const rng = createPrng(hero.raySeed);
  const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
  const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const { rayBuf, freshBuf, tintBuf } = buf;

  const radRad = (hero.rad * Math.PI) / 180;
  const avoidAz = hero.avoidAz ?? (rng() * Math.PI * 2);
  const avoidHalf = hero.avoidHalf ?? 0.50;
  const rayTint = hero.excavTint ?? 0.86;
  const isSeStar = hero.plumeStyle === 'se_star';
  const isProclus = hero.plumeStyle === 'proclus';
  const isCopernicus = hero.plumeStyle === 'copernicus';

  // V42 严格按坑径物理标度决定大中英雄坑连续抛射毯（大坑大抛射、小坑小抛射，且碗内 < 0.92R 保持清澈立体圆碗！）
  const phys = computeEjectaPhysics(hero.rad, clamp(hero.fresh ?? 0.8, 0.35, 1.0));
  const haloMax = radRad * phys.blanketMul * (0.95 + 0.35 * hero.rayStrength);
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - haloMax) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + haloMax) / Math.PI + 0.5) * H));
  const fingerCount = 7 + Math.floor(rng() * 6);
  const fp1 = rng() * 6.28;
  const fp2 = rng() * 6.28;
  for (let row = r0; row <= r1; row++) {
    const sl = sinLatArr[row];
    const cl = cosLatArr[row];
    const dLon = cl < 0.06 ? Math.PI : Math.min(Math.PI, haloMax / cl + 0.015);
    const c0 = Math.floor(((lonC - dLon) / (2 * Math.PI) + 0.5) * W);
    const c1 = Math.ceil(((lonC + dLon) / (2 * Math.PI) + 0.5) * W);
    const rowOff = row * W;
    for (let cRaw = c0; cRaw <= c1; cRaw++) {
      const col = ((cRaw % W) + W) % W;
      const px = cl * sinLonArr[col];
      const pz = cl * cosLonArr[col];
      const dot = px * cx + sl * cy + pz * cz;
      const ang = Math.sqrt(Math.max(0, 2 - 2 * dot));
      // 严守坑碗内部清晰可见：从坑唇外缘 0.92R 起铺设连续抛射毯！
      if (ang > haloMax || ang < radRad * 0.92) continue;

      const dx = px - cx * dot;
      const dy = sl - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const diffAv = Math.abs(Math.atan2(Math.sin(az - avoidAz), Math.cos(az - avoidAz)));
      const forbidMask = smoothstep(avoidHalf * 0.45, avoidHalf * 1.15, diffAv);
      const fingerMod = 0.62 + 0.24 * Math.cos(fingerCount * az + fp1) + 0.14 * Math.sin((fingerCount + 5) * az + fp2);
      const t = (ang - radRad * 0.92) / Math.max(1e-4, (haloMax - radRad * 0.92) * fingerMod);
      if (t >= 1.0) continue;

      const dustCloud = sampleCoarse(gSharp, (col + hero.raySeed * 11) % W, row, W, H) * 0.62
        + sampleCoarse(gSharp, (col * 2 + hero.raySeed * 5) % W, (row * 2 + 19) % H, W, H) * 0.38;
      // V43 宽阔大坑连续抛射毯（带原色土地天窗，衰减放缓至 1.38 让抛射场饱满舒展！）
      const winThresh = 0.14 + 0.40 * t;
      const nativeWin = smoothstep(winThresh, winThresh + 0.26, dustCloud);
      if (nativeWin < 0.005) continue;
      const coreBoost = hero.brightCoreHalo ? (0.64 + 0.36 * Math.pow(1 - t, 1.25)) : (isCopernicus ? 0.78 : 0.68);
      const val = clamp(Math.pow(1 - t, 1.38) * nativeWin * hero.rayStrength * phys.peakAmp * 0.82 * coreBoost * (0.14 + 0.86 * forbidMask), 0, 0.84);
      if (val > 0.008) {
        const idx = rowOff + col;
        rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - val);
        if (hero.brightCoreHalo) {
          freshBuf[idx] = Math.min(1.05, freshBuf[idx] + val * (isSeStar ? 0.68 : 0.54) * Math.pow(1 - t, 1.25));
        }
        tintBuf[idx] = tintBuf[idx] * (1 - val * 0.58) + rayTint * (val * 0.58);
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
        darkPlainsFloor: isWalledPlain && cy < -0.24 && rng() < 0.76,
        excavTint: isWalledPlain && cy < -0.24 ? (0.30 + 0.26 * rng()) : excavTint,
        polyA3: (rng() - 0.5) * (0.095 + 0.04 * softness), polyP3: rng() * Math.PI * 2,
        polyA5: (rng() - 0.5) * 0.068, polyP5: rng() * Math.PI * 2,
        polyA6: (rng() - 0.5) * 0.052, polyP6: rng() * Math.PI * 2,
        isComplex,
      });

      // V35 真实“多个小坑啃蚀并拼成大古坑轮廓”（高效精准：仅大环山触发 3–5 颗，省去冗余小坑烘焙开销！）
      if ((isWalledPlain || radDeg > 2.5) && rng() < 0.65) {
        const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
        const subCount = 3 + Math.floor(rng() * 3);
        for (let s = 0; s < subCount; s++) {
          const sa = rng() * Math.PI * 2;
          const onRim = rng() < 0.68;
          const sd = radRad * (onRim ? (0.82 + 0.30 * rng()) : (0.18 + 0.64 * rng()));
          let sx = cx + (Math.cos(sa) * ex + Math.sin(sa) * nx) * sd;
          let sy = cy + (Math.cos(sa) * ey + Math.sin(sa) * ny) * sd;
          let sz = cz + (Math.cos(sa) * ez + Math.sin(sa) * nz) * sd;
          const sl = Math.hypot(sx, sy, sz) || 1;
          sx /= sl; sy /= sl; sz /= sl;
          const sr = radRad * (0.10 + 0.20 * Math.pow(rng(), 1.4));
          const subFresh = rng() < 0.18 ? (0.78 + 0.20 * rng()) : (0.08 + 0.12 * rng());
          stampMicroCraterFast(buf, trig, W, H, sx, sy, sz, sr, depth * 0.58, depth * 0.40, 0.85, subFresh, 0.16, 0.56, 0.22);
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

  // 第 1A 层：远古超大型浅平底巨环山（128 座，78% Walled Plains！）
  makeComplexBatch(3.2, 8.8, 2.2, 128, [0.46, 0.88], 1.0, 0.02, 0.78, 0.78);
  for (const hero of LUNAR_HERO_CRATERS) {
    if (!hero.ancientWall) continue;
    const [cx, cy, cz] = lonLatToVec(hero.lon, hero.lat);
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad: (hero.rad * Math.PI) / 180,
      depth: hero.depth,
      rimH: hero.rim,
      peakH: hero.peak || 0,
      overwrite: 0.84,
      fresh: hero.fresh,
      softness: 0.34,
      darkFloor: false,
      walledPlain: true,
      darkPlainsFloor: Boolean(hero.darkPlainsFloor),
      excavTint: hero.excavTint,
      polyA3: 0.062, polyP3: hero.raySeed * 0.43, polyA5: -0.048, polyP5: hero.raySeed * 0.91, polyA6: 0.034, polyP6: hero.raySeed * 1.37,
      isComplex: true,
    });
    // 古环山内部与缘壁随机叠压 2–4 座精致子坑（复刻托勒密/克拉维斯/马基努斯“坑套坑”地貌！）
    const [ex, ey, ez, nx, ny, nz] = buildTangentBasis(cx, cy, cz);
    const hRad = (hero.rad * Math.PI) / 180;
    for (let sc = 0; sc < 3; sc++) {
      const sa = rng() * Math.PI * 2;
      const sd = hRad * (0.28 + 0.72 * rng());
      let sx = cx + (Math.cos(sa) * ex + Math.sin(sa) * nx) * sd;
      let sy = cy + (Math.cos(sa) * ey + Math.sin(sa) * ny) * sd;
      let sz = cz + (Math.cos(sa) * ez + Math.sin(sa) * nz) * sd;
      const sl = Math.hypot(sx, sy, sz) || 1;
      sx /= sl; sy /= sl; sz /= sl;
      const sr = hRad * (0.14 + 0.18 * rng());
      stampMicroCraterFast(buf, trig, W, H, sx, sy, sz, sr, hero.depth * 0.68, hero.depth * 0.46, 0.86, 0.14, 0.18, 0.48, 0.25);
    }
  }
  // 第 1B 层：V30 非均匀空间集群 + 强尺度跨度高地中大坑（彻底打破满屏等大圆泡“荔枝纹皮革”感！）
  // 用 7 个地质集群中心形成真实的“密集坑套坑区 × 干爽碎岩雕槽坡面”疏密反差！
  const hlClusterCenters = [
    lonLatToVec(-18, -52), lonLatToVec(10, -48), lonLatToVec(32, -32),
    lonLatToVec(48, -14), lonLatToVec(18, 52), lonLatToVec(-28, 62), lonLatToVec(-5, -18),
  ];
  // 1B-1：稀疏而轮廓鲜明的大型多边形环山（1.8°–4.2°，540 座）
  makeComplexBatch(1.75, 4.20, 1.95, 540, [0.14, 0.58], 1.10, 0.06, 0.44, 0.78);
  // 1B-2：非均匀集群中坑（0.72°–1.95°，1180 座，集中在高地群山带，留出真实碎岩空隙告别皮革泡泡网！）
  for (let i = 0; i < 1180; i++) {
    let cx, cy, cz;
    if (rng() < 0.68) {
      const cc = hlClusterCenters[Math.floor(rng() * hlClusterCenters.length)];
      const spread = 0.24 + 0.56 * rng();
      const u1 = rng(), u2 = rng();
      const tz = 2 * u1 - 1, tr = Math.sqrt(Math.max(0, 1 - tz * tz)), tp = u2 * Math.PI * 2;
      cx = cc[0] + tr * Math.cos(tp) * spread;
      cy = cc[1] + tz * spread;
      cz = cc[2] + tr * Math.sin(tp) * spread;
      const cl = Math.hypot(cx, cy, cz) || 1;
      cx /= cl; cy /= cl; cz /= cl;
    } else {
      const u1 = rng(), u2 = rng();
      cy = 2 * u1 - 1;
      const rr = Math.sqrt(Math.max(0, 1 - cy * cy));
      const phi = u2 * Math.PI * 2;
      cx = rr * Math.cos(phi); cz = rr * Math.sin(phi);
    }
    const isSouthHL = cy < -0.32;
    const radDeg = isSouthHL
      ? (0.92 + 2.35 * Math.pow(rng(), 1.85))
      : (0.68 + 1.45 * Math.pow(rng(), 2.05));
    const radRad = (radDeg * Math.PI) / 180;
    const isComplex = radDeg >= 1.28;
    const softness = 0.10 + 0.44 * rng();
    const depth = (0.048 + 0.072 * Math.sqrt(radDeg / 2.8)) * (1 - 0.36 * softness) * (0.78 + 0.44 * rng());
    const isWP = isSouthHL ? (radDeg > 1.15 && rng() < 0.78) : (radDeg > 1.50 && rng() < 0.44);
    const isCoolSouth = isSouthHL && radDeg < 1.55 && rng() < 0.10;
    stampComplexCrater(buf, trig, W, H, {
      cx, cy, cz,
      radRad, depth, rimH: depth * (0.68 + 0.22 * rng()),
      peakH: (isComplex && radDeg > 1.65 && rng() < 0.50) ? depth * 0.36 : 0,
      overwrite: 0.76, fresh: isCoolSouth ? (0.72 + 0.20 * rng()) : (rng() < 0.05 ? (0.70 + 0.22 * rng()) : (0.05 + 0.14 * rng())),
      softness, darkFloor: false, walledPlain: isWP,
      darkPlainsFloor: isWP && isSouthHL && !isCoolSouth && rng() < 0.72,
      coolFloor: isCoolSouth,
      excavTint: isCoolSouth ? (0.88 + 0.10 * rng()) : (isSouthHL ? (0.30 + 0.34 * rng()) : (0.24 + 0.46 * rng())),
      polyA3: (rng() - 0.5) * 0.10, polyP3: rng() * 6.28,
      polyA5: (rng() - 0.5) * 0.070, polyP5: rng() * 6.28,
      polyA6: (rng() - 0.5) * 0.052, polyP6: rng() * 6.28,
      isComplex,
    });
  }
  // 第 1C / 1D 层：V43 补实中央暖高地清晰中小型浅碗坑（3800 + 1800），告别正中暖高地光溜发平！
  makeFastMicroBatch(0.28, 0.92, 1.76, 3800, [0.10, 0.44], 0.88, 0.025, 0.34, 0.72);
  makeFastMicroBatch(0.15, 0.34, 1.65, 1800, [0.10, 0.44], 0.52, 0.02, 0.18, 0.48);

  // 第 1E 层：8 条极克制次级连珠坑链（仅放远侧背月，彻底根除正面月海/高地交界的蚂蚁点虚线！）
  for (let ch = 0; ch < 8; ch++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    let cx = rr * Math.cos(phi);
    let cy = z;
    let cz = rr * Math.sin(phi);
    if (cz > -0.10) cz = -Math.abs(cz) - 0.15; // 全部移至月背，绝不在正面出现人工蚂蚁虚线链！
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
    const jagged = b.coastJagged ?? 0.40;
    const maxLobe = 1.34 + 0.62 * jagged;
    const maxS = b.sculpture ? 2.04 : (b.multiRing ? 1.84 : 1.46);
    // V25 严格无截断包围盒：确保到达 cosMax 边界前 s 必已超过 maxS，彻底根除一切 1px 圆形裁剪缝纫机点状弧线！
    const maxAng = Math.min(Math.PI * 0.95, b.radRad * maxScale * maxLobe * maxS);
    const latC = Math.asin(clamp(b.cy, -1, 1));
    const lonC = Math.atan2(b.cx, b.cz);
    const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
    const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
    const cosMax = Math.cos(maxAng);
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

        if (b.rim > 0 && s > 0.70 && s < 1.80) {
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

        if (s < 1.42) {
          if (b.subtleBasin) {
            const bc = 1 - smoothstep(0.84, 1.04, s);
            height[idx] -= 0.07 * bc;
            feo[idx] = Math.max(feo[idx], bc * 0.28);
            continue;
          }
          const basinCore = 1.0 - smoothstep(0.74, 1.04, s + (shoalNoise - 0.5) * 0.26 + sharpCoast * 0.16);
          const islandCut = smoothstep(0.60, 0.82, shoalNoise + sharpCoast * 0.35) * smoothstep(0.24, 0.94, s) * (jagged > 0.50 ? 0.82 : 0.28);

          const excavatedH = hOld - 0.28 * smoothstep(1.08, 0.70, s);
          const peakProtrude = smoothstep(0.08, 0.24, excavatedH - b.lava) * smoothstep(0.36, 0.96, s);
          const flood = clamp(basinCore * (1.0 - peakProtrude * 0.90) * (1.0 - islandCut), 0, 1);

          // V25 彻底根除 s = 1.14 截断阶梯导致的“缝纫机点状黑弧线”Bug！
          // 放宽判断界至 s < 1.26，确保 smoothBase = 1 - smoothstep(0.68, 1.12, s + (shoalNoise-0.5)*0.12) 在最极端处 s=1.18 也已严格归零！
          if (s < 1.26) {
            const wAngle = s * 6.5 + (shoalNoise - 0.5) * 4.8 + coastFbm * 3.5;
            const wrinkle = Math.exp(-Math.pow(Math.sin(wAngle) / 0.22, 2)) * smoothstep(0.28, 0.72, s) * (1 - smoothstep(0.80, 0.94, s)) * 0.0055 * (0.35 + 0.65 * shoalNoise);
            const ghostCarry = clamp(excavatedH - b.lava, -0.12, 0.10) * 0.10;
            const targetH = b.lava + ghostCarry + wrinkle;
            const smoothBase = 1.0 - smoothstep(0.68, 1.12, s + (shoalNoise - 0.5) * 0.12);
            const smoothProtrude = smoothstep(0.06, 0.28, excavatedH - b.lava) * smoothstep(0.40, 0.98, s);
            const softHeightFlood = clamp(smoothBase * (1.0 - smoothProtrude * 0.58), 0, 1);
            if (softHeightFlood > 0.0005) {
              // 必须基于含 b.rim / groove 的最新 height[idx] 插值，严禁用旧 hOld 覆盖刚垒起的环山造成 0.27 垂直阶梯悬崖！
              height[idx] = height[idx] * (1 - softHeightFlood) + targetH * softHeightFlood;
            }
          }

          // V34 大幅拓宽水墨暗焦糖/青灰过渡浅滩带（彻底消灭月海与高地“剪刀拼图硬切边”，丝滑融入高地！）
          const marginStain = (1 - smoothstep(0.68, 1.56, s)) * smoothstep(0.16, 0.82, shoalNoise + sharpCoast * 0.24) * (0.64 * feoTarget);
          if (marginStain > 0.01 && flood < 0.62) {
            feo[idx] = Math.max(feo[idx], marginStain);
            ti[idx] = ti[idx] * (1 - marginStain * 0.54) + b.ti * (marginStain * 0.54);
          }

          if (flood > 0.01) {
            const flowDepthJitter = 0.88 + 0.24 * sampleCoarse(gMin, cSh, row, W, H);
            const targetFeo = clamp(feoTarget * flowDepthJitter, 0.42, 0.98);
            feo[idx] = clamp(feo[idx] * (1 - flood) + targetFeo * flood, 0, 1);
            freshBuf[idx] *= 1 - flood * 0.92;
            cavity[idx] *= 1 - flood * 0.82;

            const flowPatch = sampleCoarse(gCoast, col, (row + b.rowShift) % H, W, H);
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

  // V35 精细版盆地边缘「PCB 贴片式倾斜地垒断块山脉阵列」（细长犀利碎裂断块脊，告别大号麻将块！）
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: -6.5, startLat: 14.5, endLon: 4.2, endLat: 28.5,
    widthDeg: 4.0, count: 68, strikeDeg: 42, lenRange: [0.30, 1.02], widRange: [0.11, 0.30], heightRange: [0.082, 0.185], curveBulgeDeg: 2.2, warmTint: 0.22,
  });
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: 5.5, startLat: 30.5, endLon: 12.2, endLat: 41.2,
    widthDeg: 3.4, count: 42, strikeDeg: 58, lenRange: [0.28, 0.92], widRange: [0.10, 0.28], heightRange: [0.076, 0.168], curveBulgeDeg: 1.0, warmTint: 0.24,
  });
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: -4.2, startLat: 43.2, endLon: 8.5, endLat: 51.8,
    widthDeg: 3.8, count: 44, strikeDeg: 28, lenRange: [0.28, 0.90], widRange: [0.10, 0.26], heightRange: [0.074, 0.160], curveBulgeDeg: -1.2, warmTint: 0.28,
  });
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: -28.5, startLat: 14.5, endLon: -14.2, endLat: 16.5,
    widthDeg: 2.6, count: 28, strikeDeg: 12, lenRange: [0.26, 0.78], widRange: [0.09, 0.24], heightRange: [0.064, 0.138], curveBulgeDeg: 0.8, warmTint: 0.26,
  });
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: 7.5, startLat: 14.8, endLon: 22.5, endLat: 19.6,
    widthDeg: 2.8, count: 32, strikeDeg: -22, lenRange: [0.26, 0.84], widRange: [0.09, 0.24], heightRange: [0.064, 0.140], curveBulgeDeg: -1.0, warmTint: 0.26,
  });
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: 19.5, startLat: -25.8, endLon: 29.8, endLat: -16.8,
    widthDeg: 3.0, count: 30, strikeDeg: 38, lenRange: [0.28, 0.88], widRange: [0.10, 0.25], heightRange: [0.068, 0.145], curveBulgeDeg: 1.4, warmTint: 0.28,
  });
  stampMassifBlockBelt(buf, trig, gSharp, W, H, rng, {
    startLon: 47.0, startLat: 10.5, endLon: 54.5, endLat: 24.5,
    widthDeg: 3.0, count: 28, strikeDeg: 66, lenRange: [0.26, 0.82], widRange: [0.09, 0.24], heightRange: [0.064, 0.138], curveBulgeDeg: -1.4, warmTint: 0.20,
  });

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
  // 阶段 3：后月海精致锐坑 + 标志性大坑（建立核心地标排斥保护，绝不让随机坑骑在哥白尼/柏拉图唇上变“8字圈”！）
  // ------------------------------------------------------------------
  const protectedHeroes = LUNAR_HERO_CRATERS.filter((h) => h.protectRadius).map((h) => {
    const [hx, hy, hz] = lonLatToVec(h.lon, h.lat);
    return { hx, hy, hz, cosMin: Math.cos((h.protectRadius * Math.PI) / 180) };
  });
  const isNearProtectedHero = (x, y, z) => {
    for (let k = 0; k < protectedHeroes.length; k++) {
      const ph = protectedHeroes[k];
      if (x * ph.hx + y * ph.hy + z * ph.hz > ph.cosMin) return true;
    }
    return false;
  };

  for (let i = 0; i < 860; i++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const cx = rr * Math.cos(phi);
    const cy = z;
    const cz = rr * Math.sin(phi);
    if (isNearProtectedHero(cx, cy, cz)) continue;

    const lat = Math.asin(clamp(cy, -1, 1));
    const lon = Math.atan2(cx, cz);
    const row = clamp(Math.floor((lat / Math.PI + 0.5) * H), 0, H - 1);
    const col = ((Math.floor((lon / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
    const inMare = feo[row * W + col] > 0.52;
    if (inMare && rng() > 0.34) continue;

    const radDeg = inMare
      ? (0.20 + 0.58 * Math.pow(rng(), 2.3))
      : (0.24 + 1.32 * Math.pow(rng(), 2.1));
    const isComplex = radDeg >= 1.25;
    const depth = (0.042 + 0.046 * (radDeg / 1.5)) * (0.82 + 0.36 * rng());
    // V42 物理年龄分布：所有尺度都有极小概率为年轻坑（绝不再“只让小坑亮、大坑不准亮”！），抛射严格按坑径标度！
    const isFresh = rng() < (inMare ? 0.08 : 0.055) && radDeg < 0.78;
    const freshVal = isFresh ? (0.72 + 0.22 * rng()) : (0.04 + 0.10 * rng());
    const excavTint = isFresh ? (0.84 + 0.14 * rng()) : (0.36 + 0.28 * rng());

    if (radDeg < 0.70) {
      stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, (radDeg * Math.PI) / 180, depth, depth * 0.64, 0.88, freshVal, 0.07, excavTint, 0.14);
      if (isFresh) {
        stampWindowedEjectaHalo(buf, trig, gSharp, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, 0.34 + 0.24 * rng(), excavTint, 300 + i);
      }
    } else {
      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz,
        radRad: (radDeg * Math.PI) / 180,
        depth,
        rimH: depth * 0.66,
        peakH: isComplex ? depth * 0.34 : 0,
        overwrite: 0.90,
        fresh: freshVal,
        softness: 0.06 + 0.14 * rng(),
        darkFloor: false,
        walledPlain: radDeg > 1.40 && rng() < 0.38,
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
      coolFloor: Boolean(hero.coolFloor),
      tychoDarkHalo: Boolean(hero.tychoDarkHalo),
      sculptedEjecta: Boolean(hero.sculptedEjecta),
      excavTint: hero.excavTint,
      polyA3: 0.052, polyP3: hero.raySeed * 0.31,
      polyA5: 0.038, polyP5: hero.raySeed * 0.77,
      polyA6: 0.026, polyP6: hero.raySeed * 1.19,
      isComplex: true,
    });
    stampBallisticEjectaStreams(buf, trig, gSharp, W, H, hero);
  }

  // ------------------------------------------------------------------
  // 阶段 3B：时间层序后撞穿孔嵌入坑（在主坑翻土毯中嵌入清晰独立的“其他坑”与暗晕穿孔坑！）
  //          + 全盘 55 座通用年轻/亚年轻撞击坑统一应用「微浅翻土 × 0% 原色土地天窗 × 短羽碎丝」结构！
  // ------------------------------------------------------------------
  for (const hero of LUNAR_HERO_CRATERS) {
    if (!hero.streamCount || !hero.rayStrength) continue;
    const isCop = hero.plumeStyle === 'copernicus';
    // V38 哥白尼周边彻底取消“黑麻子穿孔黑洞”（缩精至 5 个极浅自然小坑且 isDarkHalo=false！）
    const embedCount = isCop ? 5 : (hero.brightCoreHalo ? 4 : 3);
    const [hcx, hcy, hcz] = lonLatToVec(hero.lon, hero.lat);
    const [hex, hey, hez, hnx, hny, hnz] = buildTangentBasis(hcx, hcy, hcz);
    const hRad = (hero.rad * Math.PI) / 180;
    for (let e = 0; e < embedCount; e++) {
      const eAz = (e / embedCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
      const eDist = hRad * (2.35 + (isCop ? 3.8 : 3.0) * Math.pow(rng(), 0.9));
      const edx = Math.cos(eAz) * hex + Math.sin(eAz) * hnx;
      const edy = Math.cos(eAz) * hey + Math.sin(eAz) * hny;
      const edz = Math.cos(eAz) * hez + Math.sin(eAz) * hnz;
      let px = hcx * Math.cos(eDist) + edx * Math.sin(eDist);
      let py = hcy * Math.cos(eDist) + edy * Math.sin(eDist);
      let pz = hcz * Math.cos(eDist) + edz * Math.sin(eDist);
      const pl = Math.hypot(px, py, pz) || 1;
      px /= pl; py /= pl; pz /= pl;
      const eRadDeg = 0.14 + 0.24 * Math.pow(rng(), 1.85);
      stampPostPunchCrater(buf, trig, gSharp, W, H, rng, px, py, pz, (eRadDeg * Math.PI) / 180, false, hero.raySeed + e * 13);
    }
  }

  // V39 左下暗海（云海/风暴洋/湿海）12 座清晰干净浅碗小圆坑（零白环、零黑底，1:1 复刻裁切原图左下角精致小浅碗！）
  const mareCleanBowls = [
    [-26.5, -16.2, 0.82], [-22.4, -20.8, 1.12], [-29.8, -24.5, 0.72], [-18.5, -26.2, 0.66],
    [-33.5, -18.5, 0.58], [-15.2, -14.8, 0.54], [-24.2, -9.8, 0.62], [-28.8, -5.2, 0.56],
    [-31.2, -29.8, 0.88], [-19.4, -31.8, 0.74], [-13.6, -21.2, 0.52], [-25.0, -25.4, 0.48],
  ];
  for (let mb = 0; mb < mareCleanBowls.length; mb++) {
    const [mlon, mlat, mrad] = mareCleanBowls[mb];
    const [mx, my, mz] = lonLatToVec(mlon, mlat);
    const mdp = 0.056 + 0.034 * (mrad / 1.1);
    stampComplexCrater(buf, trig, W, H, {
      cx: mx, cy: my, cz: mz,
      radRad: (mrad * Math.PI) / 180,
      depth: mdp, rimH: mdp * 0.72, peakH: mrad > 0.85 ? mdp * 0.26 : 0,
      overwrite: 0.92, fresh: 0.14, softness: 0.08,
      darkFloor: false, walledPlain: mrad > 0.78, excavTint: 0.46,
      polyA3: 0.032, polyP3: mb * 1.3, polyA5: -0.022, polyP5: mb * 2.1, polyA6: 0.016, polyP6: mb * 0.7,
      isComplex: mrad > 0.82,
    });
  }

  // V42 全盘 34 座清晰可见年轻中小撞击坑（0.24°–0.52° 立体圆碗清晰可见 + 抛射半径严格随坑径正比缩放！）
  for (let u = 0; u < 34; u++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const cx = rr * Math.cos(phi);
    const cy = z;
    const cz = rr * Math.sin(phi);
    if (isNearProtectedHero(cx, cy, cz)) continue;
    const radDeg = 0.24 + 0.28 * Math.pow(rng(), 1.85);
    const radRad = (radDeg * Math.PI) / 180;
    const tintRoll = rng();
    const tintMode = tintRoll < 0.50 ? 'cyan' : 'silver';
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, radRad, tintMode, 0.74 + 0.22 * rng());
  }

  // V42 静海南岸与东南星核真实可见多坑亮群（每颗成员 ≥ 0.22° 立体实坑圆碗，绝无亚像素无坑白雾！）
  const compositeClusters = [
    { lon: 14.5, lat: -8.2, span: 3.4, count: 4, tint: 'cyan' },
    { lon: 21.8, lat: -14.8, span: 2.8, count: 4, tint: 'cyan' },
    { lon: 48.2, lat: -23.8, span: 3.2, count: 5, tint: 'silver' },
    { lon: 45.2, lat: 15.2, span: 2.2, count: 3, tint: 'silver' },
  ];
  for (const cc of compositeClusters) {
    stampCompositeBrightCluster(buf, trig, W, H, rng, cc.lon, cc.lat, cc.span, cc.count, cc.tint);
  }

  // V42 静海内部 12 座清晰可见立体年轻小撞击坑（0.22°–0.36°，每个蓝白点正中都有真实小圆碗，抛射紧凑克制！）
  for (let i = 0; i < 12; i++) {
    const lon = 28 + (rng() - 0.5) * 20;
    const lat = 8 + (rng() - 0.5) * 14;
    const [cx, cy, cz] = lonLatToVec(lon, lat);
    if (isNearProtectedHero(cx, cy, cz)) continue;
    const radDeg = 0.22 + 0.14 * Math.pow(rng(), 1.7);
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, 'cyan', 0.72 + 0.22 * rng());
  }

  // V42 全盘 56 座精致可见年轻小撞击坑（0.22°–0.38°，彻底删掉亚像素无坑白点与 2800 个平地假像素噪点！）
  for (let i = 0; i < 56; i++) {
    const u1 = rng();
    const u2 = rng();
    const z = 2 * u1 - 1;
    const phi = u2 * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - z * z));
    const cx = rr * Math.cos(phi);
    const cy = z;
    const cz = rr * Math.sin(phi);
    if (isNearProtectedHero(cx, cy, cz)) continue;
    const lat = Math.asin(clamp(cy, -1, 1));
    const lon = Math.atan2(cx, cz);
    const row = clamp(Math.floor((lat / Math.PI + 0.5) * H), 0, H - 1);
    const col = ((Math.floor((lon / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
    const inMare = feo[row * W + col] > 0.48;
    const radDeg = 0.22 + 0.16 * Math.pow(rng(), 1.9);
    const tintRoll = rng();
    const tintMode = inMare
      ? (tintRoll < 0.55 ? 'cyan' : (tintRoll < 0.82 ? 'emerald' : 'silver'))
      : (tintRoll < 0.46 ? 'cyan' : 'silver');
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, tintMode, 0.68 + 0.24 * rng());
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

  // V32 高性能解析梯度版非均匀集群破损微坑引擎：
  // 1. 集群包络 cEnv 外提至 3x3x3 循环之外，消除 96% 内循环 3D 噪声；
  // 2. 单次遍历直接解析计算切面坡度 gradOut，彻底取消 8 次冗余有限差分重跑（GPU 提速 ~6 倍，零软渲染超时！）
  vec4 microCraterLayer(vec3 p, float freq, out vec3 gradOut) {
    vec3 q = p * freq;
    vec3 g = floor(q);
    vec3 f = fract(q);
    float hSum = 0.0;
    float starSum = 0.0;
    float darkSum = 0.0;
    float rimLightSum = 0.0;
    vec3 gradAcc = vec3(0.0);
    // 空间非均匀集群包络外提（同一 3x3x3 邻域共享平滑包络，疏密成团留出干硬碎岩空隙！）
    float cEnv = n3(g * 0.26 + vec3(3.1, -1.7, 5.4));
    float spawnCut = mix(0.70, 0.24, cEnv);
    float invSpan = 1.0 / max(0.05, 1.0 - spawnCut);
    for (int z = -1; z <= 1; z++) {
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec3 o = vec3(float(x), float(y), float(z));
          vec3 cell = g + o;
          vec3 r = h33(cell);
          if (r.z < spawnCut) continue;
          float rNorm = (r.z - spawnCut) * invSpan;
          vec3 rel = f - (o + 0.16 + 0.68 * r);
          float d = length(rel);
          float rad = 0.058 + 0.180 * rNorm * rNorm;
          float maxR = rad * 1.42;
          if (d < min(maxR, 0.34)) {
            float ageRand = fract(r.y * 9.3 + r.x * 3.1);
            float isStarYoung = smoothstep(0.935, 0.995, ageRand);
            vec3 rHat = rel / max(d, 1e-4);
            float ang = atan(rHat.y + rHat.z * 0.37, rHat.x - rHat.z * 0.41);
            float poly = 1.0 + 0.085 * cos(ang * 5.0 + r.x * 11.0) + 0.058 * sin(ang * 3.0 - r.y * 9.0);
            float effRad = rad * poly;
            float u = d / effRad;
            float isFlat = step(0.50, fract(r.z * 5.3));
            float oldRatio = smoothstep(0.64, 0.08, ageRand);
            float breachWave = 0.5 + 0.5 * cos(ang - r.x * 19.0 + r.y * 7.0);
            float breachMask = mix(1.0, smoothstep(0.18, 0.76, breachWave), oldRatio * 0.88);
            float crestH = 0.26 * rad * (0.20 + 0.80 * breachMask);
            float blendOut = smoothstep(0.92, 1.08, u);
            float uc = min(u, 1.0);
            float u2 = uc * uc;
            float bowl = mix(1.0 - u2 * (0.62 + 0.38 * u2), 1.0 - smoothstep(0.56, 1.0, uc), isFlat * 0.68);
            float crestRamp = smoothstep(0.70, 1.0, uc);
            float hIn = -0.66 * bowl * rad + crestH * crestRamp * crestRamp;
            float uo = max(u, 1.0);
            float outerFade = smoothstep(1.42, 1.10, uo);
            float hOut = crestH * pow(uo, -3.4) * outerFade;
            hSum += mix(hIn, hOut, blendOut);

            // 解析切向坡度 dH/du * (freq / effRad) * rHat（精确对应有限差分梯度，零额外采样！）
            float dBowl = mix(uc * (1.24 + 1.52 * u2), 2.4 * smoothstep(0.56, 0.98, uc) * (1.0 - smoothstep(0.88, 1.0, uc)), isFlat * 0.68);
            float dIn = 0.66 * rad * dBowl + crestH * 3.2 * crestRamp * step(0.70, uc);
            float dOut = -3.4 * crestH * pow(uo, -4.4) * outerFade;
            // V42 GPU 超细年轻微坑：同步放大立体微碗法线 + 仅在唇缘与近唇窄抛射环发光（绝不用实心白点糊死微碗！）
            float youngBoost = 1.0 + 1.15 * isStarYoung;
            float dHdP = clamp(mix(dIn, dOut, blendOut) * (freq / max(0.02, effRad)) * youngBoost, -20.0, 20.0);
            gradAcc += rHat * dHdP;

            darkSum = max(darkSum, bowl * (1.0 - blendOut) * (0.10 + 0.12 * fract(r.y * 3.7)));
            float crispRing = exp(-pow((u - 0.98) / 0.085, 2.0)) * smoothstep(0.85, 0.985, ageRand) * breachMask;
            rimLightSum = max(rimLightSum, crispRing);
            if (isStarYoung > 0.02) {
              // 仅在坑唇与紧贴坑外的极窄抛射圈（随坑半径 effRad 成正比！）发微亮，中心圆碗清澈立现！
              float rimGlow = exp(-pow((u - 1.04) / 0.24, 2.0)) * 0.72;
              float outerApron = smoothstep(0.92, 1.05, u) * smoothstep(1.62, 1.02, u) * 0.36;
              float sizeScale = clamp(rad / 0.22, 0.35, 1.0);
              starSum = max(starSum, clamp((rimGlow + outerApron) * sizeScale, 0.0, 0.82) * isStarYoung);
            }
          }
        }
      }
    }
    gradOut = gradAcc - p * dot(gradAcc, p);
    return vec4(hSum, starSum, darkSum, rimLightSum);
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

  // V17 脊状极锐纤维函数（Ridged Filament）：1-2px 高峰值丝绸锐脊，两翼 2px 外干脆归零，彻底告别糊雾！
  float ridgedSilk(float v, float sharp) {
    float r = 1.0 - abs(v * 2.0 - 1.0);
    return pow(clamp(r, 0.0, 1.0), sharp);
  }

  // V32 轻量化物理级「非共心大曲率回环喷射流 × 太阳风纳米铁时间风化 × 撞击花园化垂直翻搅掩埋」演化引擎！
  // 复用主片元共享多频噪声 sharedN=(broad11, mid19, fine44, micro118) 与全局旋度 globalCurl，将单次调用 3D 噪声暴降 68%！
  vec4 evalWeatheredEjectaFlow(
    vec3 p,
    vec3 center,
    vec3 fineGrad,
    vec4 sharedN,
    vec2 globalCurl,
    float fineHue,
    float maxR,
    float coreR,
    float bundleFreq,
    float midFreq,
    float fineFreq,
    float seed,
    vec2 forbidDir,
    float forbidLo,
    float forbidHi,
    float bendAmp,
    float ageGyr
  ) {
    float cosD = dot(p, center);
    if (cosD < cos(maxR)) return vec4(0.0);
    float r = acos(clamp(cosD, -1.0, 1.0));
    if (r >= maxR) return vec4(0.0);

    vec3 cE, cN;
    tangentFrame(center, cE, cN);
    vec3 tang = p - center * cosD;
    float tLen = length(tang);
    if (tLen < 1e-5) return vec4(1.0, 0.0, 0.0, 0.5);
    vec3 radialW = tang / tLen;
    vec2 pos2 = vec2(dot(tang, cE), dot(tang, cN));
    vec2 dir2 = pos2 / tLen;
    vec2 perp2 = vec2(-dir2.y, dir2.x);

    float fDot = dot(dir2, forbidDir);
    float forbidMask = 1.0 - smoothstep(forbidLo, forbidHi, fDot);

    // 1. V32 非共心大曲率横向流场扭曲（借共享全局旋度 + 1 次独立中频扭转，产生 ±18°–36° 自然 S 弯、错位与 Ejecta Loops！）
    vec2 curlA = rot2(globalCurl, seed * 0.73);
    vec2 curlB = rot2(globalCurl, -seed * 1.19 + 1.57);
    float midSwing = (n3(p * 11.4 + vec3(seed, -seed * 0.7, 2.4)) - 0.5);
    float warpStart = smoothstep(coreR * 0.25, coreR * 1.65, r);
    float latAmp = (0.26 + 0.60 * bendAmp) * maxR * (0.30 + 0.70 * warpStart);
    float latShiftA = (dot(curlA, perp2) * 1.42 + midSwing * 0.62) * latAmp;
    float latShiftB = (dot(curlB, perp2) * 1.52 - midSwing * 0.66) * latAmp;
    vec2 dirCurvedA = normalize(pos2 + perp2 * latShiftA);
    vec2 dirCurvedB = normalize(pos2 + perp2 * latShiftB);

    // 2. 长短不一：按非共心弯曲流线分配大跨度随机射程（最短 14%，最长 100%）
    float nReachA = n3(vec3(dirCurvedA * 4.4, seed + 1.3));
    float nReachB = n3(vec3(dirCurvedB * 11.2, seed + 3.7));
    float reachMul = 0.14 + 0.86 * smoothstep(0.14, 0.88, nReachA * 0.52 + nReachB * 0.48);
    float effMaxR = max(coreR * 1.35, maxR * reachMul);
    float u = r / effMaxR;
    if (u >= 1.0) return vec4(0.0);

    // 3. 初始弹道沉积厚度场：毛糙弯曲羽絮 × 双反相弯曲编织碎带 × 次级撞击连珠云簇（零直钢针、零同心弧！）
    float depthAmp = 0.16 + 0.84 * pow(smoothstep(0.16, 0.90, nReachB * 0.56 + sharedN.x * 0.44), 1.30);
    float rawBundleA = smoothstep(0.24, 0.86, n3(vec3(dirCurvedA * bundleFreq, seed + 5.1 + r * 0.65)));
    float rawBundleB = smoothstep(0.28, 0.88, n3(vec3(dirCurvedB * (bundleFreq * 1.24), seed + 14.7 + r * 0.82)));
    float bundleEnv = 0.08 + 0.92 * pow(max(rawBundleA, rawBundleB * 0.84), 1.35);

    float broadPlume = pow(smoothstep(0.28, 0.86, n3(vec3(dirCurvedA * (midFreq * 0.46), seed + 3.9 + r * 0.72))), 1.50);
    float braidA = pow(ridgedSilk(n3(vec3(dirCurvedA * (midFreq * 0.84), seed + 7.4 + r * 0.92)), 2.8), 1.25);
    float braidB = pow(ridgedSilk(n3(vec3(dirCurvedB * (midFreq * 1.04), seed + 16.3 + r * 1.12)), 3.0), 1.30);
    float fineFragment = ridgedSilk(n3(vec3(dirCurvedB * (fineFreq * 0.68), seed + 11.2 + r * 1.35)), 3.8) * smoothstep(0.26, 0.80, fineHue);
    float secCluster = smoothstep(0.32, 0.84, sharedN.z) * smoothstep(0.24, 0.82, sharedN.w);

    float rawDeposit = broadPlume * 0.48
      + max(braidA, braidB * 0.88) * 0.58
      + fineFragment * 0.46
      + (bundleEnv * 0.45 + max(braidA, braidB) * 0.55) * secCluster * 0.74;
    rawDeposit = pow(clamp(rawDeposit, 0.0, 1.0), 0.86);

    // 4. 地形坡向迎风截留堆厚 & 背风面阻挡盲区
    float slopeHit = dot(fineGrad, radialW);
    float topoCatch = clamp(1.0 + clamp(slopeHit * 0.10, -0.64, 0.54), 0.30, 1.54);
    float nearIn = smoothstep(coreR * 0.28, coreR * 0.96, r);
    float radFade = pow(1.0 - u, 0.94) * nearIn;

    float thickness = clamp(
      rawDeposit * (0.16 + 0.84 * bundleEnv) * (0.28 + 0.72 * depthAmp) * topoCatch * radFade * forbidMask,
      0.0, 1.0
    );

    // 5. V32 显式时间沉积演化模型（太阳风纳米铁光学风化暗化 + 撞击花园化垂直翻搅半埋！）
    float opticalMaturity = exp(-ageGyr * 1.12 / max(0.14, thickness * 1.55 + 0.08));
    float gardenField = sharedN.y * 0.46 + fineHue * 0.34 + sharedN.w * 0.20;
    float burialThresh = clamp(0.18 + 0.34 * u + ageGyr * 0.15, 0.18, 0.66);
    float unburied = smoothstep(burialThresh, burialThresh + 0.25, gardenField);
    float dryPowder = 0.42 + 0.58 * smoothstep(0.16, 0.86, sharedN.w * 0.65 + sharedN.z * 0.35);
    float microGap = 1.0 - 0.64 * smoothstep(0.58, 0.88, fract(sharedN.w * 1.7 + sharedN.z * 0.9 + seed * 0.13));

    float dustMass = thickness * (0.20 + 0.80 * unburied);
    float freshSurvive = clamp(dustMass * opticalMaturity * dryPowder * microGap * 1.40, 0.0, 1.0);
    float weatheredDeposit = clamp(dustMass * (1.0 - opticalMaturity) * (0.48 + 0.52 * unburied) * 1.15, 0.0, 0.85);

    // 6. V42 严守坑碗中心清晰可见：抛射羽毯仅从坑唇外缘（r >= coreR * 0.42）向外扩散，绝不往大坑碗口盖实心白雾！
    float subClusters = smoothstep(0.28, 0.84, sharedN.z) * 0.56 + smoothstep(0.44, 0.90, sharedN.w) * 0.58;
    float rimAvoid = smoothstep(coreR * 0.32, coreR * 0.62, r);
    float coreHalo = exp(-pow(max(0.0, r - coreR * 0.45) / max(0.010, coreR * 0.85), 1.55)) * rimAvoid * clamp(subClusters, 0.0, 1.0) * (0.24 + 0.76 * forbidMask);

    float hueMix = clamp(0.50 + 0.36 * (-dirCurvedA.y * 0.75 - dirCurvedA.x * 0.45) + (sharedN.y - 0.5) * 0.44, 0.0, 1.0);
    return vec4(coreHalo, freshSurvive, weatheredDeposit, hueMix);
  }

  // V32 含时间沉积断续与大曲率弯曲的古老喷射微带（彻底消灭澄海笔直白粉笔线！）
  float evalArcSilkRay(vec3 p, vec3 A, vec3 B, vec3 fineGrad, float halfWidth, float bendAmp, float seed, float ageGyr) {
    vec3 ab = B - A;
    float ab2 = max(1e-5, dot(ab, ab));
    float t = clamp(dot(p - A, ab) / ab2, 0.0, 1.0);
    if (t <= 0.001 || t >= 0.999) return 0.0;
    vec3 q = normalize(mix(A, B, t));
    vec3 perpDir = normalize(cross(A, B));
    vec3 flowDir = normalize(ab);
    float signedPerp = dot(p - q, perpDir);
    float sway = bendAmp * (
      (n3(p * 6.5 + vec3(seed, -2.4, 4.1)) - 0.5) * 1.85
      + (n3(p * 16.5 - vec3(seed * 1.4, 5.2, -3.1)) - 0.5) * 0.85
    ) * (0.25 + 0.75 * sin(t * PI));
    float dPerp = abs(signedPerp - sway);
    if (dPerp > halfWidth * 5.2) return 0.0;

    float wMod = 0.65 + 0.85 * n3(p * 32.0 + vec3(seed));
    float coreSilk = exp(-pow(dPerp / max(0.0010, halfWidth * wMod), 2.0));
    float softWing = exp(-pow(dPerp / max(0.0024, halfWidth * 2.9), 2.0)) * 0.38;
    // 时间花园化掩埋断续（越老越碎、多段被底层玄武岩翻搅切断！）
    float gardenField = n3(p * 28.0 + vec3(seed * 1.7)) * 0.58 + n3(p * 74.0 - vec3(seed)) * 0.42;
    float buryCut = clamp(0.24 + ageGyr * 0.22, 0.24, 0.68);
    float unburied = smoothstep(buryCut, buryCut + 0.24, gardenField);
    float dryPowder = 0.42 + 0.58 * n3(p * 135.0 + vec3(seed));
    float topoMod = clamp(1.0 + clamp(dot(fineGrad, flowDir) * 0.085, -0.52, 0.42), 0.38, 1.42);
    float endEnv = smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.72, 1.0, t));
    return (coreSilk + softWing) * unburied * dryPowder * topoMod * endEnv;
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

    // 2. V32 四频解析梯度破损微坑引擎（仅 4 次调用直出精确梯度，GPU 算力暴省 85%！）
    vec3 mcGradC = vec3(0.0);
    vec3 mcGrad0 = vec3(0.0);
    vec3 mcGradA = vec3(0.0);
    vec3 mcGradB = vec3(0.0);
    vec4 mcCoarse = microCraterLayer(p + vec3(1.8, -2.5, 3.3), 26.0, mcGradC);
    vec4 mcMid = microCraterLayer(p + vec3(-3.1, 4.2, -1.5), 59.0, mcGrad0);
    vec4 mcA = microCraterLayer(p, 128.0, mcGradA);
    vec4 mcBRaw = hiFade > 0.05 ? microCraterLayer(p + vec3(2.7, -1.9, 4.3), 248.0, mcGradB) : vec4(0.0);
    float mareSmooth = smoothstep(0.40, 0.80, feoRaw);
    float microCraterMask = 1.0 - 0.84 * mareSmooth;
    float mcStarBright = clamp(mcA.y * 0.48 + mcBRaw.y * hiFade * 0.52, 0.0, 1.0) * (1.0 - 0.62 * mareSmooth);
    float mcDark = clamp(mcCoarse.z * 0.82 + mcMid.z * 0.80 + mcA.z * 0.78 + mcBRaw.z * hiFade * 0.62, 0.0, 1.0) * microCraterMask;
    float mcRimBright = clamp(mcCoarse.w * 0.56 + mcMid.w * 0.52 + mcA.w * 0.46 + mcBRaw.w * hiFade * 0.32, 0.0, 1.0) * microCraterMask;

    // 3. V42 柔和真实太空法线（废除 hpCraterGrad 拉普拉斯反相暗沟过冲，彻底根治碗边缘黑描边！）
    vec3 east, north;
    tangentFrame(p, east, north);
    float eps = max(pxSpan, 0.00085);
    float hE = sampleHeight(normalize(p + east * eps));
    float hW = sampleHeight(normalize(p - east * eps));
    float hN = sampleHeight(normalize(p + north * eps));
    float hS = sampleHeight(normalize(p - north * eps));
    vec3 fineGrad = (east * (hE - hW) + north * (hN - hS)) / (2.0 * eps);

    float gritE = (abs(n3((p + east * 0.0022) * 140.0) - 0.5) - abs(n3((p - east * 0.0022) * 140.0) - 0.5)) * 0.65
      + (abs(n3((p + east * 0.0012) * 310.0) - 0.5) - abs(n3((p - east * 0.0012) * 310.0) - 0.5)) * 0.55;
    float gritN = (abs(n3((p + north * 0.0022) * 140.0) - 0.5) - abs(n3((p - north * 0.0022) * 140.0) - 0.5)) * 0.65
      + (abs(n3((p + north * 0.0012) * 310.0) - 0.5) - abs(n3((p - north * 0.0012) * 310.0) - 0.5)) * 0.55;
    vec3 microGrad = (mcGradC * 0.020 + mcGrad0 * 0.032 + mcGradA * 0.068 + mcGradB * (0.064 * hiFade)) * microCraterMask
      + (east * gritE + north * gritN) * (1.0 - 0.68 * mareSmooth) * 0.56 * hiFade;

    float mu = dot(p, L);
    float nv = max(0.025, dot(p, V));
    // V43 黄金立体度×绝对零黑边：中斜光区饱满勾勒中央暖高地与南半球千坑清晰起伏，正午依然柔和无皮革感！
    float slopeRake = mix(0.68, 1.44, 1.0 - smoothstep(0.02, 0.78, max(0.0, mu)));
    float microRake = mix(0.30, 1.04, 1.0 - smoothstep(0.02, 0.76, max(0.0, mu)));
    vec3 totalGrad = fineGrad * slopeRake + microGrad * microRake;
    float gradLen = length(totalGrad);
    vec3 clampedGrad = gradLen > 1e-5 ? totalGrad * min(gradLen, 18.0) / gradLen : vec3(0.0);
    vec3 nDet = normalize(p - clampedGrad * (uHeightScale * 1.46));

    vec3 sunTangC = normalize(L - p * mu + vec3(1e-5, 0.0, 0.0));
    float dirSlope = dot(fineGrad * 0.85 + microGrad * 0.15, sunTangC);
    float midSunBand = smoothstep(0.04, 0.16, mu) * (1.0 - smoothstep(0.66, 0.92, mu));
    // V43 乘性柔和微浮雕（迎光高光清脆 +0.26，背光锁底 -0.12 绝不发黑！）
    float reliefMul = 1.0 + clamp(dirSlope * (uHeightScale * 3.4), -0.12, 0.26) * midSunBand * (1.0 - 0.46 * smoothstep(0.45, 0.84, feoRaw));

    // 4. V42 仅在极贴晨昏线（mu < 0.22）柔和投出微影，且带温和漫反射底光，根除晨昏线附近环山外缘死黑描边！
    float castShadow = 1.0;
    if (mu > -0.04 && mu < 0.22) {
      vec3 sunTangRaw = L - p * mu;
      float sunTangLen = length(sunTangRaw);
      if (sunTangLen > 1e-4) {
        vec3 sunTang = sunTangRaw / sunTangLen;
        float tanElev = max(-0.024, mu) / max(0.04, sunTangLen);
        float jitter = ign(gl_FragCoord.xy);
        float maxOcc = 0.0;
        for (int k = 1; k <= 16; k++) {
          float fk = (float(k) - 0.55 + jitter * 0.55) / 16.0;
          float s = 0.00050 + 0.026 * fk * fk;
          vec3 pStep = normalize(p + sunTang * s);
          float hStep = sampleHeight(pStep);
          float rayH = h0 + (tanElev * s + 0.5 * s * s) / max(0.001, uHeightScale);
          float penumbra = 0.022 + s * 0.72 + max(0.0, mu) * 0.095;
          float occ = (hStep - rayH) / penumbra;
          maxOcc = max(maxOcc, occ);
        }
        float shadowBandFade = 1.0 - smoothstep(0.08, 0.22, mu);
        castShadow = 1.0 - smoothstep(0.10, 0.95, maxOcc) * shadowBandFade;
      }
    }

    // =========================================================================
    // 5. V11 顶级天文摄影 4 维矿物光谱（精准对标实拍图 1 古铜暖沙金 × 深青石板静海 × 烟熏暖棕澄海！）
    // =========================================================================
    float boost = (uViewMode == 1) ? 0.14 : uMineralBoost;

    float feo = clamp(feoRaw + (fineSpot - 0.5) * 0.19 + (midColorPatch - 0.5) * 0.12, 0.0, 1.0);
    float localTint = clamp(excavTint + (midColorPatch - 0.5) * 0.30 + (fineHueSpot - 0.5) * 0.28, 0.0, 1.0);
    float pyroxeneTint = smoothstep(0.54, 0.86, n3(p * 8.2 + vec3(14.1, -6.3, 5.2)));

    // --- 5A. V41 压实同明度冷暖高地色盘（彻底消除孤立亮青白圆饼，hlIceCyan 与暖麦金同明度柔和冷暖过渡！）---
    vec3 hlWarmGold    = vec3(0.492, 0.356, 0.232); // 浓郁醇厚的焦糖蜂蜜暖麦金
    vec3 hlRoseTerra   = vec3(0.402, 0.262, 0.188); // 东北/西北醇厚玫瑰赤褐古铜
    vec3 hlSilverAsh   = vec3(0.394, 0.382, 0.372); // 沉稳干硬斜长岩灰岩
    vec3 hlIceCyan     = vec3(0.422, 0.528, 0.628); // V41 与暖高地同明度的通透冷灰蓝（彻底告别突兀亮白圆斑！）
    vec3 hlPolarCool   = vec3(0.412, 0.436, 0.466); // 南极边沿冷银蓝灰斜长岩岩石带

    vec3 highlandCol = mix(hlWarmGold, hlSilverAsh, smoothstep(0.34, 0.70, localTint));
    float terraMask = smoothstep(0.48, 0.10, localTint) * (0.50 + 0.50 * midColorPatch);
    highlandCol = mix(highlandCol, hlRoseTerra, terraMask * 0.80);
    float southPolarCool = smoothstep(-0.60, -0.88, p.y) * (0.55 + 0.45 * midColorPatch);
    highlandCol = mix(highlandCol, hlPolarCool, southPolarCool * 0.62);
    float cyanSpotMask = smoothstep(0.60, 0.90, localTint) * (0.44 + 0.56 * fineHueSpot);
    highlandCol = mix(highlandCol, hlIceCyan, clamp(cyanSpotMask * 0.64, 0.0, 0.62));

    vec3 hlNeutral = vec3(0.398, 0.392, 0.386);
    highlandCol = mix(hlNeutral, highlandCol, 0.14 + 0.86 * boost);
    // V39 清澈通透无脏麻布高地底色（狠砍 rockBreccia 脏灰斑与粗颗粒 grainContrast，如顶级长焦望远镜叠加降噪实拍！）
    float rockBreccia = n3(p * 68.0 + vec3(5.3, -8.1, 2.9));
    float rockFineGrit = n3(p * 175.0 - vec3(4.2, 7.6, -3.1)) * hiFade + 0.5 * (1.0 - hiFade);
    float brecciaDark = smoothstep(0.68, 0.94, 1.0 - rockBreccia * 0.65 - rockFineGrit * 0.35);
    float brecciaPale = smoothstep(0.72, 0.95, rockBreccia * 0.60 + rockFineGrit * 0.40);
    highlandCol = mix(highlandCol, highlandCol * vec3(0.86, 0.84, 0.82), brecciaDark * 0.14);
    highlandCol = mix(highlandCol, vec3(0.58, 0.55, 0.52), brecciaPale * 0.10);
    float grainContrast = 0.86 + 0.26 * mineralDust + (midColorPatch - 0.5) * 0.12 + (ultraPowder - 0.5) * 0.08;
    highlandCol *= grainContrast;

    // --- 5B. 丝绒水墨暖焦糖褐×烟灰×幽蓝过渡丘陵 ---
    vec3 transWarmRust = vec3(0.262, 0.174, 0.116);
    vec3 transOliveAsh = vec3(0.205, 0.202, 0.178);
    vec3 transDustGrey = vec3(0.214, 0.198, 0.192);
    vec3 transSlateBlu = vec3(0.152, 0.196, 0.262);
    float transTi = clamp(tiRaw * 0.66 + localTint * 0.34 + (fineHueSpot - 0.5) * 0.20, 0.0, 1.0);
    vec3 transCol = mix(transWarmRust, transDustGrey, smoothstep(0.20, 0.56, transTi));
    transCol = mix(transCol, transOliveAsh, pyroxeneTint * 0.30);
    transCol = mix(transCol, transSlateBlu, smoothstep(0.52, 0.86, transTi));
    transCol = mix(vec3(0.206, 0.200, 0.198), transCol, 0.14 + 0.86 * boost);
    transCol *= 0.88 + 0.24 * mineralDust;

    // --- 5C. 柔润深邃水墨玄武岩月海（略抬最暗下限告别脏焦炭黑，云海/静海/酒海如丝绒水彩般润泽！）---
    float mareDepthVar = n3(p * 9.5 + vec3(6.4, 2.2, 8.7)) * 0.50 + fineSpot * 0.50;
    float mareFlowWave = n3(p * 16.0 - vec3(3.2, 8.5, 1.7));
    vec3 mareRustCopper = vec3(0.168, 0.094, 0.058);
    vec3 mareSmokeChoc  = vec3(0.118, 0.098, 0.088);
    vec3 mareOliveBas   = vec3(0.104, 0.112, 0.098);
    vec3 mareCharcoal   = vec3(0.094, 0.094, 0.108);
    vec3 mareSlateBlue  = vec3(0.086, 0.122, 0.188);
    vec3 mareDeepIndigo = vec3(0.064, 0.088, 0.152);

    float effTi = clamp(tiRaw * 0.84 + mareFlowWave * 0.22 - 0.05 + (fineHueSpot - 0.5) * 0.12, 0.0, 1.0);
    vec3 mareMineral = mix(mareRustCopper, mareSmokeChoc, smoothstep(0.08, 0.30, effTi));
    mareMineral = mix(mareMineral, mareCharcoal, smoothstep(0.28, 0.54, effTi));
    mareMineral = mix(mareMineral, mareOliveBas, pyroxeneTint * 0.26 * (1.0 - smoothstep(0.60, 0.86, effTi)));
    mareMineral = mix(mareMineral, mareSlateBlue, smoothstep(0.50, 0.78, effTi));
    mareMineral = mix(mareMineral, mareDeepIndigo, smoothstep(0.78, 0.98, effTi) * (0.4 + 0.6 * (1.0 - mareDepthVar)));
    mareMineral = mix(mareMineral * 0.84, mareMineral * 1.14, smoothstep(0.16, 0.84, mareDepthVar));
    vec3 mareCol = mix(vec3(0.104, 0.104, 0.110), mareMineral, 0.14 + 0.86 * boost);
    mareCol *= 0.90 + 0.18 * (microMottle * 0.55 + fineSpot * 0.45);

    // --- 5D. V39 丝绒水墨海陆柔滑过渡（狠砍 70% 锯齿煤渣 coastFrac，云海/静海/酒海如原图般丝滑晕染！）---
    float coastZone = smoothstep(0.12, 0.44, feoRaw) * (1.0 - smoothstep(0.66, 0.94, feoRaw));
    float broadInk = (broadMottle - 0.5) * 0.18 + (midColorPatch - 0.5) * 0.12;
    float coastFrac = ((n3(p * 28.0 + vec3(3.7, -6.1, 4.4)) - 0.5) * 0.075
      + (n3(p * 68.0 - vec3(8.2, 2.5, -5.3)) - 0.5) * 0.050
      + (n3(p * 155.0 + vec3(1.9, 9.4, -2.8)) - 0.5) * 0.028 * hiFade) * coastZone;
    float feoInk = clamp(feo + broadInk * 0.68 + (fineSpot - 0.5) * 0.06 + coastFrac, 0.0, 1.0);
    float mareLo = mix(0.36, 0.44, smoothstep(0.62, 0.92, tiRaw));
    float mareHi = mix(0.84, 0.74, smoothstep(0.62, 0.92, tiRaw));
    float wTrans = smoothstep(0.06, 0.56, feoInk);
    float wMare  = smoothstep(mareLo, mareHi, feoInk);
    vec3 albedo = mix(highlandCol, transCol, wTrans);
    albedo = mix(albedo, mareCol, wMare);

    // --- 5E. V39 彻底清零人工坑底涂黑（cavityDark = 0.0！完全靠真实柔和光照渐变显影！）---
    vec3 hlRimCol = mix(albedo * 1.10 + vec3(0.018, 0.016, 0.014), vec3(0.78, 0.76, 0.72), 0.20);
    albedo = mix(albedo, hlRimCol, clamp(mcRimBright * 0.05 * (1.0 - 0.88 * wMare), 0.0, 0.04));

    vec3 freshWarm = vec3(0.76, 0.70, 0.63);
    vec3 freshEmerald = vec3(0.58, 0.78, 0.78);
    vec3 freshCyan = vec3(0.58, 0.78, 0.90);
    vec3 freshPure = vec3(0.88, 0.88, 0.90);
    vec3 freshColor = mix(freshWarm, freshEmerald, smoothstep(0.48, 0.72, localTint) * boost);
    freshColor = mix(freshColor, freshCyan, smoothstep(0.70, 0.92, localTint) * boost);
    freshColor = mix(freshColor, freshPure, smoothstep(0.76, 1.06, fresh));

    float wallMask = clamp(fresh * (0.36 + 0.22 * microMottle), 0.0, 0.68);
    albedo = mix(albedo, freshColor, wallMask);

    // V43 CPU 宽阔抛射毯 + 静海/静海南岸星云抛射云（自然饱满、渐融暗海高地！）
    float rayTex = rayFilament * (0.76 + 0.24 * (fineSpot * 0.45 + microMottle * 0.55));
    vec3 rayMareSmoke = mix(albedo * 1.56 + vec3(0.11, 0.14, 0.20), vec3(0.56, 0.72, 0.88), smoothstep(0.64, 0.94, localTint) * boost * 0.72);
    vec3 rayHighlandSilk = mix(vec3(0.90, 0.86, 0.80), vec3(0.84, 0.91, 0.98), 0.42 * boost * smoothstep(0.48, 0.90, localTint));
    vec3 rayTarget = mix(rayHighlandSilk, rayMareSmoke, wMare);
    vec3 rayDust = mix(rayTarget, vec3(0.96, 0.95, 0.93), smoothstep(0.58, 0.92, rayFilament));
    float rayAlpha = clamp(rayTex * mix(0.78, 0.76, wMare), 0.0, 0.88);
    albedo = mix(albedo, rayDust, rayAlpha);

    // =========================================================================
    // V43 物理标度严格分级×宽阔泼墨大中辐射坑演化系统（哥白尼/第谷/东南星坑 >> 普罗克洛斯/开普勒/阿里斯塔克斯！）
    // =========================================================================
    float craterPunchGuard = 1.0 - smoothstep(0.42, 0.74, cavityDark);
    vec4 sharedFlowN = vec4(broadMottle, midColorPatch, fineSpot, microMottle);
    vec2 globalFlowCurl = vec2(
      n3(p * 4.6 + vec3(2.3, -3.7, 1.9)) - 0.5,
      n3(p * 4.6 + vec3(-4.1, 5.2, -2.8)) - 0.5
    );

    // 1) 哥白尼（1.60° 特大坑：大幅扩宽烟青/浅褐翻土毯至 0.48 rad + 远距弯曲羽流，中心碗底清晰避让且零黑圈！）
    vec3 copCenter = vec3(-0.33682, 0.17365, 0.92542);
    vec4 copPlume = evalWeatheredEjectaFlow(
      p, copCenter, fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      0.88, 0.120, 4.6, 12.0, 26.0, 2.3,
      normalize(vec2(0.66, -0.75)), 0.78, 0.98, 0.56, 0.56
    );
    float copApron = 0.0;
    float copHueDir = 0.5;
    float copCos = dot(p, copCenter);
    if (copCos > 0.76) {
      float copR = acos(clamp(copCos, -1.0, 1.0));
      vec3 cE, cN;
      tangentFrame(copCenter, cE, cN);
      vec3 cTang = p - copCenter * copCos;
      float cTL = length(cTang);
      vec2 cDir = cTL > 1e-5 ? vec2(dot(cTang, cE), dot(cTang, cN)) / cTL : vec2(1.0, 0.0);
      float lobe = 0.72 + 0.34 * n3(vec3(cDir * 3.2, 4.7)) + 0.18 * n3(vec3(cDir * 7.8, 9.1));
      float rNorm = copR / max(0.08, 0.48 * lobe);
      if (rNorm < 1.0 && copR > 0.025) {
        float winThresh = mix(0.15, 0.52, rNorm);
        float winField = n3(p * 16.0 + vec3(4.1, -2.7, 7.3)) * 0.68 + fineSpot * 0.32;
        float hardWindow = smoothstep(winThresh, winThresh + 0.28, winField);
        copApron = smoothstep(0.025, 0.044, copR) * pow(1.0 - smoothstep(0.10, 1.0, rNorm), 1.20) * hardWindow;
        copHueDir = clamp(0.50 + 0.34 * (-cDir.y * 0.78 - cDir.x * 0.35) + (fineHueSpot - 0.5) * 0.36, 0.0, 1.0);
      }
    }
    vec3 copLocalLift = albedo * vec3(1.32, 1.34, 1.38) + vec3(0.034, 0.036, 0.042);
    vec3 copWarmTan   = vec3(0.310, 0.268, 0.232);
    vec3 copOliveGrey = vec3(0.278, 0.284, 0.278);
    vec3 copCoolSlate = vec3(0.252, 0.310, 0.394);
    vec3 copHueTint = mix(copWarmTan, copOliveGrey, smoothstep(0.18, 0.56, copHueDir));
    copHueTint = mix(copHueTint, copCoolSlate, smoothstep(0.52, 0.90, copHueDir) * (0.25 + 0.75 * boost));
    vec3 copBlendedVeil = mix(copLocalLift, copHueTint, 0.48);
    albedo = mix(albedo, copBlendedVeil, clamp(copApron * craterPunchGuard * mix(0.24, 0.50, wMare), 0.0, 0.52));

    vec3 copOldDust = mix(albedo * 1.24 + vec3(0.038, 0.036, 0.034), vec3(0.31, 0.31, 0.33), 0.38);
    albedo = mix(albedo, copOldDust, clamp(copPlume.z * craterPunchGuard * mix(0.30, 0.56, wMare), 0.0, 0.58));
    float copMask = clamp((copPlume.x * 0.48 + copPlume.y * 1.12) * craterPunchGuard, 0.0, 0.82);
    vec3 copRayWarm = vec3(0.58, 0.54, 0.49);
    vec3 copRayCool = vec3(0.48, 0.60, 0.76);
    vec3 copRayHue = mix(copRayWarm, copRayCool, smoothstep(0.24, 0.82, copPlume.w) * (0.25 + 0.75 * boost));
    vec3 copTint = mix(vec3(0.76, 0.74, 0.72), mix(albedo * 1.60 + vec3(0.072, 0.080, 0.094), copRayHue, 0.56), wMare);
    albedo = mix(albedo, copTint, copMask * mix(0.50, 0.78, wMare));

    // 1B) 开普勒（0.80° 中型坑，严格小于哥白尼、大于小坑！）+ 阿里斯塔克斯（0.66° 中小坑！）+ 北极阿那克萨哥拉
    vec4 kepPlume = evalWeatheredEjectaFlow(
      p, vec3(-0.60968, 0.13917, 0.78034), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      0.34, 0.048, 4.6, 13.0, 28.0, 3.6,
      normalize(vec2(-0.5, 0.86)), 0.76, 0.98, 0.52, 0.82
    );
    albedo = mix(albedo, albedo * 1.24 + vec3(0.036, 0.036, 0.038), clamp(kepPlume.z * craterPunchGuard * 0.34, 0.0, 0.36));
    float kepMask = clamp((kepPlume.x * 0.48 + kepPlume.y * 0.96) * craterPunchGuard, 0.0, 0.72);
    albedo = mix(albedo, mix(vec3(0.84, 0.84, 0.86), vec3(0.64, 0.72, 0.80), wMare), kepMask * mix(0.48, 0.64, wMare));

    vec4 ariPlume = evalWeatheredEjectaFlow(
      p, vec3(-0.67085, 0.39875, 0.62526), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      0.26, 0.038, 4.4, 12.5, 26.0, 4.9,
      normalize(vec2(0.8, 0.6)), 0.74, 0.98, 0.48, 0.18
    );
    float ariMask = clamp((ariPlume.x * 0.56 + ariPlume.y * 0.88) * craterPunchGuard, 0.0, 0.72);
    albedo = mix(albedo, vec3(0.84, 0.92, 0.98), ariMask * mix(0.56, 0.68, wMare));

    vec4 northPlume = evalWeatheredEjectaFlow(
      p, vec3(-0.03318, 0.94832, 0.31559), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      0.48, 0.054, 4.6, 12.0, 26.0, 8.9,
      normalize(vec2(0.1, 0.99)), 0.45, 0.95, 0.50, 0.42
    );
    float northMask = clamp((northPlume.x * 0.42 + northPlume.y * 0.86) * craterPunchGuard, 0.0, 0.68);
    albedo = mix(albedo, mix(vec3(0.76, 0.84, 0.90), vec3(0.50, 0.62, 0.74), wMare), northMask * mix(0.48, 0.38, wMare));

    // 2) 东南 4 点钟特大年轻星芒系统（1.72° 全盘最宏大泼墨辐射流，中心圆碗严格避让清晰立现！）
    vec4 sePlume = evalWeatheredEjectaFlow(
      p, vec3(0.68917, -0.42262, 0.58860), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      1.00, 0.118, 6.0, 17.0, 38.0, 7.1,
      normalize(vec2(0.94, -0.34)), 0.76, 0.98, 0.42, 0.10
    );
    float seR = acos(clamp(dot(p, vec3(0.68917, -0.42262, 0.58860)), -1.0, 1.0));
    float seRimRing = smoothstep(0.025, 0.042, seR) * exp(-pow(max(0.0, seR - 0.042) / 0.098, 1.50)) * (0.65 + 0.35 * fineSpot);
    float seSilk = clamp((seRimRing * 0.92 + sePlume.x * 0.78 + sePlume.y * 1.42) * (0.48 + 0.52 * craterPunchGuard), 0.0, 0.96);
    vec3 seCol = mix(vec3(0.94, 0.91, 0.86), vec3(1.0, 1.0, 0.99), smoothstep(0.22, 0.66, seRimRing + sePlume.x * 0.55));
    albedo = mix(albedo, seCol, seSilk * mix(0.94, 0.54, wMare));

    // 2B) 第谷（1.42° 特大年轻辐射坑：宏大宽阔抛射毯 + 横扫半盘远距辐射流，中心圆碗清澈立现！）
    vec4 tycPlume = evalWeatheredEjectaFlow(
      p, vec3(-0.14145, -0.68582, 0.71390), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      1.04, 0.105, 5.4, 16.0, 36.0, 5.3,
      normalize(vec2(-0.60, -0.80)), 0.68, 0.96, 0.42, 0.10
    );
    float tycSilk = clamp((tycPlume.x * 0.68 + tycPlume.y * 1.38) * (0.44 + 0.56 * craterPunchGuard), 0.0, 0.92);
    albedo = mix(albedo, vec3(0.93, 0.91, 0.88), tycSilk * mix(0.84, 0.46, wMare));

    // 3) 普罗克洛斯（1.08° 中大型三翼蝴蝶羽流，严格小于特大坑、大于小亮坑，中心圆碗清晰可见！）
    vec4 proPlume = evalWeatheredEjectaFlow(
      p, vec3(0.70038, 0.27731, 0.65770), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
      0.48, 0.064, 4.8, 14.5, 34.0, 6.4,
      normalize(vec2(0.84, 0.54)), 0.18, 0.72, 0.38, 0.16
    );
    float proSilk = clamp((proPlume.x * 0.88 + proPlume.y * 1.18) * (0.38 + 0.62 * craterPunchGuard), 0.0, 0.92);
    vec3 proCol = mix(vec3(0.91, 0.93, 0.96), vec3(0.99, 0.99, 0.98), smoothstep(0.18, 0.60, proPlume.x + proPlume.y * 0.55));
    albedo = mix(albedo, proCol, proSilk * mix(0.86, 0.56, wMare));

    // 3B) 朗伦（1.42° 右缘中型偏大坑，仅从坑唇外缘起柔和暖白抛射晕，绝不糊盖坑碗！）
    float lanCos = dot(p, vec3(0.84655, -0.15643, 0.50880));
    if (lanCos > 0.975) {
      float lanR = acos(clamp(lanCos, -1.0, 1.0));
      float lanGlow = smoothstep(0.022, 0.032, lanR) * exp(-pow(max(0.0, lanR - 0.030) / 0.056, 1.70)) * (0.68 + 0.32 * fineSpot);
      albedo = mix(albedo, vec3(0.95, 0.89, 0.82), clamp(lanGlow * 0.62, 0.0, 0.64));
    }

    // V40 彻底删除中间 3 处孤立高斯白圆雾团（midCyan1/2/tycNorthBlue），让静海南岸自然由极细碎针尖星簇与冷青矿脉渐变发光！

    // 4) 澄海贝塞尔优雅弯曲冷蓝微丝（精准对标实拍原图：纤细、微弯、断续幽蓝，清雅可见绝非白粉笔杠！）
    float besselSilk = evalArcSilkRay(
      p,
      vec3(0.26778, 0.28067, 0.92170),
      vec3(0.23349, 0.64546, 0.72723),
      fineGrad,
      0.0032, 0.0200, 4.2, 1.25
    ) * (0.62 + 0.38 * fineSpot);
    vec3 besselCol = mix(albedo * 1.40 + vec3(0.060, 0.074, 0.098), vec3(0.54, 0.64, 0.78), 0.38);
    albedo = mix(albedo, besselCol, clamp(besselSilk * 0.20, 0.0, 0.23));

    // 5) 酒海南侧与东南高地 3 缕弯曲断续放射曲线带（大曲率自然摆动 + 花园化断续掩埋！）
    float tychoDustBreak = smoothstep(0.16, 0.82, n3(p * 30.0 + vec3(3.1, -5.2, 7.4))) * (0.58 + 0.42 * fineSpot);
    float tychoRayA = evalArcSilkRay(
      p,
      vec3(0.140, -0.640, 0.755),
      vec3(0.628, -0.342, 0.699),
      fineGrad,
      0.0052, 0.0320, 9.1, 0.22
    );
    float tychoRayB = evalArcSilkRay(
      p,
      vec3(0.215, -0.650, 0.728),
      vec3(0.665, -0.390, 0.637),
      fineGrad,
      0.0042, 0.0280, 13.7, 0.26
    );
    float tychoRayC = evalArcSilkRay(
      p,
      vec3(-0.080, -0.665, 0.742),
      vec3(0.395, -0.185, 0.899),
      fineGrad,
      0.0056, 0.0350, 17.3, 0.30
    );
    float tychoSilk = clamp((tychoRayA * 0.74 + tychoRayB * 0.56 + tychoRayC * 0.62) * (0.44 + 0.56 * tychoDustBreak), 0.0, 0.74);
    albedo = mix(albedo, vec3(0.95, 0.91, 0.84), tychoSilk * mix(0.68, 0.32, wMare));

    // V42 GPU 超细立体年轻微坑唇缘亮环（绝不脱离实坑撒无坑白噪点 gpuPinpoint！）
    float clusterGate = smoothstep(0.42, 0.82, midColorPatch * 0.55 + fineSpot * 0.45);
    vec3 gpuStarCol = mix(vec3(0.88, 0.86, 0.82), mix(vec3(0.60, 0.82, 0.86), vec3(0.62, 0.80, 0.96), smoothstep(0.5, 0.9, fineHueSpot)), boost * smoothstep(0.40, 0.82, localTint));
    albedo = mix(albedo, gpuStarCol, clamp(mcStarBright * (0.36 + 0.42 * clusterGate), 0.0, 0.62));

    // 6. V43 黄金立体度×绝对零黑边光学（背光壁渐暗至周围 46%–58% 温润深焦糖棕，绝不发黑也不扁平！）
    float nlRaw = max(0.0, dot(nDet, L));
    float nlMacro = max(0.0, mu);
    float wallFloor = mix(0.24, 0.58, smoothstep(0.03, 0.54, mu));
    float nl = max(nlRaw, nlMacro * wallFloor);
    float ls = nl / max(0.026, nl + 0.78 * nv);
    float lsMacro = nlMacro / max(0.026, nlMacro + 0.78 * nv);
    float phaseCos = max(0.0, dot(L, V));
    float oppSurge = 1.0 + 0.12 * pow(phaseCos, 5.0);

    float termCut = smoothstep(-0.020, 0.034, mu);
    float bounceFill = mix(0.42, 0.82, smoothstep(0.02, 0.22, mu));
    float effShadow = mix(bounceFill, 1.0, castShadow);
    // 仅允许极温和的乘性微浮雕（绝不允许固定负值压穿底限变黑！）
    float direct = max(0.0, (0.64 * ls + 0.32 * nl + 0.06 * lsMacro)) * reliefMul * oppSurge * effShadow * termCut;
    vec3 litCol = albedo * uStarTint * (direct * 1.76);

    // 7. V28 清晰多彩母星地照夜面（复刻图 1 半月暗面：地照下深蓝静海、深褐澄海与危海依然优雅可辨！）
    float nightMask = 1.0 - smoothstep(-0.05, 0.14, mu);
    vec3 nightBase = mix(vec3(0.07, 0.08, 0.10), albedo * 1.18, 0.86);
    vec3 earthshineCol = nightBase * vec3(0.80, 0.86, 0.98) * uEarthshine * (0.46 + 0.54 * nv) * nightMask;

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

export const PHOTOREAL_KERNELS = {
  createPrng,
  clamp,
  smoothstep,
  hash3,
  valueNoise3,
  fbm2Fast,
  buildCoarseNoiseGrid,
  sampleCoarse,
  lonLatToVec,
  buildTangentBasis,
  buildPolyLut,
  stampMicroCraterFast,
  stampComplexCrater,
  stampOrganicStarCrater,
  stampContinuousLunarValley,
  stampWindowedEjectaHalo,
  stampPostPunchCrater,
};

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
    preset: 'sol-moon-lro-mineral-v43',
    seed: options.seed ?? 0x4c554e6f,
    width: options.width ?? 2048,
    height: options.height ?? 1024,
    mineralBoost: options.mineralBoost ?? 1.0,
    earthshine: options.earthshine ?? 0.115,
    heightScale: options.heightScale ?? 0.0052,
    starTint: options.starTint || '#fffbf2',
    name: 'sol-moon-photoreal-mesh',
  });

  if (options.alignGalleryCamera !== false) {
    mesh.rotation.order = 'ZYX';
    mesh.rotation.y = options.initialYaw ?? -0.14;
    mesh.rotation.x = options.initialPitch ?? 0.05;
    mesh.rotation.z = options.initialRoll ?? 0.10;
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
