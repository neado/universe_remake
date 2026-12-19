/**
 * 木卫三盖尼米德（Ganymede · id: 'ganymede'）太阳系原生 07+09 真身球体模块（16-bit 刀锋精雕升舱版）
 *
 * - 第 0 帧：零延迟 256×256 `(37,17)` 切片表兜底渲染（Node 冒烟 < 15ms）；
 * - 浏览器端异步 64 行切片烘焙（512×256 古暗区/沟槽带预场 + 1536×768 真 16-bit RG 高度图 +
 *   行预过滤 2,200+ 多尺度陨坑，总耗时 < 0.8s 秒出）：
 *   1) 暗褐古老多坑区（Galileo Regio / Marius Regio / Perrine Regio）与明银灰年轻平行槽沟区（Sulci）鲜明二分；
 *   2) Osiris / Tros / Phocis 三座年轻雪白冰霜放射纹撞击坑与高纬稀薄淡蓝氧霜极冠；
 *   3) 片元 16-bit 无进位双线性解码高度 + 1 纹素精度锐利微法线 + 凹坑 AO + 9 步高反差光线步进自阴影 + ACES 暗面反差。
 */

const ATLAS_W = 1536;
const ATLAS_H = 768;
const MACRO_W = 512;
const MACRO_H = 256;
const CHUNK_ROWS = 256;
const NOISE_SIZE = 256;
const PI = Math.PI;
const TAU = PI * 2;
const H_OFFSET = 0.076;
const H_SPAN = 0.126;

let cachedNoiseBytes = null;
let cachedHeightTex = null;
let cachedMaskTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x6a476ede) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧 256×256 (37, 17) Z 切片对齐连续噪声查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x6a476ede);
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
  const rand = createRng(0x6a476ede);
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
    0.27 * n64(lat, x * 2.03 + 7.1, y * 2.03 + 13.3, z * 2.03 + 5.9) +
    0.14 * n64(lat, x * 4.12 + 14.2, y * 4.12 + 26.6, z * 4.12 + 11.8) +
    0.07 * n64(lat, x * 8.36 + 21.3, y * 8.36 + 39.9, z * 8.36 + 17.7)
  );
}

const GALILEO_C = dirArr(-132, 38);
const MARIUS_C = dirArr(-178, -5);
const PERRINE_C = dirArr(48, 26);

const GL1L = Math.hypot(0.55, 0.72, 0.42);
const GL1 = [0.55 / GL1L, 0.72 / GL1L, 0.42 / GL1L];
const GL2L = Math.hypot(-0.48, 0.35, 0.80);
const GL2 = [-0.48 / GL2L, 0.35 / GL2L, 0.80 / GL2L];

// Osiris, Tros, Phocis 标志性年轻雪白冰霜放射纹撞击坑
const ICE_RAYS = [
  [-166, -38, 0.055, 1.4],
  [-27, 11, 0.052, 3.8],
  [74, -24, 0.044, 5.1],
].map(([lon, lat, rad, seed]) => {
  const c = dirArr(lon, lat);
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
  return { c, t1: [tx, ty, tz], t2: [bx, by, bz], rad, seed, cosCut: Math.cos(Math.min(PI, rad * 7.0)) };
});

function buildMacroGanymede(lat) {
  const cArr = new Float32Array(MACRO_W * MACRO_H);
  const mArr = new Float32Array(MACRO_W * MACRO_H);
  const btArr = new Float32Array(MACRO_W * MACRO_H);
  for (let py = 0; py < MACRO_H; py++) {
    const phi = (0.5 - (py + 0.5) / MACRO_H) * PI;
    const cl = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * MACRO_W;
    for (let px = 0; px < MACRO_W; px++) {
      const lon = ((px + 0.5) / MACRO_W - 0.5) * TAU;
      const x = Math.sin(lon) * cl;
      const z = Math.cos(lon) * cl;
      const continent = fbm4Cpu(lat, x * 2.5 + 1.7, y * 2.5 + 2.9, z * 2.5 + 4.1);
      const mid = fbm4Cpu(lat, x * 8.2 + continent * 1.6, y * 8.2 + continent * 1.6, z * 8.2 + continent * 1.6);

      // 强 FBM 连续扭曲的不规则古暗板块，彻底去除圆形巧克力饼干硬边
      const warpA = continent * 0.36 + mid * 0.18;
      const galMask = 1 - smoothstep(0.28, 0.64, Math.acos(clamp(x * GALILEO_C[0] + y * GALILEO_C[1] + z * GALILEO_C[2], -1, 1)) + warpA);
      const marMask = 1 - smoothstep(0.20, 0.54, Math.acos(clamp(x * MARIUS_C[0] + y * MARIUS_C[1] + z * MARIUS_C[2], -1, 1)) + mid * 0.34 - continent * 0.18);
      const perMask = 1 - smoothstep(0.18, 0.50, Math.acos(clamp(x * PERRINE_C[0] + y * PERRINE_C[1] + z * PERRINE_C[2], -1, 1)) + warpA * 0.9);
      const patchMask = smoothstep(0.06, 0.32, -continent * 0.72 + mid * 0.44);

      const l1 = Math.abs(x * GL1[0] + y * GL1[1] + z * GL1[2] + 0.18 * continent);
      const l2 = Math.abs(x * GL2[0] + y * GL2[1] + z * GL2[2] - 0.16 + 0.16 * mid);
      const riftCut = Math.max(1 - smoothstep(0.04, 0.19, l1), 1 - smoothstep(0.04, 0.17, l2));
      const darkTerrain = clamp(Math.max(galMask, marMask, perMask, patchMask * 0.72) * (1 - 0.76 * riftCut));

      cArr[rowOff + px] = continent;
      mArr[rowOff + px] = mid;
      btArr[rowOff + px] = 1 - darkTerrain;
    }
  }
  return { cArr, mArr, btArr };
}

function buildGanymedeCraters(width, height) {
  const rand = createRng(0x6a9f0041);
  const craters = [];
  for (let i = 0; i < 2250; i++) {
    const radDeg = (i < 55 ? 4.8 : i < 290 ? 2.2 : i < 950 ? 1.05 : 0.44) * (0.3 + 0.7 * Math.pow(rand(), 2.3));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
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
      depth: radDeg * 0.0075,
      brightIce: rand() > 0.78,
    });
  }
  return craters;
}

function bakeGanymedeChunk(state, yStart, yEnd) {
  const { macro, craters, hBuf, tBuf, iBuf, heightBytes, maskBytes, width, height } = state;
  const { cArr, mArr, btArr } = macro;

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

      const cont = (cArr[rC0 + cx0] + (cArr[rC0 + cx1] - cArr[rC0 + cx0]) * tx) * (1 - wy)
        + (cArr[rC1 + cx0] + (cArr[rC1 + cx1] - cArr[rC1 + cx0]) * tx) * wy;
      const mid = (mArr[rC0 + cx0] + (mArr[rC0 + cx1] - mArr[rC0 + cx0]) * tx) * (1 - wy)
        + (mArr[rC1 + cx0] + (mArr[rC1 + cx1] - mArr[rC1 + cx0]) * tx) * wy;
      const brightTerrain = (btArr[rC0 + cx0] + (btArr[rC0 + cx1] - btArr[rC0 + cx0]) * tx) * (1 - wy)
        + (btArr[rC1 + cx0] + (btArr[rC1 + cx1] - btArr[rC1 + cx0]) * tx) * wy;

      // 多方向错切与断续调制沟槽，消除规则指纹条纹感
      const gl1C = x * GL1[0] + y * GL1[1] + z * GL1[2] + 0.16 * cont + 0.08 * mid;
      const gl2C = x * GL2[0] + y * GL2[1] + z * GL2[2] - 0.16 + 0.17 * mid - 0.07 * cont;
      const grooveLane1 = Math.abs(gl1C);
      const grooveLane2 = Math.abs(gl2C);
      const domainGate = smoothstep(-0.22, 0.28, cont * 1.1 + Math.sin(x * 6.0 - z * 5.0) * 0.25);
      const sulci1 = 0.5 + 0.5 * Math.sin(gl1C * 54 + mid * 9.5 + cont * 6.0);
      const sulci2 = 0.5 + 0.5 * Math.cos(gl2C * 46 - cont * 8.5 + mid * 5.5);
      const grooves = (sulci1 * domainGate + sulci2 * (1 - domainGate));
      const grooveMask = clamp(1 - smoothstep(0.14, 0.34, Math.min(grooveLane1, grooveLane2)) + smoothstep(0.02, 0.25, cont) * 0.45);

      let h = 0.045 * cont + 0.022 * mid + brightTerrain * (0.016 * (grooves - 0.5));
      let iceSpots = 0;

      for (let ri = 0; ri < ICE_RAYS.length; ri++) {
        const rc = ICE_RAYS[ri];
        const cosA = x * rc.c[0] + y * rc.c[1] + z * rc.c[2];
        if (cosA < rc.cosCut) continue;
        const d = Math.acos(clamp(cosA, -1, 1)) / rc.rad;
        if (d < 1.55) {
          const rim = bell((d - 1.0) / 0.14);
          const bowl = clamp((0.95 - d) * 2.3);
          h += rc.rad * 1.45 * (0.42 * rim - 0.78 * bowl);
          iceSpots += 0.68 * rim + 0.48 * bowl;
        }
        if (d > 0.88 && d < 7.0) {
          const relX = x - rc.c[0] * cosA;
          const relY = y - rc.c[1] * cosA;
          const relZ = z - rc.c[2] * cosA;
          const phiR = Math.atan2(
            relX * rc.t2[0] + relY * rc.t2[1] + relZ * rc.t2[2],
            relX * rc.t1[0] + relY * rc.t1[1] + relZ * rc.t1[2],
          ) + rc.seed;
          const spokes = Math.pow(0.5 + 0.5 * Math.cos(phiR * 17 + Math.sin(phiR * 5) + rc.seed), 3.0);
          const fineRays = Math.pow(0.5 + 0.5 * Math.sin(phiR * 41), 3.5);
          const reach = clamp(1 - (d - 0.88) / 6.12);
          iceSpots += Math.pow(reach, 1.45) * (0.22 + 0.52 * spokes + 0.60 * fineRays);
        }
      }

      const idx = rowOff + px;
      hBuf[idx] = h;
      tBuf[idx] = clamp(brightTerrain * (0.58 + 0.42 * grooves) + grooveMask * 0.10);
      iBuf[idx] = clamp(iceSpots);
    }
  }

  // Pass 2：行包围盒预过滤投放 2,250 座多尺度撞击坑（古暗区密而平缓、亮槽区疏而露白冰）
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
        const isBright = tBuf[idx] > 0.52 ? 1 : 0;
        const d = Math.sqrt(d2);
        const uRim = (d - 0.96) * 8.2;
        const rim = uRim > -2.8 && uRim < 2.8 ? Math.exp(-uRim * uRim) : 0;
        const bowl = clamp((0.94 - d) * 2.4);
        const wt = c.depth * (isBright ? 0.65 : 1.05);
        hBuf[idx] += wt * (0.42 * rim - 0.78 * bowl);
        if (c.brightIce && isBright) {
          iBuf[idx] = Math.min(1, iBuf[idx] + 0.58 * rim + 0.34 * bowl);
        }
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

      maskBytes[off] = Math.round(clamp(tBuf[idx]) * 255);
      maskBytes[off + 1] = Math.round(clamp(iBuf[idx]) * 255);
      maskBytes[off + 2] = Math.round((((Math.imul(px + 419, 374761393) ^ Math.imul(py + 787, 668265263)) >>> 0) / 4294967296) * 255);
      maskBytes[off + 3] = 255;
    }
  }
}

/** 供测试与性能基准直接调用的同步 1536×768 烘焙入口 */
export function bakeSolarGanymedeAtlasSync(width = ATLAS_W, height = ATLAS_H) {
  const lat = buildLattice64();
  const size = width * height;
  const state = {
    macro: buildMacroGanymede(lat),
    craters: buildGanymedeCraters(width, height),
    hBuf: new Float32Array(size),
    tBuf: new Float32Array(size),
    iBuf: new Float32Array(size),
    heightBytes: new Uint8Array(size * 4),
    maskBytes: new Uint8Array(size * 4),
    width,
    height,
  };
  bakeGanymedeChunk(state, 0, height);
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
        macro: buildMacroGanymede(lat),
        craters: buildGanymedeCraters(ATLAS_W, ATLAS_H),
        hBuf: new Float32Array(size),
        tBuf: new Float32Array(size),
        iBuf: new Float32Array(size),
        heightBytes: new Uint8Array(size * 4),
        maskBytes: new Uint8Array(size * 4),
        width: ATLAS_W,
        height: ATLAS_H,
      };
      setTimeout(stepBake, 0);
      return;
    }
    const yEnd = Math.min(ATLAS_H, nextRow + CHUNK_ROWS);
    bakeGanymedeChunk(state, nextRow, yEnd);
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

  vec3 darkRegio = srgbToLin(vec3(0.30, 0.26, 0.22));
  vec3 grooveAsh = srgbToLin(vec3(0.66, 0.64, 0.61));
  vec3 pureIceRay = srgbToLin(vec3(0.92, 0.95, 0.98));

  if (uHasAtlas < 0.5) {
    float c = n3(p * 2.8);
    vec3 albedo = mix(darkRegio, grooveAsh, smoothstep(0.32, 0.68, c));
    float mu = dot(N, sun);
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.07, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.015, 0.020, 0.030)) + vec3(1.06) * spow(lit, 0.75));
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
  float brightFactor = mask.r;
  float iceSpots = mask.g;

  vec2 dx = vec2(1.0 / (1536.0 * cosLat), 0.0);
  vec2 dy = vec2(0.0, 1.0 / 768.0);
  float hC = fetchH16Bilinear(uv);
  float hW = fetchH16Bilinear(uv - dx);
  float hE = fetchH16Bilinear(uv + dx);
  float hS = fetchH16Bilinear(uv - dy);
  float hN = fetchH16Bilinear(uv + dy);

  float slopeGain = 18.5;
  vec3 rawSlope = clamp((east * (hE - hW) + north * (hS - hN)) * slopeGain, vec3(-1.60), vec3(1.60));
  vec3 nDetail = normalize(p - rawSlope);
  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 44.0), 0.32, 1.0);

  // 9 步高反差光线步进自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), -dot(sun, north) / 768.0);
    float marchPx = 1.0;
    for (int i = 0; i < 9; i++) {
      float hRay = unpackH16(uv + stepDir * marchPx);
      float rise = (marchPx / 1536.0) * TAU * mu;
      cover = min(cover, smoothstep(-0.0048, 0.0010, hC + rise - hRay));
      marchPx *= 1.52;
    }
    cover = mix(0.12, 1.0, cover);
  }

  float macroBreak = (n3(p * 10.0 + 2.3) - 0.5) * 0.24 + (n3(p * 24.0) - 0.5) * 0.12;
  float regolith = (n3(p * 84.0) - 0.5) * 0.08 + (mask.b - 0.5) * 0.05;
  vec3 albedo = mix(darkRegio, grooveAsh, sat(brightFactor + macroBreak + regolith));
  float polarCap = smoothstep(0.64, 0.88, abs(p.y) + 0.06 * (n3(p * 6.0) - 0.5));
  albedo = mix(albedo, srgbToLin(vec3(0.70, 0.78, 0.85)), polarCap * 0.42);
  albedo = mix(albedo, pureIceRay, sat(iceSpots * 0.90));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.86) * cover * smoothstep(-0.08, 0.07, mu);

  vec3 nightIce = srgbToLin(vec3(0.015, 0.020, 0.030)) * ao;
  vec3 col = albedo * (nightIce + vec3(1.12) * spow(lit, 0.75) * ao);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫三盖尼米德 (ganymede) 原生 07/09 真身球体 */
export function createSolarGanymedeGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarGanymedeGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 0, 128, 255]), 1, 1, THREE.RGBAFormat);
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
  mesh.name = 'solar-ganymede-native-globe';
  mesh.userData = {
    solarGanymedeNative: true,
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
