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

/**
 * 2048 级非周期双向本影星环独立网格（支持与行星本体共享 uRingProfile 与 uLight，fwidth 抗锯齿）
 */
export function createSharedRingMesh(
  THREE,
  {
    planetRadius = 2.6,
    innerRatio = 1.28,
    outerRatio = 2.26,
    colorHex = '#e6cfa8',
    coolHex = '#9eb6d4',
    density = 1.0,
    seed = 94727,
    profileTex = null,
    light = null,
    segments = 256,
  } = {},
) {
  const innerR = planetRadius * innerRatio;
  const outerR = planetRadius * outerRatio;
  const ownProfile = !profileTex;
  const ringProfile = profileTex ?? createRingProfileTexture(THREE, { seed, density });
  const uLight = light ?? { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const geo = new THREE.RingGeometry(innerR, outerR, segments, 2);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uLight,
      uRingProfile: { value: ringProfile },
      uWarmColor: { value: new THREE.Color(colorHex) },
      uCoolColor: { value: new THREE.Color(coolHex) },
      uRingInner: { value: innerR },
      uRingOuter: { value: outerR },
      uRingDensity: { value: density },
      uPlanetRadius: { value: planetRadius },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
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
        float lLen = length(uLight);
        vec3 l = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
        vLocalSun = normalize(vec3(dot(l, ax), dot(l, ay), dot(l, az)));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRingProfile;
      uniform vec3 uWarmColor;
      uniform vec3 uCoolColor;
      uniform float uRingInner;
      uniform float uRingOuter;
      uniform float uRingDensity;
      uniform float uPlanetRadius;
      varying vec3 vLocalPos;
      varying vec3 vLocalSun;
      varying vec3 vLocalEye;

      void main() {
        float r = length(vLocalPos.xz);
        float u = (r - uRingInner) / max(0.0001, uRingOuter - uRingInner);
        if (u <= 0.0 || u >= 1.0) discard;
        float fw = max(fwidth(u), 0.00045);
        vec2 s0 = texture2D(uRingProfile, vec2(u, 0.5)).rg;
        vec2 s1 = texture2D(uRingProfile, vec2(clamp(u - fw * 0.72, 0.0, 1.0), 0.5)).rg;
        vec2 s2 = texture2D(uRingProfile, vec2(clamp(u + fw * 0.72, 0.0, 1.0), 0.5)).rg;
        // 多级非周期共振微环缝（对标 sirius-3：通透细腻冰尘粒子感，绝不结块成实心塑料盘）
        float microRinglets = 0.78 + 0.22 * cos(u * 210.0 + 1.4 * sin(u * 29.0)) * (0.65 + 0.35 * sin(u * 640.0));
        float fineGap = 1.0 - 0.88 * exp(-pow((u - 0.36) / 0.011, 2.0))
          - 0.92 * exp(-pow((u - 0.68) / 0.007, 2.0))
          - 0.75 * exp(-pow((u - 0.84) / 0.004, 2.0));
        float edgeFade = smoothstep(0.0, 0.045, u) * smoothstep(1.0, 0.94, u);
        float tau = (s0.r * 0.52 + (s1.r + s2.r) * 0.24) * 1.65 * uRingDensity * microRinglets * max(0.03, fineGap) * edgeFade;
        if (tau < 0.004) discard;
        float warm = s0.g;
        vec3 L = normalize(vLocalSun);
        vec3 V = normalize(vLocalEye);

        // 行星本影软边投影在环面上
        float proj = dot(vLocalPos, L);
        float shadow = 1.0;
        if (proj < 0.0) {
          float perp = length(vLocalPos - L * proj) / max(0.001, uPlanetRadius);
          shadow = mix(0.038, 1.0, smoothstep(0.972, 1.028, perp));
        }

        float mu = max(0.085, abs(V.y));
        float inc = max(0.065, abs(L.y));
        float alpha = clamp((1.0 - exp(-tau / mu)) * 0.84, 0.0, 0.88);
        float scatter = inc / (mu + inc) * (1.0 - exp(-(1.0 / mu + 1.0 / inc) * tau)) / max(0.02, alpha);
        if (V.y * L.y < 0.0) scatter *= (0.34 + 0.86 * exp(-tau / inc));
        float grain = 0.90 + 0.10 * cos(u * 420.0 + 0.8 * sin(u * 47.0));
        vec3 tint = mix(uCoolColor, uWarmColor, smoothstep(0.16, 0.84, warm));
        // 环内缘带微弱冷蓝冰晶折射，外缘偏暖尘
        tint = mix(tint, uCoolColor * 1.15, (1.0 - smoothstep(0.0, 0.25, u)) * 0.35);
        vec3 rgb = tint * (0.018 + 1.18 * scatter) * shadow * grain;
        gl_FragColor = vec4(rgb, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.forceSinglePass = true;
  if (ownProfile) mat.addEventListener('dispose', () => ringProfile.dispose());
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'shared-celestial-rings';
  return mesh;
}

/**
 * 影视级流体涡旋带环气态 / 冰巨星共享原语（超越 sirius-3 / vega-b 标杆）
 * - 5 级递进倍频旋转流体平流涡丝（220 频丝绸级纤维云流，彻底告别粗糙横杠波浪噪点）
 * - 独立带亮壁/暗心的反气旋风暴眼 eddy() + 极区独立喷流涡旋
 * - 可选深层热辐射夜面透射（thermalGlow）、可选星云/双星环境补光、可选偏心极光与 2048 级通透微粒星环
 */
export function createBandedGiantGlobe(THREE, radius, config = {}) {
  const {
    seed = 0x51a7f3,
    darkColor = '#0c234d',
    midColor = '#2860a8',
    lightColor = '#d8ebff',
    warmBandColor = '#c89b6e',
    warmBandStrength = 0.28,
    polarColor = '#163554',
    atmoColor = '#5da9ff',
    atmoStrength = 0.56,
    swirl = 1.0,
    bandFreq = 18.0,
    filamentStrength = 0.62,
    oblate = 0.94,
    ring = null,
    aurora = null,
    thermalColor = '#ff5a18',
    thermalStrength = 0.0,
    starTintColor = '#ffffff',
    name = 'banded-giant-globe',
    vortices = [
      [1.45, -0.22, 0.26, 0.125, 4.4],
      [-0.52, 0.26, 0.20, 0.095, -3.6],
      [2.38, -0.52, 0.16, 0.075, 3.8],
      [-2.15, 0.54, 0.19, 0.082, -3.4],
    ],
  } = config;

  const noiseTex = createSeededNoiseTexture(THREE, seed);
  const hasRing = Boolean(ring);
  const ringInner = ring?.innerRatio ?? 1.24;
  const ringOuter = ring?.outerRatio ?? 2.38;
  const ringDensity = ring?.density ?? 0.92;
  const ringProfile = createRingProfileTexture(THREE, {
    seed: (seed ^ 0x3a5f1) >>> 0,
    density: hasRing ? ringDensity : 0.01,
  });

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedTime = { value: 0 };

  // 将任意 3D/经纬风暴眼定义归一为 (lon, lat, rx, ry, spin)
  const eddyGlsl = vortices
    .map((v) => {
      let lon;
      let lat;
      let rx;
      let ry;
      let spin;
      if (v.length === 5 && Math.abs(v[0]) <= 1.0 && Math.abs(v[1]) <= 1.0 && Math.abs(v[2]) <= 1.0 && v[3] > 0.05) {
        // 兼容旧版 [x, y, z, rad, str] 3D 球面坐标
        const len = Math.hypot(v[0], v[1], v[2]) || 1;
        const nx = v[0] / len;
        const ny = v[1] / len;
        const nz = v[2] / len;
        lon = Math.atan2(nz, nx);
        lat = Math.asin(Math.max(-0.92, Math.min(0.92, ny)));
        rx = Math.max(0.11, v[3] * 1.15);
        ry = Math.max(0.055, v[3] * 0.54);
        spin = Math.sign(v[4] || 1) * Math.min(5.0, Math.max(2.6, Math.abs(v[4]) * 2.4));
      } else {
        [lon, lat, rx, ry, spin] = v;
      }
      return `  fluidEddy(ll, vec2(${lon.toFixed(3)}, ${lat.toFixed(3)}), vec2(${rx.toFixed(3)}, ${ry.toFixed(3)}), ${(spin * (0.72 + 0.35 * swirl)).toFixed(3)}, vortexRidge);`;
    })
    .join('\n');

  const auroraAxis = aurora?.axis ?? [0, 1, 0];
  const auroraOffset = aurora?.offset ?? 0.0;
  const auroraStrength = aurora?.strength ?? 0.0;
  const seedPhase = ((seed & 0xffff) / 65535) * 6.283;

  const bodyMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uRingProfile: { value: ringProfile },
      uWeatherTime: sharedTime,
      uDark: { value: new THREE.Color(darkColor) },
      uMid: { value: new THREE.Color(midColor) },
      uLightCol: { value: new THREE.Color(lightColor) },
      uWarmBand: { value: new THREE.Color(warmBandColor) },
      uPolar: { value: new THREE.Color(polarColor) },
      uAtmo: { value: new THREE.Color(atmoColor) },
      uAurora: { value: new THREE.Color(aurora?.color ?? atmoColor) },
      uThermal: { value: new THREE.Color(thermalColor) },
      uStarTint: { value: new THREE.Color(starTintColor) },
      uRingEnabled: { value: hasRing ? 1.0 : 0.0 },
      uRingInner: { value: ringInner },
      uRingOuter: { value: ringOuter },
      uRingDensity: { value: ringDensity },
      uOblate: { value: oblate },
    },
    vertexShader: CELESTIAL_LOCAL_VERTEX_GLSL,
    fragmentShader: /* glsl */ `
      ${CELESTIAL_COMMON_GLSL}
      uniform sampler2D uNoiseTex;
      uniform sampler2D uRingProfile;
      uniform float uWeatherTime;
      uniform vec3 uDark, uMid, uLightCol, uWarmBand, uPolar, uAtmo, uAurora, uThermal, uStarTint;
      uniform float uRingEnabled, uRingInner, uRingOuter, uRingDensity, uOblate;
      varying vec3 vObjPos, vObjNormal, vLocalEye, vLocalSun;

      mat2 fRot2(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, s, -s, c);
      }

      float fN3(vec3 p) {
        return cpNoise3(uNoiseTex, p) - 0.5;
      }

      float fClouds(vec3 p) {
        return fN3(p)
          + 0.54 * fN3(2.08 * p + 17.0)
          + 0.30 * fN3(4.15 * p - 11.0)
          + 0.17 * fN3(8.42 * p + 5.0)
          + 0.08 * fN3(16.7 * p - 2.0);
      }

      // 真实椭圆反气旋/气旋涡眼（移植并优化自 sirius-3 eddy：带明亮外云壁、暗旋涡心与径向剪切丝）
      void fluidEddy(inout vec2 ll, vec2 center, vec2 size, float spin, inout float ridges) {
        vec2 d = ll - center;
        d.x = atan(sin(d.x), cos(d.x) + 1e-7);
        d /= size;
        float r = length(d);
        if (r > 2.35) return;
        float twist = spin * exp(-1.28 * r * r);
        vec2 v = fRot2(twist) * d;
        ll += (v - d) * size;
        ridges += 0.34 * exp(-65.0 * (r - 0.78) * (r - 0.78))
          - 0.34 * exp(-18.0 * r * r)
          + 0.12 * exp(-3.2 * r * r) * sin(36.0 * r + v.x * 4.0);
      }

      float ringShadow(vec3 p, vec3 L) {
        if (uRingEnabled < 0.5 || abs(L.y) < 0.018 || p.y * L.y >= 0.0) return 1.0;
        float t = -p.y / L.y;
        if (t <= 0.0) return 1.0;
        vec3 hit = p + L * t;
        float r = length(hit.xz);
        if (r <= uRingInner || r >= uRingOuter) return 1.0;
        float u = (r - uRingInner) / max(0.001, uRingOuter - uRingInner);
        float fw = max(fwidth(u), 0.0012);
        float t0 = texture2D(uRingProfile, vec2(u, 0.5)).r;
        float t1 = texture2D(uRingProfile, vec2(clamp(u - fw, 0.0, 1.0), 0.5)).r;
        float t2 = texture2D(uRingProfile, vec2(clamp(u + fw, 0.0, 1.0), 0.5)).r;
        float tau = (0.5 * t0 + 0.25 * (t1 + t2)) * 1.85 * uRingDensity;
        return 1.0 - 0.84 * (1.0 - exp(-tau / max(0.12, abs(L.y))));
      }

      void main() {
        vec3 sphere = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 V = normalize(vLocalEye);
        vec3 L = normalize(vLocalSun);

        float lat = asin(clamp(sphere.y, -1.0, 1.0));
        float lon = (abs(sphere.x) + abs(sphere.z)) > 1e-5 ? atan(sphere.z, sphere.x) : 0.0;
        vec2 ll = vec2(lon + uWeatherTime * 0.010, lat);
        ll.y += 0.016 * fClouds(sphere * 6.8 + ${seedPhase.toFixed(2)});
        ll.x += 0.016 * fClouds(sphere * 10.6 + 88.0);

        float vortexRidge = 0.0;
${eddyGlsl}

        vec3 p = vec3(cos(ll.x), sin(ll.x), ll.y);
        float shear = (0.095 * sin(ll.y * 15.0 + ${seedPhase.toFixed(2)})
          + 0.044 * sin(ll.y * 36.0 + 0.6)
          + 0.010 * cos(ll.y * 68.0 + 1.1)) * (0.65 + 0.55 * ${swirl.toFixed(2)});
        p.xy = fRot2(shear) * (p.xy * cos(ll.y));

        // 5 级递进尺度旋转流体平流涡丝（真实卡西尼/朱诺油画级丝绸纤维云带）
        for (int i = 0; i < 5; i++) {
          float f = 6.8 * exp2(float(i));
          vec3 a = p * vec3(f, f, f * 1.88) + vec3(${seedPhase.toFixed(2)});
          vec2 warp = vec2(fN3(a), fN3(a + 44.0));
          p.xy = fRot2(1.48 * warp.x / f) * p.xy;
          p.z += 0.62 * warp.y / f;
        }

        float v = p.z + 0.012 * fN3(sphere * 6.0);
        float fibers = fClouds(p * vec3(20.0, 20.0, 102.0));
        float streaks = fClouds(p * vec3(52.0, 52.0, 215.0) + 180.0);
        float fScale = ${(bandFreq / 24.0).toFixed(3)};
        float bands = 0.16 * cos(14.0 * fScale * v - 0.5 + ${seedPhase.toFixed(2)})
          + 0.105 * sin(23.0 * fScale * v + 1.3)
          + 0.082 * cos(43.0 * fScale * v + 0.6)
          + 0.048 * sin(96.0 * fScale * v)
          + 0.056 * cos(64.0 * fScale * v - 1.7);
        float heights = 0.44 + bands + (0.24 * fibers + 0.11 * streaks) * ${filamentStrength.toFixed(2)} + vortexRidge;

        // 独立高纬极涡云冠
        float polar = smoothstep(1.06, 1.54, abs(lat));
        if (polar > 0.001) {
          float jet = 0.085 * fClouds(sphere * 42.0) + 0.036 * fClouds(sphere * 172.0);
          heights = mix(heights, 0.24 + 0.14 * sin(46.0 * v) + jet, polar);
        }

        vec3 albedo = mix(uDark, uMid, smoothstep(0.10, 0.54, heights));
        albedo = mix(albedo, uLightCol, smoothstep(0.42, 0.86, heights));

        // 暖/冷次级急流对比丝带与高云纤维亮丝
        float warmZone = smoothstep(0.32, 0.62, fibers + 0.35 * streaks + 0.22 * sin(v * 11.0 + ${seedPhase.toFixed(2)}));
        albedo = mix(albedo, uWarmBand * (0.68 + 0.56 * cpSat(heights)), cpSat(warmZone * ${warmBandStrength.toFixed(3)}));
        albedo = mix(albedo, uPolar * (0.72 + 0.45 * (0.5 + fibers)), polar * 0.76);
        albedo *= 0.90 + 0.22 * smoothstep(-0.24, 0.28, fibers + streaks * 0.65);

        float ndl = dot(N, L);
        float nv = cpSat(dot(N, V));
        float rShad = ringShadow(sphere, L);
        float lit = pow(cpSat((ndl + 0.078) / 1.078), 0.74);
        float twilight = smoothstep(-0.16, 0.18, ndl);
        float limb = pow(1.0 - nv, 2.55);

        // 严守纯黑太空暗面（0.0038）+ 恒星真实色温 + 细腻迎光临边大气柔光
        vec3 col = albedo * uStarTint * (0.0038 + 0.026 * twilight + 1.24 * lit * (0.05 + 0.95 * rShad)) * (1.06 - 0.14 * limb);
        col += uAtmo * limb * (0.006 + 0.58 * lit + 0.08 * twilight) * (0.28 + 0.72 * rShad) * ${atmoStrength.toFixed(3)};

        // 可选深层热辐射夜面透射（如热木星/高温巨星云隙红辉）
        if (${thermalStrength.toFixed(3)} > 0.001) {
          float gap = cpSat((0.46 - heights) * 2.2) * (0.55 + 0.45 * exp(-v * v * 2.4));
          float nightMask = 1.0 - smoothstep(-0.24, 0.34, ndl);
          col += uThermal * gap * (0.14 + 0.86 * nightMask) * ${thermalStrength.toFixed(3)};
        }

        // 极光椭圆环（支持偏心磁偶极）
        if (${auroraStrength.toFixed(3)} > 0.001) {
          vec3 magAxis = normalize(vec3(${auroraAxis.map((v) => v.toFixed(3)).join(', ')}));
          float mLat = abs(dot(sphere, magAxis) - ${auroraOffset.toFixed(3)});
          float oval = smoothstep(0.72, 0.84, mLat) * (1.0 - smoothstep(0.89, 0.97, mLat));
          float curtain = smoothstep(0.28, 0.78, cpNoise3(uNoiseTex, sphere * 9.5 + vec3(uWeatherTime * 0.12, 0.0, -uWeatherTime * 0.08)));
          col += uAurora * oval * curtain * ${auroraStrength.toFixed(3)} * (0.45 + 0.75 * (1.0 - lit));
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  bodyMat.addEventListener('dispose', () => {
    noiseTex.dispose();
    ringProfile.dispose();
  });

  const bodyGeo = new THREE.SphereGeometry(radius, 128, 88);
  if (oblate !== 1.0) bodyGeo.scale(1, oblate, 1);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.name = name;

  if (hasRing) {
    const ringMesh = createSharedRingMesh(THREE, {
      planetRadius: radius,
      innerRatio: ringInner,
      outerRatio: ringOuter,
      colorHex: ring.warmColor ?? '#e6cfa8',
      coolHex: ring.coolColor ?? '#9eb6d4',
      density: ringDensity,
      profileTex: ringProfile,
      light: sharedLight,
    });
    ringMesh.name = `${name}-rings`;
    body.add(ringMesh);
    body.userData.skipBuiltinRings = true;
  }

  body.userData.nativeTrueFormGlobe = true;
  return body;
}

/**
 * 影视级多频微法线岩质 / 冰壳 / 生态 / 熔岩星球共享原语
 * - 切线梯度限幅微法线 + 4~5 级 FBM + 真实物理级撞击坑 / 裂隙 / 海岸 / 熔岩火脉
 * - 支持 mode: 'ice-crust' | 'cratered-rock' | 'garden-biosphere' | 'volcanic-rift'
 */
export function createDetailedTerrainGlobe(THREE, radius, config = {}) {
  const {
    mode = 'cratered-rock',
    seed = 0x771234,
    colorDark = '#232832',
    colorMid = '#6b7585',
    colorHigh = '#cfd8e3',
    accentColor = '#ff6a1c',
    atmoColor = '#66b2ff',
    atmoStrength = 0.25,
    craterDensity = 0.55,
    crackStrength = 0.65,
    reliefScale = 0.52,
    equatorialBelt = 0.0,
    name = 'detailed-terrain-globe',
  } = config;

  const noiseTex = createSeededNoiseTexture(THREE, seed);
  const modeInt = mode === 'ice-crust' ? 1 : mode === 'garden-biosphere' ? 2 : mode === 'volcanic-rift' ? 3 : 0;
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedTime = { value: 0 };

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uWeatherTime: sharedTime,
      uDark: { value: new THREE.Color(colorDark) },
      uMid: { value: new THREE.Color(colorMid) },
      uHigh: { value: new THREE.Color(colorHigh) },
      uAccent: { value: new THREE.Color(accentColor) },
      uAtmo: { value: new THREE.Color(atmoColor) },
    },
    vertexShader: CELESTIAL_LOCAL_VERTEX_GLSL,
    fragmentShader: /* glsl */ `
      ${CELESTIAL_COMMON_GLSL}
      uniform sampler2D uNoiseTex;
      uniform float uWeatherTime;
      uniform vec3 uDark, uMid, uHigh, uAccent, uAtmo;
      varying vec3 vObjPos, vObjNormal, vLocalEye, vLocalSun;

      float hash31(vec3 p) {
        p = fract(p * vec3(0.1031, 0.11369, 0.13787));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      // 多尺度锐利 3D 球面撞击坑场（带坑缘隆起、碗底、中央峰与微辐射溅射）
      vec2 craterField(vec3 p, float scale, float threshold) {
        vec3 gp = p * scale;
        vec3 cell = floor(gp);
        vec3 cf = fract(gp);
        float h = 0.0;
        float ejecta = 0.0;
        for (int z = -1; z <= 1; z++) {
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec3 c = cell + vec3(float(x), float(y), float(z));
              float rv = hash31(c);
              if (rv < threshold) continue;
              vec3 jitter = vec3(hash31(c + 13.7), hash31(c + 41.3), hash31(c + 79.1));
              vec3 pt = vec3(float(x), float(y), float(z)) + 0.18 + 0.64 * jitter;
              float r = 0.16 + 0.28 * fract(rv * 19.3);
              float d = length(cf - pt) / r;
              if (d < 1.55) {
                float bowl = (1.0 - smoothstep(0.0, 0.86, d));
                float rim = exp(-pow((d - 0.94) / 0.14, 2.0));
                float peak = exp(-pow(d / 0.18, 2.0)) * smoothstep(0.28, 0.42, r) * 0.35;
                h += (-0.65 * bowl * bowl + 0.42 * rim + peak) * r;
                ejecta = max(ejecta, exp(-pow((d - 1.02) / 0.34, 2.0)) * smoothstep(0.84, 0.99, rv));
              }
            }
          }
        }
        return vec2(h, ejecta);
      }

      // 细锐双脊断层线（欧罗巴/冰壳星专属，杜绝粗黑涂抹）
      vec2 sharpLineae(vec3 p, vec3 axis, float freq, float warp) {
        float lat = dot(p, axis);
        float lane = lat * freq + warp;
        float id = floor(lane + 0.5);
        float d = abs(lane - id) / freq;
        float seg = smoothstep(-0.35, 0.55, sin(dot(p, axis.zxy) * 7.5 + id * 4.3));
        float trough = (1.0 - smoothstep(0.002, 0.011, d)) * seg;
        float ridge = (1.0 - smoothstep(0.002, 0.009, abs(d - 0.014))) * seg;
        return vec2(trough, ridge);
      }

      vec4 sampleTerrain(vec3 p) {
        float n1 = cpFbm(uNoiseTex, p * 3.1 + vec3(1.7, 3.2, 2.1));
        float n2 = cpFbm(uNoiseTex, p * 8.4 + vec3(n1 * 1.4));
        float n3 = cpNoise3(uNoiseTex, p * 24.0 + vec3(n2 * 1.8));
        float n4 = cpNoise3(uNoiseTex, p * 64.0 + vec3(n3 * 1.5));
        float ridge = 1.0 - abs(2.0 * n2 - 1.0);
        float h = 0.0;
        float maskA = 0.0;
        float maskB = 0.0;

        if (${modeInt} == 1) {
          // 精细冰壳：三组交叉细锐双脊裂隙 + 混沌冰原 + 稀疏年轻坑
          vec2 l1 = sharpLineae(p, normalize(vec3(0.32, 0.88, 0.35)), 5.5, (n1 - 0.5) * 1.6 + (n2 - 0.5) * 0.45);
          vec2 l2 = sharpLineae(p, normalize(vec3(-0.76, 0.34, 0.55)), 7.2, (n1 - 0.5) * 1.4 - (n2 - 0.5) * 0.38);
          vec2 l3 = sharpLineae(p, normalize(vec3(0.54, -0.45, -0.71)), 10.5, (n2 - 0.5) * 1.2);
          float trough = cpSat(max(l1.x, max(l2.x * 0.85, l3.x * 0.65)));
          float dblRidge = cpSat(max(l1.y, max(l2.y * 0.85, l3.y * 0.65)));
          vec2 cr = craterField(p, 5.2, 0.82);
          float chaos = smoothstep(0.56, 0.80, n1 * 0.65 + n2 * 0.35);
          h = 0.022 * n1 + 0.014 * ridge + 0.018 * dblRidge * ${crackStrength.toFixed(2)}
            - 0.024 * trough * ${crackStrength.toFixed(2)} + 0.012 * chaos * (n3 - 0.5)
            + 0.032 * cr.x + 0.004 * (n4 - 0.5);
          maskA = trough;
          maskB = cpSat(dblRidge + cr.y * 0.75);
        } else if (${modeInt} == 2) {
          // 生态花园星：复杂海岸线、大陆高原山脊、浅海珊瑚棚
          vec3 pw = p + vec3(n1 - 0.5, n2 - 0.5, n1 - n2) * 0.22;
          float cont = cpFbm(uNoiseTex, pw * 2.6 + vec3(2.3, 1.1, 4.7));
          float mtn = 1.0 - abs(2.0 * cpFbm(uNoiseTex, pw * 9.8 + cont * 1.2) - 1.0);
          float land = smoothstep(0.46, 0.50, cont);
          h = land * (max(0.0, cont - 0.46) * 0.45 + pow(mtn, 1.8) * 0.095 + 0.012 * (n3 - 0.5));
          maskA = cont;
          maskB = land;
        } else if (${modeInt} == 3) {
          // 熔岩裂谷星：暗黑玄武岩断块 + 多级分叉炽热裂谷与熔岩池
          vec3 q = p * 3.4 + vec3(n1 * 0.9, n2 * 0.5, -n1 * 0.8);
          float faultA = abs(cpFbm(uNoiseTex, q * 1.8 + n2 * 0.7) - 0.5);
          float faultB = abs(cpNoise3(uNoiseTex, q * 5.2 + n3 * 0.9) - 0.5);
          float veinA = 1.0 - smoothstep(0.008, 0.048, faultA);
          float veinB = (1.0 - smoothstep(0.006, 0.036, faultB)) * smoothstep(0.32, 0.68, n1);
          float caldera = smoothstep(0.71, 0.88, n1 * 0.62 + n2 * 0.38);
          float heat = cpSat(max(max(veinA, veinB * 0.82), caldera * 0.92));
          h = 0.032 * n1 + 0.022 * ridge + 0.010 * (n3 - 0.5) + 0.005 * (n4 - 0.5) - 0.036 * heat;
          maskA = heat;
          maskB = ridge;
        } else {
          // 高精岩月 / 类地岩石星：多尺度锐利撞击坑 + 构造脊 + 可选自然赤道脊带
          float th1 = mix(0.86, 0.54, ${craterDensity.toFixed(2)});
          float th2 = mix(0.82, 0.48, ${craterDensity.toFixed(2)});
          vec2 crBig = craterField(p, 3.6, th1);
          vec2 crMed = craterField(p, 8.8, th2);
          float eqRidge = exp(-pow((p.y + (n1 - 0.5) * 0.14) / 0.048, 2.0)) * (0.45 + 0.55 * ridge) * ${equatorialBelt.toFixed(2)};
          h = 0.024 * n1 + 0.016 * ridge + 0.056 * crBig.x + 0.026 * crMed.x + 0.028 * eqRidge + 0.008 * (n3 - 0.5) + 0.004 * (n4 - 0.5);
          maskA = cpSat(crBig.y + crMed.y * 0.7);
          maskB = cpSat(eqRidge + ridge * 0.45);
        }
        return vec4(h, maskA, maskB, 0.55 * n3 + 0.45 * n4);
      }

      void main() {
        vec3 p = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 V = normalize(vLocalEye);
        vec3 L = normalize(vLocalSun);

        vec4 geo = sampleTerrain(p);
        float hC = geo.x;
        float mA = geo.y;
        float mB = geo.z;
        float micro = geo.w;

        // 切线空间微法线（平滑限幅，零网格噪点）
        vec3 upRef = abs(p.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 t1 = normalize(cross(upRef, p));
        vec3 t2 = cross(p, t1);
        float eps = 0.0034;
        float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
        float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
        vec3 grad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
        float gLen = length(grad);
        vec3 cGrad = gLen > 1e-6 ? grad * min(gLen, 2.6) / gLen : vec3(0.0);
        float normalWeight = (${modeInt} == 2) ? (mB * 0.65) : ${reliefScale.toFixed(2)};
        vec3 nDet = normalize(N - cGrad * normalWeight);

        float ndl = max(0.0, dot(nDet, L));
        float baseNdl = dot(N, L);
        float day = smoothstep(-0.10, 0.18, baseNdl);
        float limb = pow(1.0 - max(0.0, dot(N, V)), 3.2);
        vec3 H = normalize(L + V);

        vec3 col = vec3(0.0);
        vec3 emissive = vec3(0.0);

        if (${modeInt} == 1) {
          // 冰壳配色：晶白高地 + 冰蓝混沌区 + 细锐暗红/深青裂纹
          vec3 ice = mix(uMid, uHigh, smoothstep(0.28, 0.82, micro + hC * 6.0));
          ice = mix(ice, uDark, mA * 0.78);
          ice = mix(ice, uAccent, mB * 0.34);
          float glint = pow(max(0.0, dot(nDet, H)), 38.0) * (1.0 - mA * 0.8) * day * 0.24;
          col = ice * (0.032 + 1.24 * pow(ndl, 0.84) * day) + vec3(0.86, 0.95, 1.0) * glint;
        } else if (${modeInt} == 2) {
          // 生态花园星：深海浅滩 + 植被山脊 + 旋转台风云带 + 真实抬高云影 + 柔和耀斑
          float cont = mA;
          float land = mB;
          float polar = smoothstep(0.81, 0.94, abs(p.y) + (micro - 0.5) * 0.14);
          float shelf = smoothstep(0.39, 0.465, cont) * (1.0 - land);
          vec3 sea = mix(uDark, uMid, smoothstep(0.20, 0.45, cont));
          sea = mix(sea, uAccent, shelf * (0.65 + 0.35 * micro));
          vec3 landCol = mix(uHigh * 0.55, uHigh, smoothstep(0.46, 0.72, cont + (micro - 0.5) * 0.16));
          landCol = mix(landCol, vec3(0.48, 0.38, 0.24), smoothstep(0.68, 0.86, cont));
          vec3 surf = mix(mix(sea, landCol, land), vec3(0.88, 0.95, 0.98), polar * 0.94);

          // 抬高台风云层 + 地面投影云影（严格控制峰值，绝不炸出白灯泡！）
          vec3 cw = cpVortexWarp(p, normalize(vec3(0.48, 0.22, 0.85)), 0.34, 2.2);
          cw = cpVortexWarp(cw, normalize(vec3(-0.55, -0.28, 0.78)), 0.28, -1.8);
          vec3 cc = cw + vec3(uWeatherTime * 0.018, 0.0, -uWeatherTime * 0.009);
          float cRaw = cpFbm(uNoiseTex, cc * 4.4) * 0.62 + cpNoise3(uNoiseTex, cc * 13.5) * 0.38;
          float cloud = smoothstep(0.55, 0.80, cRaw);
          float cShadRaw = cpFbm(uNoiseTex, (cc + L * 0.042) * 4.4) * 0.62 + cpNoise3(uNoiseTex, (cc + L * 0.042) * 13.5) * 0.38;
          float cShad = smoothstep(0.55, 0.80, cShadRaw);
          surf *= 1.0 - 0.42 * cShad * (1.0 - cloud) * day;

          float spec = pow(max(0.0, dot(N, H)), 64.0) * (1.0 - land) * (1.0 - polar) * (1.0 - cloud * 0.9) * day * 0.24;
          vec3 litSurf = surf * (0.005 + 1.18 * pow(ndl, 0.82) * day) + vec3(1.0, 0.96, 0.88) * spec;
          vec3 cloudLit = vec3(0.90, 0.93, 0.97) * (0.006 + 1.14 * pow(max(0.0, baseNdl), 0.78) * day);
          col = mix(litSurf, cloudLit, cloud * 0.80);
        } else if (${modeInt} == 3) {
          // 熔岩裂谷星：冷暖双色玄武岩 + 脉动白热熔岩河（暗面也惊艳发光）
          float heat = mA;
          vec3 basalt = mix(uDark, uMid, smoothstep(0.24, 0.82, micro * 0.7 + mB * 0.35));
          basalt = mix(basalt, uHigh, smoothstep(0.68, 0.95, mB) * 0.38);
          float pulse = 0.88 + 0.12 * sin(uWeatherTime * 1.6 + micro * 6.28);
          vec3 lavaCol = mix(uAccent * 0.7, vec3(1.85, 0.52, 0.08), smoothstep(0.18, 0.62, heat));
          lavaCol = mix(lavaCol, vec3(2.8, 1.75, 0.72), smoothstep(0.68, 0.98, heat));
          emissive = lavaCol * pow(heat, 1.25) * 1.45 * pulse;
          // 熔岩周边热红漫反射照亮裂谷岩壁
          vec3 glowBounce = uAccent * smoothstep(0.02, 0.42, heat) * 0.22;
          col = basalt * (0.055 + 1.18 * pow(ndl, 0.85) * day) + glowBounce;
        } else {
          // 精细岩月 / 类地岩石星：明暗反照率、年轻撞击坑溅射亮纹、高频风化层颗粒
          vec3 rock = mix(uDark, uMid, smoothstep(0.22, 0.76, micro + hC * 4.5));
          rock = mix(rock, uHigh, cpSat(mA * 0.72 + smoothstep(0.68, 0.94, micro) * 0.25));
          rock = mix(rock, uAccent, mB * 0.30);
          float oren = pow(ndl, 0.86);
          col = rock * (0.026 + 1.26 * oren * day);
        }

        vec3 atmo = uAtmo * limb * (0.012 + 0.64 * day + 0.08 * smoothstep(-0.20, 0.14, baseNdl)) * ${atmoStrength.toFixed(3)};
        gl_FragColor = vec4(col + emissive + atmo, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  mat.addEventListener('dispose', () => noiseTex.dispose());
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 88), mat);
  mesh.name = name;
  mesh.userData.nativeTrueFormGlobe = true;
  return mesh;
}

/**
 * 写实深空探测器级天体共享原语（严格对标 sol-mercury / velad-i / sol-europa / sol-mars / crab-anvil）
 * 五条物理写实铁律：
 *  1. 零塑料高光、零无大气彩色霓虹轮廓灯（airless 球体暗面严格 0.003 纯黑，纯 Lommel-Seeliger + 地形自阴影）。
 *  2. 真实跨尺度千坑重叠（10 座不规则侵蚀盆地 + 3 层 3D 球壳密集陨坑场 7.6 / 19.2 / 44.0），彻底消灭“光滑蛋按2个指印”。
 *  3. 真实伽利略号欧罗巴超细几何大圆弧（width 0.0014~0.0055 + 像素抗锯齿防墨团），彻底消灭粗灰蚯蚓裂纹。
 *  4. 真实火星/荒漠地形（深玄武暗沙海 + 起止自然的辫状大峡谷 + 仅 4–6% 极点自然微霜），彻底消灭“白奶油棒棒糖帽”。
 *  5. 严守低饱和无机矿物真实色谱，并兼容既有 style 别名与 uAlbedo / uRelief 单测 uniform。
 */
export function createArtisanWorldMaterial(THREE, config = {}) {
  const {
    style = 'real-cratered-moon',
    seed = 0x55a1c3,
    darkColor = '#1e1d1c',
    midColor = '#66625c',
    highColor = '#b8b2a8',
    veinColor = '#7d5b44',
    rimWarmColor = '#c2a488',
    rimCoolColor = '#6e8ba8',
    glowColor = '#ff5c18',
    glowStrength = 0.0,
    reliefWeight = 0.78,
    riftScale = 1.0,
    craterScale = 1.0,
    atmoOpacity = 0.0,
    lightVec = null,
    extraUniforms = null,
  } = config;

  const styleInt =
    style === 'real-europa-ice' || style === 'europa-silk' || style === 'glacial-fracture' || style === 'cryo-sea' ? 1
      : style === 'real-volcanic-crust' || style === 'obsidian-vein' || style === 'forge-lava' ? 2
        : style === 'real-mars-desert' || style === 'polar-cap-world' || style === 'amber-storm' ? 3
          : style === 'real-io-sulfur' || style === 'sulfur-caldera' ? 4
            : 0; // 0 = real-cratered-moon (velad-i / sol-mercury 级真实多级陨坑岩月)

  const noiseTex = createSeededNoiseTexture(THREE, seed);
  const sharedLight = lightVec ?? new THREE.Vector3(-0.68, 0.48, 0.55).normalize();

  let s = (seed ^ 0x9e3779b9) >>> 0;
  const rnd = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const randDir = () => {
    const phi = Math.acos(2 * rnd() - 1);
    const theta = rnd() * Math.PI * 2;
    return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
  };

  // 12 座确定性不规则大中型侵蚀撞击盆地（对标 velad-i REMNANT_CENTRES，跨半球自然分布）
  const craters = [];
  for (let i = 0; i < 12; i += 1) {
    const [x, y, z] = randDir();
    const r = (i < 3 ? 0.16 : i < 7 ? 0.095 : 0.055) + rnd() * 0.065;
    const depth = 0.62 + rnd() * 0.36;
    craters.push([x, y, z, r, depth]);
  }
  const craterCalls = craters
    .map(
      ([x, y, z, r, d]) =>
        `  hit += realCrater(p, vec3(${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)}), ${r.toFixed(4)}, ${d.toFixed(3)}, jag);`,
    )
    .join('\n');

  const mareA = randDir();
  const mareB = randDir();
  const faultAxis = randDir();
  const arcAxis1 = randDir();
  const arcAxis2 = randDir();
  const arcAxis3 = randDir();
  const arcAxis4 = randDir();
  const canyonCenter = randDir();
  const shieldDir = randDir();
  const pShift = [rnd() * 18 + 2, rnd() * 18 + 2, rnd() * 18 + 2];

  const uniforms = {
    uLight: { value: sharedLight },
    uNoiseTex: { value: noiseTex },
    uWeatherTime: { value: 0 },
    uAlbedo: { value: 0 },
    uRelief: { value: 0 },
    uDark: { value: new THREE.Color(darkColor) },
    uMid: { value: new THREE.Color(midColor) },
    uHigh: { value: new THREE.Color(highColor) },
    uVein: { value: new THREE.Color(veinColor) },
    uRimWarm: { value: new THREE.Color(rimWarmColor) },
    uRimCool: { value: new THREE.Color(rimCoolColor) },
    uGlow: { value: new THREE.Color(glowColor) },
    ...(extraUniforms || {}),
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: CELESTIAL_LOCAL_VERTEX_GLSL,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoiseTex;
      uniform float uWeatherTime;
      uniform int uAlbedo;
      uniform float uRelief;
      uniform vec3 uDark, uMid, uHigh, uVein, uRimWarm, uRimCool, uGlow;

      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vLocalEye;
      varying vec3 vLocalSun;

      float sat(float x) { return clamp(x, 0.0, 1.0); }
      float sq(float x) { return x * x; }
      float spow(float x, float e) { return pow(max(x, 1e-5), e); }

      const mat3 rotM = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

      float n3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec2 uv = i.xy + i.z * vec2(37.0, 17.0) + f.xy;
        vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
        return mix(rg.r, rg.g, f.z);
      }

      float fbm4(vec3 p) {
        float s = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          s += (n3(p) - 0.5) * a;
          p = rotM * p * 2.07 + vec3(7.3, 13.1, 5.9);
          a *= 0.50;
        }
        return s;
      }

      vec3 n3Vec(vec3 p) {
        return vec3(
          n3(p),
          n3(p + vec3(23.1, 11.7, 37.3)),
          n3(p + vec3(41.9, 29.3, 7.1))
        ) - 0.5;
      }

      vec4 seed4(vec3 cell) {
        vec4 h = fract(cell.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
        h += dot(h, h.wzxy + 33.33);
        return fract((h.xxyz + h.yzzw) * h.zywx);
      }

      // 真实侵蚀大型撞击盆地（移植自 velad-i riCrater：阶地、尖锐陡崖、中央峰、破碎放射溅射羽）
      vec4 realCrater(vec3 p, vec3 c, float r, float depth, float jag) {
        vec3 delta = p - c;
        float d2 = dot(delta, delta);
        if (d2 > r * r * 9.5) return vec4(0.0);
        float s = max(0.0, sqrt(d2) / r + 0.105 * jag);
        float basin = 1.0 - smoothstep(0.46, 0.98, s);
        float terrace = 1.0 - smoothstep(0.72, 0.82, s);
        float scarp = exp(-sq((s - 0.985) * 7.2));
        float apron = smoothstep(0.94, 1.04, s) * exp(-sq((s - 1.0) * 2.2));
        float peak = exp(-sq((s - 0.07) * 7.0)) * smoothstep(0.08, 0.18, r);
        float h = pow(r, 0.78) * depth * (-0.068 * basin - 0.022 * terrace + 0.038 * scarp + 0.012 * apron + 0.052 * peak);
        vec3 ray = delta - c * dot(delta, c);
        vec3 radial = ray * inversesqrt(max(dot(ray, ray), 1e-6));
        float plume = n3(radial * 13.0 + c * 14.0);
        float streak = n3(radial * 54.0 + c * 5.0);
        float rays = smoothstep(0.30, 0.86, plume) * (0.12 + 0.76 * streak) * smoothstep(0.84, 1.08, s) * (1.0 - smoothstep(1.04, 2.75, s));
        return vec4(h, basin, scarp + 0.72 * peak, depth * (rays + 0.18 * apron));
      }

      // 3D 球壳密集多尺度陨石坑场（移植自 velad-i riImpacts，零经纬接缝，真·千坑叠加）
      vec3 craterShell(vec3 p, float density, float warp) {
        vec3 baseCell = floor(p * density);
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 8; i++) {
          vec3 cell = baseCell + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2));
          vec4 sv = seed4(cell);
          vec3 center = cell + 0.48 * (sv.xyz - 0.5);
          float radius = 0.078 + 0.26 * sv.w * sv.w;
          vec3 delta = center - p * density;
          float off = dot(p, delta);
          float inf = 1.0 - smoothstep(0.12, 0.28, abs(off));
          vec3 tang = delta - p * off;
          if (abs(off) > 0.28 || dot(tang, tang) > 2.9 * radius * radius) continue;
          float x = length(tang) / radius + 0.14 * warp;
          float bowl = 1.0 - smoothstep(0.36, 0.99, x);
          float rim = exp(-sq((x - 1.0) * 7.2));
          float halo = 1.0 - smoothstep(0.98, 1.56, x);
          float fresh = smoothstep(0.76, 0.96, sv.w);
          sum += vec3(radius * (0.044 * rim - 0.128 * bowl) / density, bowl, (rim * 0.55 + 0.35 * halo) * fresh) * inf;
        }
        return sum;
      }

      // 伽利略号欧罗巴超细大圆弧裂纹（移植自 planet-surfaces.js europaSurface，稀疏柔和杜绝黑网格）
      vec3 europaFaultArcs(vec3 p, vec3 axis, float count, float phase, float width, float pixel) {
        vec3 ax = normalize(axis);
        float latitude = dot(ax, p);
        float lane = latitude * count + phase;
        float id = floor(lane + 0.5);
        float bias = fract(id * 0.618034 + 0.17);
        float along = dot(p, ax.zxy) * 7.2 + id * 5.7;
        float arc = lane - id + 0.115 * sin(along) + 0.28 * (bias - 0.5);
        float d = abs(arc) / count;
        float extent = smoothstep(-0.42, 0.54, sin(along * 0.68 + phase) + 0.44 * cos(along * 1.87));
        extent *= 1.0 - smoothstep(0.62, 0.88, abs(latitude));
        float w = width * (0.55 + 0.83 * bias) * (0.48 + 0.52 * extent);
        float core = 1.0 - smoothstep(0.0, w + pixel, d);
        float ridges = 1.0 - smoothstep(0.0, w * 0.72 + pixel, abs(d - 1.48 * w));
        float halo = 1.0 - smoothstep(0.0, 6.2 * w + pixel, d);
        return extent * vec3(core, ridges, halo) * min(1.0, w / max(pixel, 0.00001));
      }

      // 评估真实物理高度场，返回 vec4(height, maskA, maskB, maskC)
      vec4 sampleWorld(vec3 p, float pixel) {
        vec3 q = rotM * p;
        float q0 = n3(q * 2.9 + vec3(${pShift.map((v) => v.toFixed(2)).join(', ')})) - 0.5;
        float q1 = n3(p * 6.4 + q0 * 1.35 + 17.0) - 0.5;
        float q2 = n3(q * 14.2 + q1 * 1.15 + 41.0) - 0.5;
        float q3 = n3(p * 30.5 + q2 * 1.40 + 9.0) - 0.5;
        float rugged = 0.62 * q0 + 0.34 * q1 + 0.18 * q2 + 0.10 * q3;
        float jag = q2 + 0.42 * q3;

        if (${styleInt} == 1) {
          // 真实伽利略号欧罗巴超细大圆弧冰月（丝滑微起伏冰壳 + 稀疏柔和矿染双脊弧 + 局部淡混沌区）
          float plate = n3(p * 3.8 + vec3(${pShift.map((v) => v.toFixed(2)).join(', ')}));
          float field = n3(p * 12.6 + plate * 1.6);
          float shards = n3(p * 42.0 + field * 2.1);
          vec3 pq = normalize(p + 0.014 * (field - 0.5) + 0.003 * (shards - 0.5));
          vec3 flt = europaFaultArcs(pq, vec3(${arcAxis1.map((v) => v.toFixed(3)).join(', ')}), 2.6, 0.31, 0.0044, pixel);
          flt = max(flt, europaFaultArcs(pq, vec3(${arcAxis2.map((v) => v.toFixed(3)).join(', ')}), 3.9, 0.92, 0.0029, pixel));
          flt = max(flt, europaFaultArcs(pq, vec3(${arcAxis3.map((v) => v.toFixed(3)).join(', ')}), 6.2, 0.16, 0.0018, pixel) * 0.85);
          flt = max(flt, europaFaultArcs(pq, vec3(${arcAxis4.map((v) => v.toFixed(3)).join(', ')}), 9.4, 0.72, 0.0013, pixel) * 0.68);
          float chaos = smoothstep(0.55, 0.84, 0.56 * plate + 0.28 * field + 0.16 * shards);
          vec3 sparsePits = craterShell(p, 9.5, q2) * 0.18;
          float h = 0.0022 * (field - 0.5) + 0.0010 * (shards - 0.5) + 0.0030 * flt.y - 0.0052 * flt.x + sparsePits.x;
          return vec4(h, sat(flt.x * ${riftScale.toFixed(2)}), sat(flt.y * 0.55 + flt.z * 0.65), sat(chaos * 0.90));
        }

        if (${styleInt} == 2) {
          // 真实铁砧星级暗黑曜熔壳（粗糙哑光黑曜石板块 + 细锐熔岩/脉冲星裂隙）
          vec3 warp = n3Vec(p * 3.5 + vec3(${pShift.map((v) => (v * 0.5).toFixed(2)).join(', ')})) * 0.18 + n3Vec(p * 9.0) * 0.055;
          vec3 pw = p + warp;
          float kF = n3(pw * 2.9 + vec3(1.1, 2.3, 0.5));
          float tF = fbm4(pw * 6.4 + vec3(4.2, 0.8, 3.3)) + 0.5;
          float rd = fbm4(pw * 16.0) + 0.5;
          float scarp = 1.0 - abs(2.0 * rd - 1.0);
          float rA = abs(dot(pw, normalize(vec3(${arcAxis1.map((v) => v.toFixed(3)).join(', ')}))) + 0.14 * sin(pw.y * 6.0) + 0.06 * (tF - 0.5));
          float rB = abs(dot(pw, normalize(vec3(${arcAxis2.map((v) => v.toFixed(3)).join(', ')}))) - 0.10 + 0.10 * sin(pw.x * 5.0) + 0.05 * (rd - 0.5));
          float fault = min(rA, rB + 0.014);
          float branch = abs(rd - 0.51 + 0.19 * (kF - 0.5));
          float canyon = 1.0 - smoothstep(0.010, 0.072, fault);
          vec3 pits = craterShell(p, 11.0, q2) * 0.45;
          float h = 0.032 * (kF - 0.5) + 0.018 * (tF - 0.5) + 0.012 * (scarp - 0.5) - 0.028 * canyon + pits.x;
          float act = smoothstep(0.28, 0.74, 0.52 * kF + 0.48 * tF);
          float pFlow = (1.0 - smoothstep(0.0015, 0.018, fault)) * (0.36 + 0.64 * act);
          float bFlow = (1.0 - smoothstep(0.0025, 0.036, branch)) * smoothstep(0.40, 0.78, kF + 0.24 * tF);
          float lava = sat(max(pFlow, bFlow * 0.82)) * ${riftScale.toFixed(2)};
          float halo = sat(0.42 * exp(-fault * 20.0) * (0.4 + 0.6 * act) + 0.14 * exp(-branch * 12.0));
          return vec4(h, lava, halo, sat(0.32 + 0.44 * scarp + 0.24 * tF - 0.24 * kF));
        }

        if (${styleInt} == 3) {
          // 真实维京号/MOLA 火星荒漠地形（玄武暗沙海 + 起止自然的辫状大峡谷 + 盾状火山 + 仅极点 5% 自然微霜）
          float basin = n3(p * 3.7 + vec3(${pShift.map((v) => v.toFixed(2)).join(', ')}));
          float shelf = n3(p * 9.3 + basin * 1.9);
          float broken = n3(p * 26.5 + shelf * 2.6);
          float mineral = basin * 0.54 + shelf * 0.30 + broken * 0.16;
          float darkSea = smoothstep(0.47, 0.74, mineral + (1.0 - smoothstep(-0.45, 0.42, p.y + (mineral - 0.5) * 0.7)) * 0.08);
          // 辫状大峡谷（带自然起止，绝不缠绕整球）
          vec3 cAxis = normalize(vec3(${canyonCenter.map((v) => v.toFixed(3)).join(', ')}));
          vec3 cUp = normalize(cross(abs(cAxis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), cAxis));
          vec3 cSide = cross(cAxis, cUp);
          float cx = dot(p, cSide);
          float cy = dot(p, cUp) + 0.075 * cx + 0.016 * sin(12.0 * cx) + 0.028 * (broken - 0.5);
          float reach = smoothstep(0.38, 0.66, dot(p, cAxis)) * (1.0 - smoothstep(0.28, 0.54, abs(cx) + 0.08 * broken));
          float gash = min(abs(cy), abs(cy + 0.042 * sin(8.0 * cx + 0.9) - 0.012) + 0.006);
          float canyon = reach * (1.0 - smoothstep(0.003, 0.018 + 0.012 * shelf + pixel, gash));
          float escar = reach * (1.0 - smoothstep(0.010, 0.056, gash));
          // 盾状火山
          float sd = length((p - normalize(vec3(${shieldDir.map((v) => v.toFixed(3)).join(', ')}))) * vec3(0.92, 1.10, 1.0)) + 0.020 * (broken - 0.5);
          float shield = 1.0 - smoothstep(0.008, 0.115, sd);
          float vent = 1.0 - smoothstep(0.002, 0.014, sd);
          // 真实火星极冠：仅局限在极点最顶 5% 处（abs(p.y) > 0.93），平整尘原零揉皱橡皮泥感
          float frost = smoothstep(0.932, 0.968, abs(p.y) + (shelf - 0.5) * 0.065 + (broken - 0.5) * 0.018);
          vec3 pits = craterShell(p, 11.2, q2) * (1.0 - frost) + craterShell(p, 28.0, q3) * 0.48 * (1.0 - frost);
          float h = 0.0062 * (shelf - 0.5) + 0.0042 * (broken - 0.5) + 0.024 * shield - 0.010 * vent - 0.015 * canyon - 0.007 * escar + pits.x * 0.62;
          return vec4(h, sat(darkSea), sat(canyon + vent * 0.6), sat(frost + 0.0001 * (escar + shield)));
        }

        if (${styleInt} == 4) {
          // 真实木卫一硫磺火山斑驳地貌（连绵硫磺平原 + 极稀疏暗赭火山盾，绝无巧克力豆碎黑点）
          float b1 = n3(p * 3.2 + vec3(${pShift.map((v) => v.toFixed(2)).join(', ')}));
          float b2 = n3(p * 8.2 + b1 * 2.0);
          float b3 = n3(p * 22.0 + b2 * 2.0);
          float sulfur = 0.52 * b1 + 0.32 * b2 + 0.16 * b3;
          float cRaw = n3(p * 5.2 + b1 * 1.15);
          float caldera = smoothstep(0.84, 0.94, cRaw) * smoothstep(0.35, 0.75, b2);
          float hot = smoothstep(0.90, 0.97, cRaw) * caldera;
          float h = 0.0055 * (b1 - 0.5) + 0.0038 * (b2 - 0.5) + 0.0022 * (b3 - 0.5) - 0.008 * caldera;
          return vec4(h, sat(sulfur), sat(caldera), sat(hot));
        }

        // 原型 0（默认）：real-cratered-moon（对标 sol-mercury + velad-i：12 座大盆地 + 三层千坑重叠 + 零泡泡白圈、零软黏土感）
        vec4 hit = vec4(0.0);
${craterCalls}
        vec3 pits = craterShell(p, 8.6, q2);
        pits += craterShell(p, 22.0, q3) * (1.0 - smoothstep(0.004, 0.016, pixel));
        pits += craterShell(p, 50.0, q3) * (1.0 - smoothstep(0.0014, 0.0065, pixel)) * 0.80;
        float mareAVal = 1.0 - smoothstep(0.28, 0.64, length(p - normalize(vec3(${mareA.map((v) => v.toFixed(3)).join(', ')}))) + 0.22 * q0);
        float mareBVal = 1.0 - smoothstep(0.24, 0.54, length(p - normalize(vec3(${mareB.map((v) => v.toFixed(3)).join(', ')}))) + 0.18 * q1);
        float mare = sat(max(mareAVal, mareBVal * 0.84));
        float inBasin = min(1.0, hit.y);
        pits *= mix(0.46, 1.0, 1.0 - 0.50 * mare) * (1.0 - 0.64 * inBasin);

        // 局部风化浅断崖（柔和断续，不再压黑成均匀拉链）
        float split = dot(p, normalize(vec3(${faultAxis.map((v) => v.toFixed(3)).join(', ')}))) + 0.09 * sin(6.0 * p.y + 2.4 * p.x) + 0.18 * q1 + 0.07 * q2;
        float reach = smoothstep(0.05, 0.58, p.z + 0.35 * p.y) * smoothstep(-0.1, 0.35, q0) * (1.0 - 0.80 * inBasin);
        float cut = (1.0 - smoothstep(0.004, 0.036, abs(split))) * reach * ${riftScale.toFixed(2)};

        float h = (0.0085 * rugged + 0.0052 * q2 + 0.0036 * q3) * (1.0 - 0.45 * mare)
          - 0.008 * mare + (hit.x * 0.88 + pits.x * 1.15) * ${craterScale.toFixed(2)} - 0.007 * cut;
        float cavity = sat(0.48 * hit.y + 0.20 * pits.y);
        float rimBreak = 0.35 + 0.65 * n3(p * 30.0 + q2 * 3.0);
        float rims = sat(hit.w * 0.62 + hit.z * 0.26 * rimBreak + pits.z * 0.42);
        return vec4(h, sat(mare * 0.82 + cavity * 0.32), rims, sat(0.5 + rugged * 1.25));
      }

      // 真实地形斜光自阴影探测（移植自 velad-i riClearance，让坑壁与断崖投射真实的冷黑斜影）
      float selfShadow(vec3 p, float h0, vec3 L, float pixel) {
        float mu = dot(p, L);
        if (mu > 0.62 || mu < -0.10) return 1.0;
        vec3 along = normalize(L - mu * p + vec3(1e-5, 0.0, 0.0));
        float hA = sampleWorld(normalize(p + along * 0.016), pixel).x;
        float hB = sampleWorld(normalize(p + along * 0.038), pixel).x;
        float slopeA = (hA - h0) / 0.016;
        float slopeB = (hB - h0) / 0.038;
        float block = max(slopeA, slopeB) - mu * 1.35;
        return 1.0 - 0.86 * smoothstep(0.04, 0.36, block) * (1.0 - smoothstep(0.45, 0.62, mu));
      }

      void main() {
        vec3 p = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 sun = normalize(vLocalSun);
        vec3 toEye = normalize(vLocalEye);
        float pixel = length(fwidth(p)) * 0.5;

        vec4 v = sampleWorld(p, pixel);
        float hC = v.x;

        // 切线空间精确微法线（零 dFdx 阶梯锯齿、锐利真实陨坑坑壁）
        vec3 upRef = abs(p.y) < 0.91 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
        vec3 t1 = normalize(cross(upRef, p));
        vec3 t2 = cross(p, t1);
        float eps = max(0.0018, min(0.0042, pixel * 1.15));
        float h1 = sampleWorld(normalize(p + t1 * eps), pixel).x;
        float h2 = sampleWorld(normalize(p + t2 * eps), pixel).x;
        vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
        float gLen = length(rawGrad);
        vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.65) / gLen : vec3(0.0);
        vec3 nDetail = normalize(N - clampedGrad * ${reliefWeight.toFixed(2)});

        // 高频微尘与细砂风化颗粒（随视距自然淡出，无闪烁噪点）
        float detailFade = 1.0 - smoothstep(0.0015, 0.008, pixel);
        float grit = (n3(p * 88.0) - 0.5) * 0.6 + (n3(p * 214.0) - 0.5) * 0.4 * detailFade;

        vec3 albedo = vec3(0.0);
        vec3 emissive = vec3(0.0);

        if (${styleInt} == 1) {
          // 真实伽利略号欧罗巴低饱和丝滑冰原 + 柔和矿染细弧（绝无纯黑铁丝网！）
          vec3 iceBase = mix(uMid, uHigh, smoothstep(0.14, 0.86, 0.62 + hC * 22.0 + grit * 0.14));
          albedo = mix(iceBase, uVein, sat(v.w * 0.36));
          albedo = mix(albedo, uVein * 0.88, sat(v.z * 0.42));
          albedo = mix(albedo, mix(uVein, uDark, 0.34), sat(v.y * 0.62));
          albedo += uHigh * v.z * 0.08;
          albedo *= 0.94 + 0.10 * grit;
        } else if (${styleInt} == 2) {
          // 真实铁砧星级黑曜粗糙玄武壳 + 细锐炽热岩浆/脉冲星裂隙
          float metal = v.w;
          albedo = mix(uDark, uMid, sat(0.24 + 0.58 * (1.0 - metal) + 0.16 * grit));
          albedo = mix(albedo, uVein, sat((metal - 0.40) * 1.45));
          albedo *= 0.76 + 0.30 * metal + 0.16 * grit;
          float pulse = 0.94 + 0.06 * sin(uWeatherTime * 1.4 + metal * 9.0);
          float heat = sat(v.y * (0.90 + 0.18 * grit) * pulse);
          vec3 forge = mix(uGlow * 1.55, vec3(2.45, 1.32, 0.36), smoothstep(0.66, 0.98, heat));
          emissive = mix(uGlow * 0.42, forge, smoothstep(0.15, 0.72, heat)) * pow(heat, 1.18) * ${Math.max(0.72, glowStrength).toFixed(2)};
          emissive += uGlow * v.z * 0.30 * pulse + uGlow * smoothstep(0.04, 0.42, v.y) * 0.12;
        } else if (${styleInt} == 3) {
          // 真实火星/荒漠：暖赭红尘埃 + 深玄武暗沙海 + 暗黑峡谷底 + 极点微小自然霜冠
          vec3 sand = mix(uHigh, uMid, smoothstep(0.20, 0.82, 0.50 + hC * 10.0 + grit * 0.20));
          sand = mix(sand, uDark, sat(v.y * 0.88 + v.z * 0.72));
          sand = mix(sand, uVein, sat(smoothstep(0.55, 0.90, 0.5 + hC * 16.0) * 0.42));
          albedo = mix(sand, vec3(0.84, 0.83, 0.79), sat(v.w * 0.94));
          albedo *= 0.91 + 0.16 * grit;
        } else if (${styleInt} == 4) {
          // 真实木卫一低对比硫磺火山平原（对标 sol-io：温和连绵硫霜与稀疏暗赭破火山口）
          vec3 sulf = mix(uMid, uHigh, smoothstep(0.24, 0.78, v.y + grit * 0.14));
          sulf = mix(sulf, uVein, smoothstep(0.46, 0.84, 1.0 - v.y) * 0.52);
          albedo = mix(sulf, mix(uVein, uDark, 0.62), sat(v.z * 0.78));
          albedo *= 0.93 + 0.12 * grit;
          emissive = vec3(1.9, 0.45, 0.08) * v.w * 0.75;
        } else {
          // 真实水星 / Remnant I 级多尺度陨坑岩月（靠立体坑洼阴影说话，仅新鲜坑带自然破碎亮溅射）
          vec3 rock = mix(uDark, uMid, smoothstep(0.16, 0.82, v.w * 0.72 + 0.20 + grit * 0.20));
          rock = mix(rock, uHigh, sat(v.z * 0.46 + smoothstep(0.70, 0.96, v.w) * 0.26));
          rock = mix(rock, uDark * 0.84, sat(v.y * 0.68));
          float bandMask = smoothstep(0.42, 0.78, n3(p * 3.4 + vec3(4.1, 1.2, 6.8))) * (1.0 - 0.5 * v.y);
          rock = mix(rock, uVein, bandMask * 0.24);
          albedo = rock * (0.89 + 0.20 * grit);
        }

        if (uRelief > 0.001) {
          float hh = smoothstep(-0.026, 0.026, hC);
          vec3 coded = mix(vec3(0.028, 0.085, 0.22), vec3(0.16, 0.58, 0.56), smoothstep(0.05, 0.58, hh));
          coded = mix(coded, vec3(0.95, 0.56, 0.20), smoothstep(0.54, 0.88, hh));
          albedo = mix(albedo, coded, sat(uRelief));
        }

        // 纯物理太空光照：Lommel-Seeliger 哑光散射 + 地形斜光自阴影 + 纯黑宇宙暗面（零塑料高光、零假彩色轮廓灯！）
        float mu = dot(N, sun);
        float nl = max(0.0, dot(nDetail, sun));
        float nv = max(0.015, dot(N, toEye));
        float direct = 0.0;
        if (mu > -0.095 && nl > 0.001) {
          float vis = (${styleInt} == 0 || ${styleInt} == 3) ? selfShadow(p, hC, sun, pixel) : 1.0;
          float ls = nl / max(0.022, nl + nv);
          float term = smoothstep(-0.095, 0.035, mu);
          direct = (0.56 * ls + 0.54 * nl) * (0.08 + 0.92 * vis) * term;
        }

        vec3 starTint = mix(vec3(1.01, 0.99, 0.96), uRimWarm * 0.25 + vec3(0.78, 0.77, 0.75), 0.35);
        // 严格宇宙深黑暗面（对标 proxima-b-i: 0.003），彻底杜绝泛蓝泛灰塑料球感
        vec3 darkFloor = vec3(0.0032, 0.0036, 0.0044);
        vec3 col = albedo * (direct * 1.18 * starTint + darkFloor) + emissive;

        // 仅允许明确拥有稀薄大气的行星（atmoOpacity > 0）在迎光极边缘呈现极其克制的物理瑞利薄气
        if (${atmoOpacity.toFixed(3)} > 0.001) {
          float rim = spow(1.0 - nv, 4.4);
          col += uRimCool * rim * smoothstep(-0.08, 0.42, mu) * ${atmoOpacity.toFixed(3)};
        }

        if (uAlbedo == 1) {
          col = albedo * (0.72 + 0.24 * nv);
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  material.addEventListener('dispose', () => noiseTex.dispose());
  return material;
}

export function createArtisanWorldGlobe(THREE, radius, config = {}) {
  const mat = createArtisanWorldMaterial(THREE, config);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 88), mat);
  mesh.name = config.name || 'artisan-world-globe';
  mesh.userData.nativeTrueFormGlobe = true;
  return mesh;
}

/**
 * 纯解析 3D 无锯齿域扭曲微法线与高频颗粒增强 GLSL 片段（零额外纹理依赖，100% 兼容现有单测 disposables 与贴图契约）
 * 用于将仅依赖 2D CPU 贴图或低频噪点的原生天体片元着色器无缝升级至 crab-anvil / ghalo-ii 级清晰度。
 */
export const ARTISAN_DETAIL_GLSL = /* glsl */ `
float artH3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.11369, 0.13787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}
float artN3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(artH3(i), artH3(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(artH3(i + vec3(0.0, 1.0, 0.0)), artH3(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(artH3(i + vec3(0.0, 0.0, 1.0)), artH3(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(artH3(i + vec3(0.0, 1.0, 1.0)), artH3(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
float artStone(vec3 p) {
  return 0.52 * artN3(p)
    + 0.27 * artN3(2.05 * p.zxy + 13.7)
    + 0.14 * artN3(4.19 * p.yzx + 7.3)
    + 0.07 * artN3(8.31 * p + 19.1);
}
vec3 artWarp(vec3 p) {
  return vec3(
    artN3(p * 3.6 + vec3(1.7, 4.3, 2.9)),
    artN3(p * 3.6 + vec3(19.3, 8.1, 27.5)),
    artN3(p * 3.6 + vec3(33.7, 21.9, 5.3))
  ) - 0.5;
}
// 仅采样 freq <= 44 的连续 3D 褶皱地层用于微法线求导，绝不引入 dFdx/dFdy 锯齿
float artMicroHeight(vec3 p) {
  vec3 pw = p + artWarp(p) * 0.15;
  float fold = artStone(pw * 8.6 + 3.1);
  float ridge = 1.0 - abs(2.0 * artStone(pw * 20.5 + fold * 1.9) - 1.0);
  float scarp = 1.0 - abs(2.0 * artN3(pw * 42.0 + ridge * 2.1) - 1.0);
  return (fold - 0.5) * 0.022 + (ridge - 0.5) * 0.011 + (scarp - 0.5) * 0.0048;
}
vec3 artMicroGrad(vec3 p, vec3 t1, vec3 t2) {
  float eps = 0.0042;
  float hc = artMicroHeight(p);
  float h1 = artMicroHeight(normalize(p + t1 * eps));
  float h2 = artMicroHeight(normalize(p + t2 * eps));
  vec3 g = (t1 * (h1 - hc) + t2 * (h2 - hc)) / eps;
  float gl = length(g);
  return gl > 1e-6 ? g * min(gl, 1.35) / gl : vec3(0.0);
}
`;
