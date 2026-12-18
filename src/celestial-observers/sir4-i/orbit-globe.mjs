// Frostbite (sir4-i) 07 沙盘与 09 广域轨道原生真身球体模块（2K 旗舰精雕升舱版）
// 第 0 帧以 256×256 晶格表零延迟兜底，随后在浏览器空闲切片异步烘焙
// 原装 src/celestial-observers/sir4-i/render.mjs 2048×1024 精雕图（3,601 座空间分桶球面陨坑 + 四重错动断层弧）。

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sir4-i';
const ROUTE_ID = 'atlas-orbit:sir4-i';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;
const FALLBACK_NOISE_SIZE = 256;

let cachedFallbackBytes = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createLcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧轻量 256×256 晶格查找表（G 通道严格按 (37, 17) 对齐 R 通道，符合 3D 切片铁律） */
function getFallbackNoiseBytes() {
  if (cachedFallbackBytes) return cachedFallbackBytes;
  const data = new Uint8Array(FALLBACK_NOISE_SIZE * FALLBACK_NOISE_SIZE * 4);
  for (let y = 0; y < FALLBACK_NOISE_SIZE; y++) {
    for (let x = 0; x < FALLBACK_NOISE_SIZE; x++) {
      const i = (y * FALLBACK_NOISE_SIZE + x) * 4;
      let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + 1442695041) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h = h ^ (h >>> 16);
      data[i] = h & 255;
      data[i + 2] = (h >>> 8) & 255;
      data[i + 3] = 255;
    }
  }
  for (let y = 0; y < FALLBACK_NOISE_SIZE; y++) {
    for (let x = 0; x < FALLBACK_NOISE_SIZE; x++) {
      const i = (y * FALLBACK_NOISE_SIZE + x) * 4;
      const sx = (x + 37) & 255;
      const sy = (y + 17) & 255;
      data[i + 1] = data[(sy * FALLBACK_NOISE_SIZE + sx) * 4];
    }
  }
  cachedFallbackBytes = data;
  return cachedFallbackBytes;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function ease(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(a, b, x) {
  return ease(clamp((x - a) / (b - a), 0, 1));
}

/**
 * 确定性构建原装 Frostbite 64^3 噪声晶格与 3,601 座三维球面陨石坑空间哈希桶
 * 严格对应 src/celestial-observers/sir4-i/render.mjs L9-42
 */
function buildFrostbiteField() {
  const rng = createLcg(0x6c7aff);
  const lattice = new Float32Array(64 * 64 * 64);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rng();

  const cells = new Map();
  const cellKey = (x, y, z) => x + 64 * y + 4096 * z;
  const addBasin = (x, y, z, radius) => {
    const edge = 1.55 * radius;
    const c = { x, y, z, radius, r2Max: radius * radius * 2.25 };
    const i0 = Math.floor((x - edge) * 10);
    const i1 = Math.floor((x + edge) * 10);
    const j0 = Math.floor((y - edge) * 10);
    const j1 = Math.floor((y + edge) * 10);
    const k0 = Math.floor((z - edge) * 10);
    const k1 = Math.floor((z + edge) * 10);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        for (let k = k0; k <= k1; k++) {
          const id = cellKey(i, j, k);
          let list = cells.get(id);
          if (!list) {
            list = [];
            cells.set(id, list);
          }
          list.push(c);
        }
      }
    }
  };

  // 主盆地：原装 surfacePoint(0, 0, { lat: 12, lon: 35 }), r = 0.155
  const lat0 = (12 * Math.PI) / 180;
  const lon0 = (35 * Math.PI) / 180;
  const cLat0 = Math.cos(lat0);
  addBasin(cLat0 * Math.sin(lon0), Math.sin(lat0), cLat0 * Math.cos(lon0), 0.155);

  for (let i = 0; i < 3600; i++) {
    const y = 2 * rng() - 1;
    const angle = 2 * Math.PI * rng();
    const radial = Math.sqrt(1 - y * y);
    const r = 0.004 + Math.pow(rng(), 7) * (i < 320 ? 0.102 : 0.028);
    addBasin(Math.sin(angle) * radial, y, Math.cos(angle) * radial, r);
  }

  return { lattice, cells, cellKey };
}

function sampleLattice(lattice, x, y, z) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const a = i & 63;
  const b = (i + 1) & 63;
  const c = (j & 63) << 6;
  const d = ((j + 1) & 63) << 6;
  const e = (k & 63) << 12;
  const f = ((k + 1) & 63) << 12;
  const u = ease(x - i);
  const v = ease(y - j);
  const w = ease(z - k);
  const l00 = lerp(lattice[e + c + a], lattice[e + c + b], u);
  const l01 = lerp(lattice[e + d + a], lattice[e + d + b], u);
  const l10 = lerp(lattice[f + c + a], lattice[f + c + b], u);
  const l11 = lerp(lattice[f + d + a], lattice[f + d + b], u);
  return lerp(lerp(l00, l01, v), lerp(l10, l11, v), w);
}

/**
 * 在等距圆柱贴图上分块烘焙 Frostbite 四通道精雕地形：
 * R = 高度 [-0.032, +0.032] -> [0, 1]
 * G = 冰壳固有反照率 tone [0, 1.35] -> [0, 1]
 * B = 断层及微裂隙网络 cracks [0, 1]
 * A = 断层冰晕 band/halo [0, 1.4] -> [0, 1]
 */
function bakeFrostbiteRows(field, pixels, width, height, yStart, yEnd) {
  const { lattice, cells, cellKey } = field;
  const TAU = Math.PI * 2;

  for (let py = yStart; py < yEnd; py++) {
    const v = (py + 0.5) / height;
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * TAU;
      const x = cosPhi * Math.cos(theta);
      const z = cosPhi * Math.sin(theta);

      const continent = sampleLattice(lattice, 3 * x + 7, 3 * y, 3 * z);
      const drift = sampleLattice(lattice, 7 * x, 7 * y, 7 * z);
      const n = sampleLattice(lattice, 14 * x, 14 * y + 9, 14 * z);
      const rough = sampleLattice(lattice, 38 * x, 38 * y, 38 * z);
      const granules = sampleLattice(lattice, 92 * x, 92 * y, 92 * z);
      const snow = sampleLattice(lattice, 235 * x, 235 * y, 235 * z);
      const dust = sampleLattice(lattice, 525 * x, 525 * y, 525 * z);

      const offset =
        (drift - 0.5) * 0.15 +
        (n - 0.5) * 0.055 +
        (rough - 0.5) * 0.018 +
        (granules - 0.5) * 0.006;
      const warp = offset * 0.41 + (granules - 0.5) * 0.003 + (snow - 0.5) * 0.0012;

      const a0 = Math.abs(0.36 * x + 0.89 * y - 0.23 * z - 0.05 + warp);
      const a1 = Math.abs(0.78 * x - 0.48 * y + 0.47 * z - 0.18 - warp);
      const a2 = Math.abs(0.51 * x + 0.12 * y - 0.85 * z + 0.48 + warp * 0.47);
      const a3 = Math.abs(0.03 * x + 0.95 * y + 0.31 * z + 0.18 + warp);
      const arcs = Math.min(a0, a1, a2, a3);

      const faultNoise = sampleLattice(lattice, x * 3.2 + offset, y * 3.2 + offset, z * 3.2 + 4);
      const fault = Math.min(arcs * 1.25, Math.abs(faultNoise - 0.47 + warp * 0.57) * 2.9);
      const filaments = Math.abs(sampleLattice(lattice, x * 7 + 11, y * 7 + offset, z * 7 + offset) - 0.55);

      const line = 1 - smooth(0.002, 0.016, fault);
      const fine = 1 - smooth(0.001, 0.009, filaments);
      const halo = (1 - smooth(0.013, 0.064, fault)) * (0.52 + 0.72 * drift);
      const rim = 1 - smooth(0.002, 0.014, Math.abs(fault - 0.022));
      const cracks = Math.max(line, 0.45 * fine);

      const polar = smooth(0.69, 0.94, Math.abs(y) + (n - 0.5) * 0.09 + (rough - 0.5) * 0.035);
      const chaos = smooth(0.23, 0.7, continent * 0.56 + drift * 0.44);
      const rock =
        (rough - 0.5) * 0.0038 +
        (granules - 0.5) * 0.0019 +
        (snow - 0.5) * 0.0009 +
        (dust - 0.5) * 0.00042;

      let h =
        0.004 * continent +
        0.005 * drift +
        0.002 * n +
        rock * (0.19 + chaos) +
        (0.00148 * rim - 0.0025 * line - 0.00078 * fine) * (1 - 0.68 * polar);

      let tone =
        0.72 +
        (continent - 0.5) * 0.36 +
        (drift - 0.5) * 0.24 +
        (n - 0.5) * 0.12 +
        (rough - 0.5) * 0.12 +
        (snow - 0.5) * 0.08 +
        (dust - 0.5) * 0.055 +
        0.14 * polar -
        0.12 * chaos +
        (0.1 * rim - 0.27 * cracks - 0.14 * halo) * (1 - 0.65 * polar);

      const near = cells.get(cellKey(Math.floor(x * 10), Math.floor(y * 10), Math.floor(z * 10)));
      if (near) {
        for (let idx = 0; idx < near.length; idx++) {
          const c = near[idx];
          const dx = x - c.x;
          const dy = y - c.y;
          const dz = z - c.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > c.r2Max) continue;
          const cu = Math.sqrt(d2) / c.radius + (rough - 0.5) * 0.055 + (granules - 0.5) * 0.025;
          const wall = 1 - smooth(0.015, 0.26, Math.abs(cu - 0.97));
          const bowl = 1 - smooth(0.48, 1.02, cu);
          const summit = (1 - smooth(0, 0.21, cu)) * smooth(0.036, 0.09, c.radius);
          h += c.radius * (0.047 * wall - 0.089 * bowl + 0.039 * summit);
          tone += 0.115 * wall - 0.075 * bowl + 0.07 * summit;
        }
      }

      const off = (py * width + px) * 4;
      pixels[off] = Math.round(clamp((h + 0.032) / 0.064, 0, 1) * 255);
      pixels[off + 1] = Math.round(clamp(tone / 1.35, 0, 1) * 255);
      pixels[off + 2] = Math.round(clamp(cracks, 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(halo / 1.4, 0, 1) * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证烘焙 */
export function bakeFrostbiteAtlasSync(width = 256, height = 128) {
  const field = buildFrostbiteField();
  const pixels = new Uint8Array(width * height * 4);
  bakeFrostbiteRows(field, pixels, width, height, 0, height);
  return pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  let field = null;
  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!field) {
      field = buildFrostbiteField();
      pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeFrostbiteRows(field, pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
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
 * 判断当前 07 / 09 渲染目标是否为预设天狼星系 Frostbite (sir4-i)。
 * 注意：不可用 state?.scaleId === 7 直接排除 09 轨道球体。
 */
export function isFrostbiteOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== SYSTEM_ID) return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== BODY_ID) return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== 'sirius-4') return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  return [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === ROUTE_ID,
  );
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightWorld, axisX), dot(lightWorld, axisY), dot(lightWorld, axisZ)));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sq(float x) { return x * x; }
float sat(float x) { return clamp(x, 0.0, 1.0); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 第 0 帧 3D 切片噪声（G 通道按 (37, 17) 对齐）
float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.r, rg.g, f.z);
}

// 球面向量到 2K 精雕等距圆柱 UV 映射（全视角零接缝撕裂）
vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), 6.28318530718) / 6.28318530718;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

vec4 fetchRelief(vec3 p) {
  return texture2D(uReliefTex, dirToEquirect(normalize(p)));
}

float decodeAlt(vec4 texel) {
  return texel.r * 0.064 - 0.032;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 lightObj = normalize(vLocalSun);
  vec3 viewDir = normalize(vLocalToEye);
  float ndotv = sat(dot(p, viewDir));
  float sunAngle = dot(p, lightObj);

  if (uHasRelief < 0.5) {
    float cont = noise3D(p * 3.0 + 7.0);
    float drift = noise3D(p * 7.0);
    float arc = min(
      abs(0.36 * p.x + 0.89 * p.y - 0.23 * p.z - 0.05),
      abs(0.78 * p.x - 0.48 * p.y + 0.47 * p.z - 0.18)
    );
    float halo = 1.0 - smoothstep(0.01, 0.06, arc);
    float tone = clamp(0.72 + (cont - 0.5) * 0.36 + (drift - 0.5) * 0.24 - 0.14 * halo, 0.0, 1.25);
    float lambert = max(0.0, sunAngle);
    float keyLight = pow(max(lambert, 1e-5), 0.63) * smoothstep(-0.15, 0.055, sunAngle);
    float fill = 0.045 + 0.07 * ndotv + 0.055 * pow(max(1.0 - ndotv, 1e-5), 3.0);
    float glow = pow(max(1.0 - ndotv, 1e-5), 5.0) * smoothstep(-0.25, 0.38, sunAngle);
    float intensity = (keyLight * 0.99 + fill) * tone;
    float contrast = clamp((tone - 0.39) * 1.39, 0.0, 1.0);
    vec3 colSrgb = (vec3(
      188.0 + 95.0 * contrast - 76.0 * halo,
      223.0 + 69.0 * contrast - 21.0 * halo,
      264.0 + 41.0 * contrast - 11.0 * halo
    ) * intensity + vec3(20.0, 38.0, 59.0) * glow) / 255.0;
    gl_FragColor = vec4(srgbToLin(max(colSrgb, vec3(0.0))), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 cTex = fetchRelief(p);
  float hC = decodeAlt(cTex);
  float tone = cTex.g * 1.35;
  float cracks = cTex.b;
  float band = cTex.a * 1.4;

  // 球面切平面微法线重建（极区平滑扩展步长并温和限幅，彻底消除极点拉丝）
  vec3 upAxis = abs(p.y) > 0.89 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t = normalize(cross(upAxis, p));
  vec3 b = cross(p, t);
  float polarMix = smoothstep(0.87, 0.99, abs(p.y));
  float eps = mix(0.0022, 0.0068, polarMix);

  float hPosT = decodeAlt(fetchRelief(p + t * eps));
  float hNegT = decodeAlt(fetchRelief(p - t * eps));
  float hPosB = decodeAlt(fetchRelief(p + b * eps));
  float hNegB = decodeAlt(fetchRelief(p - b * eps));

  vec3 grad = (t * (hPosT - hNegT) + b * (hPosB - hNegB)) / (2.0 * eps);
  float reliefScale = mix(0.88, 0.25, polarMix);
  vec3 nDetail = normalize(p - reliefScale * clamp(grad, vec3(-1.35), vec3(1.35)));

  // 6 步光照行进自阴影：突显 3,601 座陨坑壁与断层陡崖在晨昏线上的真实现形投影
  float castShade = 1.0;
  if (sunAngle > -0.16 && sunAngle < 0.58) {
    float march = 0.0055;
    for (int i = 0; i < 6; i++) {
      vec3 sp = normalize(p + lightObj * march);
      float hRay = decodeAlt(fetchRelief(sp));
      float rayElev = hC + march * sunAngle;
      float gap = rayElev - hRay + 0.00055;
      castShade = min(castShade, smoothstep(-0.0032, 0.0014, gap));
      march *= 1.58;
    }
    castShade = mix(0.24, 1.0, castShade);
  }

  // 严格还原 render.mjs L158-167 冰壳光学响应与冰裂辉光
  float lambert = max(0.0, dot(nDetail, lightObj)) * castShade;
  float keyLight = pow(max(lambert, 1e-5), 0.63) * smoothstep(-0.15, 0.055, sunAngle);
  float fill = 0.045 + 0.07 * ndotv + 0.055 * pow(max(1.0 - ndotv, 1e-5), 3.0);
  float glow = pow(max(1.0 - ndotv, 1e-5), 5.0) * smoothstep(-0.25, 0.38, sunAngle);
  float contrast = clamp((tone - 0.39) * 1.39, 0.0, 1.0);
  float intensity = (keyLight * 0.99 + fill) * tone;

  vec3 iceSrgb = (vec3(
    188.0 + 95.0 * contrast - 76.0 * band,
    223.0 + 69.0 * contrast - 21.0 * band,
    264.0 + 41.0 * contrast - 11.0 * band
  ) * intensity + vec3(20.0, 38.0, 59.0) * glow) / 255.0;

  // 断层深缝细微蓝暗沉降 + 暗夜冷蓝散射微光
  iceSrgb *= (1.0 - 0.09 * cracks * (1.0 - keyLight));
  vec3 nightAmbient = srgbToLin(vec3(0.032, 0.062, 0.115)) * (0.35 + 0.65 * tone) * (1.0 - smoothstep(-0.15, 0.12, sunAngle));
  vec3 linCol = srgbToLin(max(iceSrgb, vec3(0.0))) + nightAmbient;

  gl_FragColor = vec4(max(linCol, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Frostbite (sir4-i) 原生 07/09 真身球体 */
export function createFrostbiteOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createFrostbiteOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const noiseTex = new THREE.DataTexture(
    getFallbackNoiseBytes().slice(),
    FALLBACK_NOISE_SIZE,
    FALLBACK_NOISE_SIZE,
    THREE.RGBAFormat,
  );
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 0, 0]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: reliefReady ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
  });

  if (!reliefReady) {
    pendingMaterials.add(material);
    scheduleReliefUpgrade(THREE);
  }

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    noiseTex.dispose();
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sir4-i-native-globe';
  mesh.userData = {
    frostbiteNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  return mesh;
}
