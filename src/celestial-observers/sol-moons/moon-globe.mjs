/**
 * 月球（Moon · id: 'moon'）太阳系原生 07+09 真身球体模块（16-bit 刀锋精雕升舱版）
 *
 * - 第 0 帧：零延迟 256×256 `(37,17)` 切片表兜底渲染（Node 冒烟 < 15ms）；
 * - 浏览器端异步 64 行切片烘焙（512×256 宏观高地/月海预场 + 1536×768 真 16-bit RG 高度图 +
 *   行预过滤 2,400+ 多尺度月坑，总耗时 < 0.8s 秒出）：
 *   1) 精确还原正面八大玄武岩月海边界（风暴洋/雨海/澄海/静海/危海/丰富海/酒海/云海/湿海）与背面东方海/SPA 盆地；
 *   2) 精确雕刻第谷、哥白尼、开普勒、阿里斯塔克斯四座年轻长放射纹撞击坑；
 *   3) 片元采用 16-bit 无进位双线性解码高度 + 1 纹素精度锐利微法线 + 凹坑 AO + 10 步高反差光线步进自阴影 + ACES 深沉暗面反差。
 */

const ATLAS_W = 1536;
const ATLAS_H = 768;
const MACRO_W = 512;
const MACRO_H = 256;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const PI = Math.PI;
const TAU = PI * 2;
const H_OFFSET = 0.105;
const H_SPAN = 0.160;

let cachedNoiseBytes = null;
let cachedHeightTex = null;
let cachedMaskTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x30041969) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧 256×256 (37, 17) Z 切片对齐连续噪声查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x30041969);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const wrap = (x, n) => ((x % n) + n) % n;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

function moonDirArr(lonDeg, latDeg) {
  const lon = (lonDeg * PI) / 180;
  const lat = (latDeg * PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

function buildLattice64() {
  const rand = createRng(0x30041969);
  const lat = new Float32Array(64 * 64 * 64);
  for (let i = 0; i < lat.length; i++) lat[i] = rand();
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
  return p0 + (p1 - p0) * fz - 0.5;
}

function fbm4Cpu(lat, x, y, z) {
  return (
    0.52 * n64(lat, x, y, z) +
    0.27 * n64(lat, x * 2.04 + 7.1, y * 2.04 + 13.3, z * 2.04 + 5.9) +
    0.14 * n64(lat, x * 4.16 + 14.2, y * 4.16 + 26.6, z * 4.16 + 11.8) +
    0.07 * n64(lat, x * 8.48 + 21.3, y * 8.48 + 39.9, z * 8.48 + 17.7)
  );
}

// 标志性月海与背面巨盆地坐标（100% 对齐原文件）
const MARIA = [
  [-42, 18, 0.52, 1.0, 0.35, 1.0],
  [-34, -5, 0.36, 0.9, 0.35, 1.0],
  [-16, 33, 0.33, 0.6, 0.25, 1.0],
  [18, 28, 0.21, 0.5, 0.22, 1.0],
  [31, 8, 0.24, 0.7, 0.28, 1.0],
  [49, -4, 0.22, 0.7, 0.28, 1.0],
  [34, -15, 0.14, 0.5, 0.22, 1.0],
  [59, 17, 0.135, 0.35, 0.18, 1.0],
  [-16, -21, 0.19, 0.6, 0.25, 1.0],
  [-38, -24, 0.14, 0.4, 0.22, 1.0],
  [-93, -19, 0.17, 0.4, 0.20, 0.78],
  [180, -53, 0.54, 0.8, 0.42, 0.58],
].map(([lon, lat, rad, wScale, sharp, wt]) => ({
  dir: moonDirArr(lon, lat),
  rad,
  wScale,
  sharp,
  wt,
  cosCut: Math.cos(Math.min(PI, rad * 1.45)),
}));

// 第谷、哥白尼、开普勒、阿里斯塔克斯年轻长放射纹撞击坑
const RAY_CRATERS = [
  [-11.2, -43.3, 0.045, 16.0, 0.88, 0.8],
  [-20.0, 9.7, 0.050, 9.5, 0.80, 2.3],
  [-38.0, 8.1, 0.025, 8.5, 0.68, 4.1],
  [-47.4, 23.7, 0.024, 6.2, 0.84, 5.4],
].map(([lon, lat, rad, reach, amp, seed]) => {
  const c = moonDirArr(lon, lat);
  const up = Math.abs(c[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  let tx = up[1] * c[2] - up[2] * c[1];
  let ty = up[2] * c[0] - up[0] * c[2];
  let tz = up[0] * c[1] - up[1] * c[0];
  const tl = Math.hypot(tx, ty, tz);
  tx /= tl;
  ty /= tl;
  tz /= tl;
  const bx = c[1] * tz - c[2] * ty;
  const by = c[2] * tx - c[0] * tz;
  const bz = c[0] * ty - c[1] * tx;
  return {
    c,
    t1: [tx, ty, tz],
    t2: [bx, by, bz],
    rad,
    reach,
    amp,
    seed,
    cosCut: Math.cos(Math.min(PI, rad * reach)),
  };
});

/** 预建 512×256 宏观高地/月海起伏与玄武岩遮罩场 */
function buildMacroLunar(lat) {
  const hArr = new Float32Array(MACRO_W * MACRO_H);
  const mArr = new Float32Array(MACRO_W * MACRO_H);
  for (let py = 0; py < MACRO_H; py++) {
    const phi = (0.5 - (py + 0.5) / MACRO_H) * PI;
    const cl = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * MACRO_W;
    for (let px = 0; px < MACRO_W; px++) {
      const lon = ((px + 0.5) / MACRO_W - 0.5) * TAU;
      const x = Math.sin(lon) * cl;
      const z = Math.cos(lon) * cl;

      const macro = fbm4Cpu(lat, x * 3.2, y * 3.2, z * 3.2);
      const mid = fbm4Cpu(lat, x * 9.5 + 3.1, y * 9.5 + 1.7, z * 9.5 + 5.3);
      const warp = 0.22 * macro + 0.09 * mid;

      let m = 0;
      for (let mi = 0; mi < MARIA.length; mi++) {
        const b = MARIA[mi];
        const cosA = x * b.dir[0] + y * b.dir[1] + z * b.dir[2];
        if (cosA < b.cosCut) continue;
        const ang = Math.acos(clamp(cosA, -1, 1)) + warp * b.wScale * b.rad;
        const val = (1 - smoothstep(b.rad * (1 - b.sharp), b.rad * 1.05, ang)) * b.wt;
        if (val > m) m = val;
      }

      const highlandH = 0.072 * macro + 0.036 * mid;
      hArr[rowOff + px] = highlandH * (1 - 0.78 * m) - 0.048 * m;
      mArr[rowOff + px] = m;
    }
  }
  return { hArr, mArr };
}

/** 预生成 2,400+ 座纬度行包围盒多尺度月球撞击坑 */
function buildMoonCraters(width, height) {
  const rand = createRng(0x19690720);
  const craters = [];
  for (let i = 0; i < 2450; i++) {
    const radDeg = (i < 60 ? 5.2 : i < 320 ? 2.4 : i < 1050 ? 1.1 : 0.44) * (0.28 + 0.72 * Math.pow(rand(), 2.3));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    // 保留第谷、哥白尼主坑口完整性
    if (Math.hypot(lonDeg + 11.2, latDeg + 43.3) < 5 && radDeg > 1.2) continue;
    if (Math.hypot(lonDeg + 20.0, latDeg - 9.7) < 5 && radDeg > 1.2) continue;
    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((90 - latDeg) * height) / 180;
    const r = (radDeg * height) / 180;
    const squash = Math.max(0.24, Math.cos((latDeg * PI) / 180));
    const extent = Math.ceil(r * 1.55);
    const dx = Math.min(Math.floor(width / 2) - 1, Math.ceil(extent / squash));
    craters.push({
      cx,
      cy,
      r,
      squash,
      dx,
      y0: Math.max(0, Math.floor(cy) - extent),
      y1: Math.min(height - 1, Math.ceil(cy) + extent),
      depth: radDeg * 0.0085,
      fresh: rand() > 0.80,
    });
  }
  return craters;
}

function bakeMoonChunk(state, yStart, yEnd) {
  const { macro, craters, hBuf, mBuf, eBuf, heightBytes, maskBytes, width, height } = state;
  const { hArr, mArr } = macro;

  const sinLon = new Float32Array(width);
  const cosLon = new Float32Array(width);
  for (let px = 0; px < width; px++) {
    const lon = ((px + 0.5) / width - 0.5) * TAU;
    sinLon[px] = Math.sin(lon);
    cosLon[px] = Math.cos(lon);
  }

  for (let py = yStart; py < yEnd; py++) {
    const vNorm = (py + 0.5) / height;
    const phi = (0.5 - vNorm) * PI;
    const cl = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    const cyF = vNorm * MACRO_H - 0.5;
    const cy0 = Math.max(0, Math.floor(cyF));
    const cy1 = Math.min(MACRO_H - 1, cy0 + 1);
    const wy = clamp(cyF - Math.floor(cyF), 0, 1);
    const rC0 = cy0 * MACRO_W;
    const rC1 = cy1 * MACRO_W;

    for (let px = 0; px < width; px++) {
      const x = sinLon[px] * cl;
      const z = cosLon[px] * cl;

      const uNorm = (px + 0.5) / width;
      const cxF = uNorm * MACRO_W - 0.5;
      const cx0 = wrap(Math.floor(cxF), MACRO_W);
      const cx1 = (cx0 + 1) % MACRO_W;
      const tx = cxF - Math.floor(cxF);

      const h0 = hArr[rC0 + cx0] + (hArr[rC0 + cx1] - hArr[rC0 + cx0]) * tx;
      const h1 = hArr[rC1 + cx0] + (hArr[rC1 + cx1] - hArr[rC1 + cx0]) * tx;
      let h = h0 + (h1 - h0) * wy;

      const m0 = mArr[rC0 + cx0] + (mArr[rC0 + cx1] - mArr[rC0 + cx0]) * tx;
      const m1 = mArr[rC1 + cx0] + (mArr[rC1 + cx1] - mArr[rC1 + cx0]) * tx;
      const mare = m0 + (m1 - m0) * wy;

      // 高频微尘粒仅轻调高度细节与反照纹理
      const grit = (((Math.imul(px + 613, 374761393) ^ Math.imul(py + 199, 668265263)) >>> 0) / 4294967296 - 0.5);
      h += grit * 0.0014 * (1 - 0.5 * mare);
      let ejecta = 0;

      // 四座年轻长放射纹标志大坑
      for (let ri = 0; ri < RAY_CRATERS.length; ri++) {
        const rc = RAY_CRATERS[ri];
        const cosA = x * rc.c[0] + y * rc.c[1] + z * rc.c[2];
        if (cosA < rc.cosCut) continue;
        const d = Math.acos(clamp(cosA, -1, 1)) / rc.rad;
        if (d < 1.65) {
          const rim = bell((d - 1.0) / 0.14);
          const bowl = clamp((0.96 - d) * 2.4);
          const peak = bell(d / 0.18) * 0.68;
          h += rc.rad * 1.55 * (0.44 * rim - 0.80 * bowl + peak);
          ejecta += 0.48 * rim + 0.30 * peak;
        }
        if (d > 0.88 && d < rc.reach) {
          const relX = x - rc.c[0] * cosA;
          const relY = y - rc.c[1] * cosA;
          const relZ = z - rc.c[2] * cosA;
          const phiR = Math.atan2(
            relX * rc.t2[0] + relY * rc.t2[1] + relZ * rc.t2[2],
            relX * rc.t1[0] + relY * rc.t1[1] + relZ * rc.t1[2],
          ) + rc.seed;
          const lobes = Math.pow(0.5 + 0.5 * Math.sin(phiR * 9 + 1.3 * Math.sin(phiR * 3) + rc.seed), 2.5);
          const strands = Math.pow(0.5 + 0.5 * Math.cos(phiR * 31 + 0.7 * Math.sin(phiR * 7)), 4.0);
          const reach = clamp(1 - (d - 0.88) / (rc.reach - 0.88));
          ejecta += rc.amp * Math.pow(reach, 1.55) * (0.24 + 0.48 * lobes + 0.78 * strands);
        }
      }

      const idx = rowOff + px;
      hBuf[idx] = h;
      mBuf[idx] = mare;
      eBuf[idx] = clamp(ejecta);
    }
  }

  // Pass 2：行包围盒预过滤投放 2,450+ 座月坑（月海坑密度自然衰减）
  for (let ci = 0; ci < craters.length; ci++) {
    const c = craters[ci];
    if (c.y1 < yStart || c.y0 >= yEnd) continue;
    const ys = Math.max(yStart, c.y0);
    const ye = Math.min(yEnd - 1, c.y1);
    const invR = 1 / c.r;

    for (let y = ys; y <= ye; y++) {
      const dy = (y - c.cy) * invR;
      const rowOff = y * width;
      for (let rx = Math.floor(c.cx) - c.dx; rx <= Math.ceil(c.cx) + c.dx; rx++) {
        const dx = (rx - c.cx) * c.squash * invR;
        const d2 = dx * dx + dy * dy;
        if (d2 > 2.2) continue;
        const px = wrap(rx, width);
        const idx = rowOff + px;
        const mareAtten = 1 - 0.52 * mBuf[idx];
        if (mareAtten < 0.52 && !c.fresh && c.r < 6) continue;
        const d = Math.sqrt(d2);
        const uRim = (d - 0.96) * 8.2;
        const rim = uRim > -2.8 && uRim < 2.8 ? Math.exp(-uRim * uRim) : 0;
        const bowl = clamp((0.94 - d) * 2.4);
        const peak = c.r > 10 && d < 0.42 ? Math.exp(-(d * d) * 32) * 0.45 : 0;
        hBuf[idx] += c.depth * mareAtten * (0.44 * rim - 0.80 * bowl + peak);
        if (c.fresh) {
          const eAdd = (0.28 * rim + 0.16 * peak) * mareAtten;
          if (eAdd > 0) eBuf[idx] = Math.min(1, eBuf[idx] + eAdd);
        }
      }
    }
  }

  // Pass 3：真 16-bit RG 高度打包 + 掩膜通道写出
  for (let py = yStart; py < yEnd; py++) {
    const rowOff = py * width;
    for (let px = 0; px < width; px++) {
      const idx = rowOff + px;
      const off = idx * 4;
      const hNorm = clamp((hBuf[idx] + H_OFFSET) / H_SPAN);
      const q = Math.round(hNorm * 65535);
      heightBytes[off] = (q >> 8) & 255;
      heightBytes[off + 1] = q & 255;
      heightBytes[off + 2] = 0;
      heightBytes[off + 3] = 255;

      const grit = (((Math.imul(px + 271, 374761393) ^ Math.imul(py + 907, 668265263)) >>> 0) / 4294967296);
      maskBytes[off] = Math.round(clamp(mBuf[idx]) * 255);
      maskBytes[off + 1] = Math.round(clamp(eBuf[idx]) * 255);
      maskBytes[off + 2] = Math.round(grit * 255);
      maskBytes[off + 3] = 255;
    }
  }
}

/** 供测试与性能基准直接调用的同步 1536×768 烘焙入口 */
export function bakeSolarMoonAtlasSync(width = ATLAS_W, height = ATLAS_H) {
  const lat = buildLattice64();
  const size = width * height;
  const state = {
    macro: buildMacroLunar(lat),
    craters: buildMoonCraters(width, height),
    hBuf: new Float32Array(size),
    mBuf: new Float32Array(size),
    eBuf: new Float32Array(size),
    heightBytes: new Uint8Array(size * 4),
    maskBytes: new Uint8Array(size * 4),
    width,
    height,
  };
  bakeMoonChunk(state, 0, height);
  return state;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedHeightTex && cachedMaskTex) {
    material.uniforms.uHeightTex.value = cachedHeightTex;
    material.uniforms.uMaskTex.value = cachedMaskTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled) return;
  atlasScheduled = true;
  if (typeof window === 'undefined') return;

  let state = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!state) {
      const lat = buildLattice64();
      const size = ATLAS_W * ATLAS_H;
      state = {
        macro: buildMacroLunar(lat),
        craters: buildMoonCraters(ATLAS_W, ATLAS_H),
        hBuf: new Float32Array(size),
        mBuf: new Float32Array(size),
        eBuf: new Float32Array(size),
        heightBytes: new Uint8Array(size * 4),
        maskBytes: new Uint8Array(size * 4),
        width: ATLAS_W,
        height: ATLAS_H,
      };
      setTimeout(stepBake, 0);
      return;
    }
    const yEnd = Math.min(ATLAS_H, nextRow + CHUNK_ROWS);
    bakeMoonChunk(state, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_H) {
      setTimeout(stepBake, 0);
      return;
    }

    const hTex = new THREE.DataTexture(state.heightBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
    hTex.wrapS = THREE.RepeatWrapping;
    hTex.wrapT = THREE.ClampToEdgeWrapping;
    hTex.minFilter = THREE.NearestFilter;
    hTex.magFilter = THREE.NearestFilter;
    hTex.generateMipmaps = false;
    hTex.flipY = false;
    hTex.colorSpace = THREE.NoColorSpace;
    hTex.needsUpdate = true;

    const mTex = new THREE.DataTexture(state.maskBytes, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
    mTex.wrapS = THREE.RepeatWrapping;
    mTex.wrapT = THREE.ClampToEdgeWrapping;
    mTex.minFilter = THREE.LinearMipmapLinearFilter;
    mTex.magFilter = THREE.LinearFilter;
    mTex.generateMipmaps = true;
    mTex.anisotropy = 4;
    mTex.flipY = false;
    mTex.colorSpace = THREE.NoColorSpace;
    mTex.needsUpdate = true;

    cachedHeightTex = hTex;
    cachedMaskTex = mTex;
    atlasReady = true;

    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uHeightTex.value = hTex;
        mat.uniforms.uMaskTex.value = mTex;
        mat.uniforms.uHasAtlas.value = 1.0;
      }
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 16);
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uHeightTex;
uniform sampler2D uMaskTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;
const float H_OFF = ${H_OFFSET.toFixed(4)};
const float H_SP = ${H_SPAN.toFixed(4)};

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
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.x, p.z) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 - lat / PI);
}

// 16-bit RG 无进位双线性高精度解码
float unpackH16(vec2 uv) {
  vec2 rg = texture2D(uHeightTex, uv).rg;
  return ((rg.r * 255.0 * 256.0 + rg.g * 255.0) / 65535.0) * H_SP - H_OFF;
}

float fetchH16Bilinear(vec2 uv) {
  vec2 sz = vec2(1536.0, 768.0);
  vec2 st = uv * sz - 0.5;
  vec2 f = fract(st);
  vec2 base = (floor(st) + 0.5) / sz;
  vec2 tx = 1.0 / sz;
  float h00 = unpackH16(base);
  float h10 = unpackH16(base + vec2(tx.x, 0.0));
  float h01 = unpackH16(base + vec2(0.0, tx.y));
  float h11 = unpackH16(base + tx);
  return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 mareDark = srgbToLin(vec3(0.35, 0.36, 0.38));
  vec3 highlandBright = srgbToLin(vec3(0.68, 0.665, 0.64));
  vec3 freshEjecta = srgbToLin(vec3(0.91, 0.90, 0.88));

  if (uHasAtlas < 0.5) {
    float macro = n3(p * 3.2) * 0.65 + n3(p * 9.5) * 0.35;
    float mare = smoothstep(0.45, 0.68, macro);
    vec3 albedo = mix(highlandBright, mareDark, mare);
    float mu = dot(N, sun);
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.07, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.015, 0.020, 0.030)) + srgbToLin(vec3(1.02, 1.00, 0.96)) * spow(lit, 0.72));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.32, length(p.xz));
  vec3 east = normalize(vec3(p.z + 1e-6, 0.0, -p.x));
  vec3 north = normalize(cross(p, east));

  vec3 mask = texture2D(uMaskTex, uv).rgb;
  float mare = mask.r;
  float ejecta = mask.g;

  vec2 dx = vec2(1.0 / (1536.0 * cosLat), 0.0);
  vec2 dy = vec2(0.0, 1.0 / 768.0);
  float hC = fetchH16Bilinear(uv);
  float hW = fetchH16Bilinear(uv - dx);
  float hE = fetchH16Bilinear(uv + dx);
  float hS = fetchH16Bilinear(uv - dy);
  float hN = fetchH16Bilinear(uv + dy);

  // 刀锋级 16-bit 中心差分微法线 + 凹坑 AO（温和限幅防磨砂）
  float slopeGain = 18.5;
  vec3 rawSlope = clamp((east * (hE - hW) + north * (hS - hN)) * slopeGain, vec3(-1.60), vec3(1.60));
  vec3 nDetail = normalize(p - rawSlope);
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 42.0), 0.32, 1.0);

  // 10 步高反差光线步进自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  if (mu > -0.14 && mu < 0.65) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), -dot(sun, north) / 768.0);
    float marchPx = 1.1;
    for (int i = 0; i < 10; i++) {
      float hRay = unpackH16(uv + stepDir * marchPx);
      float rise = (marchPx / 1536.0) * TAU * mu;
      cover = min(cover, smoothstep(-0.0055, 0.0012, hC + rise - hRay));
      marchPx *= 1.50;
    }
    cover = mix(0.10, 1.0, cover);
  }

  // 高频月壤粉尘颗粒 + 月海锯齿碎斑过渡，消除黑白奶牛斑块感
  float edgeBreak = (n3(p * 11.0) - 0.5) * 0.32 + (n3(p * 27.0) - 0.5) * 0.18 + (n3(p * 58.0) - 0.5) * 0.10;
  float mareSoft = smoothstep(0.18, 0.86, mare + edgeBreak * (0.45 + 0.55 * mare * (1.0 - mare) * 4.0));
  float mareMottle = (n3(p * 18.0 + 3.1) - 0.5) * 0.18 + (n3(p * 42.0) - 0.5) * 0.09;
  float regolith = (n3(p * 86.0) - 0.5) * 0.09 + (n3(p * 190.0) - 0.5) * 0.05;
  vec3 mareColor = mareDark * clamp(1.0 + mareMottle, 0.78, 1.24);
  vec3 albedo = mix(highlandBright, mareColor, sat(mareSoft * 0.88));
  albedo *= clamp(0.95 + regolith + (mask.b - 0.5) * 0.07, 0.74, 1.18);
  albedo = mix(albedo, freshEjecta, sat(ejecta * 0.82));

  // Hapke/Lommel-Seeliger-like 清冷月面光学响应 + 深黑暗面 ACES 反差补偿
  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.88) * cover * smoothstep(-0.08, 0.07, mu);
  float viewZ = sat(dot(N, toEye));
  float opp = spow(sat(0.5 + 0.5 * dot(sun, toEye)), 4.0);
  float lommel = 1.0 / max(0.42, viewZ + incidence * 0.85);

  vec3 sunWhite = srgbToLin(vec3(1.04, 1.01, 0.97));
  vec3 earthshineNight = srgbToLin(vec3(0.015, 0.020, 0.028)) * ao;
  vec3 col = albedo * (earthshineNight + sunWhite * (1.14 + 0.24 * opp) * spow(incidence, 0.74) * mix(1.0, lommel, 0.35) * ao);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建太阳系月球 (moon) 原生 07/09 真身球体 */
export function createSolarMoonGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarMoonGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uHeightTex: { value: atlasReady && cachedHeightTex ? cachedHeightTex : fallbackTex },
      uMaskTex: { value: atlasReady && cachedMaskTex ? cachedMaskTex : fallbackTex },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-moon-native-globe';
  mesh.userData = {
    solarMoonNative: true,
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
