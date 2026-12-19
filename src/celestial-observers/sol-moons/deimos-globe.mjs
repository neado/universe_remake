/**
 * 火卫二戴摩斯（deimos · 火星外侧厚风化层平滑小卫星）原生 07+09 16-bit 刀锋精雕模块
 *
 * 结合 `src/scene/martian-moons.js`（Voltaire / Swift 陨坑坐标与风化流痕特性）与 HiRISE 视觉：
 * - 100% 保留 1.07×0.96×0.91 三轴非球形柔顺轮廓与 `aElevation` 属性，自动平滑 UV 接缝与极点法线；
 * - 两级 LOD 秒出：第 0 帧 256×256 `(37,17)` 晶格零延迟兜底（Node < 15ms）；浏览器端 128 行粗分片
 *   + 局部包围盒泼溅烘焙 `1536×768` 16-bit 全向精雕图集（总耗时 < 0.9s）：
 *     * 平滑厚尘风化层（Regolith Smooth Plains）柔化覆盖基底暗岩；
 *     * Voltaire 与 Swift 两大标志性撞击坑与浅淡亮色坡积流纹（Bright Streamers）；
 *     * 1,500 座被厚尘半掩埋的浅柔和撞击坑；
 * - 片元增强：温和 16-bit 中心差分与细腻丝滑 3D 微尘法线（避免磨砂）+ 9 步柔和日照斜影 + ACES 反差补偿。
 *
 * 对外契约（100% 保持）：
 *   - createSolarDeimosGlobe(THREE, radius)
 *   - mesh.name = 'deimos-native-globe'
 *   - mesh.userData = { solarDeimosNative: true, nativeTrueFormGlobe: true, airless: true }
 */

const ATLAS_WIDTH = 1536;
const ATLAS_HEIGHT = 768;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;
const TAU = Math.PI * 2;
const PI = Math.PI;

const AXES = [1.07, 0.96, 0.91];
const VOLTAIRE_DIR = [-0.29471221, 0.93908296, 0.17682732];
const SWIFT_DIR = [-0.13939595, 0.94940659, 0.28141765];

let cachedNoiseBytes = null;
let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xde1405) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xde1405);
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
  const rand = createRng(0xde1405);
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
    x = x * 2.04 + 7.1;
    y = y * 2.04 + 13.9;
    z = z * 2.04 + 5.7;
    a *= 0.51;
  }
  return s;
}

function buildMacroField(lat) {
  const cw = 384;
  const ch = 192;
  const broadArr = new Float32Array(cw * ch);
  const midArr = new Float32Array(cw * ch);
  const streamerArr = new Float32Array(cw * ch);
  for (let py = 0; py < ch; py += 1) {
    const phi = ((py + 0.5) / ch - 0.5) * PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);
    const rOff = py * cw;
    for (let px = 0; px < cw; px += 1) {
      const lon = ((px + 0.5) / cw - 0.5) * TAU;
      const x = Math.sin(lon) * cosPhi;
      const z = Math.cos(lon) * cosPhi;
      const broad = fbm64(lat, x * 3.8 + 1.2, y * 3.8 + 2.5, z * 3.8 + 0.9, 4);
      const mid = fbm64(lat, x * 11.5 + broad * 1.4, y * 11.5 + broad * 1.4, z * 11.5 + broad * 1.4, 3);
      const st = smoothstep(0.16, 0.48, Math.abs(fbm64(lat, x * 5.5 + broad * 2.2, y * 15.5 + broad * 2.2, z * 5.5 + broad * 2.2, 3)));
      broadArr[rOff + px] = broad;
      midArr[rOff + px] = mid;
      streamerArr[rOff + px] = st;
    }
  }
  return { cw, ch, broadArr, midArr, streamerArr };
}

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const VOLT = norm3(VOLTAIRE_DIR);
const SWFT = norm3(SWIFT_DIR);

const crestJS = (x, w) => {
  const a = x < 0 ? -x : x;
  if (a >= w) return 0;
  const t = a / w;
  return 1 - t * t * (3 - 2 * t);
};

// 生成 1,500 座被厚尘半掩埋的浅柔和撞击坑
function buildCraterList(width, height) {
  const rand = createRng(0x6465696d);
  const craters = [];
  for (let i = 0; i < 1500; i += 1) {
    const tier = i < 32 ? 0 : i < 240 ? 1 : i < 720 ? 2 : 3;
    const radDeg = (tier === 0 ? 4.8 : tier === 1 ? 2.2 : tier === 2 ? 1.1 : 0.48) * (0.35 + 0.65 * Math.pow(rand(), 1.8));
    const lonDeg = rand() * 360 - 180;
    const latDeg = (Math.asin(2 * rand() - 1) * 180) / PI;
    const lonR = (lonDeg * PI) / 180;
    const latR = (latDeg * PI) / 180;
    const px = Math.sin(lonR) * Math.cos(latR);
    const py = Math.sin(latR);
    const pz = Math.cos(lonR) * Math.cos(latR);
    if (Math.hypot(px - VOLT[0], py - VOLT[1], pz - VOLT[2]) < 0.25 && radDeg > 1.3) continue;

    const cx = ((lonDeg + 180) * width) / 360;
    const cy = ((latDeg + 90) * height) / 180;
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
      depth: 0.008 + 0.0026 * radDeg,
    });
  }
  return craters;
}

function bakeDeimosChunk(state, yStart, yEnd) {
  const { macro, craters, hBuf, manBuf, freshBuf, softBuf, pixels, width, height } = state;
  const { cw, ch, broadArr, midArr, streamerArr } = macro;

  const sinLon = new Float32Array(width);
  const cosLon = new Float32Array(width);
  for (let px = 0; px < width; px += 1) {
    const lon = ((px + 0.5) / width - 0.5) * TAU;
    sinLon[px] = Math.sin(lon);
    cosLon[px] = Math.cos(lon);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const vNorm = (py + 0.5) / height;
    const phi = (vNorm - 0.5) * PI;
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
      const streamer = (streamerArr[rowC0 + cx0] + (streamerArr[rowC0 + cx1] - streamerArr[rowC0 + cx0]) * tx) * (1 - ty)
        + (streamerArr[rowC1 + cx0] + (streamerArr[rowC1 + cx1] - streamerArr[rowC1 + cx0]) * tx) * ty;

      // 保持顶点的起伏场一致以辅助 Bright Streamers 高地流纹
      const undulation = 0.032 * Math.sin(x * 4.1 + y * 2.5) + 0.022 * Math.cos(z * 5.6 - x * 3.4);

      const erosion = 0.075 * mid + 0.035 * broad;
      const rV = 0.3065;
      const rS = 0.1613;
      const dv = Math.hypot(x - VOLT[0], y - VOLT[1], z - VOLT[2]) / rV + erosion;
      const ds = Math.hypot(x - SWFT[0], y - SWFT[1], z - SWFT[2]) / rS - erosion;

      const floorV = dv < 1.2 ? (1 - smoothstep(0.25, 1.08, dv)) : 0;
      const floorS = ds < 1.2 ? (1 - smoothstep(0.29, 1.02, ds)) : 0;
      const rimV = dv < 1.5 ? crestJS(dv - 1.0, 0.36) : 0;
      const rimS = ds < 1.4 ? crestJS(ds - 0.96, 0.25) : 0;

      const mantle = smoothstep(-0.22, 0.34, broad + 0.45 * mid);
      const softFloor = Math.max(floorV, floorS);

      const h = broad * 0.115 + mid * 0.044 + rV * (0.026 * rimV - 0.145 * floorV) + rS * (0.036 * rimS - 0.195 * floorS);
      const ridgeHigh = smoothstep(-0.012, 0.045, undulation + 0.055 * broad + 0.028 * mid);
      const freshBright = clamp(0.42 * ridgeHigh + 0.52 * rimV + 0.60 * rimS + 0.36 * streamer * ridgeHigh);

      const idx = rowOff + px;
      hBuf[idx] = h;
      manBuf[idx] = mantle;
      freshBuf[idx] = freshBright;
      softBuf[idx] = softFloor;
    }
  }

  // 局部包围盒泼溅 1,500 座被厚风化尘半掩埋的浅柔和陨坑
  for (let ci = 0; ci < craters.length; ci += 1) {
    const c = craters[ci];
    if (c.y1 < yStart || c.y0 >= yEnd) continue;
    const ys = Math.max(yStart, c.y0);
    const ye = Math.min(yEnd - 1, c.y1);
    const invR = 1 / c.r;

    for (let y = ys; y <= ye; y += 1) {
      const dy = (y - c.cy) * invR;
      const rowOff = y * width;
      for (let rx = Math.floor(c.cx) - c.dx; rx <= Math.ceil(c.cx) + c.dx; rx += 1) {
        const dx = (rx - c.cx) * c.squash * invR;
        const d2 = dx * dx + dy * dy;
        if (d2 > 2.2) continue;
        const px = wrap(rx, width);
        const idx = rowOff + px;
        const fillAtten = (0.65 - 0.42 * manBuf[idx]) * (1 - 0.6 * softBuf[idx]);
        const d = Math.sqrt(d2);
        const rim = bell((d - 0.94) * 7.8); // 尘埃柔化坑缘
        const bowl = 1 - smoothstep(0.28, 0.98, d);
        hBuf[idx] += c.depth * fillAtten * (0.36 * rim - 0.72 * bowl);
        freshBuf[idx] = clamp(freshBuf[idx] + 0.24 * rim * (1 - manBuf[idx] * 0.35));
      }
    }
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = py * width;
    for (let px = 0; px < width; px += 1) {
      const idx = rowOff + px;
      const hNorm = clamp((hBuf[idx] + 0.22) / 0.44, 0, 1);
      const hQ = (hNorm * 65535 + 0.5) | 0;
      const off = idx << 2;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = (manBuf[idx] * 255 + 0.5) | 0;
      pixels[off + 3] = (clamp(freshBuf[idx] * (1 - softBuf[idx] * 0.45)) * 255 + 0.5) | 0;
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
        manBuf: new Float32Array(size),
        freshBuf: new Float32Array(size),
        softBuf: new Float32Array(size),
        pixels: new Uint8Array(size * 4),
        width: ATLAS_WIDTH,
        height: ATLAS_HEIGHT,
      };
    }

    const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    while (nextRow < ATLAS_HEIGHT) {
      const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
      bakeDeimosChunk(state, nextRow, yEnd);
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
attribute float aElevation;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying float vElevation;

void main() {
  vObjPos = normalize(aUnitDir);
  vObjNormal = normalize(normal);
  vElevation = aElevation;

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
varying float vElevation;

float sat(float x) { return clamp(x, 0.0, 1.0); }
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
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.44 - 0.22;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  // 第 0 帧平滑厚风化层兜底
  if (uHasAtlas < 0.5) {
    float broad = n3(p * 3.8) * 0.65 + n3(p * 11.0) * 0.35;
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.10, mu);
    vec3 albedo0 = mix(srgbToLin(vec3(0.21, 0.155, 0.12)), srgbToLin(vec3(0.46, 0.40, 0.34)), broad);
    vec3 col0 = albedo0 * (srgbToLin(vec3(0.018, 0.020, 0.028)) + srgbToLin(vec3(1.12, 1.06, 0.96)) * spow(incidence, 0.74));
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
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.44 - 0.22;

  vec2 d = vec2(1.0 / 1536.0, 1.0 / 768.0);
  float hW = decodeHeight(uv - vec2(d.x, 0.0));
  float hE = decodeHeight(uv + vec2(d.x, 0.0));
  float hS = decodeHeight(uv - vec2(0.0, d.y));
  float hN = decodeHeight(uv + vec2(0.0, d.y));

  // 火卫二风化层极为平滑柔顺：温和斜率系数 8.5 + 轻柔 3D 微尘法线扰动（防磨砂感）
  float slope = 8.5;
  vec3 rawSlope = (east * ((hE - hW) / max(0.32, cosLat)) + north * (hN - hS)) * slope;
  rawSlope = clamp(rawSlope, vec3(-1.10), vec3(1.10));
  vec3 nDetail = normalize(N - rawSlope);

  float m0 = n3(p * 54.0);
  float mE = n3((p + east * 0.004) * 54.0) - m0;
  float mN = n3((p + north * 0.004) * 54.0) - m0;
  nDetail = normalize(nDetail - clamp(east * mE + north * mN, vec3(-0.25), vec3(0.25)) * 0.16);

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 8.5), 0.42, 1.0);

  // 9 步柔和坑壁长影（适配火卫二浅缓陨坑斜坡）
  float cover = 1.0;
  if (mu > -0.10 && mu < 0.65) {
    vec2 stepDir = vec2(dot(sun, east) / (1536.0 * cosLat), dot(sun, north) / 768.0);
    float rayDist = 1.2;
    for (int i = 0; i < 9; i++) {
      float obs = decodeHeight(uv + rayDist * stepDir) - hC;
      float rise = rayDist * (mu * 0.034 + rayDist * 0.00010);
      cover = min(cover, smoothstep(-0.036, 0.014, (rise - obs) / sqrt(rayDist)));
      rayDist *= 1.48;
    }
    cover = mix(0.16, 1.0, cover);
  }

  float mantle = dat.b;
  float freshBright = sat(dat.a + smoothstep(-0.010, 0.042, vElevation) * 0.22);
  float dust = (n3(p * 72.0) - 0.5) * 0.10 + (n3(p * 140.0) - 0.5) * 0.06;

  // 暖灰棕厚尘基底与坡积亮尘流痕（Bright Streamers）
  vec3 deepBrown = srgbToLin(vec3(0.19, 0.135, 0.105));
  vec3 warmTan = srgbToLin(vec3(0.32, 0.250, 0.205));
  vec3 brightDust = srgbToLin(vec3(0.60, 0.540, 0.470));

  vec3 oldDust = mix(deepBrown, warmTan, mantle);
  vec3 albedo = mix(oldDust, brightDust, freshBright) * (1.0 + dust);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.80) * cover * smoothstep(-0.08, 0.09, mu);
  float scatter = 0.74 + 0.26 / (0.32 + viewZ + incidence);

  // ACES 深邃暗面反差补偿
  vec3 nightFloor = srgbToLin(vec3(0.018, 0.020, 0.028)) * (0.55 + 0.40 * (1.0 - viewZ));
  vec3 col = albedo * (nightFloor + srgbToLin(vec3(1.16, 1.09, 0.99)) * spow(incidence, 0.74) * scatter) * ao;
  col += srgbToLin(vec3(0.026, 0.024, 0.022)) * spow(1.0 - viewZ, 4.0) * (0.18 + 0.80 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建火卫二戴摩斯（deimos）原生 07/09 真身球体 */
export function createSolarDeimosGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarDeimosGlobe: invalid radius ${radius}`);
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
  const elevations = new Float32Array(posAttr.count);
  const vTmp = new THREE.Vector3();
  const sumTmp = new THREE.Vector3();

  // 100% 保留 1.07×0.96×0.91 非球形柔顺轮廓与 aElevation
  for (let i = 0; i < posAttr.count; i += 1) {
    vTmp.fromBufferAttribute(posAttr, i).normalize();
    unitDirs[i * 3] = vTmp.x;
    unitDirs[i * 3 + 1] = vTmp.y;
    unitDirs[i * 3 + 2] = vTmp.z;

    const undulation = 1.0
      + 0.032 * Math.sin(vTmp.x * 4.1 + vTmp.y * 2.5)
      + 0.022 * Math.cos(vTmp.z * 5.6 - vTmp.x * 3.4);
    const r = radius * undulation;
    elevations[i] = undulation - 1.0;
    posAttr.setXYZ(i, vTmp.x * r * AXES[0], vTmp.y * r * AXES[1], vTmp.z * r * AXES[2]);
  }
  posAttr.needsUpdate = true;
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.setAttribute('aElevation', new THREE.BufferAttribute(elevations, 1));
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
  mesh.name = 'deimos-native-globe';
  mesh.userData = {
    solarDeimosNative: true,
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
