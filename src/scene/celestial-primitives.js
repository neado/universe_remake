/**
 * ATLAS DRIFT · 可复用程序化天体渲染原语库（零 DOM 依赖，三端通用）
 *
 * 蒸馏自 `src/celestial-observers/` 中 125 个专属天体的高频核心绝活：
 * 1. 全局单例 IQ 3D 球面切片噪声 (37, 17) LUT —— 替代 47 份重复 CPU/GPU 生成
 * 2. 2048×1 非周期环带光深剖面 + 双向环影 + fwidth() 抗锯齿（sirius-3 / bh-gas / dys-gas）
 * 3. Domain Warp 湍流涡旋云带（alpha-cen-ab / sirius-3）
 * 4. 发光熔岩裂谷与冷暖双色大气（crab-anvil / cygnus-b）
 * 5. 潮汐锁定眼球海洋与抬高云影（proxima-b / dys-icegiant）
 */

const NOISE_SIZE = 256;
const RING_PROFILE_WIDTH = 2048;

function createRng(seed = 0x51a7f3) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const noiseBytesCache = new Map();
const noiseTexCache = new WeakMap();

/** 获取按种子缓存的 256×256 IQ 3D (37, 17) 切片噪声字节数组（与现有 47 份实现逐字节一致） */
export function getSharedNoiseBytes(seed = 0x51a7f3) {
  const key = seed >>> 0;
  const cached = noiseBytesCache.get(key);
  if (cached) return cached;

  const rand = createRng(key);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + NOISE_SIZE * y)];
  }
  noiseBytesCache.set(key, bytes);
  return bytes;
}

/** 创建带独立生命周期的噪声贴图（共享底层字节计算，可安全调用 texture.dispose()） */
export function createSeededNoiseTexture(THREE, seed = 0x51a7f3) {
  const tex = new THREE.DataTexture(
    getSharedNoiseBytes(seed).slice(),
    NOISE_SIZE,
    NOISE_SIZE,
    THREE.RGBAFormat,
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** 获取与 THREE 实例绑定的全局唯一 256×256 IQ 3D 噪声 LUT DataTexture */
export function getSharedNoiseTexture(THREE, seed = 0x51a7f3) {
  let bySeed = noiseTexCache.get(THREE);
  if (!bySeed) {
    bySeed = new Map();
    noiseTexCache.set(THREE, bySeed);
  }
  const existing = bySeed.get(seed);
  if (existing) return existing;

  const tex = createSeededNoiseTexture(THREE, seed);
  bySeed.set(seed, tex);
  return tex;
}

/** 生成 2048×1 非周期环带光深与暖色剖面贴图（R = tau/2.8, G = warmTint） */
export function createRingProfileTexture(THREE, { seed = 94727, density = 1.0 } = {}) {
  const width = RING_PROFILE_WIDTH;
  const map = new Uint8Array(width * 4);
  const rand = createRng(seed);
  const bands = [
    [0.04, 0.22, 0.08, 0.22, 0.06],
    [0.18, 0.34, 0.28, 0.38, 0.024],
    [0.36, 0.49, 0.92, 0.86, 0.014],
    [0.50, 0.62, 1.48, 0.62, 0.012],
    [0.64, 0.81, 0.56, 0.82, 0.010],
    [0.82, 0.95, 0.22, 0.48, 0.032],
  ];
  const gaps = [
    [0.24, 0.011, 0.92],
    [0.355, 0.008, 0.95],
    [0.492, 0.009, 0.97],
    [0.585, 0.006, 0.88],
    [0.715, 0.015, 0.96],
    [0.805, 0.008, 0.92],
    [0.885, 0.006, 0.84],
  ];
  const rnd = Array.from({ length: width }, () => rand() - 0.5);
  const spec = (i, f) => {
    const idx = Math.floor(i / f);
    return rnd[idx] * 0.7 + rnd[(idx + 37) % width] * 0.3;
  };
  for (let i = 0; i < width; i += 1) {
    const u = (i + 0.5) / width;
    let tau = 0;
    let warm = 0;
    for (const [lo, hi, t, h, w] of bands) {
      const v = Math.max(0, Math.min(1, (u - lo) / w, (hi - u) / w));
      if (v > 0) {
        const s = v * v * (3 - 2 * v);
        tau += t * s;
        warm = Math.max(warm, h * s);
      }
    }
    const fine = 1.0 + 0.42 * spec(i, 3) + 0.28 * spec(i, 11) + 0.22 * spec(i, 29);
    tau *= Math.max(0.15, fine) * density;
    for (const [gPos, gW, gDepth] of gaps) {
      const g = Math.exp(-(((u - gPos) / gW) ** 2));
      tau *= 1.0 - gDepth * g;
    }
    map[4 * i] = Math.round(Math.max(0, Math.min(1, tau / 2.6)) * 255);
    map[4 * i + 1] = Math.round(Math.max(0, Math.min(1, warm + 0.14 * spec(i, 19))) * 255);
    map[4 * i + 2] = 0;
    map[4 * i + 3] = 255;
  }
  const tex = new THREE.DataTexture(map, width, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** 共享局部坐标系转换顶点着色器块（收编全库 76 处重复 modelMatrix[0..2] 样板） */
export const CELESTIAL_LOCAL_VERTEX_GLSL = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);
  vec3 ax = normalize(modelMatrix[0].xyz);
  vec3 ay = normalize(modelMatrix[1].xyz);
  vec3 az = normalize(modelMatrix[2].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - wp.xyz;
  vLocalEye = vec3(dot(toEye, ax), dot(toEye, ay), dot(toEye, az));
  vec3 l = normalize(uLight);
  vLocalSun = normalize(vec3(dot(l, ax), dot(l, ay), dot(l, az)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

/** 共享 GLSL 工具函数（零外部依赖，可直接拼接进任意 ShaderMaterial） */
export const CELESTIAL_COMMON_GLSL = /* glsl */ `
float cpSat(float x) { return clamp(x, 0.0, 1.0); }
vec3 cpSrgbToLin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }

float cpNoise3(sampler2D lut, vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(lut, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float cpFbm(sampler2D lut, vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * cpNoise3(lut, p);
    p = p * 2.07 + vec3(9.3, 14.7, 5.1);
    amp *= 0.5;
  }
  return sum;
}

// 域扭曲涡旋（复刻 sirius-3 / alpha-cen-ab 风格流体云眼）
vec3 cpVortexWarp(vec3 p, vec3 center, float radius, float strength) {
  vec3 d = p - center;
  float r2 = dot(d, d);
  float k = strength * exp(-r2 / max(0.0005, radius * radius));
  float cs = cos(k), sn = sin(k);
  vec3 axis = normalize(center);
  vec3 t1 = normalize(cross(abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), axis));
  vec3 t2 = cross(axis, t1);
  float u = dot(d, t1), v = dot(d, t2);
  float u2 = cs * u - sn * v;
  float v2 = sn * u + cs * v;
  return p + t1 * (u2 - u) + t2 * (v2 - v);
}
`;

export const PLANET_RECIPES = [
  {
    id: 'cassini-blue',
    name: '卡西尼冰环蓝巨星',
    desc: '流体涡旋云带 + 2048 级双向阴影宽环 + 极光',
    archetype: 0,
    colorA: '#0b2f73',
    colorB: '#d9ecff',
    ringColor: '#e6cfa8',
    atmoColor: '#58a8ff',
    swirl: 1.35,
    emission: 0.55,
    cloudShadow: 0.45,
    atmosphere: 0.95,
    ringEnabled: true,
    ringWidth: 1.35,
    ringDensity: 1.05,
    ringTilt: 24,
    weatherSpeed: 1.0,
  },
  {
    id: 'crab-forge',
    name: '蟹状熔岩锻炉',
    desc: '炽热脉冲裂谷 + 青绿冷辉双色大气 + 窄尘环',
    archetype: 1,
    colorA: '#1c0c0d',
    colorB: '#ff6f1a',
    ringColor: '#8d5d42',
    atmoColor: '#2de0b8',
    swirl: 0.85,
    emission: 1.55,
    cloudShadow: 0.2,
    atmosphere: 0.85,
    ringEnabled: true,
    ringWidth: 0.72,
    ringDensity: 0.55,
    ringTilt: 14,
    weatherSpeed: 0.8,
  },
  {
    id: 'proxima-eyeball',
    name: '比邻潮汐眼球',
    desc: '向日暖海岛弧 + 晨昏冰裂带 + 背日封冻',
    archetype: 2,
    colorA: '#0b3c70',
    colorB: '#d98f6c',
    ringColor: '#a8cbe0',
    atmoColor: '#ff7d4d',
    swirl: 0.75,
    emission: 0.35,
    cloudShadow: 0.65,
    atmosphere: 1.0,
    ringEnabled: false,
    ringWidth: 0.9,
    ringDensity: 0.7,
    ringTilt: 18,
    weatherSpeed: 0.9,
  },
  {
    id: 'dyson-eden',
    name: '戴森翡翠花园',
    desc: '翡翠大陆海洋耀斑 + 抬高卷云与蓝影 + 细环',
    archetype: 3,
    colorA: '#0b4a6f',
    colorB: '#2ea86e',
    ringColor: '#c9e6ff',
    atmoColor: '#50c9ff',
    swirl: 1.05,
    emission: 0.4,
    cloudShadow: 0.9,
    atmosphere: 1.0,
    ringEnabled: true,
    ringWidth: 0.62,
    ringDensity: 0.38,
    ringTilt: -16,
    weatherSpeed: 1.15,
  },
  {
    id: 'abyss-amethyst',
    name: '深渊紫金风暴',
    desc: '紫晶湍流大气 + 宽幅香槟金光环 + 强涡旋',
    archetype: 0,
    colorA: '#26144d',
    colorB: '#f0b8f7',
    ringColor: '#f2cb8a',
    atmoColor: '#a86eff',
    swirl: 1.9,
    emission: 0.75,
    cloudShadow: 0.5,
    atmosphere: 1.15,
    ringEnabled: true,
    ringWidth: 1.65,
    ringDensity: 1.25,
    ringTilt: -28,
    weatherSpeed: 1.35,
  },
];

const BODY_VERTEX = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);
  vec3 ax = normalize(modelMatrix[0].xyz);
  vec3 ay = normalize(modelMatrix[1].xyz);
  vec3 az = normalize(modelMatrix[2].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - wp.xyz;
  vLocalEye = vec3(dot(toEye, ax), dot(toEye, ay), dot(toEye, az));
  vec3 l = normalize(uLight);
  vLocalSun = normalize(vec3(dot(l, ax), dot(l, ay), dot(l, az)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BODY_FRAGMENT = /* glsl */ `
${CELESTIAL_COMMON_GLSL}

uniform sampler2D uNoiseTex;
uniform sampler2D uRingProfile;
uniform float uTime;
uniform int uArchetype;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uAtmoColor;
uniform vec3 uRingColor;
uniform float uSwirl;
uniform float uEmission;
uniform float uCloudShadow;
uniform float uAtmosphere;
uniform float uRingEnabled;
uniform float uRingInner;
uniform float uRingOuter;
uniform float uRingDensity;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

float ringShadowFactor(vec3 p, vec3 L) {
  if (uRingEnabled < 0.5 || abs(L.y) < 0.025 || p.y * L.y >= 0.0) return 1.0;
  float t = -p.y / L.y;
  if (t <= 0.0) return 1.0;
  vec3 hit = p + L * t;
  float r = length(hit.xz);
  if (r <= uRingInner || r >= uRingOuter) return 1.0;
  float u = (r - uRingInner) / max(0.001, uRingOuter - uRingInner);
  float tau = texture2D(uRingProfile, vec2(u, 0.5)).r * 2.6 * uRingDensity;
  return 1.0 - 0.82 * (1.0 - exp(-tau / max(0.14, abs(L.y))));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 V = normalize(vLocalEye);
  vec3 L = normalize(vLocalSun);
  float ndl = dot(N, L);
  float day = max(0.0, ndl);
  float twilight = smoothstep(-0.18, 0.16, ndl);
  float limb = pow(1.0 - max(0.0, dot(N, V)), 3.2);
  float rShad = ringShadowFactor(p, L);

  vec3 col = vec3(0.0);
  vec3 emissive = vec3(0.0);

  if (uArchetype == 0) {
    // 气态巨星：多层剪切丝绸云带 + Domain Warp 反气旋涡旋 + 极区极光
    vec3 w = cpVortexWarp(p, normalize(vec3(0.62, -0.18, 0.76)), 0.34, 2.5 * uSwirl);
    w = cpVortexWarp(w, normalize(vec3(-0.48, 0.32, 0.81)), 0.26, -2.0 * uSwirl);
    w = cpVortexWarp(w, normalize(vec3(0.18, 0.44, 0.88)), 0.19, 1.5 * uSwirl);
    float drift = uTime * 0.024;
    float shear = sin(w.y * 28.0) * 0.08 * uSwirl;
    vec3 sw = vec3(w.x + shear + drift, w.y * 1.45, w.z - drift * 0.5);
    float latWarp = (cpFbm(uNoiseTex, sw * 2.8) - 0.5) * 0.26 * uSwirl;
    float fineWarp = (cpFbm(uNoiseTex, sw * 6.5 + vec3(3.1, 7.2, 1.9)) - 0.5) * 0.09 * uSwirl;
    float yBand = w.y + latWarp + fineWarp;
    float b1 = sin(yBand * 26.0);
    float b2 = sin(yBand * 58.0 + 1.4) * 0.42;
    float b3 = sin(yBand * 112.0 + cpNoise3(uNoiseTex, sw * 14.0) * 2.1) * 0.18;
    float wisps = cpFbm(uNoiseTex, sw * vec3(4.0, 14.0, 4.0) + vec3(latWarp * 4.0, 0.0, 0.0));
    float mixT = cpSat(0.5 + 0.26 * (b1 + b2 + b3) + (wisps - 0.5) * 0.58);
    vec3 cDark = cpSrgbToLin(uColorA);
    vec3 cMid = mix(cDark, cpSrgbToLin(uColorB), 0.46) * 1.08;
    vec3 cLight = cpSrgbToLin(uColorB);
    vec3 albedo = mix(cDark, cMid, smoothstep(0.14, 0.54, mixT));
    albedo = mix(albedo, cLight, smoothstep(0.50, 0.88, mixT));
    // 极光带（高纬夜间更醒目）
    float lat = abs(p.y);
    float auroraBand = smoothstep(0.76, 0.90, lat) * (1.0 - smoothstep(0.92, 0.98, lat));
    float curtain = cpNoise3(uNoiseTex, vec3(p.xz * 7.0, uTime * 0.22));
    emissive += cpSrgbToLin(uAtmoColor) * auroraBand * curtain * 0.85 * uEmission * (1.0 - 0.55 * day);
    col = albedo * (0.04 + 1.24 * pow(day, 0.78) * rShad + 0.07 * twilight);
  } else if (uArchetype == 1) {
    // 熔岩裂谷星：深色玄武岩壳 + 脉动熔岩网络 + 冷暖对比大气
    vec3 q = p * (2.8 + uSwirl * 0.9);
    float base = cpFbm(uNoiseTex, q);
    float warp = cpFbm(uNoiseTex, q * 1.7 + vec3(4.2, uTime * 0.02, -3.1));
    float riftField = abs(cpFbm(uNoiseTex, q * 2.2 + warp * 1.15) - 0.5);
    float vein = 1.0 - smoothstep(0.012, 0.055 + 0.015 * sin(uTime * 0.9), riftField);
    float eqRift = exp(-pow((p.y + (warp - 0.5) * 0.22) / 0.055, 2.0)) * (0.65 + 0.35 * warp);
    float heat = cpSat(max(vein, eqRift * 0.85));
    vec3 rock = mix(cpSrgbToLin(uColorA), cpSrgbToLin(uAtmoColor) * 0.26, smoothstep(0.35, 0.85, base));
    float pulse = 0.90 + 0.10 * sin(uTime * 1.4 + warp * 6.28);
    emissive += cpSrgbToLin(uColorB) * (pow(heat, 1.35) * 2.1 + smoothstep(0.75, 1.0, heat) * 1.4) * uEmission * pulse;
    col = rock * (0.06 + 1.15 * pow(day, 0.85) * rShad);
  } else if (uArchetype == 2) {
    // 潮汐锁定眼球海洋行星：向日暖海 + 晨昏冰裂带 + 背日封冻
    float n1 = cpFbm(uNoiseTex, p * 3.6);
    float n2 = cpFbm(uNoiseTex, p * 9.5 + n1 * 1.2 * uSwirl);
    float sea = smoothstep(0.46, 0.52, n1);
    float sunFace = smoothstep(-0.15, 0.42, ndl);
    float frost = 1.0 - smoothstep(-0.28, 0.18, ndl + (n2 - 0.5) * 0.22);
    float crack = 1.0 - smoothstep(0.02, 0.08, abs(cpNoise3(uNoiseTex, p * 14.0 + n1 * 1.3) - 0.5));
    vec3 ocean = mix(cpSrgbToLin(uColorA) * 0.55, cpSrgbToLin(uColorA) * 1.45, smoothstep(0.35, 0.75, n2));
    vec3 land = mix(cpSrgbToLin(uColorB) * 0.42, cpSrgbToLin(uColorB), smoothstep(0.45, 0.85, n2));
    vec3 ice = mix(vec3(0.48, 0.62, 0.76), vec3(0.14, 0.24, 0.42), crack * 0.85);
    vec3 surf = mix(mix(land, ocean, sea), ice, frost * 0.92);
    // 海洋镜面耀斑
    vec3 H = normalize(L + V);
    float spec = pow(max(0.0, dot(N, H)), 42.0) * sea * (1.0 - frost) * day * rShad;
    // 漂浮云影（抬高云层位移）
    float cloudH = cpFbm(uNoiseTex, (p + vec3(uTime * 0.02, 0.0, 0.0)) * 5.2 + n1 * 0.5);
    float cloud = smoothstep(0.54, 0.76, cloudH);
    float cloudShad = smoothstep(0.54, 0.76, cpFbm(uNoiseTex, (p + L * 0.045 * uCloudShadow + vec3(uTime * 0.02, 0.0, 0.0)) * 5.2 + n1 * 0.5));
    surf *= 1.0 - 0.42 * cloudShad * (1.0 - cloud) * uCloudShadow * day;
    surf = mix(surf, vec3(0.95, 0.96, 0.99), cloud * 0.78);
    col = surf * (0.04 + 1.25 * pow(day, 0.75) * rShad + 0.08 * sunFace) + vec3(1.0, 0.88, 0.72) * spec * 0.85;
  } else {
    // 翡翠生态花园星：大陆浅海 + 旋转台风 + 抬高独立云影
    vec3 w = cpVortexWarp(p, normalize(vec3(0.32, 0.22, 0.92)), 0.36, 1.8 * uSwirl);
    float cont = cpFbm(uNoiseTex, p * 2.9);
    float det = cpFbm(uNoiseTex, p * 8.4 + cont * 0.7);
    float isOcean = 1.0 - smoothstep(0.47, 0.53, cont);
    float polar = smoothstep(0.76, 0.90, abs(p.y) + (det - 0.5) * 0.14);
    vec3 ocean = mix(cpSrgbToLin(uColorA) * 0.45, cpSrgbToLin(uColorA) * 1.65, smoothstep(0.32, 0.54, cont));
    vec3 land = mix(cpSrgbToLin(uColorB), vec3(0.46, 0.38, 0.24), smoothstep(0.68, 0.88, cont + (det - 0.5) * 0.25));
    vec3 surf = mix(mix(land, ocean, isOcean), vec3(0.88, 0.94, 0.99), polar);
    vec3 H = normalize(L + V);
    float spec = pow(max(0.0, dot(N, H)), 38.0) * isOcean * (1.0 - polar) * day * rShad;
    // 抬高云层 + 投影云影
    vec3 cCoord = w + vec3(uTime * 0.028, 0.0, -uTime * 0.015);
    float cloud = smoothstep(0.51, 0.74, cpFbm(uNoiseTex, cCoord * 4.6));
    float cShad = smoothstep(0.51, 0.74, cpFbm(uNoiseTex, (cCoord + L * 0.05 * uCloudShadow) * 4.6));
    surf *= 1.0 - 0.48 * cShad * (1.0 - cloud) * uCloudShadow * day;
    surf = mix(surf, vec3(0.96, 0.98, 1.0), cloud * 0.88);
    // 人工弧光极光
    float aurora = smoothstep(0.79, 0.89, abs(p.y)) * (1.0 - smoothstep(0.91, 0.97, abs(p.y)));
    emissive += cpSrgbToLin(uAtmoColor) * aurora * 0.75 * uEmission * (1.0 - 0.45 * day);
    col = surf * (0.04 + 1.24 * pow(day, 0.76) * rShad) + vec3(0.98, 0.96, 0.88) * spec * 0.72;
  }

  // 通用瑞利散射临边大气辉光
  vec3 atmoGlow = cpSrgbToLin(uAtmoColor) * limb * (0.14 + 0.92 * pow(day, 0.62) + 0.16 * twilight) * uAtmosphere;
  gl_FragColor = vec4(col + emissive + atmoGlow, 1.0);
}
`;

const RING_VERTEX = /* glsl */ `
uniform vec3 uLight;
varying vec3 vLocalPos;
varying vec3 vLocalSun;
varying vec3 vLocalEye;

void main() {
  vLocalPos = position;
  vec3 ax = normalize(modelMatrix[0].xyz);
  vec3 ay = normalize(modelMatrix[1].xyz);
  vec3 az = normalize(modelMatrix[2].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - wp.xyz;
  vLocalEye = vec3(dot(toEye, ax), dot(toEye, ay), dot(toEye, az));
  vec3 l = normalize(uLight);
  vLocalSun = normalize(vec3(dot(l, ax), dot(l, ay), dot(l, az)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RING_FRAGMENT = /* glsl */ `
uniform sampler2D uRingProfile;
uniform vec3 uRingColor;
uniform float uRingInner;
uniform float uRingOuter;
uniform float uRingDensity;
uniform float uRingEnabled;
uniform float uPlanetRadius;

varying vec3 vLocalPos;
varying vec3 vLocalSun;
varying vec3 vLocalEye;

void main() {
  if (uRingEnabled < 0.5) discard;
  float r = length(vLocalPos.xz);
  float u = (r - uRingInner) / max(0.001, uRingOuter - uRingInner);
  if (u <= 0.0 || u >= 1.0) discard;

  // fwidth() 屏空间抗锯齿，掠射角与远景不闪烁
  float fw = max(fwidth(u), 0.0005);
  vec2 s0 = texture2D(uRingProfile, vec2(u, 0.5)).rg;
  vec2 s1 = texture2D(uRingProfile, vec2(clamp(u - fw * 0.7, 0.0, 1.0), 0.5)).rg;
  vec2 s2 = texture2D(uRingProfile, vec2(clamp(u + fw * 0.7, 0.0, 1.0), 0.5)).rg;
  float tau = (s0.r * 0.54 + (s1.r + s2.r) * 0.23) * 2.6 * uRingDensity;
  if (tau < 0.005) discard;

  float warm = s0.g;
  vec3 L = normalize(vLocalSun);
  vec3 V = normalize(vLocalEye);

  // 行星本影投射在环面上
  float b = dot(vLocalPos, L);
  float shadow = 1.0;
  if (b < 0.0) {
    float c = dot(vLocalPos, vLocalPos) - uPlanetRadius * uPlanetRadius;
    float d = b * b - c;
    if (d > 0.0) shadow = 0.06;
  }

  float mu = max(0.08, abs(V.y));
  float alpha = clamp(1.0 - exp(-tau / mu), 0.0, 0.96);
  float fwdScatter = (V.y * L.y < 0.0) ? (0.35 + 0.75 * exp(-tau / mu)) : 1.0;
  vec3 baseCol = uRingColor * uRingColor;
  vec3 tint = mix(baseCol * 0.68, baseCol * 1.18, warm);
  vec3 rgb = tint * (0.04 + 1.18 * shadow * fwdScatter);
  gl_FragColor = vec4(rgb, alpha);
}
`;

/** 创建参数化、可实时混搭的电影级天体对象 */
export function createProceduralPlanet(THREE, initialParams = PLANET_RECIPES[0], radius = 2.6) {
  const p = { ...PLANET_RECIPES[0], ...initialParams };
  const noiseTex = getSharedNoiseTexture(THREE);
  const ringProfile = createRingProfileTexture(THREE, { seed: 94727, density: p.ringDensity });

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.44, 0.58).normalize() };
  const ringInner = radius * 1.24;
  const ringOuter = radius * (1.24 + p.ringWidth);

  const uniforms = {
    uLight: sharedLight,
    uNoiseTex: { value: noiseTex },
    uRingProfile: { value: ringProfile },
    uTime: { value: 2.4 },
    uArchetype: { value: p.archetype },
    uColorA: { value: new THREE.Color(p.colorA) },
    uColorB: { value: new THREE.Color(p.colorB) },
    uAtmoColor: { value: new THREE.Color(p.atmoColor) },
    uRingColor: { value: new THREE.Color(p.ringColor) },
    uSwirl: { value: p.swirl },
    uEmission: { value: p.emission },
    uCloudShadow: { value: p.cloudShadow },
    uAtmosphere: { value: p.atmosphere },
    uRingEnabled: { value: p.ringEnabled ? 1 : 0 },
    uRingInner: { value: ringInner },
    uRingOuter: { value: ringOuter },
    uRingDensity: { value: p.ringDensity },
    uPlanetRadius: { value: radius },
  };

  const group = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(radius, 128, 96);
  const bodyMat = new THREE.ShaderMaterial({
    vertexShader: BODY_VERTEX,
    fragmentShader: BODY_FRAGMENT,
    uniforms,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  let ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 256, 2);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.ShaderMaterial({
    vertexShader: RING_VERTEX,
    fragmentShader: RING_FRAGMENT,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.visible = Boolean(p.ringEnabled);
  group.add(ring);

  group.rotation.z = (p.ringTilt * Math.PI) / 180;
  let currentSpeed = p.weatherSpeed;
  let currentRingWidth = p.ringWidth;

  function applyParams(next = {}) {
    if (next.archetype != null) uniforms.uArchetype.value = Number(next.archetype);
    if (next.colorA != null) uniforms.uColorA.value.set(next.colorA);
    if (next.colorB != null) uniforms.uColorB.value.set(next.colorB);
    if (next.atmoColor != null) uniforms.uAtmoColor.value.set(next.atmoColor);
    if (next.ringColor != null) uniforms.uRingColor.value.set(next.ringColor);
    if (next.swirl != null) uniforms.uSwirl.value = Number(next.swirl);
    if (next.emission != null) uniforms.uEmission.value = Number(next.emission);
    if (next.cloudShadow != null) uniforms.uCloudShadow.value = Number(next.cloudShadow);
    if (next.atmosphere != null) uniforms.uAtmosphere.value = Number(next.atmosphere);
    if (next.ringDensity != null) uniforms.uRingDensity.value = Number(next.ringDensity);
    if (next.ringEnabled != null) {
      uniforms.uRingEnabled.value = next.ringEnabled ? 1 : 0;
      ring.visible = Boolean(next.ringEnabled);
    }
    if (next.ringTilt != null) group.rotation.z = (Number(next.ringTilt) * Math.PI) / 180;
    if (next.weatherSpeed != null) currentSpeed = Number(next.weatherSpeed);
    if (next.ringWidth != null && Math.abs(Number(next.ringWidth) - currentRingWidth) > 0.001) {
      currentRingWidth = Number(next.ringWidth);
      const nextOuter = radius * (1.24 + currentRingWidth);
      uniforms.uRingOuter.value = nextOuter;
      const oldGeo = ringGeo;
      ringGeo = new THREE.RingGeometry(ringInner, nextOuter, 256, 2);
      ringGeo.rotateX(-Math.PI / 2);
      ring.geometry = ringGeo;
      oldGeo.dispose();
    }
  }

  function update(dt) {
    uniforms.uTime.value += dt * currentSpeed;
  }

  function dispose() {
    bodyGeo.dispose();
    bodyMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    ringProfile.dispose();
  }

  return { group, body, ring, uniforms, applyParams, update, dispose };
}

/**
 * 可参数化球面磁轴极光壳（蒸馏自全库 40 处极光实现，适用于冰巨星/气巨星/花园星）
 */
export function createAuroraShell(
  THREE,
  {
    radius = 2.6,
    scale = 1.032,
    tiltDeg = 11,
    colorA = '#2effb8',
    colorB = '#6ea8ff',
    intensity = 0.85,
  } = {},
) {
  const noiseTex = getSharedNoiseTexture(THREE);
  const uniforms = {
    uNoiseTex: { value: noiseTex },
    uTime: { value: 0 },
    uColorA: { value: new THREE.Color(colorA) },
    uColorB: { value: new THREE.Color(colorB) },
    uIntensity: { value: intensity },
  };
  const vertexShader = /* glsl */ `
    varying vec3 vObjPos;
    varying vec3 vLocalEye;
    void main() {
      vObjPos = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 ax = normalize(modelMatrix[0].xyz);
      vec3 ay = normalize(modelMatrix[1].xyz);
      vec3 az = normalize(modelMatrix[2].xyz);
      vec3 toEye = cameraPosition - wp.xyz;
      vLocalEye = normalize(vec3(dot(toEye, ax), dot(toEye, ay), dot(toEye, az)));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const fragmentShader = /* glsl */ `
    ${CELESTIAL_COMMON_GLSL}
    uniform sampler2D uNoiseTex;
    uniform float uTime;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uIntensity;
    varying vec3 vObjPos;
    varying vec3 vLocalEye;
    void main() {
      vec3 p = normalize(vObjPos);
      float lat = abs(p.y);
      float oval = smoothstep(0.73, 0.87, lat) * (1.0 - smoothstep(0.90, 0.98, lat));
      if (oval < 0.005) discard;
      float curtain = cpNoise3(uNoiseTex, vec3(p.xz * 9.5 + vec2(uTime * 0.14, -uTime * 0.09), uTime * 0.18));
      float rays = 0.45 + 0.55 * sin(atan(p.z, p.x) * 18.0 + uTime * 1.1 + curtain * 5.0);
      float limb = 0.45 + 0.55 * pow(1.0 - abs(dot(p, normalize(vLocalEye))), 1.8);
      float alpha = oval * curtain * rays * limb * uIntensity;
      vec3 col = mix(cpSrgbToLin(uColorA), cpSrgbToLin(uColorB), smoothstep(0.78, 0.94, lat));
      gl_FragColor = vec4(col * (1.1 + 0.9 * rays), clamp(alpha, 0.0, 0.92));
    }
  `;
  const geometry = new THREE.SphereGeometry(radius * scale, 96, 64);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.z = (tiltDeg * Math.PI) / 180;
  mesh.name = 'shared-aurora-shell';
  return {
    mesh,
    uniforms,
    update(dt) {
      uniforms.uTime.value += dt;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
