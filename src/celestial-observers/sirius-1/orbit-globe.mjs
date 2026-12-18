/**
 * Sirius I（sirius-1 · 天狼星 A/B 双星系虚构碳晶岩星）原生 07+09 真身球体模块
 *
 * 结合 `src/celestial-observers/sirius-1/index.js`（炽热金属钠蒸气 D₁/D₂ 谱线类比）
 * 与 `star-systems-catalog.js`（#c2d2e8 碳晶岩壳、640 °C 金属钠蒸气）设定：
 * - 深石墨暗色碳质基底与高反照率冷银蓝碳化硅晶体高原板块、角状断裂阶崖与多尺度陨坑
 * - 沿板块断层带渗出的炽热金属钠蒸气暖金—琥珀微辉裂隙（呼应 589 nm 钠双线金橙色调）
 * - 天狼星 A 蓝白主序星强直射冷光 + 稀薄炽热金属钠蒸气临边散射光晕
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-1';
const ROUTE_ID = 'atlas-orbit:sirius-1';
const NOISE_SIZE = 256;

function createRng(seed = 0xc2d2e8) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xc2d2e8);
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

/**
 * 判断当前 07/09 目标是否为天狼星系碳晶岩星 Sirius I（sirius-1）。
 */
export function isSirius1Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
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
uniform float uWeatherTime;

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
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.51;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.07 + vec3(8.3, 14.1, 6.7);
    a *= 0.50;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

float evalCrater(vec3 p, float lon, float lat, float rad, float fine) {
  vec3 center = dirFromLonLat(lon, lat);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 1.6))) return 0.0;
  float d = acos(cosA) / rad * (1.0 + 0.04 * fine);
  float bowl = 1.0 - smoothstep(0.52, 0.96, d);
  float rim = exp(-sq((d - 0.96) * 8.5));
  float peak = exp(-sq(d * 5.2)) * 0.45;
  return rad * (0.22 * rim - 0.34 * bowl + 0.14 * peak);
}

// 宏观碳晶板块、晶体台阶山脊与金属钠渗出裂隙场
// 严禁将 freq > 50 颗粒噪点放入此处，遵守铁律 4
vec4 sampleMacroTerrain(vec3 p) {
  float plate = fbm3(p * 2.7 + vec3(1.5, 2.3, 0.8));
  float fold = fbm3(p * 6.8 + vec3(plate * 1.6));
  float facetRaw = abs(n3(p * 11.0 + vec3(fold * 1.4)) - 0.5) * 2.0;
  float crystalFacet = 1.0 - facetRaw;

  // 阶梯状碳化硅结晶岩台
  float rawH = plate * 0.24 + fold * 0.12 + crystalFacet * 0.075;
  float terraced = floor(rawH * 14.0) / 14.0 + smoothstep(0.25, 0.75, fract(rawH * 14.0)) / 14.0;
  float h = mix(rawH, terraced, 0.42);

  // 板块边界炽热钠蒸气裂隙网络
  float seamA = abs(dot(p, normalize(vec3(0.42, 0.84, 0.34))) - 0.11 + plate * 0.22 + fold * 0.07);
  float seamB = abs(dot(p, normalize(vec3(-0.74, 0.31, 0.59))) + 0.18 - plate * 0.19 + fold * 0.06);
  float seam = min(seamA, seamB);
  float ventMask = exp(-sq(seam / 0.024)) * smoothstep(-0.08, 0.12, -plate + 0.05);
  float canyon = exp(-sq(seam / 0.042));

  float cH = 0.0;
  cH += evalCrater(p, 0.45, 0.22, 0.24, fold);
  cH += evalCrater(p, -1.35, -0.28, 0.21, plate);
  cH += evalCrater(p, 2.18, 0.15, 0.18, fold);
  cH += evalCrater(p, -2.62, 0.44, 0.16, plate);

  // 3D 多尺度中小型撞击坑
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.8 : 17.5;
    float wt = oct == 0 ? 0.11 : 0.048;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.44) {
      vec3 off = vec3(fract(rv * 15.7), fract(rv * 39.1), fract(rv * 87.3)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.11 * fract(rv * 23.7));
      if (u < 1.36) {
        float bowl = 1.0 - smoothstep(0.55, 0.96, u);
        float rim = exp(-sq((u - 0.96) * 8.0));
        cH += wt * (0.20 * rim - 0.30 * bowl);
      }
    }
  }

  h += cH - 0.085 * canyon;
  float crystalMask = sat(0.46 + plate * 1.45 + crystalFacet * 0.45);
  return vec4(h, crystalMask, sat(ventMask), sat(crystalFacet));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleMacroTerrain(p);
  float hC = macro.x;
  float crystalMask = macro.y;
  float ventMask = macro.z;
  float facetSharp = macro.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.46);

  // 高频碳晶粒仅调反照率与晶面闪耀遮罩，不入法线梯度
  float grit = n3(p * 86.0) - 0.5;
  float glintSparkle = smoothstep(0.32, 0.48, grit) * crystalMask;

  // 深石墨基底 -> 冷银蓝碳晶高地 (#c2d2e8)
  vec3 graphite = srgbToLin(vec3(0.085, 0.10, 0.14));
  vec3 silverCarbon = srgbToLin(vec3(0.76, 0.83, 0.91));
  vec3 albedo = mix(graphite, silverCarbon, smoothstep(0.18, 0.84, crystalMask + 0.14 * grit));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.10, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.2);

  // 天狼星 A1V 蓝白主序星强照射
  vec3 siriusLight = srgbToLin(vec3(0.88, 0.96, 1.12));
  vec3 bounce = srgbToLin(vec3(0.05, 0.08, 0.14)) * (0.45 + 0.55 * sat(mu + 0.4));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.65), 0.56, 1.0);

  vec3 col = albedo * (siriusLight * 0.96 * spow(incidence, 0.72) + bounce) * ao;

  // 碳化硅晶面冷蓝金属掠角反光
  vec3 H = normalize(sun + toEye);
  float spec = spow(sat(dot(nDetail, H)), 26.0) * (0.28 + 0.72 * facetSharp);
  col += siriusLight * (spec * 0.42 + glintSparkle * spow(incidence, 0.5) * 0.25);

  // 640 °C 金属钠蒸气裂隙暖金—橙红热微辉（呼应钠 D₁/D₂ 谱线色温）
  float pulse = 0.84 + 0.16 * sin(uWeatherTime * 1.4 + p.x * 9.0 - p.z * 7.0);
  vec3 sodiumGlow = mix(srgbToLin(vec3(0.95, 0.42, 0.14)), srgbToLin(vec3(1.0, 0.82, 0.45)), ventMask);
  col += sodiumGlow * ventMask * (0.42 + 0.58 * pulse) * (0.65 + 0.35 * (1.0 - incidence));

  // 稀薄炽热金属钠蒸气临边金黄光晕 + 天狼星 A 蓝白折射
  vec3 sodiumRim = srgbToLin(vec3(1.0, 0.78, 0.42));
  vec3 dayHalo = mix(srgbToLin(vec3(0.66, 0.84, 1.04)), sodiumRim, 0.48);
  col += dayHalo * fresnel * (0.14 + 0.86 * smoothstep(-0.22, 0.42, mu)) * 0.42;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Sirius I (sirius-1) 原生 07/09 真身球体 */
export function createSirius1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSirius1OrbitGlobe: invalid radius ${radius}`);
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

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sirius-1-native-globe';
  mesh.userData = {
    sirius1NativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
