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
  // 1. 风暴洋（左半弧连绵深沉的铁锈焦糖古铜棕 × 暗炭褐大海）
  { lon: -50, lat: 14, rad: 31.0, sx: 0.96, sy: 1.38, rot: -0.14, ti: 0.12, tiVar: 0.30, feoDepth: 0.92, lava: -0.16, rim: 0.08, rimArc: 0.22, lobes: 5, coastJagged: 0.58 },
  { lon: -36, lat: 22, rad: 19.0, sx: 1.12, sy: 1.14, rot: 0.20, ti: 0.32, tiVar: 0.32, feoDepth: 0.88, lava: -0.16, rim: 0.04, rimArc: 0.12, lobes: 4, coastJagged: 0.58 },
  { lon: -46, lat: -11, rad: 21.5, sx: 1.14, sy: 1.12, rot: 0.28, ti: 0.24, tiVar: 0.34, feoDepth: 0.88, lava: -0.15, rim: 0.06, rimArc: 0.16, lobes: 4, coastJagged: 0.60 },
  // 2. 雨海（Mare Imbrium：西移精收至 lon:-19.5，与澄海之间自然留出雄伟明亮的亚平宁-高加索古铜山脉弧脊！）
  { lon: -19.5, lat: 33.5, rad: 21.2, sx: 1.04, sy: 0.96, rot: -0.06, ti: 0.14, tiVar: 0.28, feoDepth: 0.90, lava: -0.17, rim: 0.44, rimArc: 0.98, rimBiasLon: 1, rimBiasLat: 20, lobes: 5, coastJagged: 0.34, sculpture: true },
  // 哥白尼四周岛海/风暴洋深暗玄武基底（让哥白尼如原图般孤悬在深棕月海之中，四面衬托冷灰拉丝与 3D 乱石毯！）
  { lon: -20, lat: 10, rad: 15.5, sx: 1.18, sy: 1.02, rot: -0.18, ti: 0.36, tiVar: 0.32, feoDepth: 0.86, lava: -0.16, rim: 0.02, rimArc: 0.08, lobes: 4, coastJagged: 0.56 },
  { lon: -33, lat: 44.5, rad: 7.4, sx: 1.06, sy: 0.94, rot: 0.22, ti: 0.28, tiVar: 0.26, feoDepth: 0.84, lava: -0.16, rim: 0.28, rimArc: 0.88, rimBiasLon: -36, rimBiasLat: 50, lobes: 5, coastJagged: 0.30 },
  // 3. 冷海（Mare Frigoris：紧贴北纬的窄长破碎暖褐暗海带）
  { lon: -19, lat: 57.5, rad: 6.8, sx: 1.36, sy: 0.50, rot: 0.16, ti: 0.22, tiVar: 0.28, feoDepth: 0.72, lava: -0.11, rim: 0.0, rimArc: 0.0, lobes: 4, coastJagged: 0.66 },
  { lon: 2, lat: 56.5, rad: 7.0, sx: 1.30, sy: 0.46, rot: -0.20, ti: 0.26, tiVar: 0.30, feoDepth: 0.68, lava: -0.10, rim: 0.0, rimArc: 0.0, lobes: 5, coastJagged: 0.68 },
  { lon: 22, lat: 53.5, rad: 6.4, sx: 1.30, sy: 0.48, rot: 0.20, ti: 0.24, tiVar: 0.26, feoDepth: 0.64, lava: -0.10, rim: 0.0, rimArc: 0.0, lobes: 4, coastJagged: 0.66 },
  // 4. 云海 + 知海 + 湿海（左下方 7–8 点钟绵延向南深探的深烟熏暗棕/暗钢青海湾！）
  { lon: -17, lat: -21, rad: 18.4, sx: 1.14, sy: 1.06, rot: 0.24, ti: 0.44, tiVar: 0.38, feoDepth: 0.86, lava: -0.15, rim: 0.09, rimArc: 0.30, lobes: 5, coastJagged: 0.66 },
  { lon: -24, lat: -31, rad: 12.6, sx: 1.12, sy: 0.94, rot: -0.18, ti: 0.58, tiVar: 0.34, feoDepth: 0.84, lava: -0.15, rim: 0.07, rimArc: 0.24, lobes: 4, coastJagged: 0.66 },
  { lon: -38, lat: -24, rad: 10.8, sx: 1.04, sy: 0.98, rot: 0.0, ti: 0.58, tiVar: 0.32, feoDepth: 0.86, lava: -0.16, rim: 0.16, rimArc: 0.68, lobes: 5, coastJagged: 0.38 },
  // 汽海 / 中央湾（柔化哥白尼东侧过渡暗褐碎丘，不让生硬亮高地截断哥白尼向右的烟羽延伸！）
  { lon: 2.0, lat: 8.5, rad: 11.4, sx: 1.24, sy: 0.86, rot: 0.08, ti: 0.34, tiVar: 0.36, feoDepth: 0.66, lava: -0.12, rim: 0.03, rimArc: 0.10, lobes: 5, coastJagged: 0.74 },
  // 5. 澄海（Mare Serenitatis：11:45 正中偏上极其独立饱满的深烟熏巧克力灰正圆大盆 + 窄冷青外缘！）
  { lon: 18.8, lat: 26.8, rad: 13.8, sx: 1.03, sy: 0.98, rot: 0.10, ti: 0.34, tiVar: 0.14, feoDepth: 0.97, lava: -0.18, rim: 0.32, rimArc: 0.88, lobes: 5, coastJagged: 0.20, serRimBlue: true },
  // 6. 静海（Mare Tranquillitatis：精准扁长锯齿深邃钴钢蓝黑大海，与危海之间隔开清晰的普罗克洛斯陆桥！）
  { lon: 32.0, lat: 8.5, rad: 13.4, sx: 1.24, sy: 0.78, rot: -0.26, ti: 0.93, tiVar: 0.22, feoDepth: 0.94, lava: -0.17, rim: 0.07, rimArc: 0.18, lobes: 5, coastJagged: 0.76 },
  { lon: 21.8, lat: 9.0, rad: 8.8, sx: 1.12, sy: 0.76, rot: 0.28, ti: 0.88, tiVar: 0.24, feoDepth: 0.90, lava: -0.16, rim: 0.04, rimArc: 0.12, lobes: 4, coastJagged: 0.76 },
  // 7. 丰富海（南北瘦长深蓝灰海湾）+ 酒海（半蒙溅射薄纱的柔和暗蓝灰圆湾，彻底消除硬黑圆斑！）
  { lon: 51.5, lat: -6.5, rad: 10.6, sx: 0.80, sy: 1.22, rot: -0.14, ti: 0.62, tiVar: 0.28, feoDepth: 0.82, lava: -0.15, rim: 0.09, rimArc: 0.32, lobes: 5, coastJagged: 0.68 },
  { lon: 34.5, lat: -15.5, rad: 7.4, sx: 1.04, sy: 0.98, rot: 0.20, ti: 0.56, tiVar: 0.28, feoDepth: 0.72, lava: -0.14, rim: 0.10, rimArc: 0.46, lobes: 5, coastJagged: 0.58 },
  // 8. 危海（Mare Crisium：稳稳高悬右上 2 点钟的独立深邃蓝黑椭圆海，与静海之间清晰隔出温暖玫瑰高地陆桥！）
  { lon: 59.0, lat: 17.5, rad: 10.2, sx: 1.14, sy: 0.86, rot: 0.08, ti: 0.72, tiVar: 0.16, feoDepth: 0.97, lava: -0.18, rim: 0.28, rimArc: 0.94, lobes: 6, coastJagged: 0.22 },
  { lon: -94, lat: -19, rad: 11.2, sx: 1.00, sy: 1.00, rot: 0.0, ti: 0.54, tiVar: 0.28, feoDepth: 0.80, lava: -0.17, rim: 0.30, rimArc: 0.94, lobes: 6, multiRing: true, coastJagged: 0.30, sculpture: true },
  { lon: 148, lat: 27, rad: 8.6, sx: 1.04, sy: 0.96, rot: 0.3, ti: 0.46, tiVar: 0.28, feoDepth: 0.76, lava: -0.16, rim: 0.20, rimArc: 0.78, lobes: 5, coastJagged: 0.34 },
  { lon: -172, lat: -52, rad: 34.0, sx: 1.08, sy: 0.92, rot: -0.2, ti: 0.36, tiVar: 0.34, feoDepth: 0.28, lava: -0.05, rim: 0.10, rimArc: 0.30, lobes: 5, subtleBasin: true, coastJagged: 0.42 },
];

const LUNAR_MINERAL_PROVINCES = [
  // 中下（静海紧下方笛卡尔高地）：3x 特写原图右下最梦幻的晶莹冷冰青白高地星群！
  { lon: 16, lat: -11, rad: 14.0, tintShift: +0.76, matBoost: 0.62, feoShift: -0.24 },
  { lon: 8, lat: -20, rad: 10.5, tintShift: +0.66, matBoost: 0.48, feoShift: -0.18 },
  // 3x 特写原图中下方偏左（哥白尼东南、云海东侧）：极其迷人的淡冷冰青发光斑块！
  { lon: -3, lat: -14, rad: 9.5, tintShift: +0.72, matBoost: 0.52, feoShift: -0.14 },
  // 南部偏西亮冰青小斑
  { lon: -4, lat: -48, rad: 10.5, tintShift: +0.60, matBoost: 0.42, feoShift: -0.14 },
  // 正北 12 点钟淡青冰蓝流脉（流入澄海北侧）
  { lon: 6, lat: 64, rad: 14.0, tintShift: +0.64, matBoost: 0.40, feoShift: -0.14 },
  // 哥白尼东侧柔和过渡暗褐碎丘（消除生硬亮高地切边！）
  { lon: -8, lat: 8, rad: 11.5, tintShift: -0.34, matBoost: -0.14, feoShift: +0.26 },
  // 东北高地（1 点钟危海周边与澄海北东）：原图浓郁温润的赤褐玫瑰暖棕高地！
  { lon: 42, lat: 36, rad: 22.0, tintShift: -0.52, matBoost: -0.16, feoShift: +0.18 },
  // 西北高地（11 点钟冷海北西）：温润赤褐暖棕
  { lon: -24, lat: 58, rad: 19.0, tintShift: -0.50, matBoost: -0.16, feoShift: +0.16 },
  // 亚平宁-高加索明亮暖古铜山脉分水岭（清晰切开雨海与澄海！）
  { lon: 2.5, lat: 25, rad: 11.0, tintShift: -0.46, matBoost: -0.06, feoShift: -0.18 },
  // 东南宽阔温润焦糖蜂蜜暖麦金高地（4–6 点钟主舞台！）
  { lon: 34, lat: -36, rad: 38.0, tintShift: -0.48, matBoost: -0.14, feoShift: -0.24 },
];

// V14 标志性复杂大坑 + 精准可见的物理「弹道喷射物流系统」（Oblique Impact + Bundled Discontinuous Plumes + Secondary Clusters！）
const LUNAR_HERO_CRATERS = [
  // 第谷（南部大坑，向北东/北西斜掠出多股断续纤细喷射物流）
  {
    lon: -11, lat: -43, rad: 2.05, depth: 0.148, rim: 0.132, peak: 0.082, fresh: 0.98, excavTint: 0.86,
    raySeed: 101, rayStrength: 0.68, rayReach: 54, streamCount: 11, avoidAz: -2.2, avoidHalf: 0.55,
    majorAngles: [0.35, 0.82, 1.24, 1.62, 2.08, 2.52, -0.42, -1.10],
  },
  // 哥白尼（9 点钟偏内灵魂！微浅坑碗柔化硬黑圈影，中央峰清晰，外围浅浅一层多色薄纱与长短深浅多态拉丝！）
  {
    lon: -20, lat: 10, rad: 1.98, depth: 0.112, rim: 0.106, peak: 0.082, fresh: 0.94, excavTint: 0.84,
    sculptedEjecta: true, raySeed: 202, rayStrength: 0.86, rayReach: 38, streamCount: 15, avoidAz: -0.85, avoidHalf: 0.45,
    plumeStyle: 'copernicus',
  },
  // 开普勒（哥白尼西侧蓬松冷银羽流坑）
  {
    lon: -38, lat: 8, rad: 1.16, depth: 0.110, rim: 0.095, peak: 0.040, fresh: 0.94, excavTint: 0.88,
    raySeed: 303, rayStrength: 0.58, rayReach: 18, streamCount: 8, avoidAz: 2.1, avoidHalf: 0.50,
  },
  // 阿里斯塔克斯（西北极亮冰青小核）
  {
    lon: -47, lat: 23.5, rad: 1.12, depth: 0.115, rim: 0.098, peak: 0.045, fresh: 1.0, excavTint: 0.98,
    raySeed: 404, rayStrength: 0.68, rayReach: 16, streamCount: 7, avoidAz: 0.6, avoidHalf: 0.60, brightCoreHalo: true,
  },
  // 4 座标志性暗熔岩平底圆镜大坑（柏拉图、阿基米德、恩底弥翁、格里马尔迪）
  { lon: -9.3, lat: 51.4, rad: 2.45, depth: 0.100, rim: 0.125, peak: 0.0, fresh: 0.16, excavTint: 0.40, darkFloor: true, raySeed: 505 },
  { lon: -4.0, lat: 29.7, rad: 2.15, depth: 0.096, rim: 0.118, peak: 0.0, fresh: 0.14, excavTint: 0.34, darkFloor: true, raySeed: 535 },
  { lon: 57.0, lat: 53.9, rad: 2.65, depth: 0.106, rim: 0.132, peak: 0.0, fresh: 0.14, excavTint: 0.42, darkFloor: true, raySeed: 555 },
  { lon: -68.0, lat: -5.2, rad: 3.10, depth: 0.114, rim: 0.128, peak: 0.0, fresh: 0.14, excavTint: 0.36, darkFloor: true, raySeed: 575 },
  // 中左上红箭头：雨海内 4 座标志性清晰独立亮环月海小坑（阿里斯提卢斯、奥托里库斯、蒂莫查里斯、兰伯特，脆刃亮壁 + 淡灰星云微晕！）
  { lon: -1.8, lat: 34.4, rad: 1.48, depth: 0.118, rim: 0.108, peak: 0.048, fresh: 0.88, excavTint: 0.80, mareBrightHalo: true, haloRadMul: 3.4, raySeed: 581 },
  { lon: -1.0, lat: 30.2, rad: 1.05, depth: 0.098, rim: 0.088, peak: 0.026, fresh: 0.84, excavTint: 0.78, mareBrightHalo: true, haloRadMul: 2.8, raySeed: 583 },
  { lon: -13.1, lat: 26.7, rad: 1.12, depth: 0.102, rim: 0.092, peak: 0.032, fresh: 0.86, excavTint: 0.82, mareBrightHalo: true, haloRadMul: 3.0, raySeed: 585 },
  { lon: -21.0, lat: 25.8, rad: 0.96, depth: 0.094, rim: 0.084, peak: 0.024, fresh: 0.82, excavTint: 0.80, mareBrightHalo: true, haloRadMul: 2.6, raySeed: 587 },
  // 静海 3 枚红箭头：深蓝静海 4 座小巧幽邃淡宝蓝/冰青柔雾星云微晕小坑（彻底告别白色大元宵！）
  { lon: 23.6, lat: 15.4, rad: 0.52, depth: 0.068, rim: 0.056, peak: 0.015, fresh: 0.64, excavTint: 0.98, blueNebulaHalo: true, haloRadMul: 5.2, raySeed: 591 },
  { lon: 17.5, lat: 3.2, rad: 0.44, depth: 0.062, rim: 0.052, peak: 0.012, fresh: 0.62, excavTint: 0.98, blueNebulaHalo: true, haloRadMul: 4.8, raySeed: 593 },
  { lon: 28.4, lat: 10.6, rad: 0.42, depth: 0.060, rim: 0.050, peak: 0.010, fresh: 0.60, excavTint: 0.98, blueNebulaHalo: true, haloRadMul: 4.5, raySeed: 595 },
  { lon: 34.4, lat: 5.8, rad: 0.38, depth: 0.056, rim: 0.048, peak: 0.010, fresh: 0.58, excavTint: 0.96, blueNebulaHalo: true, haloRadMul: 4.0, raySeed: 597 },
  // 普罗克洛斯（右上 2 点钟危海左下缘！极经典斜向撞击三翼雪白蝴蝶羽状喷射物流，向东 115° 精准跳过危海！）
  {
    lon: 46.8, lat: 16.1, rad: 1.08, depth: 0.098, rim: 0.088, peak: 0.032, fresh: 1.0, excavTint: 0.92,
    raySeed: 606, rayStrength: 0.96, rayReach: 30, streamCount: 8, avoidAz: 0.06, avoidHalf: 1.15,
    brightCoreHalo: true, plumeStyle: 'proclus', majorAngles: [1.34, 2.32, 2.86, -2.58, -1.92],
  },
  // 东南 4 点钟超级星芒系统（Stevinus / Furnerius！原图右下最璀璨的雪白蓬松星云核 + 6–8 缕优美分叉喷射物流扫过暖金高地！）
  {
    lon: 49.5, lat: -25.0, rad: 1.72, depth: 0.134, rim: 0.118, peak: 0.058, fresh: 1.0, excavTint: 0.88,
    raySeed: 707, rayStrength: 1.08, rayReach: 52, streamCount: 15, avoidAz: -0.35, avoidHalf: 0.40,
    brightCoreHalo: true, plumeStyle: 'se_star',
    majorAngles: [2.15, 2.58, 2.98, -2.72, -2.28, -1.78, 1.68, 1.24],
  },
  // 朗伦东缘亮软晕（3 点半右缘偏亮圆晕）
  {
    lon: 59.0, lat: -9.0, rad: 1.52, depth: 0.120, rim: 0.104, peak: 0.048, fresh: 0.98, excavTint: 0.86,
    raySeed: 718, rayStrength: 0.68, rayReach: 16, streamCount: 6, avoidAz: 1.2, avoidHalf: 0.60, brightCoreHalo: true,
  },
  // 梅内劳斯 / 贝塞尔（穿澄海若隐若现的极淡优雅微纱丝流！）
  {
    lon: 16.2, lat: 16.3, rad: 0.82, depth: 0.090, rim: 0.078, peak: 0.024, fresh: 0.94, excavTint: 0.88,
    raySeed: 722, rayStrength: 0.44, rayReach: 25, streamCount: 4, besselStream: true,
    majorAngles: [1.46, 1.82, -1.95],
  },
  // 西奥菲勒斯（酒海西北缘大复杂坑）
  { lon: 25.8, lat: -11.4, rad: 2.00, depth: 0.132, rim: 0.116, peak: 0.070, fresh: 0.72, excavTint: 0.88, raySeed: 755, rayStrength: 0.34, rayReach: 13, streamCount: 5 },
  { lon: -6.5, lat: -48.5, rad: 1.75, depth: 0.124, rim: 0.106, peak: 0.046, fresh: 0.94, excavTint: 0.94, raySeed: 788, rayStrength: 0.36, rayReach: 12, streamCount: 5 },
  // 北极阿那克萨哥拉（12 点钟顶部向下流入澄海北侧的淡冰青羽状喷射物流！）
  {
    lon: -6.0, lat: 71.5, rad: 1.38, depth: 0.116, rim: 0.100, peak: 0.046, fresh: 0.98, excavTint: 0.94,
    raySeed: 799, rayStrength: 0.72, rayReach: 34, streamCount: 9, avoidAz: 1.55, avoidHalf: 0.65,
    majorAngles: [-1.42, -1.85, -1.08, -2.35, -0.62],
  },
  { lon: 50.3, lat: 61.8, rad: 0.92, depth: 0.094, rim: 0.082, peak: 0.030, fresh: 0.94, excavTint: 0.94, raySeed: 801, rayStrength: 0.44, rayReach: 16, streamCount: 6 },
  { lon: -14.5, lat: -58.4, rad: 5.0, depth: 0.118, rim: 0.098, peak: 0.0, fresh: 0.06, excavTint: 0.44, ancientWall: true, raySeed: 808 },
  { lon: -11.3, lat: 14.5, rad: 1.62, depth: 0.132, rim: 0.116, peak: 0.062, fresh: 0.20, excavTint: 0.56, raySeed: 909 },
  { lon: 103, lat: 36, rad: 1.38, depth: 0.128, rim: 0.108, peak: 0.052, fresh: 0.94, excavTint: 0.90, raySeed: 1010, rayStrength: 0.48, rayReach: 24, streamCount: 8 },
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
  const maxAng = radRad * 4.90;
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);
  const r0 = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
  const r1 = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
  const cosMax = Math.cos(maxAng);
  const { feo, rayBuf } = buf;

  // 1. 不规则 3D 碎岩丘陵（1.05R -> 3.2R）+ 广阔浅冷灰青连续翻土溅射大片区（1.0R -> 4.8R，精准复刻最左长红箭头明显偏浅区域！）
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
      if (x < 0.96 || x > 4.85) continue;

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

      // 不规则宽撕裂爪瓣边界（西北/正北/正南/东南伸展更远，边缘碎裂且夹杂未覆暗斑！）
      const lobeMod = 0.72 + 0.24 * Math.cos(3 * az + 0.85) + 0.16 * Math.sin(5 * az - 1.2) + 0.12 * Math.cos(9 * az + 2.1) + (n1 - 0.5) * 0.44;
      const xApron = x / Math.max(0.45, lobeMod);
      if (xApron < 4.45) {
        // V20 黄金甜蜜点：浅浅一层清晰可辨的穿层多色翻土薄纱（不发白成水泥，又一眼看出比外围深棕月海浅出的丰富多色层次！）
        const apronEnv = smoothstep(4.45, 1.12, xApron);
        const patchy = 0.46 + 0.54 * smoothstep(0.20, 0.86, n1 * 0.56 + n2 * 0.44);
        const apronW = clamp(apronEnv * patchy, 0, 1);
        if (feo[idx] > 0.38) {
          feo[idx] = feo[idx] * (1 - apronW * 0.25) + 0.44 * (apronW * 0.25);
        }
        freshBuf[idx] = Math.min(0.92, freshBuf[idx] + apronW * 0.15);
        rayBuf[idx] = Math.max(rayBuf[idx], apronW * 0.22);
        // 方位与局部微斑混色：西南偏冷青蓝、东北偏暖褐灰、中段偏橄榄烟灰
        const dirTint = 0.52 + 0.28 * Math.sin(az - 0.9) + (n2 - 0.5) * 0.36;
        tintBuf[idx] = tintBuf[idx] * (1 - apronW * 0.62) + clamp(dirTint, 0.18, 0.94) * (apronW * 0.62);
      }

      if (x >= 1.04 && x <= 3.15) {
        const env = smoothstep(1.04, 1.22, x) * Math.pow(1 - smoothstep(1.25, 3.15, x), 1.40);
        // 崎岖碎岩土丘（高频块状突起 + 细碎阴影坑洼）
        const hummock = ((n1 - 0.45) * 0.52 + (n2 - 0.50) * 0.34 + (roughHash - 0.5) * 0.14) * env;
        height[idx] += hummock * 0.110;
        if (hummock > 0.06) {
          freshBuf[idx] = Math.min(1.05, freshBuf[idx] + hummock * 0.46);
        } else {
          cavity[idx] = Math.min(1, cavity[idx] + Math.abs(hummock) * 0.38);
        }
      }
    }
  }

  // 2. 在 1.32R -> 4.3R 环带内按径向成簇砸出 175 座真实微型次级撞击坑（斜光下自带真实麻点乱石阴影！）
  const clusterAngles = [];
  for (let c = 0; c < 26; c++) clusterAngles.push(rng() * Math.PI * 2);
  for (let i = 0; i < 175; i++) {
    const baseAz = clusterAngles[Math.floor(rng() * clusterAngles.length)];
    const az = baseAz + (rng() - 0.5) * 0.24;
    const distR = radRad * (1.30 + 3.0 * Math.pow(rng(), 1.35));
    const dx = Math.cos(az) * ex + Math.sin(az) * nx;
    const dy = Math.cos(az) * ey + Math.sin(az) * ny;
    const dz = Math.cos(az) * ez + Math.sin(az) * nz;
    let px = cx * Math.cos(distR) + dx * Math.sin(distR);
    let py = cy * Math.cos(distR) + dy * Math.sin(distR);
    let pz = cz * Math.cos(distR) + dz * Math.sin(distR);
    const pl = Math.hypot(px, py, pz) || 1;
    px /= pl; py /= pl; pz /= pl;
    const srDeg = 0.085 + 0.22 * Math.pow(rng(), 1.85);
    const sDepth = 0.028 + 0.034 * (srDeg / 0.28);
    stampMicroCraterFast(buf, trig, W, H, px, py, pz, (srDeg * Math.PI) / 180, sDepth, sDepth * 0.72, 0.84, rng() < 0.35 ? 0.80 : 0.22, 0.08, 0.76, 0.12);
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
      const rimRing = Math.exp(-Math.pow((ang - radRad * 0.98) / (radRad * 0.24), 2));
      const softNebula = Math.pow(1 - u, isBlue ? 2.25 : 2.35) * (0.48 + 0.52 * nCloud);
      if (isBlue) {
        // 静海幽邃淡宝蓝/冰青星云微晕（低明度优雅泛蓝，绝不发白成大元宵汤圆！）
        const blueGlow = clamp(softNebula * 0.36 + rimRing * 0.24, 0, 0.44);
        rayBuf[idx] = Math.max(rayBuf[idx], blueGlow);
        freshBuf[idx] = Math.min(0.68, freshBuf[idx] + rimRing * 0.20 + softNebula * 0.14);
        tintBuf[idx] = tintBuf[idx] * (1 - blueGlow * 1.4) + 0.99 * Math.min(1, blueGlow * 1.4);
        if (ang < radRad * 0.85) {
          pinpoint[idx] = Math.min(0.55, pinpoint[idx] + (1 - ang / (radRad * 0.85)) * 0.36);
        }
      } else {
        // 雨海孤立亮环月海小坑（中左上红箭头：清晰脆刃亮环 + 淡淡冷灰尘晕！）
        const val = clamp(softNebula * 0.38 + rimRing * 0.46, 0, 0.78);
        rayBuf[idx] = Math.max(rayBuf[idx], val * 0.36);
        freshBuf[idx] = Math.min(1.05, freshBuf[idx] + rimRing * 0.52 + softNebula * 0.18);
        tintBuf[idx] = tintBuf[idx] * (1 - val * 0.80) + 0.76 * (val * 0.80);
        if (feo[idx] > 0.35) {
          feo[idx] = Math.max(0.28, feo[idx] - rimRing * 0.30 - softNebula * 0.10);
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

  // 近距毛糙星云羽毯（仅覆坑周 1.0R..4.5R，给 GPU 解析极细拉丝提供真实底尘与耀眼亮核！）
  const coreScale = hero.brightCoreHalo ? (isSeStar ? 1.68 : (isProclus ? 1.38 : 1.25)) : (isCopernicus ? 1.18 : 0.92);
  const haloMax = radRad * (3.2 + 2.4 * hero.rayStrength) * coreScale;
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
      if (ang > haloMax || ang < radRad * 0.72) continue;

      const dx = px - cx * dot;
      const dy = sl - cy * dot;
      const dz = pz - cz * dot;
      const tx = dx * ex + dy * ey + dz * ez;
      const ty = dx * nx + dy * ny + dz * nz;
      const az = Math.atan2(ty, tx);

      const diffAv = Math.abs(Math.atan2(Math.sin(az - avoidAz), Math.cos(az - avoidAz)));
      const forbidMask = smoothstep(avoidHalf * 0.45, avoidHalf * 1.15, diffAv);
      const fingerMod = 0.62 + 0.24 * Math.cos(fingerCount * az + fp1) + 0.14 * Math.sin((fingerCount + 5) * az + fp2);
      const t = (ang - radRad * 0.72) / Math.max(1e-4, (haloMax - radRad * 0.72) * fingerMod);
      if (t >= 1.0) continue;

      const dustCloud = sampleCoarse(gSharp, (col + hero.raySeed * 11) % W, row, W, H) * 0.65
        + hash3(col, row, hero.raySeed) * 0.35;
      const coreBoost = hero.brightCoreHalo ? (0.58 + 0.72 * Math.pow(1 - t, 1.3)) : 0.74;
      const val = clamp(Math.pow(1 - t, 1.95) * smoothstep(0.18, 0.84, dustCloud) * hero.rayStrength * 0.68 * coreBoost * (0.14 + 0.86 * forbidMask), 0, 0.94);
      if (val > 0.008) {
        const idx = rowOff + col;
        rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - val);
        if (hero.brightCoreHalo) {
          freshBuf[idx] = Math.min(1.20, freshBuf[idx] + val * (isSeStar ? 0.82 : 0.64) * Math.pow(1 - t, 1.35));
        }
        tintBuf[idx] = tintBuf[idx] * (1 - val * 0.56) + rayTint * (val * 0.56);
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

        if (s < 1.38) {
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

          // V20 彻底拔除全图海岸 1px 黑色锯齿悬崖 Bug！
          // 高程淹没必须独立在 if (flood > 0.01) 门限之外按严格 C¹ 连续平滑权重过渡（零截断阶梯！）
          if (s < 1.14) {
            const wAngle = s * 6.5 + (shoalNoise - 0.5) * 4.8 + coastFbm * 3.5;
            const wrinkle = Math.exp(-Math.pow(Math.sin(wAngle) / 0.22, 2)) * smoothstep(0.28, 0.72, s) * (1 - smoothstep(0.80, 0.94, s)) * 0.0055 * (0.35 + 0.65 * shoalNoise);
            const ghostCarry = clamp(excavatedH - b.lava, -0.12, 0.10) * 0.10;
            const targetH = b.lava + ghostCarry + wrinkle;
            const smoothBase = 1.0 - smoothstep(0.68, 1.12, s + (shoalNoise - 0.5) * 0.12);
            const smoothProtrude = smoothstep(0.06, 0.28, excavatedH - b.lava) * smoothstep(0.40, 0.98, s);
            const softHeightFlood = clamp(smoothBase * (1.0 - smoothProtrude * 0.58), 0, 1);
            if (softHeightFlood > 0.001) {
              height[idx] = hOld * (1 - softHeightFlood) + targetH * softHeightFlood;
            }
          }

          // V20 拓宽柔和暗焦糖过渡丘陵浸染带（告别月海与高地二值贴纸硬边界！）
          const marginStain = (1 - smoothstep(0.76, 1.38, s)) * smoothstep(0.20, 0.80, shoalNoise + sharpCoast * 0.26) * (0.54 * feoTarget);
          if (marginStain > 0.01 && flood < 0.58) {
            feo[idx] = Math.max(feo[idx], marginStain);
            ti[idx] = ti[idx] * (1 - marginStain * 0.50) + b.ti * (marginStain * 0.50);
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
    stampBallisticEjectaStreams(buf, trig, gSharp, W, H, hero);
  }

  // V20 静海南缘笛卡尔冰青高地 & 中下云海东侧冰青亮簇（两片梦幻冷冰青高地微星群！）
  for (let i = 0; i < 36; i++) {
    const lon = 15 + (rng() - 0.5) * 18;
    const lat = -12 + (rng() - 0.5) * 15;
    const [cx, cy, cz] = lonLatToVec(lon, lat);
    const radDeg = 0.09 + 0.18 * Math.pow(rng(), 2.0);
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, 'cyan');
  }
  for (let i = 0; i < 18; i++) {
    const lon = -3 + (rng() - 0.5) * 11;
    const lat = -14 + (rng() - 0.5) * 10;
    const [cx, cy, cz] = lonLatToVec(lon, lat);
    const radDeg = 0.085 + 0.16 * Math.pow(rng(), 2.0);
    stampOrganicStarCrater(buf, trig, W, H, rng, cx, cy, cz, (radDeg * Math.PI) / 180, 'cyan');
  }

  // V13 静海内部穿透微星点群（复现原图深蓝静海里星罗棋布的几十颗极细冰青小亮点！）
  for (let i = 0; i < 36; i++) {
    const lon = 28 + (rng() - 0.5) * 20;
    const lat = 8 + (rng() - 0.5) * 14;
    const [cx, cy, cz] = lonLatToVec(lon, lat);
    const radDeg = 0.065 + 0.11 * Math.pow(rng(), 2.1);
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

  // V19 无限分辨率无接缝 GPU 解析「多态极坐标喷射物流」（长短不一 × 深浅不一 × 宽烟带/细弯丝/斑驳尘簇样式不一！）
  // 返回 vec3(近距星云核, 多态喷射拉丝强度, 色相/样式混合因子)
  vec3 evalPolarFilaments(
    vec3 p,
    vec3 center,
    float maxR,
    float coreR,
    float bundleFreq,
    float midFreq,
    float fineFreq,
    float seed,
    vec2 forbidDir,
    float forbidLo,
    float forbidHi,
    float bendAmp
  ) {
    float cosD = dot(p, center);
    if (cosD < cos(maxR)) return vec3(0.0);
    float r = acos(clamp(cosD, -1.0, 1.0));
    if (r >= maxR) return vec3(0.0);

    vec3 cE, cN;
    tangentFrame(center, cE, cN);
    vec3 tang = p - center * cosD;
    float tLen = length(tang);
    if (tLen < 1e-5) return vec3(1.0, 0.0, 0.5);
    vec2 dir2 = vec2(dot(tang, cE), dot(tang, cN)) / tLen;

    // 斜向撞击禁射扇区
    float fDot = dot(dir2, forbidDir);
    float forbidMask = 1.0 - smoothstep(forbidLo, forbidHi, fDot);

    // 1. 长短不一：按方位角分配独立随机射程（最短 18%，最长 100%！）
    float nReachA = n3(vec3(dir2 * 4.5, seed + 1.3));
    float nReachB = n3(vec3(dir2 * 13.0, seed + 3.7));
    float reachMul = 0.18 + 0.82 * smoothstep(0.14, 0.88, nReachA * 0.50 + nReachB * 0.50);
    float effMaxR = max(coreR * 1.4, maxR * reachMul);
    float u = r / effMaxR;
    if (u >= 1.0) return vec3(0.0);

    // 2. 深浅不一：每一股喷射流拥有独立的明暗强度权重（有的极淡若隐若现 0.16，有的清晰浓郁 1.0！）
    float ampA = n3(vec3(dir2 * 5.8, seed + 19.4));
    float ampB = n3(vec3(dir2 * 17.5, seed + 23.1));
    float depthAmp = 0.16 + 0.84 * pow(smoothstep(0.16, 0.90, ampA * 0.58 + ampB * 0.42), 1.35);

    // 3. 样式不一：同一圈 360° 共存 3 种截然不同形态（宽柔毛笔烟羽带 × 纤细微弯丝缕 × 斑驳断续尘簇！）
    float styleSel = n3(vec3(dir2 * 3.8, seed + 29.7));
    float wBroad  = smoothstep(0.15, 0.65, styleSel);                 // 宽柔烟羽带权重
    float wFine   = 1.0 - smoothstep(0.32, 0.82, styleSel);           // 极细拉丝权重
    float wClumpy = smoothstep(0.28, 0.78, fract(styleSel * 2.3));    // 斑驳断续尘簇权重

    // 随距离平滑微弯 + 湍流扭曲（彻底告别机械放射直线！）
    float bend = bendAmp * (sin(r * 13.0 + seed) * 0.55 + (n3(p * 13.0 + vec3(seed)) - 0.5) * 1.65) * r;
    vec2 dirB = rot2(dir2, bend);
    vec2 dirB2 = rot2(dir2, -bend * 0.70);

    // 束间自然暗缝留白（深暗未覆沟槽）
    float rawBundle = smoothstep(0.26, 0.86, n3(vec3(dirB * bundleFreq, seed + 5.1)));
    float bundleEnv = 0.06 + 0.94 * pow(rawBundle, 1.50);

    // 样式 A：宽柔毛笔烟羽带（柔和宽羽、边缘自然晕散）
    float broadPlume = pow(smoothstep(0.32, 0.88, n3(vec3(dirB * (midFreq * 0.48) + vec2(r * 0.9, -r * 0.6), seed + 3.9))), 1.75);
    // 样式 B：中细与极细微弯丝缕（Ridged 丝绸细丝）
    float midRidge = ridgedSilk(n3(vec3(dirB * midFreq + vec2(r * 1.5, -r * 0.9), seed + 7.4)), 5.4);
    float fineRidge = ridgedSilk(n3(vec3(dirB2 * fineFreq + vec2(-r * 2.3, r * 1.8), seed + 11.2)), 7.6);
    // 样式 C：沿途高对比斑驳断续尘簇（时断时续、碎屑成团）
    float clumpNoise = smoothstep(0.26, 0.84, n3(p * 38.0 + vec3(seed * 1.4, -seed, seed * 0.6)));
    float clumpyTrain = midRidge * clumpNoise * (0.45 + 0.55 * n3(p * 78.0 + vec3(seed)));

    float pulse = 0.34 + 0.66 * smoothstep(0.18, 0.86, n3(p * 48.0 + vec3(seed, -seed * 0.7, seed * 1.3)));
    float nearIn = smoothstep(coreR * 0.32, coreR * 1.02, r);
    float radFade = pow(1.0 - u, 1.30) * nearIn;

    float combinedStyle = broadPlume * (0.34 + 0.44 * wBroad)
      + (midRidge * 0.42 + fineRidge * 0.66) * (0.36 + 0.64 * wFine)
      + clumpyTrain * (0.28 + 0.52 * wClumpy);

    float streaks = clamp(combinedStyle * bundleEnv * depthAmp * pulse * radFade * forbidMask, 0.0, 1.0);

    // 近距毛糙星云亮核
    float coreNoise = 0.55 + 0.45 * n3(p * 65.0 + vec3(seed * 2.1));
    float coreHalo = exp(-pow(r / max(0.008, coreR), 1.65)) * coreNoise * (0.26 + 0.74 * forbidMask);

    // 方位/空间矿物色相因子（让每缕拉丝呈现不同暖灰/冷蓝/褐灰混合色调！）
    float hueMix = clamp(0.50 + 0.36 * (-dir2.y * 0.75 - dir2.x * 0.45) + (n3(p * 18.0 + vec3(seed)) - 0.5) * 0.42, 0.0, 1.0);
    return vec3(coreHalo, streaks, hueMix);
  }

  // V16 无限分辨率解析大圆弧极细光丝（专画澄海贝塞尔冷蓝孤丝 & 酒海南双缕斜穿银白细丝！）
  float evalArcSilkRay(vec3 p, vec3 A, vec3 B, float halfWidth, float bendAmp, float seed) {
    vec3 ab = B - A;
    float ab2 = max(1e-5, dot(ab, ab));
    float t = clamp(dot(p - A, ab) / ab2, 0.0, 1.0);
    if (t <= 0.001 || t >= 0.999) return 0.0;
    vec3 q = normalize(mix(A, B, t));
    vec3 perpDir = normalize(cross(A, B));
    float signedPerp = dot(p - q, perpDir);
    float sway = bendAmp * (sin(t * 11.0 + seed) * 0.55 + (n3(p * 16.0 + vec3(seed)) - 0.5) * 0.90) * sin(t * PI);
    float dPerp = abs(signedPerp - sway);
    if (dPerp > halfWidth * 4.5) return 0.0;

    float coreSilk = exp(-pow(dPerp / max(0.0008, halfWidth), 2.0));
    float softWing = exp(-pow(dPerp / max(0.0020, halfWidth * 2.7), 2.0)) * 0.42;
    float pulse = 0.58 + 0.42 * smoothstep(0.18, 0.86, n3(p * 52.0 + vec3(seed * 1.7)));
    float endEnv = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.76, 1.0, t));
    return (coreSilk + softWing) * pulse * endEnv;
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

    // --- 5A. 高地底色：压实惨米白灰为原图同款温润浓郁「焦糖蜂蜜暖麦金」× 玫瑰赤褐 × 晶莹冷冰青星簇！---
    vec3 hlWarmGold    = vec3(0.512, 0.376, 0.236); // 原图东南高地同款浓郁温润焦糖蜂蜜暖麦金（去冷惨米白！）
    vec3 hlRoseTerra   = vec3(0.412, 0.292, 0.232); // 原图 1 点/11 点钟浓郁玫瑰赤褐高地
    vec3 hlSilverAsh   = vec3(0.432, 0.398, 0.368); // 温润中性斜长岩灰
    vec3 hlIceCyan     = vec3(0.442, 0.596, 0.702); // 静海正下方与中下云海东侧梦幻晶莹冷冰青亮高地！

    vec3 highlandCol = mix(hlWarmGold, hlSilverAsh, smoothstep(0.36, 0.70, localTint));
    float terraMask = smoothstep(0.48, 0.12, localTint) * (0.48 + 0.52 * midColorPatch);
    highlandCol = mix(highlandCol, hlRoseTerra, terraMask * 0.74);
    float cyanSpotMask = smoothstep(0.58, 0.88, localTint) * (0.48 + 0.52 * fineHueSpot);
    highlandCol = mix(highlandCol, hlIceCyan, clamp(cyanSpotMask * 0.90, 0.0, 0.88));

    vec3 hlNeutral = vec3(0.432, 0.422, 0.412);
    highlandCol = mix(hlNeutral, highlandCol, 0.14 + 0.86 * boost);
    float grainContrast = 0.72 + 0.52 * mineralDust + (ultraPowder - 0.5) * 0.14;
    highlandCol *= grainContrast;

    // --- 5B. 宽阔连续暖焦糖暗褐过渡丘陵台地（彻底消除暗海→亮高地的二值贴纸切边！）---
    vec3 transWarmRust = vec3(0.268, 0.186, 0.128); // 3x 原图正中央标志性暖焦糖暗褐过渡丘陵！
    vec3 transOliveAsh = vec3(0.212, 0.214, 0.188);
    vec3 transDustGrey = vec3(0.228, 0.208, 0.202);
    vec3 transSlateBlu = vec3(0.162, 0.204, 0.262);
    float transTi = clamp(tiRaw * 0.64 + localTint * 0.36 + (fineHueSpot - 0.5) * 0.24, 0.0, 1.0);
    vec3 transCol = mix(transWarmRust, transDustGrey, smoothstep(0.20, 0.56, transTi));
    transCol = mix(transCol, transOliveAsh, pyroxeneTint * 0.32);
    transCol = mix(transCol, transSlateBlu, smoothstep(0.54, 0.88, transTi));
    transCol = mix(vec3(0.216, 0.210, 0.208), transCol, 0.14 + 0.86 * boost);
    transCol *= 0.74 + 0.46 * mineralDust;

    // --- 5C. 深邃沉稳玄武岩月海 ---
    float mareDepthVar = n3(p * 9.5 + vec3(6.4, 2.2, 8.7)) * 0.50 + fineSpot * 0.50;
    float mareFlowWave = n3(p * 16.0 - vec3(3.2, 8.5, 1.7));
    vec3 mareRustCopper = vec3(0.162, 0.098, 0.064);
    vec3 mareSmokeChoc  = vec3(0.108, 0.090, 0.082);
    vec3 mareOliveBas   = vec3(0.098, 0.108, 0.094);
    vec3 mareCharcoal   = vec3(0.084, 0.086, 0.098);
    vec3 mareSlateBlue  = vec3(0.074, 0.102, 0.154);
    vec3 mareDeepIndigo = vec3(0.054, 0.072, 0.122);

    float effTi = clamp(tiRaw * 0.82 + mareFlowWave * 0.24 - 0.05 + (fineHueSpot - 0.5) * 0.15, 0.0, 1.0);
    vec3 mareMineral = mix(mareRustCopper, mareSmokeChoc, smoothstep(0.08, 0.30, effTi));
    mareMineral = mix(mareMineral, mareCharcoal, smoothstep(0.28, 0.54, effTi));
    mareMineral = mix(mareMineral, mareOliveBas, pyroxeneTint * 0.28 * (1.0 - smoothstep(0.60, 0.86, effTi)));
    mareMineral = mix(mareMineral, mareSlateBlue, smoothstep(0.52, 0.80, effTi));
    mareMineral = mix(mareMineral, mareDeepIndigo, smoothstep(0.80, 0.98, effTi) * (0.4 + 0.6 * (1.0 - mareDepthVar)));
    mareMineral = mix(mareMineral * 0.78, mareMineral * 1.18, smoothstep(0.16, 0.84, mareDepthVar));
    vec3 mareCol = mix(vec3(0.098, 0.098, 0.102), mareMineral, 0.14 + 0.86 * boost);
    mareCol *= 0.82 + 0.34 * (microMottle * 0.55 + fineSpot * 0.45);

    // --- 5D. 柔和宽过渡 + 像素级碎裂海岸 FeO 混合（水墨般自然过渡，彻底消除贴纸二值边界！）---
    float sharpFeoJitter = (fineSpot - 0.5) * 0.20 + (microMottle - 0.5) * 0.14;
    float feoSharp = clamp(feo + sharpFeoJitter, 0.0, 1.0);
    float wTrans = smoothstep(0.10, 0.48, feoSharp);
    float wMare  = smoothstep(0.46, 0.78, feoSharp);
    vec3 albedo = mix(highlandCol, transCol, wTrans);
    albedo = mix(albedo, mareCol, wMare);

    // --- 5E. 轻盈锐利高地坑影 + V13 物理半透明弹道喷射物流光学混合（底色透传 × 绝非死白油漆线！）---
    albedo *= 1.0 - 0.19 * clamp(cavityDark * 1.05 + mcDark * 0.46, 0.0, 1.0) * (1.0 - 0.52 * wMare);

    vec3 freshWarm = vec3(0.76, 0.70, 0.63);
    vec3 freshEmerald = vec3(0.58, 0.78, 0.78);
    vec3 freshCyan = vec3(0.58, 0.78, 0.90);
    vec3 freshPure = vec3(0.88, 0.88, 0.90);
    vec3 freshColor = mix(freshWarm, freshEmerald, smoothstep(0.48, 0.72, localTint) * boost);
    freshColor = mix(freshColor, freshCyan, smoothstep(0.70, 0.92, localTint) * boost);
    freshColor = mix(freshColor, freshPure, smoothstep(0.76, 1.06, fresh));

    float wallMask = clamp(fresh * (0.36 + 0.26 * microMottle), 0.0, 0.76);
    albedo = mix(albedo, freshColor, wallMask);

    // V16 CPU 烘焙近距羽毯 + 静海宝蓝星云微晕坑 + 雨海独立亮环坑（不再乘粗噪点打糊！）
    float rayTex = rayFilament * (0.68 + 0.32 * (fineSpot * 0.45 + microMottle * 0.55));
    vec3 rayMareSmoke = mix(albedo * 1.38 + vec3(0.08, 0.11, 0.16), vec3(0.48, 0.62, 0.78), smoothstep(0.72, 0.96, localTint) * boost * 0.62);
    vec3 rayHighlandSilk = mix(vec3(0.86, 0.82, 0.76), vec3(0.80, 0.87, 0.94), 0.36 * boost * smoothstep(0.54, 0.92, localTint));
    vec3 rayTarget = mix(rayHighlandSilk, rayMareSmoke, wMare);
    vec3 rayDust = mix(rayTarget, vec3(0.94, 0.93, 0.92), smoothstep(0.62, 0.94, rayFilament));
    float rayAlpha = clamp(rayTex * mix(0.62, 0.56, wMare), 0.0, 0.78);
    albedo = mix(albedo, rayDust, rayAlpha);

    // =========================================================================
    // V19 终极微雕：浅浅一层多色薄纱翻土区 × 长短/深浅/样式全不一的多态喷射物流！
    // =========================================================================
    // 1) 哥白尼（对标 3x 特写原图）：低亮度多色薄纱翻土区（暖灰褐 × 烟熏钢蓝 × 橄榄灰 × 未覆暗缝）+ 长短深浅样式不一的外延拉丝！
    vec3 copCenter = vec3(-0.33682, 0.17365, 0.92542);
    vec3 copPlume = evalPolarFilaments(
      p, copCenter,
      0.58, 0.075, 5.4, 15.0, 38.0, 2.3,
      normalize(vec2(0.66, -0.75)), 0.72, 0.98, 0.34
    );
    // 浅浅一层的多色斑驳翻土薄纱（绝不再把暗海刷成惨白水泥，而是透出底色、内部混有暖褐/冷蓝/橄榄灰与暗斑！）
    float copApron = 0.0;
    float copHueDir = 0.5;
    float copCos = dot(p, copCenter);
    if (copCos > 0.91) {
      float copR = acos(clamp(copCos, -1.0, 1.0));
      vec3 cE, cN;
      tangentFrame(copCenter, cE, cN);
      vec3 cTang = p - copCenter * copCos;
      float cTL = length(cTang);
      vec2 cDir = cTL > 1e-5 ? vec2(dot(cTang, cE), dot(cTang, cN)) / cTL : vec2(1.0, 0.0);
      float lobe = 0.66 + 0.38 * n3(vec3(cDir * 3.2, 4.7)) + 0.24 * n3(vec3(cDir * 7.8, 9.1));
      float rNorm = copR / max(0.06, 0.25 * lobe);
      if (rNorm < 1.0) {
        // 内部留出真实斑驳微暗空洞，像薄薄撒上去的一层风化翻土烟尘！
        float veilPatch = smoothstep(0.22, 0.88, fineSpot * 0.48 + midColorPatch * 0.32 + microMottle * 0.20);
        copApron = pow(1.0 - smoothstep(0.12, 1.0, rNorm), 1.55) * (0.28 + 0.72 * veilPatch);
        // 方位与局部微斑混色：东北/东偏暖沙褐灰，正北/西北偏淡烟灰，南/西南偏幽冷钢蓝！
        copHueDir = clamp(0.48 + 0.38 * (-cDir.y * 0.78 - cDir.x * 0.35) + (fineHueSpot - 0.5) * 0.48, 0.0, 1.0);
      }
    }
    vec3 copWarmTan   = vec3(0.328, 0.276, 0.232); // 东北侧混合的浅暖灰褐（提至清晰可读黄金薄纱水位！）
    vec3 copOliveGrey = vec3(0.280, 0.284, 0.268); // 中间过渡的暗橄榄烟灰
    vec3 copCoolSlate = vec3(0.242, 0.304, 0.392); // 南/西南侧混合的幽淡烟熏钢蓝
    vec3 copVeilCol = mix(copWarmTan, copOliveGrey, smoothstep(0.18, 0.56, copHueDir));
    copVeilCol = mix(copVeilCol, copCoolSlate, smoothstep(0.52, 0.90, copHueDir) * (0.25 + 0.75 * boost));
    // 黄金半透明薄纱：一眼看出比周围暗棕月海浅出浅浅一层，且内部暖褐/烟灰/钢蓝混色与乱石阴影纤毫毕现！
    vec3 copBlendedVeil = mix(albedo * 1.50 + vec3(0.048, 0.052, 0.058), copVeilCol, 0.62);
    albedo = mix(albedo, copBlendedVeil, clamp(copApron * mix(0.22, 0.54, wMare), 0.0, 0.56));

    // 哥白尼外延多态拉丝（黄金可见度：宽柔烟羽 + 细弯丝 + 斑驳尘簇，长短深浅冷暖全不一！）
    float copMask = clamp(copPlume.x * 0.24 + copPlume.y * 0.80, 0.0, 0.78);
    vec3 copRayWarm = vec3(0.50, 0.44, 0.38);
    vec3 copRayCool = vec3(0.42, 0.52, 0.64);
    vec3 copRayHue = mix(copRayWarm, copRayCool, smoothstep(0.24, 0.82, copPlume.z) * (0.25 + 0.75 * boost));
    vec3 copTint = mix(vec3(0.72, 0.70, 0.68), mix(albedo * 1.56 + vec3(0.065, 0.075, 0.092), copRayHue, 0.58), wMare);
    albedo = mix(albedo, copTint, copMask * mix(0.36, 0.74, wMare));

    // 2) 东南 4 点钟超级星芒（右下 3 枚红箭头）：璀璨毛糙雪白星核 + 多态长短深浅银白纤丝！
    vec3 sePlume = evalPolarFilaments(
      p, vec3(0.68917, -0.42262, 0.58860),
      0.86, 0.072, 5.0, 14.0, 38.0, 7.1,
      normalize(vec2(0.94, -0.34)), 0.74, 0.98, 0.28
    );
    float seSilk = clamp(sePlume.x * 0.84 + sePlume.y * 0.90, 0.0, 0.95);
    vec3 seCol = mix(vec3(0.91, 0.88, 0.83), vec3(0.97, 0.97, 0.96), smoothstep(0.26, 0.74, sePlume.x + sePlume.y * 0.65));
    albedo = mix(albedo, seCol, seSilk * mix(0.82, 0.36, wMare));

    // 3) 普罗克洛斯三翼蝴蝶羽流（右上危海左下角 2 枚红箭头）：向危海 115° 彻底净空，向西北/正西甩出多态细丝彗尾！
    vec3 proPlume = evalPolarFilaments(
      p, vec3(0.70038, 0.27731, 0.65770),
      0.38, 0.036, 4.4, 15.0, 40.0, 6.4,
      normalize(vec2(0.84, 0.54)), 0.18, 0.74, 0.22
    );
    float proSilk = clamp(proPlume.x * 0.82 + proPlume.y * 0.90, 0.0, 0.90);
    vec3 proCol = mix(vec3(0.86, 0.88, 0.92), vec3(0.96, 0.96, 0.94), smoothstep(0.24, 0.72, proPlume.x + proPlume.y * 0.55));
    albedo = mix(albedo, proCol, proSilk * mix(0.80, 0.48, wMare));

    // 4) 澄海贝塞尔极细冷蓝光丝（中上澄海内红箭头）：1.6px 极细核心 + 柔和羽翼，优雅透明斜穿深巧克力澄海！
    float besselSilk = evalArcSilkRay(
      p,
      vec3(0.26778, 0.28067, 0.92170),
      vec3(0.23349, 0.64546, 0.72723),
      0.0020, 0.0028, 4.2
    );
    vec3 besselCol = mix(albedo * 1.44 + vec3(0.07, 0.10, 0.14), vec3(0.62, 0.72, 0.84), 0.42);
    albedo = mix(albedo, besselCol, clamp(besselSilk * 0.29, 0.0, 0.34));

    // 5) 酒海南侧斜穿暖金高地的平行双细亮丝（右下偏左独立红箭头，第谷东北射流 + 伴生丝！）
    float tychoRayA = evalArcSilkRay(
      p,
      vec3(0.188, -0.629, 0.754),
      vec3(0.628, -0.342, 0.699),
      0.0024, 0.0055, 9.1
    );
    float tychoRayB = evalArcSilkRay(
      p,
      vec3(0.242, -0.642, 0.727),
      vec3(0.665, -0.390, 0.637),
      0.0020, 0.0048, 13.7
    );
    float tychoSilk = clamp(tychoRayA * 0.70 + tychoRayB * 0.56, 0.0, 0.82);
    albedo = mix(albedo, vec3(0.94, 0.92, 0.88), tychoSilk * mix(0.76, 0.38, wMare));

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
    preset: 'sol-moon-lro-mineral-v20',
    seed: options.seed ?? 0x4c554e5a,
    width: options.width ?? 2048,
    height: options.height ?? 1024,
    mineralBoost: options.mineralBoost ?? 1.0,
    earthshine: options.earthshine ?? 0.088,
    heightScale: options.heightScale ?? 0.0046,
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
