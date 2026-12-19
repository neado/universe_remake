/**
 * 木卫二欧罗巴（Europa · id: 'europa'）太阳系原生 07+09 真身球体模块（16-bit 刀锋精雕升舱版）
 *
 * - 第 0 帧：零延迟 256×256 `(37,17)` 切片表兜底渲染（Node 冒烟 < 15ms）；
 * - 浏览器端异步 64 行切片烘焙（512×256 低频冰盖底场 + 1536×768 真 16-bit RG 高度图 +
 *   行预过滤 1,400+ 微冰坑，总耗时 < 0.8s 秒出）：
 *   1) 24 条纵横交错的红褐双冰脊裂隙网（Lineae：中央暗卤水沟槽 + 对称抬升青白双脊）；
 *   2) 康纳马拉混沌（Conamara Chaos）与 Thera/Thrace 碎冰混沌基质区；
 *   3) 标志性年轻放射撞击坑 Pwyll（暗红心 + 亮白冰屑射线）；
 *   4) 片元 16-bit 无进位双线性解码高度 + 1 纹素微法线 + 9 步高反差光线步进自阴影 + 冰晶高光与 ACES 暗面补偿。
 */

const ATLAS_W = 1536;
const ATLAS_H = 768;
const MACRO_W = 512;
const MACRO_H = 256;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const PI = Math.PI;
const TAU = PI * 2;
const H_OFFSET = 0.032;
const H_SPAN = 0.090;

let cachedNoiseBytes = null;
let cachedHeightTex = null;
let cachedMaskTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xe404ba2) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧 256×256 (37, 17) Z 切片对齐连续噪声查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xe404ba2);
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

function dirArr(lonDeg, latDeg) {
  const lon = (lonDeg * PI) / 180;
  const lat = (latDeg * PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

function buildLattice64() {
  const rand = createRng(0xe404ba2);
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
    0.27 * n64(lat, x * 2.03 + 9.1, y * 2.03 + 3.7, z * 2.03 + 15.3) +
    0.14 * n64(lat, x * 4.12 + 18.2, y * 4.12 + 7.4, z * 4.12 + 30.6) +
    0.07 * n64(lat, x * 8.36 + 27.3, y * 8.36 + 11.1, z * 8.36 + 45.9)
  );
}

// 原装 10 条主干 + 14 条交叉分支双冰脊裂隙网（Lineae）
const LINEAE = (() => {
  const base = [
    [0.42, 0.86, 0.29, -0.05, 0.024, 1.0, 1.0],
    [-0.74, 0.62, 0.26, 0.14, 0.022, -0.75, 1.0],
    [0.18, -0.58, 0.79, -0.22, 0.020, 0.8, 0.95],
    [0.88, -0.31, -0.36, 0.08, 0.023, -0.9, 1.0],
    [-0.35, -0.78, -0.52, 0.28, 0.018, 0.7, 0.9],
    [0.61, 0.48, -0.63, -0.31, 0.017, -0.85, 0.9],
    [-0.56, 0.16, 0.81, 0.36, 0.016, 0.4, 0.85],
    [0.24, 0.43, -0.87, 0.12, 0.015, 0.6, 0.88],
    [-0.86, -0.49, 0.14, -0.18, 0.014, -0.7, 0.85],
    [0.12, -0.94, 0.31, 0.44, 0.016, 0.5, 0.82],
  ];
  const rand = createRng(0xe40211ae);
  for (let i = 0; i < 14; i++) {
    const th = rand() * TAU;
    const ny = rand() * 1.7 - 0.85;
    const r = Math.sqrt(Math.max(0.01, 1 - ny * ny));
    base.push([r * Math.cos(th), ny, r * Math.sin(th), (rand() - 0.5) * 0.68, 0.010 + rand() * 0.008, (rand() - 0.5) * 1.5, 0.55 + rand() * 0.35]);
  }
  return base.map(([nx, ny, nz, offset, w, warpMul, str]) => {
    const len = Math.hypot(nx, ny, nz);
    return { nx: nx / len, ny: ny / len, nz: nz / len, offset, w, invW: 1 / w, warpMul, str, maxD: w * 2.15 };
  });
})();

const CHAOS_ZONES = [
  { c: dirArr(-87, 9), r0: 0.08, r1: 0.21, wIdx: 0 },
  { c: dirArr(42, -38), r0: 0.06, r1: 0.17, wIdx: 1 },
  { c: dirArr(172, -45), r0: 0.06, r1: 0.15, wIdx: 0 },
];
const PWYLL_C = dirArr(-89, -25);

function buildMacroEuropa(lat) {
  const wLoArr = new Float32Array(MACRO_W * MACRO_H);
  const wMdArr = new Float32Array(MACRO_W * MACRO_H);
  const chArr = new Float32Array(MACRO_W * MACRO_H);
  const rfArr = new Float32Array(MACRO_W * MACRO_H);
  for (let py = 0; py < MACRO_H; py++) {
    const phi = (0.5 - (py + 0.5) / MACRO_H) * PI;
    const cl = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * MACRO_W;
    for (let px = 0; px < MACRO_W; px++) {
      const lon = ((px + 0.5) / MACRO_W - 0.5) * TAU;
      const x = Math.sin(lon) * cl;
      const z = Math.cos(lon) * cl;
      const wLo = fbm4Cpu(lat, x * 3.1, y * 3.1, z * 3.1) * 0.085;
      const wMd = fbm4Cpu(lat, x * 10.5 + 2.3, y * 10.5 + 2.3, z * 10.5 + 2.3) * 0.025;
      const w1 = wLo + wMd;
      const w2 = -wLo * 0.75 + wMd * 1.1;

      let cz = 0;
      for (let zi = 0; zi < CHAOS_ZONES.length; zi++) {
        const zInfo = CHAOS_ZONES[zi];
        const dotP = clamp(x * zInfo.c[0] + y * zInfo.c[1] + z * zInfo.c[2], -1, 1);
        if (dotP < 0.85) continue;
        const ang = Math.acos(dotP) + (zInfo.wIdx === 0 ? w1 : w2) * 0.32;
        const m = 1 - smoothstep(zInfo.r0, zInfo.r1, ang);
        if (m > cz) cz = m;
      }
      const raft = smoothstep(-0.18, 0.22, n64(lat, x * 24 + wLo * 4, y * 24, z * 24));
      wLoArr[rowOff + px] = wLo;
      wMdArr[rowOff + px] = wMd;
      chArr[rowOff + px] = cz;
      rfArr[rowOff + px] = raft;
    }
  }
  return { wLoArr, wMdArr, chArr, rfArr };
}

/** 欧罗巴极年轻，投放 1,400+ 座锐利微冰坑 */
function buildEuropaCraters(width, height) {
  const rand = createRng(0x1ceba102);
  const craters = [];
  for (let i = 0; i < 1420; i++) {
    const radDeg = (i < 24 ? 2.4 : i < 180 ? 1.1 : 0.44) * (0.3 + 0.7 * Math.pow(rand(), 2.2));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((90 - latDeg) * height) / 180;
    const r = (radDeg * height) / 180;
    const squash = Math.max(0.24, Math.cos((latDeg * PI) / 180));
    const extent = Math.ceil(r * 1.5);
    const dx = Math.min(Math.floor(width / 2) - 1, Math.ceil(extent / squash));
    craters.push({
      cx,
      cy,
      r,
      squash,
      dx,
      y0: Math.max(0, Math.floor(cy) - extent),
      y1: Math.min(height - 1, Math.ceil(cy) + extent),
      depth: radDeg * 0.0042,
    });
  }
  return craters;
}

function bakeEuropaChunk(state, yStart, yEnd) {
  const { macro, craters, hBuf, lBuf, cBuf, bBuf, heightBytes, maskBytes, width, height } = state;
  const { wLoArr, wMdArr, chArr, rfArr } = macro;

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

    const rowLineae = [];
    for (let li = 0; li < LINEAE.length; li++) {
      const l = LINEAE[li];
      const maxSpan = Math.sqrt(l.nx * l.nx + l.nz * l.nz) * cl + l.maxD + 0.14;
      if (Math.abs(y * l.ny + l.offset) <= maxSpan) rowLineae.push(l);
    }

    for (let px = 0; px < width; px++) {
      const x = sinLon[px] * cl;
      const z = cosLon[px] * cl;

      const uNorm = (px + 0.5) / width;
      const cxF = uNorm * MACRO_W - 0.5;
      const cx0 = wrap(Math.floor(cxF), MACRO_W);
      const cx1 = (cx0 + 1) % MACRO_W;
      const tx = cxF - Math.floor(cxF);

      const wLo = (wLoArr[rC0 + cx0] + (wLoArr[rC0 + cx1] - wLoArr[rC0 + cx0]) * tx) * (1 - wy)
        + (wLoArr[rC1 + cx0] + (wLoArr[rC1 + cx1] - wLoArr[rC1 + cx0]) * tx) * wy;
      const wMd = (wMdArr[rC0 + cx0] + (wMdArr[rC0 + cx1] - wMdArr[rC0 + cx0]) * tx) * (1 - wy)
        + (wMdArr[rC1 + cx0] + (wMdArr[rC1 + cx1] - wMdArr[rC1 + cx0]) * tx) * wy;
      const chaosZone = (chArr[rC0 + cx0] + (chArr[rC0 + cx1] - chArr[rC0 + cx0]) * tx) * (1 - wy)
        + (chArr[rC1 + cx0] + (chArr[rC1 + cx1] - chArr[rC1 + cx0]) * tx) * wy;
      const raft = (rfArr[rC0 + cx0] + (rfArr[rC0 + cx1] - rfArr[rC0 + cx0]) * tx) * (1 - wy)
        + (rfArr[rC1 + cx0] + (rfArr[rC1 + cx1] - rfArr[rC1 + cx0]) * tx) * wy;

      const w1 = wLo + wMd;
      let lh = 0;
      let lineaStr = 0;
      for (let li = 0; li < rowLineae.length; li++) {
        const l = rowLineae[li];
        // 强非线性曲折扭动 + 沿线断续渐隐，避免笔直铅笔网格线
        const wave = 0.036 * Math.sin((x * l.nz - z * l.nx) * 7.5 + y * 5.2 + li * 1.9)
          + 0.018 * Math.cos((y * l.nx - x * l.ny) * 14.0 + li * 3.1);
        const raw = x * l.nx + y * l.ny + z * l.nz + l.offset + w1 * l.warpMul * 2.4 + wave;
        const d = raw < 0 ? -raw : raw;
        if (d > l.maxD * 1.25) continue;
        // 沿线断续自然消隐
        const segGate = smoothstep(-0.08, 0.36, Math.sin((x * l.nz - z * l.nx) * 3.6 + wLo * 18.0 + li * 2.7));
        const u = d * l.invW;
        const ut = u / 0.38;
        const ur = (u - 0.76) / 0.34;
        const trough = ut < 2.6 ? Math.exp(-ut * ut) : 0;
        const ridgePair = ur > -2.6 && ur < 2.6 ? Math.exp(-ur * ur) : 0;
        const halo = u < 2.6 ? Math.exp(-(u * u) / 2.8) * 0.48 : 0;
        const effStr = l.str * (0.28 + 0.72 * segGate);
        lh += effStr * (0.0155 * ridgePair - 0.011 * trough);
        const lMark = clamp((0.68 * trough + halo) * effStr);
        if (lMark > lineaStr) lineaStr = lMark;
      }

      const chaosMatrix = chaosZone * (1 - 0.72 * raft);
      let h = 0.008 * wLo + 0.006 * wMd + lh + chaosZone * (0.010 * raft - 0.007);
      let brightIce = clamp(0.86 - 0.14 * chaosMatrix);

      // Pwyll 暗红心亮白射线坑 (-89°, -25°)
      const pwCos = clamp(x * PWYLL_C[0] + y * PWYLL_C[1] + z * PWYLL_C[2], -1, 1);
      if (pwCos > 0.90) {
        const pwD = Math.acos(pwCos) / 0.042;
        if (pwD < 1.0) {
          const pwFloor = clamp((0.92 - pwD) * 2.5);
          h -= 0.014 * pwFloor;
          lineaStr = Math.max(lineaStr, 0.52 * pwFloor);
        } else if (pwD < 6.5) {
          brightIce = Math.min(1, brightIce + Math.pow(clamp(1 - (pwD - 0.9) / 5.6), 1.6) * 0.72);
        }
      }

      const idx = rowOff + px;
      hBuf[idx] = h;
      lBuf[idx] = lineaStr;
      cBuf[idx] = chaosMatrix;
      bBuf[idx] = brightIce;
    }
  }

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
        if (d2 > 2.1) continue;
        const d = Math.sqrt(d2);
        const px = wrap(rx, width);
        const idx = rowOff + px;
        const rim = bell((d - 0.94) * 10.5);
        const bowl = 1 - smoothstep(0.46, 0.94, d);
        hBuf[idx] += c.depth * (0.48 * rim - 0.88 * bowl);
        bBuf[idx] = Math.min(1, bBuf[idx] + 0.25 * rim);
      }
    }
  }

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

      maskBytes[off] = Math.round(clamp(lBuf[idx]) * 255);
      maskBytes[off + 1] = Math.round(clamp(cBuf[idx]) * 255);
      maskBytes[off + 2] = Math.round(clamp(bBuf[idx]) * 255);
      maskBytes[off + 3] = 255;
    }
  }
}

/** 供测试与性能基准直接调用的同步 1536×768 烘焙入口 */
export function bakeSolarEuropaAtlasSync(width = ATLAS_W, height = ATLAS_H) {
  const lat = buildLattice64();
  const size = width * height;
  const state = {
    macro: buildMacroEuropa(lat),
    craters: buildEuropaCraters(width, height),
    hBuf: new Float32Array(size),
    lBuf: new Float32Array(size),
    cBuf: new Float32Array(size),
    bBuf: new Float32Array(size),
    heightBytes: new Uint8Array(size * 4),
    maskBytes: new Uint8Array(size * 4),
    width,
    height,
  };
  bakeEuropaChunk(state, 0, height);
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
        macro: buildMacroEuropa(lat),
        craters: buildEuropaCraters(ATLAS_W, ATLAS_H),
        hBuf: new Float32Array(size),
        lBuf: new Float32Array(size),
        cBuf: new Float32Array(size),
        bBuf: new Float32Array(size),
        heightBytes: new Uint8Array(size * 4),
        maskBytes: new Uint8Array(size * 4),
        width: ATLAS_W,
        height: ATLAS_H,
      };
      setTimeout(stepBake, 0);
      return;
    }
    const yEnd = Math.min(ATLAS_H, nextRow + CHUNK_ROWS);
    bakeEuropaChunk(state, nextRow, yEnd);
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

  vec3 pureFrost = srgbToLin(vec3(0.86, 0.84, 0.80));
  vec3 paleCyanIce = srgbToLin(vec3(0.71, 0.78, 0.82));
  vec3 ochreLinea = srgbToLin(vec3(0.58, 0.36, 0.24));
  vec3 rustChaos = srgbToLin(vec3(0.50, 0.30, 0.19));

  if (uHasAtlas < 0.5) {
    float d1 = abs(dot(p, normalize(vec3(0.42, 0.86, 0.29))) - 0.05);
    float d2 = abs(dot(p, normalize(vec3(-0.74, 0.62, 0.26))) + 0.14);
    float line = max(exp(-sq(d1 / 0.015)), exp(-sq(d2 / 0.015)));
    vec3 albedo = mix(pureFrost, ochreLinea, sat(line * 0.78));
    float mu = dot(N, sun);
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.07, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.016, 0.024, 0.036)) + vec3(1.06) * spow(lit, 0.76));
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
  float lineaStr = mask.r;
  float chaosMat = mask.g;
  float brightIce = mask.b;

  vec2 dx = vec2(1.0 / (1536.0 * cosLat), 0.0);
  vec2 dy = vec2(0.0, 1.0 / 768.0);
  float hC = fetchH16Bilinear(uv);
  float hW = fetchH16Bilinear(uv - dx);
  float hE = fetchH16Bilinear(uv + dx);
  float hS = fetchH16Bilinear(uv - dy);
  float hN = fetchH16Bilinear(uv + dy);

  // 锐利 1 纹素 16-bit 微法线 + 凹槽邻域 AO
  float slopeGain = 26.0;
  vec3 rawSlope = clamp((east * (hE - hW) + north * (hS - hN)) * slopeGain, vec3(-1.6), vec3(1.6));
  vec3 nDetail = normalize(p - rawSlope);
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 65.0), 0.30, 1.0);

  // 9 步高反差光线步进自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), -dot(sun, north) / 768.0);
    float marchPx = 1.0;
    for (int i = 0; i < 9; i++) {
      float hRay = unpackH16(uv + stepDir * marchPx);
      float rise = (marchPx / 1536.0) * TAU * mu;
      cover = min(cover, smoothstep(-0.0030, 0.0006, hC + rise - hRay));
      marchPx *= 1.52;
    }
    cover = mix(0.14, 1.0, cover);
  }

  // 高频霜晶与有机盐水斑驳仅调反照率，柔和红褐冰脊裂隙不再像铅笔黑线
  float saltMottle = (n3(p * 6.5 + 1.7) - 0.5) * 0.24 + (n3(p * 16.0 - 2.3) - 0.5) * 0.14;
  float microFrost = (n3(p * 82.0) - 0.5) * 0.075 + (n3(p * 185.0) - 0.5) * 0.045;
  vec3 iceBase = mix(paleCyanIce, pureFrost, sat(brightIce + microFrost));
  iceBase = mix(iceBase, srgbToLin(vec3(0.78, 0.68, 0.56)), sat(0.18 + saltMottle * 0.75));
  float lineaBlend = sat(lineaStr * (0.58 + 0.22 * n3(p * 32.0)));
  vec3 albedo = mix(iceBase, ochreLinea, lineaBlend);
  albedo = mix(albedo, rustChaos, sat(chaosMat * 0.68));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.86) * cover * smoothstep(-0.08, 0.07, mu);
  float iceGlint = spow(sat(dot(nDetail, normalize(sun + toEye))), 28.0) * 0.16 * (1.0 - chaosMat * 0.72) * cover;

  vec3 nightIce = srgbToLin(vec3(0.016, 0.025, 0.040)) * ao;
  vec3 col = albedo * (nightIce + vec3(1.12) * spow(lit, 0.76) * ao);
  col += srgbToLin(vec3(0.86, 0.95, 1.0)) * iceGlint * smoothstep(-0.05, 0.10, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫二欧罗巴 (europa) 原生 07/09 真身球体 */
export function createSolarEuropaGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarEuropaGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 210, 255]), 1, 1, THREE.RGBAFormat);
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
  mesh.name = 'solar-europa-native-globe';
  mesh.userData = {
    solarEuropaNative: true,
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
