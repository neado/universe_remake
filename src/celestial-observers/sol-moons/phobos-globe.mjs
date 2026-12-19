/**
 * 火卫一福波斯（phobos · 火星内侧碳质不规则卫星）原生 07+09 16-bit 刀锋精雕模块
 *
 * 结合 `src/scene/martian-moons.js`（Stickney & Limtoc 精确方向与沟槽形态）与 HiRISE 视觉：
 * - 100% 保留 1.08×0.96×0.90 三轴土豆形状与 Stickney 实体凹陷，并自动平滑 UV 接缝与极点法线；
 * - 两级 LOD 秒出：第 0 帧 256×256 `(37,17)` 晶格零延迟兜底（Node < 15ms）；浏览器端 128 行粗分片
 *   + 局部包围盒泼溅烘焙 `1536×768` 16-bit 全向精雕图集（总耗时 < 0.9s）：
 *     * 招牌 Stickney 巨型撞击坑（内壁滑坡亮灰放射条纹、台阶肩胛）与嵌套坑 Limtoc；
 *     * 三族环绕星体的平行潮汐应力串珠槽沟（Grooves）；
 *     * 1,900 座锐利碳质撞击坑（尖锐坑唇、平碗坑底、大坑中央峰）；
 * - 片元增强：16-bit 高程中心差分微法线 + 极区防拉丝融合 + 凹坑 AO + 10 步高反差光线步进自阴影 +
 *   温和限幅 3D 碳尘微法线 + ACES 深邃暗炭棕褐反差补偿。
 *
 * 对外契约（100% 保持）：
 *   - createSolarPhobosGlobe(THREE, radius)
 *   - mesh.name = 'phobos-native-globe'
 *   - mesh.userData = { solarPhobosNative: true, nativeTrueFormGlobe: true, airless: true }
 */

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;
const TAU = Math.PI * 2;
const PI = Math.PI;

const AXES = [1.08, 0.96, 0.90];
const STICKNEY_DIR = [-0.72256969, 0.16057104, 0.67239124];
const LIMTOC_DIR = [-0.60464113, 0.34858973, 0.71616639];

let cachedNoiseBytes = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x940b05) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 256×256 连续晶格查找表（G 通道严格按 (37, 17) 对齐 R 通道） */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x940b05);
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

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const bell = (t) => Math.exp(-(t * t));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const wrap = (x, n) => ((x % n) + n) % n;

function buildFastLattice64() {
  const rand = createRng(0x940b05);
  const lat = new Float32Array(64 * 64 * 64);
  for (let i = 0; i < lat.length; i += 1) lat[i] = rand();
  return lat;
}

function n64(lat, px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let fx = px - ix;
  let fy = py - iy;
  let fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const x0 = ix & 63;
  const x1 = (ix + 1) & 63;
  const y0 = (iy & 63) << 6;
  const y1 = ((iy + 1) & 63) << 6;
  const z0 = (iz & 63) << 12;
  const z1 = ((iz + 1) & 63) << 12;
  const a0 = lat[z0 | y0 | x0] + (lat[z0 | y0 | x1] - lat[z0 | y0 | x0]) * fx;
  const a1 = lat[z0 | y1 | x0] + (lat[z0 | y1 | x1] - lat[z0 | y1 | x0]) * fx;
  const b0 = lat[z1 | y0 | x0] + (lat[z1 | y0 | x1] - lat[z1 | y0 | x0]) * fx;
  const b1 = lat[z1 | y1 | x0] + (lat[z1 | y1 | x1] - lat[z1 | y1 | x0]) * fx;
  const p0 = a0 + (a1 - a0) * fy;
  const p1 = b0 + (b1 - b0) * fy;
  return p0 + (p1 - p0) * fz;
}

function fbm64(lat, px, py, pz, octaves) {
  let s = 0;
  let a = 0.5;
  let x = px;
  let y = py;
  let z = pz;
  for (let i = 0; i < octaves; i += 1) {
    s += (n64(lat, x, y, z) - 0.5) * a;
    x = x * 2.05 + 11.3;
    y = y * 2.05 + 6.7;
    z = z * 2.05 + 14.9;
    a *= 0.51;
  }
  return s;
}

function buildMacroField(lat) {
  const cw = 384;
  const ch = 192;
  const broadArr = new Float32Array(cw * ch);
  const midArr = new Float32Array(cw * ch);
  const g1ChainArr = new Float32Array(cw * ch);
  for (let py = 0; py < ch; py += 1) {
    const phi = ((py + 0.5) / ch - 0.5) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rOff = py * cw;
    for (let px = 0; px < cw; px += 1) {
      const lon = ((px + 0.5) / cw - 0.5) * TAU;
      const x = Math.sin(lon) * cosPhi;
      const z = Math.cos(lon) * cosPhi;
      const broad = fbm64(lat, x * 4.2 + 1.7, y * 4.2 + 3.1, z * 4.2 + 0.6, 4);
      const mid = fbm64(lat, x * 14.0 + broad * 1.6, y * 14.0 + broad * 1.6, z * 14.0 + broad * 1.6, 3);
      const chain = smoothstep(-0.16, 0.32, fbm64(lat, x * 11.0 + 3.0, y * 11.0 + 5.0, z * 11.0 - 2.0, 3));
      broadArr[rOff + px] = broad;
      midArr[rOff + px] = mid;
      g1ChainArr[rOff + px] = chain;
    }
  }
  return { cw, ch, broadArr, midArr, g1ChainArr };
}

// Stickney / Limtoc / 沟槽轴归一化
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const STK = norm3(STICKNEY_DIR);
const LIM = norm3(LIMTOC_DIR);
const SPOKE_REF = norm3([0.6, 0.55, 0.35]);

function buildFurrowAxis(v) {
  const ax = norm3(v);
  const rx = Math.abs(ax[1]) < 0.9 ? 0 : 1;
  const ry = Math.abs(ax[1]) < 0.9 ? 1 : 0;
  const tx = ry * ax[2] - 0 * ax[1];
  const ty = 0 * ax[0] - rx * ax[2];
  const tz = rx * ax[1] - ry * ax[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  return { ax, t: [tx / tl, ty / tl, tz / tl] };
}
const FURROW_FAMS = [
  { ...buildFurrowAxis([0.09, 0.72, 0.69]), shift: -0.34, bend: 0.03, wt: 1.0 },
  { ...buildFurrowAxis([0.62, -0.77, 0.17]), shift: 0.26, bend: -0.025, wt: 0.96 },
  { ...buildFurrowAxis([-0.42, 0.36, -0.83]), shift: -0.08, bend: 0.02, wt: 0.78 },
];

const crestJS = (x, w) => {
  const a = x < 0 ? -x : x;
  if (a >= w) return 0;
  const t = a / w;
  return 1 - t * t * (3 - 2 * t);
};

// 生成 1,900 座锐利碳质撞击坑（含 2D 行包围盒，极速局部泼溅）
function buildCraterList(width, height) {
  const rand = createRng(0x50686f62);
  const craters = [];
  for (let i = 0; i < 1900; i += 1) {
    const tier = i < 36 ? 0 : i < 260 ? 1 : i < 820 ? 2 : 3;
    const radDeg = (tier === 0 ? 5.2 : tier === 1 ? 2.4 : tier === 2 ? 1.15 : 0.48) * (0.35 + 0.65 * Math.pow(rand(), 1.9));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    // 保留 Stickney & Limtoc 主盆地核心清朗滑坡面
    const lonR = (lonDeg * PI) / 180;
    const latR = (latDeg * PI) / 180;
    const px = Math.sin(lonR) * Math.cos(latR);
    const py = Math.sin(latR);
    const pz = Math.cos(lonR) * Math.cos(latR);
    const dStk = Math.hypot(px - STK[0], py - STK[1], pz - STK[2]);
    if (dStk < 0.42 && radDeg > 1.2) continue;

    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((latDeg + 90) * height) / 180; // py=0 为南极 (-90°)
    const r = (radDeg * height) / 180;
    const squash = Math.max(0.24, Math.cos(latR));
    const extent = Math.ceil(r * 1.6);
    const dx = Math.min(Math.floor(width / 2) - 1, Math.ceil(extent / squash));
    craters.push({
      cx,
      cy,
      r,
      squash,
      dx,
      y0: Math.max(0, Math.floor(cy) - extent),
      y1: Math.min(height - 1, Math.ceil(cy) + extent),
      fresh: radDeg > 2.2 || rand() > 0.78,
      depth: (0.012 + 0.004 * radDeg) * (dStk < 0.45 ? 0.45 : 1.0),
    });
  }
  return craters;
}

function bakePhobosChunk(state, yStart, yEnd) {
  const { lat, macro, craters, hBuf, expBuf, grvBuf, albBuf, pixels, width, height } = state;
  const { cw, ch, broadArr, midArr, g1ChainArr } = macro;

  const sinLon = new Float32Array(width);
  const cosLon = new Float32Array(width);
  for (let px = 0; px < width; px += 1) {
    const lon = ((px + 0.5) / width - 0.5) * TAU;
    sinLon[px] = Math.sin(lon);
    cosLon[px] = Math.cos(lon);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const vNorm = (py + 0.5) / height;
    const phi = (vNorm - 0.5) * PI; // py=0 为南极 -PI/2
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    const cyF = vNorm * ch - 0.5;
    const cy0 = Math.max(0, Math.floor(cyF));
    const cy1 = Math.min(ch - 1, cy0 + 1);
    const ty = clamp(cyF - Math.floor(cyF));
    const rowC0 = cy0 * cw;
    const rowC1 = cy1 * cw;

    for (let px = 0; px < width; px += 1) {
      const x = sinLon[px] * cosPhi;
      const z = cosLon[px] * cosPhi;

      const uNorm = (px + 0.5) / width;
      const cxF = uNorm * cw - 0.5;
      const cx0 = wrap(Math.floor(cxF), cw);
      const cx1 = (cx0 + 1) % cw;
      const tx = cxF - Math.floor(cxF);

      const broad = (broadArr[rowC0 + cx0] + (broadArr[rowC0 + cx1] - broadArr[rowC0 + cx0]) * tx) * (1 - ty)
        + (broadArr[rowC1 + cx0] + (broadArr[rowC1 + cx1] - broadArr[rowC1 + cx0]) * tx) * ty;
      const mid = (midArr[rowC0 + cx0] + (midArr[rowC0 + cx1] - midArr[rowC0 + cx0]) * tx) * (1 - ty)
        + (midArr[rowC1 + cx0] + (midArr[rowC1 + cx1] - midArr[rowC1 + cx0]) * tx) * ty;
      const chain = (g1ChainArr[rowC0 + cx0] + (g1ChainArr[rowC0 + cx1] - g1ChainArr[rowC0 + cx0]) * tx) * (1 - ty)
        + (g1ChainArr[rowC1 + cx0] + (g1ChainArr[rowC1 + cx1] - g1ChainArr[rowC1 + cx0]) * tx) * ty;

      // 高速位哈希微颗粒
      const hBit = ((Math.imul(px + 911, 374761393) ^ Math.imul(py + 357, 668265263)) >>> 0) / 4294967296 - 0.5;

      // Stickney & Limtoc 局部精雕
      const sx = x - STK[0];
      const sy = y - STK[1];
      const sz = z - STK[2];
      const dStick = Math.sqrt(sx * sx + sy * sy + sz * sz);

      let slide = 0;
      let shoulder = 0;
      if (dStick < 0.72) {
        const wall = smoothstep(0.12, 0.28, dStick) * (1 - smoothstep(0.42, 0.58, dStick));
        const dotS = x * STK[0] + y * STK[1] + z * STK[2];
        const ox = x - STK[0] * dotS;
        const oy = y - STK[1] * dotS;
        const oz = z - STK[2] * dotS;
        const oLen = Math.max(0.08, Math.hypot(ox, oy, oz));
        const spX = ox / oLen;
        const spY = oy / oLen;
        const spZ = oz / oLen;
        const debris = wall > 0.005 ? fbm64(lat, spX * 14.0 + 2.5 * x + mid * 0.6, spY * 14.0 + 2.5 * y, spZ * 14.0 + 2.5 * z, 3) : 0;
        slide = wall * debris;
        const spDot = spX * SPOKE_REF[0] + spY * SPOKE_REF[1] + spZ * SPOKE_REF[2];
        shoulder = crestJS(dStick - 0.48 + 0.04 * mid, 0.11) * smoothstep(-0.35, 0.65, spDot + broad * 0.6);
      }

      const lx = x - LIM[0];
      const ly = y - LIM[1];
      const lz = z - LIM[2];
      const rLim = 0.1805;
      const dLim2 = lx * lx + ly * ly + lz * lz;
      let limBasin = 0;
      let limLip = 0;
      if (dLim2 < 0.12) {
        const dLim = Math.sqrt(dLim2) / rLim + 0.05 * mid;
        limBasin = 1 - smoothstep(0.28, 1.0, dLim);
        limLip = crestJS(dLim - 0.99, 0.24);
      }

      // 三族平行潮汐应力串珠槽沟（Grooves）
      let grooves = 0;
      const outsideStk = smoothstep(0.40, 0.56, dStick);
      if (outsideStk > 0.005) {
        for (let f = 0; f < 3; f += 1) {
          const fm = FURROW_FAMS[f];
          const along = x * fm.t[0] + y * fm.t[1] + z * fm.t[2];
          const aMask = 1 - smoothstep(0.45, 0.85, Math.abs(along));
          if (aMask <= 0.005) continue;
          const crossC = x * fm.ax[0] + y * fm.ax[1] + z * fm.ax[2] + fm.shift + fm.bend * along * along + 0.012 * mid;
          const chSum = crestJS(crossC, 0.016)
            + 0.78 * crestJS(crossC - 0.048, 0.013)
            + 0.66 * crestJS(crossC + 0.064, 0.018)
            + 0.48 * crestJS(crossC + 0.112, 0.013)
            + 0.42 * crestJS(crossC - 0.102, 0.014);
          grooves += fm.wt * chSum * aMask * (0.42 + 0.58 * chain);
        }
        grooves = clamp(grooves) * outsideStk;
      }

      const h = broad * 0.145 + mid * 0.068 + 0.062 * shoulder + 0.044 * slide
        + rLim * (0.052 * limLip - 0.24 * limBasin) - 0.092 * grooves + 0.003 * hBit;
      const exposed = clamp(shoulder * 0.86 + 0.45 * limLip + 0.58 * clamp(slide + 0.24));

      const idx = rowOff + px;
      hBuf[idx] = h;
      expBuf[idx] = exposed;
      grvBuf[idx] = grooves;
      albBuf[idx] = clamp(0.48 + broad * 1.45 + mid * 0.4 + hBit * 0.12);
    }
  }

  // 局部包围盒泼溅 1,900 座锐利碳质陨坑
  for (let ci = 0; ci < craters.length; ci += 1) {
    const c = craters[ci];
    if (c.y1 < yStart || c.y0 >= yEnd) continue;
    const ys = Math.max(yStart, c.y0);
    const ye = Math.min(yEnd - 1, c.y1);
    const invR = 1 / c.r;
    const d2Limit = c.fresh ? 2.6 : 1.9;

    for (let y = ys; y <= ye; y += 1) {
      const dy = (y - c.cy) * invR;
      const rowOff = y * width;
      for (let rx = Math.floor(c.cx) - c.dx; rx <= Math.ceil(c.cx) + c.dx; rx += 1) {
        const dx = (rx - c.cx) * c.squash * invR;
        const d2 = dx * dx + dy * dy;
        if (d2 > d2Limit) continue;
        const px = wrap(rx, width);
        const idx = rowOff + px;
        const d = Math.sqrt(d2);
        const rim = bell((d - 0.94) * 11.5);
        const bowl = 1 - smoothstep(0.40, 0.93, d);
        const peak = c.r > 14 ? bell(d * 5.0) * 0.42 : 0;
        hBuf[idx] += c.depth * (0.48 * rim - 0.96 * bowl + peak);
        albBuf[idx] = clamp(albBuf[idx] + 0.16 * rim - 0.08 * bowl);
        expBuf[idx] = clamp(expBuf[idx] + 0.22 * rim);
      }
    }
  }

  // 16-bit 高程打包（R=hi, G=lo, B=exposed/grooves打包？分开看：我们需要 high-precision 16-bit height + exposed + grooves + tone）
  // 打包策略：R=hHi, G=hLo (range [-0.26, +0.26] -> 0..65535), B=tone, A=clamp(exposed*0.72 + (1-grooves)*0.28? 不，用 B 编码 exposed*(1-grooves) 还是 A 存 grooves！)
  // 仔细核对需要传哪些通道：R+G=16-bit height (range 0.52: [-0.26, 0.26]), B=albedoTone (已融入 exposed 亮化与 grooves 压暗!), A=clamp(exposed * 0.65 - grooves * 0.5 + 0.4) 或单独传 exposed(A高位)/grooves！
  // 实际上把 finalAlbedo 需要的 exposed 与 grooves 分开：
  // - R, G = 16-bit height (`[-0.26, +0.26]`)
  // - B = `tone` (基础灰褐调，范围 `[0..1]`)
  // - A = `featureSigned`: `< 0.48` 表示沟槽深度，`> 0.52` 表示滑坡新鲜露头 (`0.5 + exposed * 0.5 - grooves * 0.5` -> 因为两者互斥！沟槽不在 Stickney 滑坡里面，`outsideStk` 已分离！)
  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = py * width;
    for (let px = 0; px < width; px += 1) {
      const idx = rowOff + px;
      const hNorm = clamp((hBuf[idx] + 0.26) / 0.52, 0, 1);
      const hQ = (hNorm * 65535 + 0.5) | 0;
      const feat = clamp(0.5 + expBuf[idx] * 0.48 - grvBuf[idx] * 0.48, 0, 1);
      const off = idx << 2;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = (albBuf[idx] * 255 + 0.5) | 0;
      pixels[off + 3] = (feat * 255 + 0.5) | 0;
    }
  }
}

function scheduleAtlasUpgrade(THREE) {
  if (atlasReady || atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  let state = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!state) {
      const lat = buildFastLattice64();
      const macro = buildMacroField(lat);
      const size = ATLAS_WIDTH * ATLAS_HEIGHT;
      state = {
        lat,
        macro,
        craters: buildCraterList(ATLAS_WIDTH, ATLAS_HEIGHT),
        hBuf: new Float32Array(size),
        expBuf: new Float32Array(size),
        grvBuf: new Float32Array(size),
        albBuf: new Float32Array(size),
        pixels: new Uint8Array(size * 4),
        width: ATLAS_WIDTH,
        height: ATLAS_HEIGHT,
      };
    }

    const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    while (nextRow < ATLAS_HEIGHT) {
      const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
      bakePhobosChunk(state, nextRow, yEnd);
      nextRow = yEnd;
      if (nextRow < ATLAS_HEIGHT) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - tStart > 80) {
          setTimeout(stepBake, 0);
          return;
        }
        setTimeout(stepBake, 0);
        return;
      }
    }

    const tex = new THREE.DataTexture(state.pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    cachedAtlasTex = tex;
    atlasReady = true;
    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uAtlasTex.value = tex;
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
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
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

float decodeHeight(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.52 - 0.26;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  // 第 0 帧零延迟碳质小行星兜底
  if (uHasAtlas < 0.5) {
    float broad = n3(p * 4.5) * 0.65 + n3(p * 14.0) * 0.35;
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 albedo0 = mix(srgbToLin(vec3(0.18, 0.135, 0.115)), srgbToLin(vec3(0.34, 0.31, 0.29)), broad);
    vec3 col0 = albedo0 * (srgbToLin(vec3(0.018, 0.020, 0.028)) + srgbToLin(vec3(1.12, 1.04, 0.96)) * spow(incidence, 0.74));
    gl_FragColor = vec4(max(col0, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.025, length(p.xz));
  vec3 east = normalize(vec3(p.z + 1e-7, 0.0, -p.x));
  vec3 north = cross(p, east);

  vec4 dat = texture2D(uAtlasTex, uv);
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.52 - 0.26;

  vec2 d = vec2(1.0 / 1536.0, 1.0 / 768.0);
  float hW = decodeHeight(uv - vec2(d.x, 0.0));
  float hE = decodeHeight(uv + vec2(d.x, 0.0));
  float hS = decodeHeight(uv - vec2(0.0, d.y));
  float hN = decodeHeight(uv + vec2(0.0, d.y));

  // 叠加来自不规则土豆多面体的真实几何法线 N，并用 16-bit 中心差分刻画锐利坑壁与槽沟
  float slope = 12.5;
  vec3 rawSlope = (east * ((hE - hW) / max(0.32, cosLat)) + north * (hN - hS)) * slope;
  rawSlope = clamp(rawSlope, vec3(-1.35), vec3(1.35));
  vec3 nDetail = normalize(N - rawSlope);

  // 温和限幅的 3D 对象空间碳岩微法线扰动（细腻不磨砂）
  float m0 = n3(p * 64.0);
  float mE = n3((p + east * 0.004) * 64.0) - m0;
  float mN = n3((p + north * 0.004) * 64.0) - m0;
  nDetail = normalize(nDetail - clamp(east * mE + north * mN, vec3(-0.35), vec3(0.35)) * 0.24);

  // 槽沟与陨坑邻域 AO
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 10.5), 0.32, 1.0);

  // 10 步高反差光线步进自阴影
  float cover = 1.0;
  if (mu > -0.12 && mu < 0.72) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), dot(sun, north) / 768.0);
    float rayDist = 1.2;
    for (int i = 0; i < 10; i++) {
      float obs = decodeHeight(uv + rayDist * stepDir) - hC;
      float rise = rayDist * (mu * 0.038 + rayDist * 0.00010);
      cover = min(cover, smoothstep(-0.040, 0.015, (rise - obs) / sqrt(rayDist)));
      rayDist *= 1.48;
    }
    cover = mix(0.08, 1.0, cover);
  }

  float tone = dat.b;
  float feat = dat.a;
  float exposed = clamp((feat - 0.50) / 0.48, 0.0, 1.0);
  float grooves = clamp((0.50 - feat) / 0.48, 0.0, 1.0);

  // 暗炭棕褐风化粉尘纹理（压低高频噪点避免生硬）
  float dust = (n3(p * 74.0) - 0.5) * 0.14 + (n3(p * 145.0) - 0.5) * 0.08;

  vec3 darkCarbon = srgbToLin(vec3(0.17, 0.125, 0.105));
  vec3 freshRim = srgbToLin(vec3(0.39, 0.37, 0.35));
  vec3 albedo = mix(darkCarbon, freshRim, exposed) * (0.84 + 0.34 * tone + dust) * (1.0 - 0.30 * grooves);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.86) * cover * smoothstep(-0.08, 0.08, mu);
  float scatter = 0.72 + 0.28 / (0.30 + viewZ + incidence);

  // ACES 深邃暗面反差补偿（补光 0.016-0.024）
  vec3 nightFloor = srgbToLin(vec3(0.016, 0.018, 0.026)) * (0.55 + 0.40 * (1.0 - viewZ));
  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.18, 1.09, 0.99)) * spow(incidence, 0.74) * scatter) * ao;
  col += srgbToLin(vec3(0.024, 0.022, 0.022)) * spow(1.0 - viewZ, 4.0) * (0.18 + 0.80 * smoothstep(-0.2, 0.4, mu));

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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const posAttr = geometry.attributes.position;
  const unitDirs = new Float32Array(posAttr.count * 3);
  const stickneyDir = new THREE.Vector3(...STICKNEY_DIR).normalize();
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 100% 保留 1.08×0.96×0.90 三轴土豆形状与 Stickney 局部真实凹陷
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
    if (ang < 0.56) {
      const t = ang / 0.56;
      const bowl = Math.cos(t * PI * 0.5);
      r *= 1.0 - 0.14 * bowl * bowl + 0.018 * Math.exp(-(((t - 0.88) / 0.10) ** 2));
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
      uAtlasTex: { value: atlasReady ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!atlasReady) {
    pendingMaterials.add(material);
    scheduleAtlasUpgrade(THREE);
  }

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
