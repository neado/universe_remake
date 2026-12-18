/**
 * Sirius II（天狼星 II · 炽漠岩星）原生 07+09 真身球体模块（旗舰八面体 1536×1536 升舱版）
 *
 * 严格移植自 `src/celestial-observers/sirius-2/planet.mjs`：
 * - 第 0 帧零延迟 256×256 切片表兜底（G 通道严格对齐 (37, 17)）
 * - 浏览器端空闲异步分片烘焙 1536×1536 原装八面体精雕图（seed=270319 的 64³ 晶格、
 *   19 级风成沉积岩阶地、弯弧双岔大峡谷与炽热熔岩裂隙、8 座标志撞击盆地、硅尘涡羽）
 * - 片元逐行还原 8 步地形自阴影 shadow()、6 采样点熔岩热晕 aureole、23 级地层纹 strata、
 *   风尘悬纱投影本影 umbra 与双色大气散射临边
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-2';
const ROUTE_ID = 'atlas-orbit:sirius-2';

const ATLAS_SIZE = 1536;
const CHUNK_ROWS = 128;
const FALLBACK_SIZE = 256;

let cachedLatticeBytes = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createLcg(seed = 0x53495232) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧兜底查找表（G 通道按 (37, 17) 对齐 R 通道，符合 3D 切片铁律） */
function getLatticeBytes() {
  if (cachedLatticeBytes) return cachedLatticeBytes;
  const rand = createLcg(0x53495232);
  const bytes = new Uint8Array(FALLBACK_SIZE * FALLBACK_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let y = 0; y < FALLBACK_SIZE; y++) {
    for (let x = 0; x < FALLBACK_SIZE; x++) {
      const i = (y * FALLBACK_SIZE + x) * 4;
      const sx = (x + 37) & 255;
      const sy = (y + 17) & 255;
      bytes[i + 1] = bytes[(sy * FALLBACK_SIZE + sx) * 4];
    }
  }
  cachedLatticeBytes = bytes;
  return cachedLatticeBytes;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function fract(x) {
  return x - Math.floor(x);
}

function ridge(x) {
  return 1 - Math.abs(2 * x - 1);
}

/** 构建原装 seed=270319 的 64×64×64 四通道连续体积噪声场（与 planet.mjs L311-318 完全一致） */
function buildVolumeField() {
  let seed = 270319;
  const field = new Uint8Array(64 * 64 * 64 * 4);
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    field[i] = seed >>> 24;
  }
  return field;
}

/** 模拟 WebGL GL_LINEAR + GL_REPEAT 采样 64³ 纹理 */
function sampleField4(field, px, py, pz, out) {
  const sx = px - 0.5;
  const sy = py - 0.5;
  const sz = pz - 0.5;
  const i0 = Math.floor(sx);
  const j0 = Math.floor(sy);
  const k0 = Math.floor(sz);
  const tx = sx - i0;
  const ty = sy - j0;
  const tz = sz - k0;

  const x0 = i0 & 63;
  const x1 = (i0 + 1) & 63;
  const y0 = (j0 & 63) << 6;
  const y1 = ((j0 + 1) & 63) << 6;
  const z0 = (k0 & 63) << 12;
  const z1 = ((k0 + 1) & 63) << 12;

  const idx000 = (z0 | y0 | x0) << 2;
  const idx100 = (z0 | y0 | x1) << 2;
  const idx010 = (z0 | y1 | x0) << 2;
  const idx110 = (z0 | y1 | x1) << 2;
  const idx001 = (z1 | y0 | x0) << 2;
  const idx101 = (z1 | y0 | x1) << 2;
  const idx011 = (z1 | y1 | x0) << 2;
  const idx111 = (z1 | y1 | x1) << 2;

  const wx0 = 1 - tx;
  const wy0 = 1 - ty;
  const wz0 = 1 - tz;
  const w000 = wx0 * wy0 * wz0;
  const w100 = tx * wy0 * wz0;
  const w010 = wx0 * ty * wz0;
  const w110 = tx * ty * wz0;
  const w001 = wx0 * wy0 * tz;
  const w101 = tx * wy0 * tz;
  const w011 = wx0 * ty * tz;
  const w111 = tx * ty * tz;
  const inv = 1 / 255;

  out[0] =
    (field[idx000] * w000 +
      field[idx100] * w100 +
      field[idx010] * w010 +
      field[idx110] * w110 +
      field[idx001] * w001 +
      field[idx101] * w101 +
      field[idx011] * w011 +
      field[idx111] * w111) *
    inv;
  out[1] =
    (field[idx000 + 1] * w000 +
      field[idx100 + 1] * w100 +
      field[idx010 + 1] * w010 +
      field[idx110 + 1] * w110 +
      field[idx001 + 1] * w001 +
      field[idx101 + 1] * w101 +
      field[idx011 + 1] * w011 +
      field[idx111 + 1] * w111) *
    inv;
  out[2] =
    (field[idx000 + 2] * w000 +
      field[idx100 + 2] * w100 +
      field[idx010 + 2] * w010 +
      field[idx110 + 2] * w110 +
      field[idx001 + 2] * w001 +
      field[idx101 + 2] * w101 +
      field[idx011 + 2] * w011 +
      field[idx111 + 2] * w111) *
    inv;
}

function sampleN(field, px, py, pz) {
  const sx = px - 0.5;
  const sy = py - 0.5;
  const sz = pz - 0.5;
  const i0 = Math.floor(sx);
  const j0 = Math.floor(sy);
  const k0 = Math.floor(sz);
  const tx = sx - i0;
  const ty = sy - j0;
  const tz = sz - k0;

  const x0 = i0 & 63;
  const x1 = (i0 + 1) & 63;
  const y0 = (j0 & 63) << 6;
  const y1 = ((j0 + 1) & 63) << 6;
  const z0 = (k0 & 63) << 12;
  const z1 = ((k0 + 1) & 63) << 12;

  const c00 = field[(z0 | y0 | x0) << 2] + (field[(z0 | y0 | x1) << 2] - field[(z0 | y0 | x0) << 2]) * tx;
  const c10 = field[(z0 | y1 | x0) << 2] + (field[(z0 | y1 | x1) << 2] - field[(z0 | y1 | x0) << 2]) * tx;
  const c01 = field[(z1 | y0 | x0) << 2] + (field[(z1 | y0 | x1) << 2] - field[(z1 | y0 | x0) << 2]) * tx;
  const c11 = field[(z1 | y1 | x0) << 2] + (field[(z1 | y1 | x1) << 2] - field[(z1 | y1 | x0) << 2]) * tx;
  const c0 = c00 + (c10 - c00) * ty;
  const c1 = c01 + (c11 - c01) * ty;
  return (c0 + (c1 - c0) * tz) / 255;
}

/** 严格移植 planet.mjs L34-38 spin 旋转 FBM */
function fb(field, x, y, z) {
  let f = 0;
  let k = 0.55;
  let px = x;
  let py = y;
  let pz = z;
  for (let j = 0; j < 6; j++) {
    f += k * sampleN(field, px, py, pz);
    // GLSL column-major mat3(.80,.60,0., -.36,.48,.80, .48,-.64,.60)
    const nx = (0.8 * px - 0.36 * py + 0.48 * pz) * 2.09 + 12.1;
    const ny = (0.6 * px + 0.48 * py - 0.64 * pz) * 2.09 + 12.1;
    const nz = (0.8 * py + 0.6 * pz) * 2.09 + 12.1;
    px = nx;
    py = ny;
    pz = nz;
    k *= 0.465;
  }
  return f;
}

const CRATERS = [
  [-0.49, 0.54, 0.74, 0.238],
  [-0.3, 0.61, 0.77, 0.065],
  [-0.58, -0.32, 0.9, 0.114],
  [0.57, 0.22, 0.91, 0.093],
  [0.53, 0.62, 0.7, 0.18],
  [0.71, -0.48, 0.68, 0.19],
  [-0.26, 0.94, -0.14, 0.25],
  [-0.41, 0.88, -0.32, 0.064],
].map(([cx, cy, cz, radius]) => {
  const len = Math.hypot(cx, cy, cz);
  return [cx / len, cy / len, cz / len, radius];
});

function evalCrater(vx, vy, vz, cx, cy, cz, radius) {
  const d = Math.hypot(vx - cx, vy - cy, vz - cz) / radius;
  const t1 = (d - 0.94) * 9;
  const t2 = d * 6;
  return 0.176 * Math.exp(-t1 * t1) - 0.195 * (1 - smoothstep(0.55, 0.93, d)) + 0.118 * Math.exp(-t2 * t2);
}

/** 分块烘焙原装 Sirius II 八面体精雕图（planet.mjs L53-118） */
function bakeSirius2Rows(field, pixels, size, yStart, yEnd) {
  const vBuf = new Float32Array(3);
  const v1 = new Float32Array(3);
  const v2 = new Float32Array(3);
  const v3 = new Float32Array(3);

  // dustDensity 基轴：c = normalize(-0.345, -0.074, 0.91), t = normalize(cross((0,1,0), c)), b = cross(c, t)
  const cLen = Math.hypot(-0.345, -0.074, 0.91);
  const cx = -0.345 / cLen;
  const cy = -0.074 / cLen;
  const cz = 0.91 / cLen;
  const tLen = Math.hypot(cz, 0, -cx);
  const tx = cz / tLen;
  const ty = 0;
  const tz = -cx / tLen;
  const bx = cy * tz - cz * ty;
  const by = cz * tx - cx * tz;
  const bz = cx * ty - cy * tx;

  const oasisLen = Math.hypot(0.14, 0.035, 1.0);
  const ox = 0.14 / oasisLen;
  const oy = 0.035 / oasisLen;
  const oz = 1.0 / oasisLen;

  for (let py = yStart; py < yEnd; py++) {
    const uvY = (py + 0.5) / size;
    for (let px = 0; px < size; px++) {
      const uvX = (px + 0.5) / size;

      // sphere(u) 八面体反投
      const sx = uvX * 2 - 1;
      const sy = uvY * 2 - 1;
      const sz = 1 - Math.abs(sx) - Math.abs(sy);
      let vx0 = sx;
      let vy0 = sy;
      if (sz < 0) {
        vx0 -= (sx > 0 ? 1 : sx < 0 ? -1 : 0) * -sz;
        vy0 -= (sy > 0 ? 1 : sy < 0 ? -1 : 0) * -sz;
      }
      const qLen = Math.hypot(vx0, vy0, sz);
      const nx = vx0 / qLen;
      const ny = vy0 / qLen;
      const nz = sz / qLen;

      // 4 级岩体变形向量 m
      sampleField4(field, nx * 4.2, ny * 4.2, nz * 4.2, vBuf);
      sampleField4(field, nx * 10.3, ny * 10.3, nz * 10.3, v1);
      sampleField4(field, nx * 34, ny * 34, nz * 34, v2);
      sampleField4(field, nx * 75, ny * 75, nz * 75, v3);
      const mx =
        nx +
        0.16 * (vBuf[0] - 0.5) +
        0.063 * (v1[0] - 0.5) +
        0.018 * (v2[0] - 0.5) +
        0.007 * (v3[0] - 0.5);
      const my =
        ny +
        0.16 * (vBuf[1] - 0.5) +
        0.063 * (v1[1] - 0.5) +
        0.018 * (v2[1] - 0.5) +
        0.007 * (v3[1] - 0.5);
      const mz =
        nz +
        0.16 * (vBuf[2] - 0.5) +
        0.063 * (v1[2] - 0.5) +
        0.018 * (v2[2] - 0.5) +
        0.007 * (v3[2] - 0.5);

      const bed = fb(field, mx * 3.5 + 4, my * 3.5 + 4, mz * 3.5 + 4);
      const lint = fb(field, nx * 53, ny * 53, nz * 53);
      const grains = sampleN(field, nx * 380, ny * 380, nz * 380);

      const arc = 0.71 * mx - 0.81 * my + 0.09 * mz - 0.12 + 0.095 * Math.sin(my * 7 + 1.25);
      const f = Math.abs(arc + 0.03 * (lint - 0.5) + 0.016 * (sampleN(field, nx * 81, ny * 81, nz * 81) - 0.5));
      const side = Math.abs(arc - 0.27 * Math.sin(3 * mx + 0.31) - 0.035 + 0.024 * (lint - 0.5));
      const abyss = Math.min(f, side + 0.074);
      const valley = 1 - smoothstep(0.04, 0.14, abyss);

      const outcrop = ridge(fb(field, mx * 11.8, my * 11.8, mz * 11.8) * 1.6 - 0.29);
      sampleField4(field, mx * 24, my * 24, mz * 24, vBuf);
      const fold =
        1 -
        Math.abs(
          2 *
            fb(
              field,
              35 * mx + (vBuf[0] - 0.5) * 0.7,
              35 * my + (vBuf[1] - 0.5) * 0.7,
              35 * mz + (vBuf[2] - 0.5) * 0.7,
            ) -
            1,
        );
      const stone = sampleN(field, mx * 112 + 8, my * 112 + 8, mz * 112 + 8);
      const talus = smoothstep(0.13, 0.48, outcrop);
      const rise = smoothstep(0.35, 0.64, bed);
      const band = bed * 19;
      const shelf = (Math.floor(band) + smoothstep(0.23, 0.78, fract(band))) / 19;

      let h = 0.73 * shelf + 0.19 * rise + 0.04 * lint + 0.005 * grains;
      h += talus * (0.042 * fold + 0.016 * stone);
      const abyssRim = (abyss - 0.115) * 23;
      h += (1 - outcrop) * (0.067 + rise * 0.085) + 0.14 * Math.exp(-abyssRim * abyssRim);
      h -= valley * 0.27;
      h +=
        0.028 *
        (1 - smoothstep(0.1, 0.7, valley)) *
        Math.sin(12 * my + 45 * fb(field, mx * 4, my * 4, mz * 4) + 1.7 * lint);
      h -= 0.063 * Math.exp(-f * 49);

      sampleField4(field, nx * 19, ny * 19, nz * 19, v1);
      sampleField4(field, nx * 88, ny * 88, nz * 88, v2);
      const vx = nx + 0.008 * (v1[0] - 0.5) + 0.003 * (v2[0] - 0.5);
      const vy = ny + 0.008 * (v1[1] - 0.5) + 0.003 * (v2[1] - 0.5);
      const vz = nz + 0.008 * (v1[2] - 0.5) + 0.003 * (v2[2] - 0.5);
      for (let c = 0; c < 8; c++) {
        const cr = CRATERS[c];
        h += evalCrater(vx, vy, vz, cr[0], cr[1], cr[2], cr[3]);
      }

      const molten = fb(field, nx * 7.5 + 7, ny * 7.5 + 7, nz * 7.5 + 7) + 0.23 * (lint - 0.44) + 0.11 * (grains - 0.5);
      const channel = Math.min(f, side * 1.77 + 0.006) + 0.0045 * grains;
      const primary = (1 - smoothstep(0.003, 0.016, channel)) * smoothstep(0.32, 0.68, molten);
      const cracks = Math.abs(fb(field, mx * 10, my * 10, mz * 10) - 0.502);
      const feeder =
        (1 - smoothstep(0.0, 0.035, cracks)) * smoothstep(0.36, 0.61, molten) * smoothstep(0.23, 0.67, 1 - abyss);
      const conduit = smoothstep(0.33, 0.69, fb(field, nx * 3 + 19, ny * 3 + 19, nz * 3 + 19));
      const od = Math.hypot(nx - ox, ny - oy, nz - oz) * 4.4;
      const oasis = Math.exp(-od * od);
      const belt = clamp(0.08 + 0.7 * conduit + oasis, 0, 1);
      const lava = Math.max(primary, feeder * 0.47 * valley) * belt;
      const halo =
        smoothstep(0.24, 0.68, molten) *
        (Math.exp(-channel * 23) + 0.26 * Math.exp(-cracks * 13) * smoothstep(0.19, 0.8, 1 - abyss)) *
        belt *
        (0.2 + 0.8 * valley);
      const sand = bed + 0.17 * (lint - 0.5) + 0.058 * (stone - 0.5);

      // 硅尘涡羽 dustDensity
      let qx = nx * tx + ny * ty + nz * tz;
      let qy = nx * bx + ny * by + nz * bz;
      qy = 1.27 * qy + 0.38 * qx;
      sampleField4(field, nx * 7.6, ny * 7.6, nz * 7.6, v1);
      sampleField4(field, nx * 36, ny * 36, nz * 36, v2);
      sampleField4(field, nx * 93, ny * 93, nz * 93, v3);
      qx += 0.044 * (v1[1] - 0.5) + 0.013 * (v2[0] - 0.5) + 0.0065 * (v3[0] - 0.5);
      qy += 0.044 * (v1[2] - 0.5) + 0.013 * (v2[1] - 0.5) + 0.0065 * (v3[1] - 0.5);
      const dr = Math.hypot(qx, qy);
      sampleField4(field, nx * 11, ny * 11, nz * 11, v1);
      sampleField4(field, nx * 25, ny * 25, nz * 25, v2);
      sampleField4(field, nx * 57, ny * 57, nz * 57, v3);
      const da = 4.5 * Math.exp(-dr * 3.4) + 0.32 * (v1[0] - 0.5) + 0.16 * (v2[1] - 0.5) + 0.05 * (v3[2] - 0.5);
      const ca = Math.cos(da);
      const sa = Math.sin(da);
      const rx = ca * qx - sa * qy;
      const ry = sa * qx + ca * qy;
      const wx = rx * 5.5;
      const wy = ry * 14.0;
      const wz = 3.5;
      sampleField4(field, wx * 0.7, wy * 0.7, wz * 0.7, v1);
      sampleField4(field, wx * 2.16, wy * 2.16, wz * 2.16, v2);
      sampleField4(field, wx * 5.73, wy * 5.73, wz * 5.73, v3);
      const df = fb(
        field,
        wx + (v1[0] - 0.5) * 2.87 + (v2[0] - 0.5) * 0.92 + (v3[0] - 0.5) * 0.39,
        wy + (v1[1] - 0.5) * 2.87 + (v2[1] - 0.5) * 0.92 + (v3[1] - 0.5) * 0.39,
        wz + (v1[2] - 0.5) * 2.87 + (v2[2] - 0.5) * 0.92 + (v3[2] - 0.5) * 0.39,
      );
      const rareT = (dr - 0.24) * 4.14;
      const rarefied = Math.exp(-rareT * rareT) * smoothstep(0.25, 0.88, cx * nx + cy * ny + cz * nz);
      sampleField4(field, 20 * nx, 20 * ny, 20 * nz, v1);
      const windShear = smoothstep(
        0.33,
        0.61,
        fb(field, 6 * nx + (v1[0] - 0.5) * 0.35, 6 * ny + (v1[1] - 0.5) * 0.35, 6 * nz + (v1[2] - 0.5) * 0.35),
      );
      const dust =
        smoothstep(0.35, 0.71, df + 0.11 * (sampleN(field, nx * 130, ny * 130, nz * 130) - 0.5)) *
        rarefied *
        (0.39 + 0.61 * windShear);

      const off = (py * size + px) * 4;
      pixels[off] = Math.round(clamp(h * 0.77, 0, 1) * 255);
      pixels[off + 1] = Math.round(clamp(sand - 0.16 * valley, 0, 1) * 255);
      pixels[off + 2] = Math.round(clamp(Math.sqrt(Math.min(0.99, lava + 0.175 * halo)), 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(dust * (1 - 0.67 * smoothstep(0.56, 0.76, h)), 0, 1) * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证八面体烘焙 */
export function bakeSirius2AtlasSync(size = 128) {
  const field = buildVolumeField();
  const pixels = new Uint8Array(size * size * 4);
  bakeSirius2Rows(field, pixels, size, 0, size);
  return pixels;
}

function scheduleAtlasUpgrade(THREE) {
  if (atlasReady || atlasScheduled) return;
  if (typeof window === 'undefined') return;
  atlasScheduled = true;

  let field = null;
  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!field) {
      field = buildVolumeField();
      pixels = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
    }
    const yEnd = Math.min(ATLAS_SIZE, nextRow + CHUNK_ROWS);
    bakeSirius2Rows(field, pixels, ATLAS_SIZE, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_SIZE) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, ATLAS_SIZE, ATLAS_SIZE, THREE.RGBAFormat);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;

    cachedAtlasTex = tex;
    atlasReady = true;
    for (const mat of pendingMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uAtlas.value = tex;
      mat.uniforms.uHasAtlas.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 24);
}

const VERTEX_SHADER = /* glsl */ `
  uniform vec3 uLight;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;
  void main() {
    vLocalDir = normalize(position);
    vec3 axisX = normalize(modelMatrix[0].xyz);
    vec3 axisY = normalize(modelMatrix[1].xyz);
    vec3 axisZ = normalize(modelMatrix[2].xyz);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 toEye = cameraPosition - worldPos.xyz;
    vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));
    float lightLen = length(uLight);
    vec3 wLight = lightLen > 1e-6 ? (uLight / lightLen) : normalize(vec3(-0.68, 0.48, 0.55));
    vLocalSun = normalize(vec3(dot(wLight, axisX), dot(wLight, axisY), dot(wLight, axisZ)));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uLattice;
  uniform sampler2D uAtlas;
  uniform float uHasAtlas;
  uniform float uWeatherTime;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;

  float sq(float x) { return x * x; }
  float sat(float x) { return clamp(x, 0.0, 1.0); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }

  // 严格 G=(37,17) 切片 3D 连续噪声（供细微沙砾感与第 0 帧兜底）
  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
    vec2 rg = texture2D(uLattice, uv).rg;
    return mix(rg.r, rg.g, f.z);
  }

  vec3 vecField(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv0 = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
    vec2 uv1 = (i.xy + (i.z + 1.0) * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
    vec3 c0 = texture2D(uLattice, uv0).rgb;
    vec3 c1 = texture2D(uLattice, uv1).rgb;
    return mix(c0, c1, f.z) - 0.5;
  }

  // 八面体球面展开（与异步烘焙 1536×1536 Atlas 完全可逆）
  vec2 octa(vec3 v) {
    vec2 uv = v.xy / (abs(v.x) + abs(v.y) + abs(v.z));
    if (v.z < 0.0) {
      vec2 signs = mix(vec2(-1.0), vec2(1.0), step(vec2(0.0), uv));
      uv = (1.0 - abs(uv.yx)) * signs;
    }
    return clamp(uv * 0.5 + 0.5, vec2(0.0005), vec2(0.9995));
  }

  vec4 material(vec3 v) {
    return texture2D(uAtlas, octa(normalize(v)));
  }

  float heightAt(vec3 v) {
    return (material(v).x - 0.45) * 0.041;
  }

  // 严格移植 planet.mjs L146-156 八步地形光线自阴影
  float shadow(vec3 origin, vec3 sun) {
    float vis = 1.0;
    float dist = 0.0025;
    for (int i = 0; i < 8; i++) {
      vec3 x = origin + sun * dist;
      float gap = length(x) - 1.0 - heightAt(x);
      vis = min(vis, smoothstep(-0.105, 0.024, (gap + 0.00034) / dist));
      dist *= 1.72;
    }
    return vis;
  }

  void main() {
    vec3 source = normalize(vLocalDir);
    vec3 solar = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);
    float mu = dot(solar, source);
    float z = sat(dot(toEye, source));

    if (uHasAtlas < 0.5) {
      float shelf = noise3D(source * 4.5 + 3.0);
      float canyon = abs(dot(source, normalize(vec3(0.71, -0.81, 0.09))) - 0.12 + 0.09 * sin(source.y * 7.0));
      float valley = 1.0 - smoothstep(0.04, 0.14, canyon);
      float melt = (1.0 - smoothstep(0.004, 0.022, canyon)) * smoothstep(0.32, 0.68, noise3D(source * 8.0));
      vec3 rust = mix(vec3(0.089, 0.102, 0.141), vec3(0.673, 0.334, 0.205), smoothstep(0.26, 0.60, shelf));
      rust = mix(rust, vec3(1.0, 0.85, 0.665), smoothstep(0.55, 0.82, shelf));
      float lambert = max(dot(source, solar), 0.0);
      vec3 col = srgbToLin(rust) * (1.29 * lambert + 0.04) * (1.0 - 0.35 * valley) + vec3(0.014, 0.019, 0.036);
      float pulse = 0.86 + 0.14 * sin(uWeatherTime * 1.4 + source.x * 16.0);
      col += vec3(1.0, 0.197, 0.021) * (2.2 * melt * pulse);
      col += srgbToLin(vec3(0.58, 0.735, 1.0)) * exp(-z * 8.0) * (0.04 + 0.90 * max(mu, 0.0));
      col += srgbToLin(vec3(0.92, 0.575, 0.30)) * exp(-z * 6.0) * max(mu, 0.0) * 0.65;
      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }

    vec4 m = material(source);
    float h = m.r / 0.77;

    // 切线空间微法线重构（planet.mjs L200-205，柔和限幅消除像素震荡）
    vec3 east = normalize(cross(abs(source.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), source));
    vec3 north = cross(source, east);
    float d = 0.00152;
    float eDiff = heightAt(source + east * d) - heightAt(source - east * d);
    float aDiff = heightAt(source + north * d) - heightAt(source - north * d);
    vec3 slope = clamp((east * eDiff + north * aDiff) * 0.5 / d, vec3(-1.35), vec3(1.35));
    vec3 geom = normalize(source - slope);

    float vis = mu > -0.20 ? shadow(source * (1.0 + heightAt(source)), solar) : 0.0;
    float lambert = clamp(dot(geom, solar), 0.0, 1.0) * vis;
    float ambient = clamp(dot(source, geom), 0.0, 1.0);
    float fine = noise3D(source * 460.0) - 0.5;

    // 原装三段铁锈风蚀沉积岩色板 + 23 级岩台地层条带
    vec3 rust = mix(vec3(0.089, 0.102, 0.141), vec3(0.673, 0.334, 0.205), smoothstep(0.261, 0.57, m.g));
    rust = mix(rust, vec3(1.0, 0.85, 0.665), smoothstep(0.472, 0.691, m.g));
    float strata = 1.0 - smoothstep(0.06, 0.24, abs(fract(h * 23.0) - 0.49));
    rust *= clamp(1.0 - 0.064 * strata + 0.115 * fine, 0.45, 1.35);

    float rim = max(0.0, 1.0 - z);
    float trench = clamp(0.46 + h * 0.73, 0.31, 1.0);
    vec3 body = srgbToLin(rust) * (1.29 * lambert + 0.03) * (0.68 + 0.32 * ambient) * trench + vec3(0.014, 0.019, 0.036);
    body += vec3(0.043, 0.083, 0.129) * smoothstep(0.0, 0.44, mu) * ambient;
    body += vec3(0.083, 0.128, 0.182) * sq(rim) * (0.26 + 0.67 * max(0.0, mu));
    body += vec3(0.070, 0.112, 0.181) * ambient * (1.0 - smoothstep(-0.53, 0.54, mu)) * (0.12 + 0.62 * h);

    // 炽热熔岩脉动与 6 采样点红热晕 aureole（planet.mjs L220-229）
    float pulse = 0.86 + 0.14 * sin(uWeatherTime * 1.45 + source.x * 16.0 - source.z * 11.0);
    float lava = m.b * m.b * pulse;
    vec2 fracture = octa(source);
    float aureole = 0.0;
    for (int i = 0; i < 6; i++) {
      float ang = float(i) * 2.4 + fine;
      vec2 stepUv = clamp(fracture + vec2(cos(ang), sin(ang)) * (0.00061 + 0.001 * float(i)), vec2(0.0005), vec2(0.9995));
      float glowSample = texture2D(uAtlas, stepUv).b;
      aureole += glowSample * glowSample;
    }
    body += aureole * vec3(0.172, 0.042, 0.012) * pulse;
    body += vec3(1.0, 0.197, 0.021) * 2.82 * lava + vec3(1.0, 1.01, 0.55) * sq(lava);

    // 高空硅尘涡羽悬浮遮蔽与地面本影投影 umbra（planet.mjs L230-244）
    float flight = 1.0 - smoothstep(0.01, 0.64, z);
    float day = smoothstep(-0.17, 0.32, mu);
    vec3 haze = vec3(0.99, 0.48, 0.23) * day;
    vec3 wind = normalize(source * 1.029);
    float smoke = material(wind).a;
    float cirrus = material(normalize(wind + 0.063 * solar + 0.016 * vecField(wind * 12.0))).a;
    smoke = clamp(0.86 * smoke + 0.3 * cirrus, 0.0, 1.0);
    float hanging = material(normalize(wind + solar * 0.014)).a;
    float umbra = material(normalize(source + solar * 0.036)).a;
    body *= 1.0 - 0.54 * umbra * day;

    vec3 veil = mix(vec3(0.42, 0.298, 0.255), vec3(1.33, 1.0, 0.69), clamp(0.67 + smoke - hanging, 0.0, 1.0));
    body = mix(body, veil, clamp(smoke * day * 0.92, 0.0, 0.91));

    body += haze * flight * 0.28 + vec3(0.42, 0.132, 0.035) * exp(-sq(mu * 5.0)) * smoothstep(-0.21, 0.3, mu);
    body += vec3(0.58, 0.735, 1.0) * exp(-z * 8.0) * (0.04 + 1.13 * max(mu, 0.0));
    body += vec3(0.92, 0.575, 0.30) * exp(-z * 6.0) * max(mu, 0.0);

    gl_FragColor = vec4(max(body, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * 判断当前目标是否为天狼星官方目录中的 Sirius II。
 */
export function isSirius2Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset !== true || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID &&
      body.id === BODY_ID &&
      !target.isMoon &&
      !body.isMoon &&
      !target.isStar &&
      !body.isStar &&
      target.parentId == null &&
      body.parentId == null &&
      !target.procedural &&
      !body.procedural &&
      [target.route, body.route, target.observerRoute, body.observerRoute].every(
        (r) => r == null || r === ROUTE_ID,
      ),
  );
}

/**
 * 构造 Sirius II 原生 07+09 真身球体。
 */
export function createSirius2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Sirius II globe requires THREE and a positive finite radius');
  }
  const latticeTex = new THREE.DataTexture(
    getLatticeBytes().slice(),
    FALLBACK_SIZE,
    FALLBACK_SIZE,
    THREE.RGBAFormat,
  );
  latticeTex.wrapS = THREE.RepeatWrapping;
  latticeTex.wrapT = THREE.RepeatWrapping;
  latticeTex.magFilter = THREE.LinearFilter;
  latticeTex.minFilter = THREE.LinearFilter;
  latticeTex.generateMipmaps = false;
  latticeTex.needsUpdate = true;

  const fallbackAtlas = new THREE.DataTexture(new Uint8Array([128, 128, 0, 0]), 1, 1, THREE.RGBAFormat);
  fallbackAtlas.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uLattice: { value: latticeTex },
      uAtlas: { value: atlasReady ? cachedAtlasTex : fallbackAtlas },
      uHasAtlas: { value: atlasReady ? 1.0 : 0.0 },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!atlasReady) {
    pendingMaterials.add(material);
    scheduleAtlasUpgrade(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sirius-2-native-globe';
  mesh.userData = {
    sirius2NativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    latticeTex.dispose();
    fallbackAtlas.dispose();
  });

  return mesh;
}
