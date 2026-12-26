/**
 * 太空摄影级固态天体演化烘焙与实时真阴影渲染引擎（Photoreal Solid Surface Engine V6）
 *
 * V6 重大突破 —— 4 维物理矿物光谱与多尺度嵌套色彩引擎（1:1 对标超高分辨增强矿物月实拍）：
 * 1. 4 维独立地质色彩通道（彻底告别单轴 2 块油漆涂色）：
 *    - 维度 1 · 铁镁过渡度 FeO（亮麦金斜长岩高地 → 暖陶土/浅灰褐过渡高地 → 青灰浅滩 → 深炭玄武月海，连续多级中间调）；
 *    - 维度 2 · 钛含量 TiO2（多期薄层交错流舌：风暴洋赤铁锈棕 × 钢蓝流、澄海内敛深灰古铜、静海深炭紫蓝/靛蓝，零描边）；
 *    - 维度 3 · 太空风化成熟度 Maturity（老高地因纳米铁晒成温润暖麦金/古铜，年轻翻土与滑坡区光学反转为耀眼「冷冰青蓝 / 天青银白」）；
 *    - 维度 4 · 深层异色挖掘 ExcavatedTint（中大型与微撞击坑按深度独立翻出冷冰青斑、暖陶土红褐斑或暗铁灰底，贯穿 80px→20px→5px 全尺度“浅中有色、暗中有光”）。
 * 2. 数学完备零黑点 GPU 无限分辨率微坑层（严格满足 offset + maxR < 1.0，100% 永不越晶胞边界跳变）+ 14 步球面太阳高度场真投影 + Hapke 平盘光学 + 优雅冷灰地照。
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

function fbm3Fast(x, y, z) {
  return valueNoise3(x, y, z) * 0.57
    + valueNoise3(x * 2.13 + 7.4, y * 2.13 - 3.9, z * 2.13 + 11.2) * 0.29
    + valueNoise3(x * 4.51 - 5.2, y * 4.51 + 8.7, z * 4.51 - 2.6) * 0.14;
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

// 1:1 对标真实增强矿物月（图 1 / 图 2）的月海与中间过渡地体蓝图
// 核心改动：引入 feoDepth（多级中间过渡深度，不再所有盆地都是死黑 1.0！）+ 多期重叠冷暖熔岩流舌
const LUNAR_MARIA_BLUEPRINT = [
  // 1. 风暴洋（Oceanus Procellarum）：广袤西侧多层熔岩调色盘（深赤铁锈棕底 + 暖陶土过渡 + 多股破碎冷靛蓝流）
  { lon: -48, lat: 12, rad: 27.0, sx: 0.90, sy: 1.32, rot: -0.18, ti: 0.16, feoDepth: 0.78, lava: -0.20, rim: 0.12, rimArc: 0.22, lobes: 4, coastJagged: 0.52 },
  { lon: -36, lat: 20, rad: 15.0, sx: 1.06, sy: 1.12, rot: 0.28, ti: 0.76, feoDepth: 0.74, lava: -0.20, rim: 0.05, rimArc: 0.14, lobes: 3, coastJagged: 0.54 },
  { lon: -52, lat: -10, rad: 18.5, sx: 1.08, sy: 1.08, rot: 0.30, ti: 0.28, feoDepth: 0.72, lava: -0.19, rim: 0.10, rimArc: 0.18, lobes: 3, coastJagged: 0.52 },
  // 2. 雨海（Mare Imbrium）：左上雄伟盆地（偏铁锈赤棕与暗灰青交错，东南缘高耸亚平宁山脉）
  { lon: -17, lat: 33, rad: 22.0, sx: 1.06, sy: 0.96, rot: -0.12, ti: 0.26, feoDepth: 0.76, lava: -0.22, rim: 0.42, rimArc: 0.92, rimBiasLon: 6, rimBiasLat: 15, lobes: 5, coastJagged: 0.36 },
  { lon: -24, lat: 24, rad: 12.5, sx: 1.15, sy: 0.85, rot: -0.30, ti: 0.72, feoDepth: 0.68, lava: -0.21, rim: 0.04, rimArc: 0.10, lobes: 3, coastJagged: 0.54 },
  // 3. 虹湾（Sinus Iridum）
  { lon: -32, lat: 44.5, rad: 7.2, sx: 1.06, sy: 0.94, rot: 0.22, ti: 0.48, feoDepth: 0.74, lava: -0.22, rim: 0.36, rimArc: 0.88, rimBiasLon: -36, rimBiasLat: 50, lobes: 5, coastJagged: 0.28 },
  // 4. 冷海（Mare Frigoris）：北纬狭长破碎过渡暗带
  { lon: 2, lat: 56, rad: 14.5, sx: 2.30, sy: 0.32, rot: -0.06, ti: 0.38, feoDepth: 0.64, lava: -0.17, rim: 0.08, rimArc: 0.25, lobes: 4, coastJagged: 0.48 },
  // 5. 云海（Mare Nubium）& 湿海（Mare Humorum）& 中央汽海/中湾过渡暗海（衔接亮高地与静海的灵魂中间层！）
  { lon: -15, lat: -18, rad: 14.2, sx: 1.18, sy: 0.88, rot: 0.22, ti: 0.44, feoDepth: 0.68, lava: -0.18, rim: 0.14, rimArc: 0.36, lobes: 4, coastJagged: 0.54 },
  { lon: -39, lat: -24, rad: 9.0, sx: 1.02, sy: 0.96, rot: 0.0, ti: 0.68, feoDepth: 0.78, lava: -0.21, rim: 0.24, rimArc: 0.74, lobes: 5, coastJagged: 0.34 },
  { lon: 4, lat: 8, rad: 11.5, sx: 1.24, sy: 0.82, rot: 0.14, ti: 0.42, feoDepth: 0.52, lava: -0.12, rim: 0.06, rimArc: 0.15, lobes: 4, coastJagged: 0.58 }, // 汽海/中湾半暗过渡浅滩
  // 6. 澄海（Mare Serenitatis）：真图 2 中上灵魂——深沉内敛的灰褐古铜盆地（绝不亮棕，也不画蓝圈！）
  { lon: 17.5, lat: 26.5, rad: 13.8, sx: 1.03, sy: 0.97, rot: 0.16, ti: 0.22, feoDepth: 0.88, lava: -0.22, rim: 0.30, rimArc: 0.78, lobes: 5, coastJagged: 0.28 },
  // 7. 静海（Mare Tranquillitatis）：深沉冷钢靛蓝（多叶破碎、嵌满浅滩半岛，与澄海东南自然交汇）
  { lon: 29.0, lat: 8.5, rad: 14.5, sx: 1.18, sy: 0.88, rot: -0.34, ti: 0.90, feoDepth: 0.90, lava: -0.21, rim: 0.12, rimArc: 0.24, lobes: 4, coastJagged: 0.58 },
  { lon: 18.0, lat: 6.5, rad: 10.0, sx: 1.08, sy: 0.86, rot: 0.36, ti: 0.86, feoDepth: 0.84, lava: -0.21, rim: 0.06, rimArc: 0.16, lobes: 3, coastJagged: 0.56 },
  // 8. 丰富海（Mare Fecunditatis）& 酒海（Mare Nectaris）：中等暗度的铁紫灰/青灰盆地
  { lon: 48.5, lat: -6.5, rad: 12.6, sx: 0.94, sy: 1.18, rot: -0.18, ti: 0.54, feoDepth: 0.76, lava: -0.20, rim: 0.14, rimArc: 0.38, lobes: 4, coastJagged: 0.52 },
  { lon: 33.5, lat: -15.5, rad: 8.2, sx: 1.02, sy: 0.96, rot: 0.25, ti: 0.42, feoDepth: 0.72, lava: -0.21, rim: 0.24, rimArc: 0.76, lobes: 5, coastJagged: 0.34 },
  // 9. 危海（Mare Crisium）：右上独立清晰深炭椭圆暗盆，高耸陡峭暖陶土环壁
  { lon: 57, lat: 17.5, rad: 9.6, sx: 1.15, sy: 0.86, rot: 0.10, ti: 0.58, feoDepth: 0.88, lava: -0.24, rim: 0.34, rimArc: 0.94, lobes: 6, coastJagged: 0.24 },
  // 10. 背面与边缘标志性盆地
  { lon: -94, lat: -19, rad: 11.2, sx: 1.00, sy: 1.00, rot: 0.0, ti: 0.54, feoDepth: 0.82, lava: -0.23, rim: 0.40, rimArc: 0.96, lobes: 6, multiRing: true, coastJagged: 0.24 },
  { lon: 148, lat: 27, rad: 8.6, sx: 1.04, sy: 0.96, rot: 0.3, ti: 0.46, feoDepth: 0.78, lava: -0.21, rim: 0.28, rimArc: 0.80, lobes: 5, coastJagged: 0.28 },
  { lon: -172, lat: -52, rad: 34.0, sx: 1.08, sy: 0.92, rot: -0.2, ti: 0.36, feoDepth: 0.30, lava: -0.06, rim: 0.14, rimArc: 0.30, lobes: 5, subtleBasin: true, coastJagged: 0.36 },
];

// 真实矿物区域地体覆盖点（在浅淡高地内部与月海周边精准注入“暖陶土红褐 / 冷冰青蓝翻土区 / 北极微冷青高地”！）
const LUNAR_MINERAL_PROVINCES = [
  // 图 2 正中央静海南缘（5 点钟偏上）极耀眼的冷冰青蓝高地翻土亮斑群！
  { lon: 16, lat: -14, rad: 12.5, tintShift: +0.42, matBoost: 0.52, feoShift: -0.14 },
  { lon: 6, lat: -22, rad: 9.5, tintShift: +0.36, matBoost: 0.44, feoShift: -0.08 },
  // 图 2 正下方南极高地（6 点钟方向）嵌在暖麦金中的冷冰青蓝大斑块与年轻坑群！
  { lon: -4, lat: -46, rad: 13.0, tintShift: +0.44, matBoost: 0.48, feoShift: -0.10 },
  // 图 2 顶部北极边缘：淡雅清透的冷冰青灰高地
  { lon: 12, lat: 68, rad: 20.0, tintShift: +0.38, matBoost: 0.32, feoShift: -0.12 },
  // 图 2 左下风暴洋南缘（7–8 点方向）泛青蓝的年轻高地溅射带
  { lon: -28, lat: -24, rad: 11.0, tintShift: +0.34, matBoost: 0.40, feoShift: -0.06 },
  // 图 2 右上危海周边 & 亚平宁西侧：温润迷人的暖玫瑰陶土红褐 / KREEP 富铁高地！
  { lon: 42, lat: 24, rad: 16.0, tintShift: -0.34, matBoost: -0.10, feoShift: +0.16 },
  { lon: -2, lat: 20, rad: 13.0, tintShift: -0.30, matBoost: -0.08, feoShift: +0.18 },
  // 图 2 左侧风暴洋 KREEP 富铁赤锈暖棕核心（9–11 点钟方向最迷人的深赤铜色区！）
  { lon: -36, lat: 30, rad: 18.0, tintShift: -0.36, matBoost: -0.12, feoShift: +0.12 },
  // 图 2 右下广袤东南高地：温润饱满的暖麦金古铜老高地（给星罗棋布的冰青微坑做绝美暖底衬！）
  { lon: 32, lat: -36, rad: 26.0, tintShift: -0.26, matBoost: -0.16, feoShift: -0.12 },
];

// 标志性复杂大坑（各自自带地下异色挖掘属性 excavTint：+偏冷冰青蓝，-偏暖铁锈铜！）
const LUNAR_HERO_CRATERS = [
  // 第谷坑（Tycho）：南高地年轻巨辐射坑（冷冰青白新鲜翻土 + 细密羽状扫痕）
  { lon: -11, lat: -43, rad: 2.15, depth: 0.24, rim: 0.20, peak: 0.13, fresh: 1.0, excavTint: 0.88, rayCount: 24, rayReach: 108, rayStrength: 0.82, raySeed: 101 },
  // 哥白尼坑（Copernicus）：风暴洋/雨海交界（带淡冷青灰辐射晕与无数冷青小次级坑！）
  { lon: -20, lat: 10, rad: 2.45, depth: 0.26, rim: 0.22, peak: 0.14, fresh: 0.96, excavTint: 0.82, rayCount: 22, rayReach: 54, rayStrength: 0.78, raySeed: 202 },
  // 开普勒坑（Kepler）：风暴洋西侧冷青白亮坑
  { lon: -38, lat: 8, rad: 1.25, depth: 0.18, rim: 0.15, peak: 0.07, fresh: 0.94, excavTint: 0.86, rayCount: 16, rayReach: 32, rayStrength: 0.74, raySeed: 303 },
  // 阿里斯塔克斯（Aristarchus）：全月最耀眼冷冰青白极幼坑！
  { lon: -47, lat: 23.5, rad: 1.20, depth: 0.20, rim: 0.16, peak: 0.08, fresh: 1.0, excavTint: 0.96, rayCount: 14, rayReach: 28, rayStrength: 0.90, raySeed: 404 },
  // 柏拉图坑（Plato）：雨海北缘暗熔岩平底圆坑
  { lon: -9.3, lat: 51.4, rad: 2.45, depth: 0.15, rim: 0.18, peak: 0.0, fresh: 0.36, excavTint: 0.42, darkFloor: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 505 },
  // 普罗克洛斯（Proclus）：危海西缘斜撞耀眼冷白扇形射线坑
  { lon: 46.8, lat: 16.1, rad: 1.05, depth: 0.16, rim: 0.14, peak: 0.05, fresh: 0.98, excavTint: 0.90, rayCount: 14, rayReach: 28, rayStrength: 0.86, raySeed: 606 },
  // 斯台文 / 朗格伦东南部耀眼亮中心（图 2 右下 4 点钟方向最夺目的冷白放射光芒！）
  { lon: 48, lat: -26, rad: 1.65, depth: 0.21, rim: 0.17, peak: 0.09, fresh: 1.0, excavTint: 0.92, rayCount: 22, rayReach: 50, rayStrength: 0.92, raySeed: 707 },
  // 西奥菲勒斯 / 静海南岸冷冰青亮大坑（在蓝海与暖高地间翻出冰青色碎屑！）
  { lon: 25.8, lat: -11.4, rad: 2.05, depth: 0.22, rim: 0.19, peak: 0.12, fresh: 0.82, excavTint: 0.88, rayCount: 12, rayReach: 26, rayStrength: 0.56, raySeed: 755 },
  // 南高地亮冰青特色中坑（对标图 2 正下偏左那颗极为迷人的淡天青色圆坑！）
  { lon: -6.5, lat: -48.5, rad: 1.85, depth: 0.20, rim: 0.17, peak: 0.08, fresh: 0.92, excavTint: 0.94, rayCount: 10, rayReach: 20, rayStrength: 0.52, raySeed: 788 },
  // 克拉维斯（Clavius）：南高地超巨古老环形山
  { lon: -14.5, lat: -58.4, rad: 5.0, depth: 0.20, rim: 0.16, peak: 0.0, fresh: 0.18, excavTint: 0.45, ancientWall: true, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 808 },
  // 埃拉托色尼（Eratosthenes）
  { lon: -11.3, lat: 14.5, rad: 1.70, depth: 0.22, rim: 0.18, peak: 0.10, fresh: 0.48, excavTint: 0.62, rayCount: 0, rayReach: 0, rayStrength: 0, raySeed: 909 },
  // 背面乔尔丹诺·布鲁诺级巨辐射坑
  { lon: 103, lat: 36, rad: 1.40, depth: 0.22, rim: 0.18, peak: 0.09, fresh: 1.0, excavTint: 0.92, rayCount: 20, rayReach: 66, rayStrength: 0.84, raySeed: 1010 },
];

/**
 * 极速微蜂窝撞击坑内核（带深层异色挖掘：年轻小坑自带冰青冷蓝微环，老坑翻出暖陶/暗铁底！）
 */
function stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, rimH, overwrite, fresh, softness, excavTint) {
  const { height, feo, freshBuf, cavity, tintBuf, pinpoint } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const maxAng = radRad * 1.95;
  const latC = Math.asin(clamp(cy, -1, 1));
  const lonC = Math.atan2(cx, cz);

  const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
  const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
  const cRow = clamp(Math.floor((latC / Math.PI + 0.5) * H), 0, H - 1);
  const cCol = ((Math.floor((lonC / (2 * Math.PI) + 0.5) * W) % W) + W) % W;
  const baseH = height[cRow * W + cCol];

  const invRad = 1 / radRad;
  const maxChord2 = maxAng * maxAng;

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
        const bowl = 1 - x * x;
        const tRim = (x - 0.96) * 5.2;
        const rimBell = tRim > -1.5 && tRim < 1.5 ? Math.max(0, 1 - tRim * tRim * 0.44) : 0;
        dh = -depth * bowl + rimH * rimBell;
        bowlDark = bowl;
        rimAlbedo = rimBell;
      } else {
        const tOut = (x - 1.0) / 0.95;
        const fall = (1 - tOut) * (1 - tOut);
        dh = rimH * fall * 0.72;
        rimAlbedo = fall * 0.85;
      }

      const innerClear = x < 0.95 ? (1 - x * x * 0.75) * overwrite : 0;
      height[idx] = height[idx] * (1 - innerClear) + baseH * innerClear + dh;

      if (rimAlbedo > 0.05) {
        const wallBright = rimAlbedo * (0.22 + 0.74 * fresh) * (1 - 0.42 * softness);
        freshBuf[idx] = Math.min(1.15, freshBuf[idx] + wallBright);
        // 深层异色挖掘：把每个中小坑翻出的地下矿物色偏（冷冰青或暖陶土）真实刷在坑周！
        const tintW = clamp(rimAlbedo * (0.28 + 0.55 * fresh), 0, 0.72);
        tintBuf[idx] = tintBuf[idx] * (1 - tintW) + excavTint * tintW;
      }
      if (bowlDark > 0.08) {
        cavity[idx] = Math.min(1, cavity[idx] * (1 - innerClear * 0.3) + bowlDark * (0.26 + 0.34 * softness));
      }
      if (radRad < 0.011 && fresh > 0.48 && x < 1.15) {
        pinpoint[idx] = Math.min(1, pinpoint[idx] + (1 - x / 1.15) * fresh * 0.88);
      }
      if (feo[idx] > 0.16 && fresh > 0.45 && x < 1.25) {
        feo[idx] = Math.max(0.06, feo[idx] - (1 - x / 1.25) * fresh * 0.36);
      }
    }
  }
}

/**
 * 复杂大中坑内核（带多边形折角、阶梯内崖、中央峰与深层异色挖掘涂布）
 */
function stampComplexCrater(buf, trig, W, H, params) {
  const {
    cx, cy, cz,
    radRad, depth, rimH, peakH,
    overwrite, fresh, softness, darkFloor,
    excavTint = 0.58,
    polyA3, polyP3, polyA5, polyP5, polyA6, polyP6,
    isComplex,
  } = params;

  const { height, feo, ti, freshBuf, cavity, tintBuf, pinpoint } = buf;
  const { sinLatArr, cosLatArr, sinLonArr, cosLonArr } = trig;
  const maxAng = radRad * (isComplex ? 2.45 : 2.15);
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
  const rimWidth = 0.10 + 0.13 * softness;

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

      const polyScale = 1
        + polyA3 * Math.cos(3 * az + polyP3)
        + polyA5 * Math.cos(5 * az + polyP5)
        + polyA6 * Math.cos(6 * az + polyP6);
      const x = (ang * invRad) / polyScale;
      if (x > 2.35) continue;

      const idx = rowOff + col;
      let dh = 0;
      let bowlMask = 0;
      let rimMask = 0;
      let ejectaBlanket = 0;

      if (x < 1.0) {
        if (isComplex) {
          const floorStart = 0.62 - 0.10 * softness;
          const floorFlat = smoothstep(floorStart, 0.98, x);
          const terrace1 = (1 - softness * 0.7) * Math.exp(-Math.pow((x - 0.81) / 0.052, 2)) * 0.085;
          const terrace2 = (1 - softness * 0.7) * Math.exp(-Math.pow((x - 0.91) / 0.038, 2)) * 0.055;
          const rimLift = Math.exp(-Math.pow((x - 1.0) / rimWidth, 2)) * rimH;
          let peak = 0;
          if (peakH > 0 && x < 0.34) {
            const pMod = 0.72 + 0.28 * Math.cos(3 * az + polyP5) + 0.16 * Math.sin(5 * az + polyP3);
            peak = peakH * pMod * Math.exp(-Math.pow(x / 0.15, 2));
          }
          dh = -depth * (1.0 - floorFlat * floorFlat) + (terrace1 + terrace2) * depth + rimLift + peak;
          bowlMask = 1.0 - smoothstep(0.56, 0.98, x);
          rimMask = Math.exp(-Math.pow((x - 0.94) / (0.075 + 0.045 * softness), 2))
            + (peak > 0.008 ? (peak / Math.max(peakH, 0.04)) * 0.52 : 0);
        } else {
          const bowlPow = 2.0 - 0.45 * softness;
          const bowl = 1.0 - Math.pow(x, bowlPow);
          const rimLift = Math.exp(-Math.pow((x - 1.0) / rimWidth, 2)) * rimH;
          dh = -depth * bowl + rimLift;
          bowlMask = bowl;
          rimMask = Math.exp(-Math.pow((x - 0.96) / (0.085 + 0.06 * softness), 2));
        }
      } else {
        const fall = Math.pow(x, -2.85) * (1.0 - smoothstep(1.80, 2.35, x));
        const rimShoulder = Math.exp(-Math.pow((x - 1.0) / (rimWidth * 1.25), 2));
        dh = rimH * (0.64 * rimShoulder + 0.46 * fall);
        rimMask = rimShoulder * 0.82;
        ejectaBlanket = fall * (0.55 + 0.45 * Math.cos(6 * az + polyP6 * 2.1) * Math.sin(5 * az + polyP3));
      }

      const innerClear = smoothstep(1.04, 0.52, x) * overwrite;
      const blanketSoften = smoothstep(2.15, 1.02, x) * smoothstep(0.84, 1.06, x) * overwrite * 0.36;
      const refH = height[idx] * (1 - innerClear - blanketSoften) + baseH * (innerClear + blanketSoften);
      height[idx] = refH + dh;

      if (darkFloor && x < 0.84) {
        const df = smoothstep(0.84, 0.62, x);
        feo[idx] = Math.max(feo[idx], df * 0.88);
        ti[idx] = ti[idx] * (1 - df) + 0.42 * df;
        cavity[idx] = Math.min(1, cavity[idx] + df * 0.56);
        height[idx] = height[idx] * (1 - df * 0.78) + (baseH - depth * 0.85) * (df * 0.78);
      } else if (feo[idx] > 0.16 && fresh > 0.40 && x < 1.55) {
        const pierce = smoothstep(1.55, 0.85, x) * fresh * 0.52;
        feo[idx] = Math.max(0.08, feo[idx] - pierce);
      }

      const bright = rimMask * (0.28 + 0.72 * fresh) * (1 - 0.32 * softness) + ejectaBlanket * 0.66 * fresh;
      freshBuf[idx] = Math.min(1.18, freshBuf[idx] * (1 - innerClear * 0.52) + bright);

      // 大中坑把地下异色岩层铺在坑内和抛射毯上（形成图 1/2 里“浅区嵌蓝斑、暗区砸青环”！）
      const tintReach = clamp((rimMask * 0.65 + ejectaBlanket * 0.88 + bowlMask * 0.42) * (0.35 + 0.65 * fresh), 0, 0.86);
      tintBuf[idx] = tintBuf[idx] * (1 - tintReach) + excavTint * tintReach;

      if (bowlMask > 0.05) {
        cavity[idx] = Math.min(1, cavity[idx] * (1 - innerClear * 0.40) + bowlMask * (0.24 + 0.34 * (1 - fresh * 0.7)));
      }
      if (radRad < 0.015 && fresh > 0.50 && x < 1.25) {
        pinpoint[idx] = Math.min(1, pinpoint[idx] + (1 - x / 1.25) * fresh * 0.86);
      }
    }
  }
}

/**
 * 写入纤细蓬松羽状粉尘云与次级冷青微点（扫过暗海与暖高地形成自然晕染！）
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
  const rayTint = hero.excavTint ?? 0.84;

  // 1. 坑周浓郁毛糙粉尘云团（同步注入年轻冷青冰白微色偏！）
  {
    const haloMax = radRad * (4.8 + 3.2 * hero.rayStrength);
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
        if (ang > haloMax || ang < radRad * 0.82) continue;
        const t = (ang - radRad * 0.82) / (haloMax - radRad * 0.82);
        const dustCloud = valueNoise3(px * 38 + hero.raySeed, sl * 38, pz * 38 - hero.raySeed) * 0.60
          + valueNoise3(px * 88 - 3.1, sl * 88 + 2.7, pz * 88) * 0.40;
        const val = Math.pow(1 - t, 1.75) * smoothstep(0.24, 0.84, dustCloud) * hero.rayStrength * 0.84;
        if (val > 0.01) {
          const idx = rowOff + col;
          rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - val);
          tintBuf[idx] = tintBuf[idx] * (1 - val * 0.65) + rayTint * (val * 0.65);
        }
      }
    }
  }

  // 2. 纤细薄纱羽状长扫痕
  for (let r = 0; r < hero.rayCount; r++) {
    const az = (r / hero.rayCount) * Math.PI * 2 + (rng() - 0.5) * 0.34;
    const diffAvoid = Math.atan2(Math.sin(az - avoidAz), Math.cos(az - avoidAz));
    if (Math.abs(diffAvoid) < 0.56 && rng() < 0.78) continue;

    const isSuperRay = r % 5 === 0;
    const reach = maxReachRad * (isSuperRay ? (0.64 + 0.34 * rng()) : (0.14 + 0.44 * Math.pow(rng(), 1.45)));
    const baseWidth = (0.0055 + 0.0105 * rng()) * (isSuperRay ? 1.02 : 0.85);
    const strength = hero.rayStrength * (isSuperRay ? (0.40 + 0.22 * rng()) : (0.20 + 0.34 * rng()));
    const curveRate = (rng() - 0.5) * 0.20;

    const dx = Math.cos(az) * ex + Math.sin(az) * nx;
    const dy = Math.cos(az) * ey + Math.sin(az) * ny;
    const dz = Math.cos(az) * ez + Math.sin(az) * nz;
    const sx = -Math.sin(az) * ex + Math.cos(az) * nx;
    const sy = -Math.sin(az) * ey + Math.cos(az) * ny;
    const sz = -Math.sin(az) * ez + Math.cos(az) * nz;

    const puffs = Math.max(20, Math.ceil(reach * W * 0.14));
    for (let k = 1; k <= puffs; k++) {
      const t = (k - 0.5 + (rng() - 0.5) * 0.65) / puffs;
      if (t <= 0 || t >= 1) continue;
      if (rng() < 0.22) continue;

      const dist = radRad * 1.1 + t * reach;
      const cosD = Math.cos(dist);
      const sinD = Math.sin(dist);
      const spread = baseWidth * (0.45 + 2.5 * t);
      const lateral = curveRate * t * t * reach * 0.5 + (rng() - 0.5) * spread * 1.55;

      let px = cx * cosD + (dx + sx * lateral) * sinD;
      let py = cy * cosD + (dy + sy * lateral) * sinD;
      let pz = cz * cosD + (dz + sz * lateral) * sinD;
      const pl = Math.hypot(px, py, pz) || 1;
      px /= pl; py /= pl; pz /= pl;

      const env = smoothstep(0.0, 0.09, t) * Math.pow(1 - t, 1.24);
      const puffW = spread * (0.55 + 1.05 * rng());
      const puffAmp = strength * env * (0.26 + 0.74 * rng()) * 0.46;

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
          const speckle = 0.42 + 0.58 * hash3(cc, rr, r * 19 + k);
          const wSoft = Math.pow(1 - d2, 2.1) * speckle;
          const idx = rowOff + cc;
          const add = puffAmp * wSoft;
          rayBuf[idx] = 1 - (1 - rayBuf[idx]) * (1 - clamp(add, 0, 0.58));
          freshBuf[idx] = Math.min(1.1, freshBuf[idx] + add * 0.22);
          tintBuf[idx] = tintBuf[idx] * (1 - add * 0.45) + rayTint * (add * 0.45);
        }
      }

      if (rng() < 0.16 && t > 0.06) {
        const pr = clamp(Math.floor(cRow + (rng() - 0.5) * 4), 0, H - 1);
        const pc = ((Math.floor(cCol + (rng() - 0.5) * 5) % W) + W) % W;
        pinpoint[pr * W + pc] = Math.min(1, pinpoint[pr * W + pc] + 0.45 + 0.55 * rng());
        tintBuf[pr * W + pc] = Math.min(1, tintBuf[pr * W + pc] * 0.4 + 0.6 * rayTint);
      }
    }
  }
}

/**
 * V6 4 维物理矿物演化烘焙器
 */
function bakeLunarEvolutionMaps(THREE, config = {}) {
  const W = config.width || 1536;
  const H = config.height || 768;
  const seed = config.seed ?? 0x4c554e46;
  const cacheKey = `${config.preset || 'sol-moon-v6'}:${seed}:${W}x${H}`;
  if (BAKED_CACHE.has(cacheKey)) {
    return BAKED_CACHE.get(cacheKey);
  }

  const N = W * H;
  const height = new Float32Array(N);
  const feo = new Float32Array(N);      // 维度 1：铁镁过渡度（连续 0→1，含中间苏长岩/过渡高地！）
  const ti = new Float32Array(N);       // 维度 2：钛含量（0 低钛赤棕 ↔ 1 高钛深钢蓝）
  const freshBuf = new Float32Array(N); // 维度 3：新鲜翻土 / 太空风化年轻度（高=冰青白，低=老化暖麦金）
  const cavity = new Float32Array(N);   // 坑底深槽
  const tintBuf = new Float32Array(N);  // 维度 4：深层异色挖掘编码（0=暖红陶土铁锈, 0.5=中性, 1=冷冰青蓝！）
  const pinpoint = new Float32Array(N); // 1–2px 针尖亮白/冰青微坑星尘
  const rayBuf = new Float32Array(N);   // 蓬松羽状粉尘射线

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

  // ------------------------------------------------------------------
  // 阶段 0：古高地多尺度角砾丘陵 + 多级铁镁与冷暖地质地体基底
  // ------------------------------------------------------------------
  for (let r = 0; r < H; r++) {
    const py = sinLatArr[r];
    const cl = cosLatArr[r];
    const rowOff = r * W;
    for (let c = 0; c < W; c++) {
      const px = cl * sinLonArr[c];
      const pz = cl * cosLonArr[c];
      const idx = rowOff + c;
      const nLow = valueNoise3(px * 2.5 + 3.2, py * 2.5 - 1.4, pz * 2.5 + 5.1);
      const nMid = valueNoise3(px * 13.5 + 1.1, py * 13.5 + 6.3, pz * 13.5 - 2.8);
      const nHi = valueNoise3(px * 38.0 - 4.2, py * 38.0 + 2.9, pz * 38.0 + 8.4);
      const macro = 0.20 - 0.08 * pz - 0.04 * py + 0.14 * (nLow - 0.5);
      const hilly = (nMid - 0.5) * 0.072 + (nHi - 0.5) * 0.040;
      height[idx] = macro + hilly;

      // 高地本身也存在丰富的铁镁梯度（0.04–0.32：亮斜长岩 vs 半暗苏长岩过渡带，不再铁板一片白！）
      const hlFeoPatch = fbm3Fast(px * 4.4 + 8.1, py * 4.4 - 3.6, pz * 4.4 + 2.2);
      feo[idx] = clamp(0.05 + smoothstep(0.32, 0.88, hlFeoPatch) * 0.26, 0.02, 0.36);

      // 基底钛与异色矿脉微起伏（给浅淡高地预埋细腻的冷青/暖陶底色波纹）
      const mineralWave = fbm3Fast(px * 5.2 - 4.7, py * 5.2 + 9.3, pz * 5.2 - 1.8);
      const fineTint = valueNoise3(px * 18.0 + 6.2, py * 18.0 - 2.4, pz * 18.0 + 4.1);
      ti[idx] = clamp(0.22 + 0.52 * mineralWave, 0.05, 0.92);
      tintBuf[idx] = clamp(0.42 + (mineralWave - 0.5) * 0.38 + (fineTint - 0.5) * 0.24, 0.08, 0.92);
      cavity[idx] = smoothstep(0.40, 0.85, 1 - nMid) * 0.24;
    }
  }

  // ------------------------------------------------------------------
  // 阶段 1：~11,500 座前月海饱和撞击高地（每座坑带独立深层异色挖掘 excavTint！）
  // ------------------------------------------------------------------
  const makeComplexBatch = (radMin, radMax, powExp, count, softRange, depthScale, freshRange, overwriteBase) => {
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
      const isComplex = radDeg >= 1.65;
      const softness = softRange[0] + (softRange[1] - softRange[0]) * rng();
      const erosionMul = 1.0 - 0.56 * softness;
      const baseDepth = isComplex
        ? (0.10 + 0.11 * Math.sqrt(radDeg / 5.0))
        : (0.042 + 0.095 * (radDeg / 1.65));
      const depth = baseDepth * depthScale * erosionMul * (0.72 + 0.56 * rng());
      const rimH = depth * (isComplex ? (0.56 + 0.22 * rng()) : (0.50 + 0.24 * rng()));
      const peakH = isComplex && radDeg > 2.3 && softness < 0.55 && rng() < 0.62 ? depth * (0.34 + 0.24 * rng()) : 0;
      const fresh = (freshRange[0] + (freshRange[1] - freshRange[0]) * Math.pow(rng(), 1.5)) * (1 - 0.58 * softness);
      // 物理规则：越年轻的坑越容易翻出冷冰青蓝新鲜岩层(>0.68)，越古老的坑倾向暖陶/铁褐(<0.42)！
      const excavTint = fresh > 0.22
        ? (0.62 + 0.36 * rng())
        : (0.18 + 0.42 * rng());

      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz,
        radRad, depth, rimH, peakH,
        overwrite: overwriteBase * (0.62 + 0.38 * rng()),
        fresh,
        softness,
        darkFloor: false,
        excavTint,
        polyA3: (rng() - 0.5) * (0.095 + 0.04 * softness), polyP3: rng() * Math.PI * 2,
        polyA5: (rng() - 0.5) * 0.068, polyP5: rng() * Math.PI * 2,
        polyA6: (rng() - 0.5) * 0.052, polyP6: rng() * Math.PI * 2,
        isComplex,
      });
    }
  };

  const makeFastMicroBatch = (radMin, radMax, powExp, count, softRange, depthScale, freshRange, overwriteBase) => {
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
      const softness = softRange[0] + (softRange[1] - softRange[0]) * rng();
      const depth = (0.028 + 0.070 * (radDeg / 1.1)) * depthScale * (1 - 0.52 * softness) * (0.7 + 0.6 * rng());
      const rimH = depth * (0.50 + 0.25 * rng());
      const fresh = (freshRange[0] + (freshRange[1] - freshRange[0]) * Math.pow(rng(), 1.5)) * (1 - 0.52 * softness);
      const excavTint = fresh > 0.26
        ? (0.64 + 0.34 * rng())
        : (0.20 + 0.44 * rng());

      stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, radRad, depth, rimH, overwriteBase, fresh, softness, excavTint);
    }
  };

  makeComplexBatch(3.4, 9.0, 2.2, 95, [0.55, 0.95], 0.92, [0.04, 0.18], 0.74);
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
      softness: 0.45,
      darkFloor: false,
      excavTint: hero.excavTint,
      polyA3: 0.06, polyP3: 0.9, polyA5: -0.045, polyP5: 2.4, polyA6: 0.032, polyP6: 1.1,
      isComplex: true,
    });
  }
  makeComplexBatch(1.35, 3.4, 1.9, 460, [0.32, 0.90], 0.90, [0.08, 0.34], 0.70);
  makeFastMicroBatch(0.58, 1.38, 1.7, 2600, [0.22, 0.86], 0.92, [0.12, 0.46], 0.64);
  makeFastMicroBatch(0.22, 0.60, 1.5, 8400, [0.14, 0.82], 0.90, [0.16, 0.56], 0.54);

  // ------------------------------------------------------------------
  // 阶段 2：巨型撞击盆地 + 多级铁镁过渡浅滩 + 多期冷暖玄武薄流（彻底消灭色块剪纸感！）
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
    };
  });

  for (let bi = 0; bi < preparedBasins.length; bi++) {
    const b = preparedBasins[bi];
    const maxScale = Math.max(b.sx, b.sy);
    const maxAng = b.radRad * maxScale * (b.multiRing ? 1.85 : 1.62);
    const latC = Math.asin(clamp(b.cy, -1, 1));
    const lonC = Math.atan2(b.cx, b.cz);
    const rowMin = Math.max(0, Math.floor((Math.max(-Math.PI * 0.5, latC - maxAng) / Math.PI + 0.5) * H));
    const rowMax = Math.min(H - 1, Math.ceil((Math.min(Math.PI * 0.5, latC + maxAng) / Math.PI + 0.5) * H));
    const cosMax = Math.cos(maxAng);
    const jagged = b.coastJagged ?? 0.40;
    const feoTarget = b.feoDepth ?? 0.85;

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

        const coastFbm = fbm3Fast(px * 6.8 + b.phaseA, py * 6.8 - b.phaseB, pz * 6.8 + 2.3) - 0.5;
        const coastFine = (valueNoise3(px * 26 - b.phaseB, py * 26 + b.phaseA, pz * 26) - 0.5) * 0.14;
        const lobeMod = 1.0 + 0.08 * Math.cos(b.lobes * az + b.phaseA) + 0.045 * Math.sin((b.lobes + 2) * az + b.phaseB) + coastFbm * jagged + coastFine;
        const s = scaledDist / (b.radRad * Math.max(0.55, lobeMod));
        if (s > (b.multiRing ? 1.82 : 1.56)) continue;

        const idx = rowOff + col;
        const hOld = height[idx];

        // 1. 盆地外沿弧形环形山脉墙
        if (b.rim > 0 && s > 0.86 && s < 1.38) {
          let arcMask = 0.40 + 0.60 * smoothstep(0.15, 0.85, 0.5 + 0.5 * Math.cos(2 * az + b.phaseB));
          if (b.hasRimBias) {
            const align = (dx * b.rbx + dy * b.rby + dz * b.rbz) / Math.max(1e-5, Math.hypot(dx, dy, dz));
            arcMask = Math.max(arcMask * 0.28, smoothstep(-0.12, 0.72, align));
          }
          const peakJitter = 0.48 + 0.52 * fbm3Fast(px * 22 + b.phaseA, py * 22, pz * 22 + b.phaseB);
          const ridgeProf = Math.exp(-Math.pow((s - 1.05) / 0.10, 2));
          height[idx] += b.rim * ridgeProf * arcMask * b.rimArc * peakJitter;
          if (b.multiRing) {
            const outerRing = Math.exp(-Math.pow((s - 1.44) / 0.085, 2));
            height[idx] += b.rim * 0.68 * outerRing * peakJitter;
          }
        }

        // 2. 盆地深挖 + 宽幅中间过渡浅滩带（消除非黑即白！）+ 多期薄层冷暖熔岩流
        if (s < 1.28) {
          if (b.subtleBasin) {
            const bc = 1 - smoothstep(0.84, 1.04, s);
            height[idx] -= 0.10 * bc;
            feo[idx] = Math.max(feo[idx], bc * 0.30);
            continue;
          }
          const shoalNoise = fbm3Fast(px * 14.5 + b.phaseB, py * 14.5 + 1.9, pz * 14.5 - b.phaseA);
          const basinCore = 1.0 - smoothstep(0.74, 1.05, s + (shoalNoise - 0.5) * 0.28);
          const islandCut = smoothstep(0.66, 0.86, shoalNoise) * smoothstep(0.30, 0.92, s) * (jagged > 0.44 ? 0.68 : 0.28);

          const excavatedH = hOld - 0.42 * smoothstep(1.06, 0.72, s);
          const peakProtrude = smoothstep(0.11, 0.30, excavatedH - b.lava) * smoothstep(0.42, 0.96, s);
          const flood = clamp(basinCore * (1.0 - peakProtrude * 0.86) * (1.0 - islandCut), 0, 1);

          // 宽幅外围过渡浅滩与苏长岩混杂晕染（s ∈ [0.85, 1.26]，自然粘合亮高地与暗月海！）
          const marginStain = (1 - smoothstep(0.86, 1.26, s)) * smoothstep(0.34, 0.82, shoalNoise) * (0.42 * feoTarget);
          if (marginStain > 0.01 && flood < 0.45) {
            feo[idx] = Math.max(feo[idx], marginStain);
            ti[idx] = ti[idx] * (1 - marginStain * 0.6) + b.ti * (marginStain * 0.6);
          }

          if (flood > 0.01) {
            const wAngle = s * 9.5 + (valueNoise3(px * 7.5 + b.phaseA, py * 7.5, pz * 7.5) - 0.5) * 2.2;
            const wrinkle = Math.exp(-Math.pow(Math.sin(wAngle) / 0.16, 2)) * smoothstep(0.32, 0.76, s) * (1 - smoothstep(0.84, 0.96, s)) * 0.014;
            const ghostCarry = clamp(excavatedH - b.lava, -0.16, 0.14) * 0.10;
            const targetH = b.lava + ghostCarry + wrinkle;
            height[idx] = hOld * (1 - flood) + targetH * flood;

            // 用连续 FeO 深度替代硬 1.0 贴块（边缘和孤岛自然呈 0.45–0.75 中间灰褐/紫灰过渡！）
            const flowDepthJitter = 0.82 + 0.34 * fbm3Fast(px * 9.0 + b.phaseA, py * 9.0, pz * 9.0 - b.phaseB);
            const targetFeo = clamp(feoTarget * flowDepthJitter, 0.38, 0.98);
            feo[idx] = clamp(feo[idx] * (1 - flood) + targetFeo * flood, 0, 1);
            freshBuf[idx] *= 1 - flood * 0.88;
            cavity[idx] *= 1 - flood * 0.76;

            // 多期交错薄层熔岩流钛分布（绝非整盆单色！）
            const flowPatch = fbm3Fast(px * 7.4 + b.phaseB, py * 7.4 - b.phaseA, pz * 7.4 + 4.2);
            const localTi = clamp(b.ti + (flowPatch - 0.5) * 0.46, 0.03, 0.98);
            const chemBlend = smoothstep(0.10, 0.48, flood);
            ti[idx] = ti[idx] * (1 - chemBlend) + localTi * chemBlend;
            // 月海内部也保留微弱的深层色相起伏
            tintBuf[idx] = tintBuf[idx] * (1 - chemBlend * 0.75) + (0.35 + 0.35 * localTi) * (chemBlend * 0.75);
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 阶段 2B：写入真实矿物地质省（在浅淡高地中嵌入冷冰青蓝翻土区、暖陶土红褐区、北极冰青高地！）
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
        const patchN = fbm3Fast(px * 9.2 + pi * 3.7, py * 9.2 - pi * 2.1, pz * 9.2 + 5.4);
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
  // 阶段 3：后月海年轻穿透坑（在蓝/棕月海中翻出冰青蓝小环！）+ 复杂主坑 + 羽状粉尘云 + 针尖微坑
  // ------------------------------------------------------------------
  for (let i = 0; i < 680; i++) {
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
    if (inMare && rng() > 0.34) continue;

    const radDeg = inMare
      ? (0.18 + 0.82 * Math.pow(rng(), 2.3))
      : (0.26 + 1.65 * Math.pow(rng(), 2.1));
    const isComplex = radDeg >= 1.40;
    const depth = (0.086 + 0.102 * (radDeg / 1.5)) * (0.80 + 0.40 * rng());
    const freshVal = 0.58 + 0.42 * rng();
    // 年轻后月海坑与高地新坑：72% 泛冷冰青蓝（还原图 1/2 静海与暖高地里闪耀的冷青小坑！），28% 泛暖金银白
    const excavTint = rng() < 0.72 ? (0.76 + 0.22 * rng()) : (0.30 + 0.24 * rng());

    if (radDeg < 0.72) {
      stampMicroCraterFast(buf, trig, W, H, cx, cy, cz, (radDeg * Math.PI) / 180, depth, depth * 0.62, 0.88, freshVal, 0.12, excavTint);
    } else {
      stampComplexCrater(buf, trig, W, H, {
        cx, cy, cz,
        radRad: (radDeg * Math.PI) / 180,
        depth,
        rimH: depth * 0.62,
        peakH: isComplex ? depth * 0.36 : 0,
        overwrite: 0.90,
        fresh: freshVal,
        softness: 0.08 + 0.20 * rng(),
        darkFloor: false,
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
      softness: hero.darkFloor ? 0.24 : 0.08,
      darkFloor: Boolean(hero.darkFloor),
      excavTint: hero.excavTint,
      polyA3: 0.052, polyP3: hero.raySeed * 0.31,
      polyA5: 0.038, polyP5: hero.raySeed * 0.77,
      polyA6: 0.026, polyP6: hero.raySeed * 1.19,
      isComplex: true,
    });
    stampFeatheryEjectaRays(buf, W, H, hero);
  }

  // 全星 ~4200 颗 1–2 px 针尖新鲜微坑星尘（同步赋予冷青蓝/暖白微色偏，让暗海与暖高地都浮现图 2 级星点！）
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
    if (inMare && rng() > 0.16) continue;
    const amp = (0.30 + 0.70 * Math.pow(rng(), 1.55)) * (inMare ? 0.78 : 1.0);
    pinpoint[idx] = Math.min(1, pinpoint[idx] + amp);
    if (rng() < 0.62) {
      tintBuf[idx] = clamp(tintBuf[idx] * 0.45 + 0.55 * (0.78 + 0.20 * rng()), 0, 1);
    }
    const halo = amp * 0.36;
    const cL = (col - 1 + W) % W;
    const cR = (col + 1) % W;
    pinpoint[row * W + cL] = Math.min(1, pinpoint[row * W + cL] + halo);
    pinpoint[row * W + cR] = Math.min(1, pinpoint[row * W + cR] + halo);
    if (row > 0) pinpoint[(row - 1) * W + col] = Math.min(1, pinpoint[(row - 1) * W + col] + halo);
    if (row < H - 1) pinpoint[(row + 1) * W + col] = Math.min(1, pinpoint[(row + 1) * W + col] + halo);
  }

  // ------------------------------------------------------------------
  // 阶段 4：打包 8 通道高精贴图（HalfFloat topoTex + RGBA8 detailTex）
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

  // 数学严格完备零黑点 GPU 无限分辨率高频微撞击坑层
  // 证明：center ∈ [0.30, 0.70], maxR <= 0.278 => 0.70 + 0.278 = 0.978 < 1.0，100% 永不越出 3x3x3 搜索域跳变！
  // 返回 vec4(heightDelta, brightRim, darkFloor, coolFreshMask)
  vec4 microCraterLayer(vec3 p, float freq) {
    vec3 q = p * freq;
    vec3 g = floor(q);
    vec3 f = fract(q);
    float hSum = 0.0;
    float rimSum = 0.0;
    float darkSum = 0.0;
    float coolSum = 0.0;
    for (int z = -1; z <= 1; z++) {
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec3 o = vec3(float(x), float(y), float(z));
          vec3 cell = g + o;
          vec3 r = h33(cell);
          if (r.z < 0.34) continue;
          vec3 diff = o + 0.30 + 0.40 * r - f;
          float d = length(diff);
          float rad = 0.10 + 0.11 * fract(r.x * 7.3);
          float maxR = rad * 1.30;
          if (d < maxR) {
            float u = d / rad;
            // 边界三次平滑归零，保证 C1 连续、彻底消灭有限差分黑点！
            float edgeZero = smoothstep(1.30, 1.02, u);
            float isCoolYoung = smoothstep(0.58, 0.92, fract(r.y * 5.7));
            if (u < 1.0) {
              float bowl = (1.0 - u * u) * (1.0 - u * u * 0.25);
              float rim = exp(-pow((u - 0.92) / 0.16, 2.0));
              hSum += (-0.70 * bowl + 0.38 * rim) * rad;
              float rVal = rim * (0.42 + 0.58 * r.y);
              rimSum = max(rimSum, rVal);
              darkSum = max(darkSum, bowl * (0.40 + 0.52 * (1.0 - r.y)));
              coolSum = max(coolSum, rVal * isCoolYoung);
            } else {
              float rimOut = exp(-pow((u - 1.0) / 0.18, 2.0)) * edgeZero;
              hSum += 0.32 * rimOut * rad;
              float rVal = rimOut * 0.68 * (0.42 + 0.58 * r.y);
              rimSum = max(rimSum, rVal);
              coolSum = max(coolSum, rVal * isCoolYoung);
            }
          }
        }
      }
    }
    return vec4(hSum, rimSum, darkSum, coolSum);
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
    float excavTint = det.g; // 0=暖红陶土铁锈, 0.5=中性, 1=冷冰青蓝新鲜翻土
    float pinpointBright = det.b;
    float rayFilament = det.a;

    // 1. 多频 3D 球面嵌套微色斑与风化壤（打破粗糙大色块的核心：中/细/超细 3 频独立色相流动！）
    float pxSpan = clamp(length(fwidth(p)) * 0.55, 0.0009, 0.0055);
    float hiFade = 1.0 - smoothstep(0.0026, 0.0064, pxSpan);

    // 3 组彼此解耦的 3D 矿物斑驳噪声（不同种子/偏移，让颜色与亮度不再同步死锁！）
    float broadMottle = n3(p * 10.5 + vec3(3.1, 7.4, 2.8));
    float midColorPatch = n3(p * 17.5 + vec3(11.3, -4.6, 8.2));
    float fineSpot = n3(p * 38.0 + vec3(4.2, 1.7, 8.9));
    float fineHueSpot = n3(p * 46.0 - vec3(9.4, 6.1, -3.5));
    float microMottle = n3(p * 98.0 - vec3(6.1, 3.4, 2.2));
    float ultraPowder = n3(p * 220.0 + vec3(9.3, 5.1, 7.6)) * hiFade + 0.5 * (1.0 - hiFade);
    float mineralDust = broadMottle * 0.18 + fineSpot * 0.30 + microMottle * 0.30 + ultraPowder * 0.22;

    // 2. 零黑点 GPU 高频微坑层（同时产出微坑白环、暗底与冷冰青蓝新鲜翻土微环！）
    vec4 mcA = microCraterLayer(p, 58.0);
    vec4 mcB = hiFade > 0.05 ? microCraterLayer(p + vec3(2.7, -1.9, 4.3), 118.0) * hiFade : vec4(0.0);
    float mareSmooth = smoothstep(0.42, 0.82, feoRaw);
    float microCraterMask = 1.0 - 0.84 * mareSmooth;
    float mcRim = clamp(mcA.y * 0.65 + mcB.y * 0.55, 0.0, 1.0) * microCraterMask;
    float mcDark = clamp(mcA.z * 0.65 + mcB.z * 0.55, 0.0, 1.0) * microCraterMask;
    // 注意：即使是暗月海里也会有零星穿透微坑泛出冰青蓝微点！
    float mcCool = clamp(mcA.w * 0.72 + mcB.w * 0.60, 0.0, 1.0) * (1.0 - 0.65 * mareSmooth);

    // 3. 精确球面切空间 4 点中心差分法线
    vec3 east, north;
    tangentFrame(p, east, north);
    float eps = max(pxSpan, 0.00140);
    float hE = sampleHeight(normalize(p + east * eps));
    float hW = sampleHeight(normalize(p - east * eps));
    float hN = sampleHeight(normalize(p + north * eps));
    float hS = sampleHeight(normalize(p - north * eps));
    vec3 grad = (east * (hE - hW) + north * (hN - hS)) / (2.0 * eps);

    // 安全叠加零黑点微坑坡度 + 超细石粉微噪
    float mEps = 0.0015;
    float mcE = microCraterLayer(normalize(p + east * mEps), 58.0).x;
    float mcN = microCraterLayer(normalize(p + north * mEps), 58.0).x;
    vec2 mcDiff = clamp(vec2(mcE - mcA.x, mcN - mcA.x) / mEps, vec2(-12.0), vec2(12.0));
    grad += (east * mcDiff.x + north * mcDiff.y) * (0.044 * microCraterMask * (0.55 + 0.45 * hiFade));
    float microSlopeE = (n3((p + east * 0.0028) * 155.0) - n3((p - east * 0.0028) * 155.0));
    float microSlopeN = (n3((p + north * 0.0028) * 155.0) - n3((p - north * 0.0028) * 155.0));
    grad += (east * microSlopeE + north * microSlopeN) * (1.0 - 0.84 * mareSmooth) * 1.25 * hiFade;

    float mu = dot(p, L);
    float nv = max(0.025, dot(p, V));
    float rakingFactor = mix(0.18, 1.15, 1.0 - smoothstep(0.02, 0.52, max(0.0, mu)));
    float gradLen = length(grad);
    vec3 clampedGrad = gradLen > 1e-5 ? grad * min(gradLen, 20.0) / gradLen : vec3(0.0);
    vec3 nDet = normalize(p - clampedGrad * (uHeightScale * 1.38 * rakingFactor));

    // 4. 14 步太阳方向球面高度场自投影（Horizon Raymarching）
    float castShadow = 1.0;
    if (mu > -0.05 && mu < 0.62) {
      vec3 sunTangRaw = L - p * mu;
      float sunTangLen = length(sunTangRaw);
      if (sunTangLen > 1e-4) {
        vec3 sunTang = sunTangRaw / sunTangLen;
        float tanElev = max(-0.032, mu) / max(0.04, sunTangLen);
        float jitter = ign(gl_FragCoord.xy);
        float maxOcc = 0.0;
        for (int k = 1; k <= 14; k++) {
          float fk = (float(k) - 0.55 + jitter * 0.55) / 14.0;
          float s = 0.0011 + 0.032 * fk * fk;
          vec3 pStep = normalize(p + sunTang * s);
          float hStep = sampleHeight(pStep);
          float rayH = h0 + (tanElev * s + 0.5 * s * s) / max(0.001, uHeightScale);
          float penumbra = 0.013 + s * 0.68;
          float occ = (hStep - rayH) / penumbra;
          maxOcc = max(maxOcc, occ);
        }
        float shadowBandFade = 1.0 - smoothstep(0.36, 0.62, mu);
        castShadow = 1.0 - smoothstep(0.02, 0.88, maxOcc) * shadowBandFade;
      }
    }

    // =========================================================================
    // 5. V6 核心：4 维物理矿物色彩合成器（浅淡中有冷青与暖陶，深暗中有炭灰与异色流！）
    // =========================================================================
    float boost = (uViewMode == 1) ? 0.14 : uMineralBoost;

    // 海岸线与过渡带高频碎化：让 FeO 在任何尺度下都有极细碎的岩层犬牙交错
    float feo = clamp(feoRaw + (fineSpot - 0.5) * 0.16 + (midColorPatch - 0.5) * 0.10, 0.0, 1.0);
    // 综合深层挖掘色偏 + 多频微色斑（<0.45 暖陶土红褐, >0.60 冷冰青蓝！）
    float localTint = clamp(excavTint + (midColorPatch - 0.5) * 0.28 + (fineHueSpot - 0.5) * 0.24, 0.0, 1.0);

    // --- 5A. 浅淡高地 4 组独立矿物质谱（彻底告别单调米白，精准复刻图 1/2 浅淡中的斑斓细腻！） ---
    vec3 hlWarmWheat   = vec3(0.495, 0.378, 0.262); // 老化暖麦金/古铜斜长岩主骨（图 2 右下神韵！）
    vec3 hlRoseTerra   = vec3(0.435, 0.312, 0.248); // 暖玫瑰陶土红褐 / KREEP 富铁高地（危海周边/亚平宁）
    vec3 hlSilverGrey  = vec3(0.415, 0.408, 0.402); // 中性冷银灰斜长岩
    vec3 hlIceCyan     = vec3(0.365, 0.448, 0.525); // 浅淡高地里最惊艳的「冷冰青蓝 / 天青」新鲜翻土斑！

    // 按 localTint 和细频微色斑把 4 种高地矿物色自然织成一体：
    vec3 highlandCol = mix(hlWarmWheat, hlSilverGrey, smoothstep(0.34, 0.68, localTint));
    // 暖陶土红褐细脉渗入（<0.42 区域出现迷人的淡铁锈/玫瑰褐！）
    float terraMask = smoothstep(0.46, 0.14, localTint) * (0.45 + 0.55 * midColorPatch);
    highlandCol = mix(highlandCol, hlRoseTerra, terraMask * 0.72);
    // 冷冰青蓝新鲜翻土斑嵌入暖麦金高地（>0.58 区域与年轻翻土区自然浮现图 1/2 级冰青色！）
    float cyanSpotMask = smoothstep(0.56, 0.88, localTint) * (0.38 + 0.62 * fineHueSpot);
    highlandCol = mix(highlandCol, hlIceCyan, clamp(cyanSpotMask * 0.85, 0.0, 0.82));

    vec3 hlNeutral = vec3(0.415, 0.408, 0.398);
    highlandCol = mix(hlNeutral, highlandCol, 0.18 + 0.82 * boost);
    highlandCol *= 0.70 + 0.52 * mineralDust;

    // --- 5B. 中间过渡地体（FeO ∈ [0.22, 0.62]：苏长岩灰褐 × 暖铁锈浅滩 × 浅紫灰混杂带！） ---
    // 彻底填平亮高地和暗月海之间的断层，还原图 2 左中、正中、危海边那种丰富柔和的中间过渡调！
    vec3 transWarmRust = vec3(0.285, 0.205, 0.162); // 暖铁锈过渡浅滩（风暴洋周边/亚平宁坡）
    vec3 transDustGrey = vec3(0.245, 0.238, 0.242); // 柔紫灰/铅灰混杂带（哥白尼晕与中央过渡高地）
    vec3 transSlateBlu = vec3(0.185, 0.228, 0.288); // 青灰浅滩（静海与亮高地之间的细腻过渡！）
    float transTi = clamp(tiRaw * 0.65 + localTint * 0.35 + (fineHueSpot - 0.5) * 0.22, 0.0, 1.0);
    vec3 transCol = mix(transWarmRust, transDustGrey, smoothstep(0.20, 0.54, transTi));
    transCol = mix(transCol, transSlateBlu, smoothstep(0.52, 0.86, transTi));
    transCol = mix(vec3(0.245, 0.242, 0.240), transCol, 0.18 + 0.82 * boost);
    transCol *= 0.78 + 0.42 * mineralDust;

    // --- 5C. 深暗玄武岩月海（FeO > 0.62：多期薄层流舌，深铁锈赤铜 × 深炭紫灰 × 高贵钢靛蓝！） ---
    float mareDepthVar = n3(p * 9.0 + vec3(6.4, 2.2, 8.7)) * 0.50 + fineSpot * 0.50;
    float mareFlowWave = n3(p * 14.0 - vec3(3.2, 8.5, 1.7));
    vec3 mareRustCopper = vec3(0.182, 0.118, 0.086); // 风暴洋/雨海最迷人的深铁锈赤铜褐！
    vec3 mareBronzeAsh  = vec3(0.138, 0.116, 0.104); // 澄海深沉内敛的灰褐古铜（彻底告别亮泥棕！）
    vec3 mareCharcoal   = vec3(0.104, 0.106, 0.118); // 深炭紫灰核心（危海/暗斑）
    vec3 mareSteelBlue  = vec3(0.086, 0.122, 0.182); // 静海高钛深钢靛蓝（沉稳深邃！）
    vec3 mareDeepIndigo = vec3(0.074, 0.092, 0.156); // 浓钛深紫蓝核心（静海局部浓斑）

    float effTi = clamp(tiRaw * 0.78 + mareFlowWave * 0.28 - 0.06 + (fineHueSpot - 0.5) * 0.18, 0.0, 1.0);
    vec3 mareMineral = mix(mareRustCopper, mareBronzeAsh, smoothstep(0.08, 0.30, effTi));
    mareMineral = mix(mareMineral, mareCharcoal, smoothstep(0.28, 0.54, effTi));
    mareMineral = mix(mareMineral, mareSteelBlue, smoothstep(0.52, 0.80, effTi));
    mareMineral = mix(mareMineral, mareDeepIndigo, smoothstep(0.80, 0.98, effTi) * (0.4 + 0.6 * (1.0 - mareDepthVar)));
    // 月海内部浓暗流斑与轻微暖灰尘微变
    mareMineral = mix(mareMineral * 0.72, mareMineral * 1.18, smoothstep(0.16, 0.84, mareDepthVar));
    vec3 mareCol = mix(vec3(0.118, 0.118, 0.122), mareMineral, 0.16 + 0.84 * boost);
    mareCol *= 0.82 + 0.34 * (microMottle * 0.6 + fineSpot * 0.4);

    // --- 5D. 三段连续 FeO 物理混合（高地 ↔ 中间过渡地体 ↔ 深玄武月海，丝滑且破碎！） ---
    float wTrans = smoothstep(0.16, 0.44, feo);
    float wMare  = smoothstep(0.46, 0.80, feo);
    vec3 albedo = mix(highlandCol, transCol, wTrans);
    albedo = mix(albedo, mareCol, wMare);

    // --- 5E. 撞击坑反照率与“浅中有蓝/暖、暗中有青环”精细微雕 ---
    // 老坑暗底（高地密布可见暗坑纹理）
    albedo *= 1.0 - 0.28 * clamp(cavityDark + mcDark * 0.40, 0.0, 1.0) * (1.0 - 0.55 * wMare);

    // 新鲜坑壁亮环与翻土毯：按 localTint 实时区分「暖象牙白老翻土」与「冰青天蓝新鲜翻土」！！
    vec3 freshWarm = vec3(0.68, 0.63, 0.56);
    vec3 freshCyan = vec3(0.58, 0.71, 0.82); // 图 1/2 暖金高地与蓝海里闪耀的冰青蓝坑环！
    vec3 freshPure = vec3(0.76, 0.78, 0.81);
    vec3 freshColor = mix(freshWarm, freshCyan, smoothstep(0.48, 0.86, localTint) * boost);
    freshColor = mix(freshColor, freshPure, smoothstep(0.72, 1.05, fresh));

    float wallMask = clamp(fresh * (0.40 + 0.28 * microMottle) + mcRim * 0.34, 0.0, 0.70);
    albedo = mix(albedo, freshColor, wallMask);

    // GPU 级年轻冰青蓝小坑光环（把图 2 暖高地和静海里那种零星清透的冰青微环点缀到位！）
    albedo = mix(albedo, mix(vec3(0.70, 0.72, 0.74), vec3(0.54, 0.72, 0.86), boost), mcCool * 0.46);

    // 纤细轻盈的半透明粉尘射线（带一丝淡银青，轻扫过暗蓝/暗棕月海自然透出底色）
    float rayTex = rayFilament * (0.44 + 0.72 * (fineSpot * 0.42 + microMottle * 0.58));
    vec3 rayDust = mix(vec3(0.70, 0.68, 0.65), vec3(0.70, 0.76, 0.83), 0.56 * boost * smoothstep(0.45, 0.90, localTint));
    float rayAlpha = clamp(rayTex * mix(0.56, 0.48, wMare), 0.0, 0.64);
    albedo = mix(albedo, rayDust, rayAlpha);

    // 满球 1–2 px 针尖新鲜微坑星尘（冷青白星点与暖白星点自然混排！）
    float gpuPinpoint = smoothstep(0.87, 0.96, n3(p * 170.0 + vec3(1.7, 8.2, 3.4))) * hiFade * mix(0.46, 0.10, wMare);
    float pin = clamp(pinpointBright * 0.72 + gpuPinpoint, 0.0, 0.82);
    vec3 pinCol = mix(vec3(0.84, 0.82, 0.80), vec3(0.74, 0.86, 0.95), smoothstep(0.55, 0.85, localTint) * boost);
    albedo = mix(albedo, pinCol, pin);

    // 6. 无大气月壤 Hapke / Lommel-Seeliger 平盘太空光学
    float nl = max(0.0, dot(nDet, L));
    float nlMacro = max(0.0, mu);
    float ls = nl / max(0.024, nl + 0.76 * nv);
    float lsMacro = nlMacro / max(0.024, nlMacro + 0.76 * nv);
    float phaseCos = max(0.0, dot(L, V));
    float oppSurge = 1.0 + 0.14 * pow(phaseCos, 5.0);

    float termCut = smoothstep(-0.022, 0.036, mu);
    float limbCraterPop = smoothstep(0.28, 0.02, mu) * max(0.0, nl - nlMacro) * 0.44;

    float direct = (0.78 * ls + 0.20 * nl + 0.05 * lsMacro + limbCraterPop) * oppSurge * castShadow * termCut;
    vec3 litCol = albedo * uStarTint * (direct * 1.54);

    // 7. 柔和优雅的冷灰母星地照夜面
    float nightMask = 1.0 - smoothstep(-0.05, 0.14, mu);
    vec3 nightBase = mix(vec3(0.13, 0.135, 0.148), albedo, 0.68);
    vec3 earthshineCol = nightBase * vec3(0.82, 0.87, 0.96) * uEarthshine * (0.48 + 0.52 * nv) * nightMask;

    vec3 col = litCol + earthshineCol;

    if (uViewMode == 2) {
      col = albedo * (0.90 + 0.10 * nv);
    } else if (uViewMode == 3) {
      float hn = clamp((h0 + 0.36) / 0.96, 0.0, 1.0);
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
    uHeightScale: { value: config.heightScale ?? 0.0064 },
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
    preset: 'sol-moon-lro-mineral-v6',
    seed: options.seed ?? 0x4c554e46,
    width: options.width ?? 1536,
    height: options.height ?? 768,
    mineralBoost: options.mineralBoost ?? 1.0,
    earthshine: options.earthshine ?? 0.088,
    heightScale: options.heightScale ?? 0.0064,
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
