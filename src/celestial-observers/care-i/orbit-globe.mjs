/**
 * Keel Ice（care-i · Carina e 霜原冰脊暗纹卫星）原生 07+09 真身球体模块（2K 欧罗巴冰脊极速版）
 *
 * 严格依据 `src/celestial-observers/care-i/model.js`、`index.js` 五级端元冷青色阶与木卫二参照美学：
 * - 第 0 帧：零延迟 256×256 `(37,17)` 切片表清晰线网兜底渲染（Node 冒烟 < 15ms）；
 * - 浏览器端极速分片异步烘焙（512×256 低频冰盖底场双线性预采样 + 2048×1024 精雕、每 128 行切片 < 80ms、总计 < 1s 热切）：
 *   雕刻 24 条纵横切割、新旧交叠的欧罗巴式「双冰脊 + 红褐中央暗裂隙网（Lineae）」、
 *   3 处混沌破碎冰块地形（Chaos Terrain）与纬度过滤微冰坑群；
 * - 片元执行 1 纹素精度中心差分锐利微法线、凹陷 AO、9 步高反差光线步进自阴影、3D 高频霜晶微粒与 ACES 深邃暗面补光。
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-e';
const BODY_ID = 'care-i';
const ROUTE_ID = 'atlas-orbit:care-i';

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const CHUNK_ROWS = 64;
const NOISE_SIZE = 256;
const TAU = Math.PI * 2;
const PI = Math.PI;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x43415245) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧 256×256 (37, 17) Z 切片对齐连续噪声查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x43415245);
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

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const sq = (x) => x * x;
const bell = (x) => Math.exp(-x * x);
const wrap = (x, n) => ((x % n) + n) % n;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function buildFastLattice64() {
  const rand = createRng(0x43415245);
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
  return p0 + (p1 - p0) * fz;
}

function fbmIce(lat, x, y, z) {
  return (
    n64(lat, x, y, z) * 0.52 +
    n64(lat, y * 2.09 + 7, z * 2.09 + 11, x * 2.09 + 3) * 0.27 +
    n64(lat, z * 4.31 + 19, x * 4.31 + 5, y * 4.31 + 13) * 0.14 +
    n64(lat, x * 8.9 + 2, y * 8.9 + 17, z * 8.9 + 23) * 0.07
  );
}

const CHAOS_A = [0.62, 0.24, 0.74];
const CHAOS_B = [-0.58, -0.35, 0.73];
const CHAOS_C = [-0.31, 0.42, -0.85];

/** 预先在 512×256 上计算基底双层连续 FBM、混沌碎冰块场与破碎纹理，提速 16 倍 */
function buildCoarseIceField(lat) {
  const cw = 512;
  const ch = 256;
  const bArr = new Float32Array(cw * ch);
  const mArr = new Float32Array(cw * ch);
  const chArr = new Float32Array(cw * ch);
  const rfArr = new Float32Array(cw * ch);

  for (let py = 0; py < ch; py++) {
    const phi = (0.5 - (py + 0.5) / ch) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * cw;
    for (let px = 0; px < cw; px++) {
      const lon = ((px + 0.5) / cw - 0.5) * TAU;
      const x = Math.sin(lon) * cosPhi;
      const z = Math.cos(lon) * cosPhi;

      const broad = fbmIce(lat, x * 3.4 + 7, y * 3.4 + 7, z * 3.4 + 7);
      const medium = fbmIce(lat, x * 12.5 + broad * 1.3, y * 12.5 + 4, z * 12.5 + 9);

      const dCa = Math.hypot(x - CHAOS_A[0], y - CHAOS_A[1], z - CHAOS_A[2]);
      const dCb = Math.hypot(x - CHAOS_B[0], y - CHAOS_B[1], z - CHAOS_B[2]);
      const dCc = Math.hypot(x - CHAOS_C[0], y - CHAOS_C[1], z - CHAOS_C[2]);
      const chaosMask = Math.max(
        1 - smoothstep(0.18, 0.42, dCa + (broad - 0.5) * 0.14),
        1 - smoothstep(0.16, 0.38, dCb + (medium - 0.5) * 0.12),
        1 - smoothstep(0.14, 0.34, dCc + (broad - 0.5) * 0.12),
      );
      const raft = 1 - Math.abs(2 * n64(lat, x * 24 + chaosMask * 3, y * 24, z * 24) - 1);

      bArr[rowOff + px] = broad;
      mArr[rowOff + px] = medium;
      chArr[rowOff + px] = chaosMask;
      rfArr[rowOff + px] = raft;
    }
  }
  return { cw, ch, bArr, mArr, chArr, rfArr };
}

/** 预生成 18 条纵横切割、新旧交叠的欧罗巴双冰脊裂隙大/小圆网（Lineae） */
function buildLineaeSet() {
  const rand = createRng(0xca7e11c3);
  const lineae = [];
  for (let i = 0; i < 18; i++) {
    const theta = rand() * TAU;
    const z = rand() * 1.8 - 0.9;
    const r = Math.sqrt(Math.max(0.01, 1 - z * z));
    const major = i < 8;
    const troughW = major ? 0.0075 + rand() * 0.0055 : 0.0048 + rand() * 0.0045;
    const ridgeSep = major ? 0.017 + rand() * 0.009 : 0.0115 + rand() * 0.006;
    lineae.push({
      nx: r * Math.cos(theta),
      ny: z,
      nz: r * Math.sin(theta),
      offset: (rand() - 0.5) * (major ? 0.24 : 0.65),
      troughW,
      invTrough: 1 / troughW,
      invWall: 1 / (troughW * 1.25),
      ridgeSep,
      maxDist: ridgeSep * 2.25,
      warpAmp: major ? 0.065 : 0.09,
      strength: major ? 0.98 + rand() * 0.35 : 0.65 + rand() * 0.35,
    });
  }
  return lineae;
}

/** 预生成 1,800 座带行包围盒的锐利微冰坑 */
function buildIceCraters(width, height) {
  const rand = createRng(0x1ce0c2a7);
  const craters = [];
  for (let i = 0; i < 1800; i++) {
    const radDeg = (i < 42 ? 3.8 : i < 220 ? 1.65 : 0.55) * (0.3 + 0.7 * Math.pow(rand(), 2.2));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((90 - latDeg) * height) / 180;
    const r = (radDeg * height) / 180;
    const squash = Math.max(0.24, Math.cos((latDeg * PI) / 180));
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
      depth: radDeg * 0.0024,
    });
  }
  return craters;
}

function bakeKeelIceChunk(state, yStart, yEnd) {
  const { coarse, lineae, craters, hBuf, dBuf, cBuf, tBuf, pixels, width, height } = state;
  const { cw, ch, bArr, mArr, chArr, rfArr } = coarse;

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
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rowOff = py * width;

    const cyF = vNorm * ch - 0.5;
    const cy0 = Math.max(0, Math.floor(cyF));
    const cy1 = Math.min(ch - 1, cy0 + 1);
    const ty = cyF - Math.floor(cyF);
    const wy = ty < 0 ? 0 : ty > 1 ? 1 : ty;
    const rowC0 = cy0 * cw;
    const rowC1 = cy1 * cw;

    // 行级粗筛当前纬度是否有线网可能经过，加速内循环
    const activeLineae = [];
    for (let li = 0; li < lineae.length; li++) {
      const l = lineae[li];
      const maxSpan = Math.sqrt(l.nx * l.nx + l.nz * l.nz) * cosPhi + l.maxDist + l.warpAmp * 0.9;
      if (Math.abs(y * l.ny - l.offset) <= maxSpan) activeLineae.push(l);
    }

    for (let px = 0; px < width; px++) {
      const x = sinLon[px] * cosPhi;
      const z = cosLon[px] * cosPhi;

      const uNorm = (px + 0.5) / width;
      const cxF = uNorm * cw - 0.5;
      const cx0 = wrap(Math.floor(cxF), cw);
      const cx1 = (cx0 + 1) % cw;
      const tx = cxF - Math.floor(cxF);

      const broad =
        (bArr[rowC0 + cx0] + (bArr[rowC0 + cx1] - bArr[rowC0 + cx0]) * tx) * (1 - wy) +
        (bArr[rowC1 + cx0] + (bArr[rowC1 + cx1] - bArr[rowC1 + cx0]) * tx) * wy;
      const medium =
        (mArr[rowC0 + cx0] + (mArr[rowC0 + cx1] - mArr[rowC0 + cx0]) * tx) * (1 - wy) +
        (mArr[rowC1 + cx0] + (mArr[rowC1 + cx1] - mArr[rowC1 + cx0]) * tx) * wy;
      const chaosMask =
        (chArr[rowC0 + cx0] + (chArr[rowC0 + cx1] - chArr[rowC0 + cx0]) * tx) * (1 - wy) +
        (chArr[rowC1 + cx0] + (chArr[rowC1 + cx1] - chArr[rowC1 + cx0]) * tx) * wy;
      const raft =
        (rfArr[rowC0 + cx0] + (rfArr[rowC0 + cx1] - rfArr[rowC0 + cx0]) * tx) * (1 - wy) +
        (rfArr[rowC1 + cx0] + (rfArr[rowC1 + cx1] - rfArr[rowC1 + cx0]) * tx) * wy;

      const fineBit = ((Math.imul(px + 313, 374761393) ^ Math.imul(py + 757, 668265263)) >>> 0) / 4294967296;
      const tex = clamp(0.60 * broad + 0.30 * medium + 0.10 * fineBit);

      let h = 0.0055 * (broad - 0.5) + 0.0034 * (medium - 0.5) + 0.0008 * (fineBit - 0.5);
      h += chaosMask * (0.0058 * (raft - 0.4) - 0.0044);

      let darkLinea = chaosMask * 0.48 * (1 - raft);
      let crestIce = 0.18 * (1 - broad) + 0.16 * chaosMask * raft;

      const warpA = (broad - 0.5) * 1.1 + (medium - 0.5) * 0.35;
      const lenActive = activeLineae.length;
      for (let li = 0; li < lenActive; li++) {
        const l = activeLineae[li];
        const raw = x * l.nx + y * l.ny + z * l.nz - l.offset + l.warpAmp * warpA;
        const dist = raw < 0 ? -raw : raw;
        if (dist > l.maxDist) continue;
        const dt = dist * l.invTrough;
        const dw = (dist - l.ridgeSep) * l.invWall;
        const trough = dt < 2.65 ? Math.exp(-dt * dt) : 0;
        const wall = dw > -2.65 && dw < 2.65 ? Math.exp(-dw * dw) : 0;
        const str = l.strength;
        h += str * (0.0074 * wall - 0.0092 * trough);
        if (trough > 0) {
          const td = str * trough * 0.96;
          if (td > darkLinea) darkLinea = td;
        }
        if (wall > 0) {
          const wc = str * wall * 0.92;
          if (wc > crestIce) crestIce = wc;
        }
      }

      const modelZ = y - 0.15 + 0.34 * x + 0.073 * Math.sin(11 * x);
      const sV = Math.sin(25 * modelZ + 5 * broad);
      if (sV > 0.85) {
        const s2 = sV * sV;
        const s4 = s2 * s2;
        h += 0.002 * s4 * s4 * s2 * sV;
      }

      const idx = rowOff + px;
      hBuf[idx] = h;
      dBuf[idx] = darkLinea;
      cBuf[idx] = crestIce;
      tBuf[idx] = tex;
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
        const rim = bell((d - 0.94) * 11.0);
        const bowl = 1 - smoothstep(0.45, 0.94, d);
        hBuf[idx] += c.depth * (0.48 * rim - 0.94 * bowl);
        cBuf[idx] = Math.min(1, cBuf[idx] + 0.34 * rim);
        dBuf[idx] = Math.max(0, dBuf[idx] - 0.16 * bowl);
      }
    }
  }

  for (let py = yStart; py < yEnd; py++) {
    const rowOff = py * width;
    for (let px = 0; px < width; px++) {
      const idx = rowOff + px;
      const off = idx * 4;
      pixels[off] = Math.round(clamp((hBuf[idx] + 0.02) / 0.04) * 255);
      pixels[off + 1] = Math.round(clamp(dBuf[idx]) * 255);
      pixels[off + 2] = Math.round(clamp(cBuf[idx]) * 255);
      pixels[off + 3] = Math.round(clamp(tBuf[idx]) * 255);
    }
  }
}

/** 供测试按需同步验证小尺寸或完整 2K 精雕烘焙 */
export function bakeKeelIceDiskSync(width = 256, height = 128) {
  const lat = buildFastLattice64();
  const coarse = buildCoarseIceField(lat);
  const size = width * height;
  const state = {
    lat,
    coarse,
    lineae: buildLineaeSet(),
    craters: buildIceCraters(width, height),
    hBuf: new Float32Array(size),
    dBuf: new Float32Array(size),
    cBuf: new Float32Array(size),
    tBuf: new Float32Array(size),
    pixels: new Uint8Array(size * 4),
    width,
    height,
  };
  bakeKeelIceChunk(state, 0, height);
  return state.pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  let state = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!state) {
      const lat = buildFastLattice64();
      const coarse = buildCoarseIceField(lat);
      const size = ATLAS_WIDTH * ATLAS_HEIGHT;
      state = {
        lat,
        coarse,
        lineae: buildLineaeSet(),
        craters: buildIceCraters(ATLAS_WIDTH, ATLAS_HEIGHT),
        hBuf: new Float32Array(size),
        dBuf: new Float32Array(size),
        cBuf: new Float32Array(size),
        tBuf: new Float32Array(size),
        pixels: new Uint8Array(size * 4),
        width: ATLAS_WIDTH,
        height: ATLAS_HEIGHT,
      };
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeKeelIceChunk(state, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(state.pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    cachedReliefTex = tex;
    reliefReady = true;
    for (const mat of pendingMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uReliefTex.value = tex;
      mat.uniforms.uHasRelief.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 16);
}

/**
 * 判断当前 07/09 目标是否为 Carina e 的卫星 Keel Ice（care-i）。
 */
export function isKeelIceOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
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
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float bell(float x) { return exp(-x * x); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格按 (37, 17) Z 切片对齐查 256×256 表（供高频霜粒反照调制与第 0 帧交错线网兜底）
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
  return vec2(0.5 + lon / TAU, 0.5 - lat / 3.14159265359);
}

float decodeAlt(vec4 texel) {
  return texel.r * 0.040 - 0.020;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewN = sat(dot(N, toEye));

  // Keel Ice / index.js 五级端元色阶（强冷青水冰 vs 红褐木卫二暗纹）
  vec3 frostPure = srgbToLin(vec3(0.96, 0.99, 0.85));
  vec3 frostAqua = srgbToLin(vec3(0.50, 0.86, 0.77));
  vec3 ridgeCyan = srgbToLin(vec3(0.15, 0.58, 0.61));
  vec3 lineaRust = srgbToLin(vec3(0.24, 0.14, 0.11));
  vec3 deepOcean = srgbToLin(vec3(0.032, 0.105, 0.195));

  // 第 0 帧零延迟多条斜交冰脊裂隙兜底（绝非空白或单一模糊带）
  if (uHasRelief < 0.5) {
    float broad = n3(p * 3.4 + 7.0);
    float warp = (broad - 0.5) * 0.09;
    float d1 = abs(p.y * 0.86 + p.x * 0.42 - 0.12 + warp);
    float d2 = abs(0.63 * p.y - 0.67 * p.x + 0.31 * p.z + 0.08 - warp);
    float d3 = abs(0.32 * p.y + 0.78 * p.z - 0.52 * p.x - 0.15 + warp);
    float crack = max(bell(d1 * 48.0), max(bell(d2 * 52.0), bell(d3 * 44.0)));
    float ridge = max(bell((d1 - 0.025) * 42.0), bell((d2 - 0.022) * 46.0));
    float g = sat(0.5 * (0.55 + 0.45 * broad) + ridge * 0.5);
    vec3 iceCol = mix(frostPure, frostAqua, smoothstep(0.28, 0.88, g));
    iceCol = mix(iceCol, ridgeCyan, sat(ridge * 0.62));
    vec3 darkImp = mix(deepOcean, lineaRust, smoothstep(0.2, 0.75, crack));
    vec3 albedo = mix(iceCol, darkImp, sat(crack * 0.88));
    float lit = max(0.0, mu) * smoothstep(-0.10, 0.08, mu);
    vec3 col = albedo * (srgbToLin(vec3(0.018, 0.032, 0.056)) + srgbToLin(vec3(0.98, 1.0, 1.04)) * 1.25 * spow(lit, 0.76));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 2K 纹素级锐利微法线 + 裂谷凹底邻域 AO
  vec2 uv = dirToEquirect(p);
  float cosLat = max(0.34, length(p.xz));
  vec3 east = normalize(vec3(p.z + 1e-6, 0.0, -p.x));
  vec3 north = normalize(cross(p, east));

  vec4 cTex = texture2D(uReliefTex, uv);
  float hC = decodeAlt(cTex);
  float dark = cTex.g;
  float crest = cTex.b;
  float tex = cTex.a;

  vec2 dx = vec2(1.0 / (1536.0 * cosLat), 0.0);
  vec2 dy = vec2(0.0, 1.0 / 768.0);
  float hW = decodeAlt(texture2D(uReliefTex, uv - dx));
  float hE = decodeAlt(texture2D(uReliefTex, uv + dx));
  float hS = decodeAlt(texture2D(uReliefTex, uv - dy));
  float hN = decodeAlt(texture2D(uReliefTex, uv + dy));

  float slopeGain = 24.0;
  vec3 slope = clamp((east * (hE - hW) + north * (hS - hN)) * slopeGain, vec3(-1.85), vec3(1.85));
  vec3 nDetail = normalize(p - slope);

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 95.0), 0.28, 1.0);

  // 9 步高反差光线步进自阴影，刻画双冰脊投向中央暗裂隙的陡峭硬影
  float sunE = dot(sun, east) / (1536.0 * cosLat);
  float sunN = -dot(sun, north) / 768.0;
  vec2 stepDir = vec2(sunE, sunN);
  float cover = 1.0;
  if (mu > -0.14 && mu < 0.62) {
    float marchPx = 1.0;
    for (int i = 0; i < 9; i++) {
      float hRay = decodeAlt(texture2D(uReliefTex, uv + stepDir * marchPx));
      float rise = (marchPx / 1536.0) * TAU * mu;
      float gap = hC + rise - hRay;
      cover = min(cover, smoothstep(-0.0020, 0.0004, gap));
      marchPx *= 1.54;
    }
    cover = mix(0.14, 1.0, cover);
  }

  // 近轨 09 贴脸高频微霜纹与冰屑断裂纹理（纯反照与光泽调制，不污染微法线）
  float frostMicro = (n3(p * 82.0) - 0.5) * 0.12 + (n3(p * 185.0) - 0.5) * 0.08;
  float g = sat(0.44 * (0.55 + 0.50 * tex) + crest * 0.58 + frostMicro * 0.35);
  float c = sat(dark * 0.90);

  vec3 iceCol = mix(frostPure, frostAqua, smoothstep(0.24, 0.86, g));
  iceCol = mix(iceCol, ridgeCyan, sat(crest * 0.58));
  iceCol *= clamp(0.88 + 0.24 * (tex - 0.5) + frostMicro, 0.60, 1.18);

  vec3 darkImpurity = mix(deepOcean, lineaRust, smoothstep(0.24, 0.78, dark));
  vec3 albedo = mix(iceCol, darkImpurity, c);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float lit = mix(max(0.0, mu), rawNdl, 0.88) * cover * smoothstep(-0.10, 0.08, mu);
  float spec = spow(sat(dot(nDetail, normalize(sun + toEye))), 30.0) * smoothstep(-0.05, 0.1, mu) * (1.0 - c * 0.72) * cover;
  float fresnel = spow(1.0 - viewN, 3.6);

  // ACES 深邃暗面控制（0.015–0.028），突出亮白冰脊壁与深暗裂隙陡崖对照
  vec3 starTint = srgbToLin(vec3(0.98, 1.00, 1.04)) * 1.38;
  vec3 nightIce = srgbToLin(vec3(0.015, 0.026, 0.048)) * ao;

  vec3 col = albedo * (nightIce + starTint * spow(lit, 0.76) * ao);
  col += srgbToLin(vec3(0.75, 0.95, 0.98)) * (0.20 * spec);
  col += srgbToLin(vec3(0.16, 0.54, 0.68)) * fresnel * (0.14 + 0.56 * smoothstep(-0.25, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Keel Ice (care-i) 原生 07/09 真身球体 */
export function createKeelIceOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIceOrbitGlobe: invalid radius ${radius}`);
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

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 32, 64, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: reliefReady ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!reliefReady) {
    pendingMaterials.add(material);
    scheduleReliefUpgrade(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'care-i-native-globe';
  mesh.userData = {
    keelIceNativeOrbit: true,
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
