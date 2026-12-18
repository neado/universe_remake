/**
 * Vega-D2（vegad-ii · Vega d 双沟裂谷与放射羽纹卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/vegad-ii/globe.js`：
 * - 两套过印挤压断层应变系统（斜交叉双沟裂谷与宽脊槽带 + 窄深缝）
 * - (122°, -20°) 远古平陨盆地（uOld）与 (-27°, 22°) 扇状辐射羽纹中央峰主撞击坑（uEyelet）
 * - 蓝灰冰岩（0x8ea4b8）到亮淡青雪霜反照渐变，并按 6 条 GLSL 铁律剔除高频噪点法线污染与保留字
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-d';
const BODY_ID = 'vegad-ii';
const ROUTE_ID = 'atlas-orbit:vegad-ii';
const NOISE_SIZE = 256;

function createRng(seed = 0x7e6ad2) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x7e6ad2);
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

function directionVec(THREE, lonDeg, latDeg) {
  const x = (lonDeg * Math.PI) / 180;
  const y = (latDeg * Math.PI) / 180;
  return new THREE.Vector3(
    Math.sin(x) * Math.cos(y),
    Math.sin(y),
    Math.cos(x) * Math.cos(y),
  );
}

/**
 * 判断当前 07/09 目标是否为 Vega d 的卫星 Vega-D2（vegad-ii）。
 */
export function isVegaD2Orbit(target, state) {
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
uniform vec3 uTint;
uniform vec3 uEyelet;
uniform vec3 uOld;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float bell(float t) { return exp(-t * t); }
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

float crumple(vec3 p) {
  mat3 m = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
  float a = n3(p) * 0.54;
  p = m * p * 2.12; a += n3(p) * 0.265;
  p = m * p * 2.13; a += n3(p) * 0.13;
  return a + n3(m * p * 2.18) * 0.065;
}

vec2 scarCrater(vec3 p, float freq) {
  vec3 v = p * freq;
  vec3 cell = floor(v);
  float s = fract(sin(dot(cell, vec3(103.1, 197.3, 311.7))) * 43758.5453);
  float r = mix(0.105, 0.30, s * s);
  vec3 c = 0.5 + 0.19 * (fract(vec3(17.1, 31.7, 53.3) * s) - 0.5);
  float d = length(fract(v) - c) / r;
  float rim = bell((d - 0.892) * 8.8);
  float floorMask = 1.0 - smoothstep(0.42, 0.89, d);
  return vec2((rim * 0.37 - floorMask) * r / freq, 0.34 * rim - 0.16 * floorMask);
}

vec3 faultBand(float s, float w, float f, float grainVal) {
  float t = s / w;
  float lane = 1.0 - smoothstep(0.64, 1.10, abs(t));
  float ridges = sin(t * f + grainVal * 1.4);
  float comb = ridges * 0.68 + 0.32 * sin(t * (f * 2.41) + grainVal * 4.0);
  float trough = bell((abs(t) - 0.32) * 12.0);
  float scarp = bell((abs(t) - 0.46) * 11.0);
  return vec3(lane, (comb * 0.35 + 0.48 * scarp - 0.86 * trough) * lane, (scarp * 0.57 - trough * 0.91) * lane);
}

// 评估中低频双沟裂谷与双主盆地 (height, frostLight, province)
// 注意：遵循铁律 4，不将高频噪点放入 height 供法线求导
vec3 sampleTerrain(vec3 p) {
  float g = crumple(p * 4.3 + 7.0);
  float j = crumple(p * 17.1 + g * 1.15) - 0.5;
  float ridge = abs(j);
  float midGrain = n3(p * 28.0) - 0.5;
  float province = smoothstep(0.28, 0.72, g + 0.39 * j);

  float a = dot(p, normalize(vec3(-0.43, 0.92, 0.07))) - 0.084 + 0.182 * (g - 0.5) + 0.031 * j;
  float b = dot(p, normalize(vec3(0.79, 0.56, 0.27))) - 0.288 + 0.114 * (g - 0.5) + 0.027 * j;
  vec3 f = faultBand(a, 0.114 + 0.035 * j, 25.0, midGrain);
  vec3 k = faultBand(b, 0.060 + 0.017 * j, 16.0, midGrain);
  float seam = bell((a + 0.161 - 0.017 * g) * 65.0);
  float lane = max(f.x, k.x);
  float relief = mix(f.y, k.y, k.x);
  float shadowVal = mix(f.z, k.z, k.x);

  vec2 dents = scarCrater(p + 2.13, 5.6) + scarCrater(p + 3.15, 13.5);
  dents *= (1.0 - lane * 0.78);

  float h = 0.013 * (g - 0.5) + 0.0057 * (j - ridge * 0.76) + 0.0029 * relief + 0.0009 * seam + 0.17 * dents.x;
  float frostLight = 0.075 + province * 0.44 + j * 0.26 + lane * (0.38 + 0.32 * relief) + shadowVal * 0.23 + 0.13 * seam + dents.y;

  // uOld 古盆地
  float d0 = length(p - uOld) / 0.324 + 0.059 * j;
  float oldRim = bell((d0 - 1.0) * 14.0) + 0.47 * bell((d0 - 1.195) * 21.0);
  h += (0.0033 * oldRim - 0.006 * bell(d0 * 1.22)) * (1.0 - 0.75 * lane);
  frostLight += (0.27 * oldRim + 0.26 * bell(d0 * 1.78)) * (1.0 - lane);

  // uEyelet 扇状辐射溅射纹主坑
  vec3 rel = p - uEyelet;
  float d = length(rel) / 0.143 + 0.042 * j;
  vec3 rayDir = rel / max(length(rel), 1e-4);
  float spoke = smoothstep(0.45, 0.82, crumple(rayDir * 12.3 + d * 0.19 + j * 0.32));
  float ejecta = (1.0 - smoothstep(1.0, 4.8, d)) * smoothstep(0.9, 1.13, d) * (0.3 + spoke * 0.92);
  float lip = bell((d - 0.975) * 11.7);
  float pit = 1.0 - smoothstep(0.67, 1.0, d);
  float peak = bell(d * 5.8);
  float tier = bell((d - 0.804) * 29.0);

  h += 0.0046 * lip - 0.012 * pit + 0.0068 * peak + 0.0019 * tier + 0.0011 * ejecta;
  frostLight = mix(frostLight, 0.29 + 0.26 * j, pit);
  frostLight += 0.52 * lip + 0.59 * peak + 0.24 * tier + 0.57 * ejecta;

  return vec3(h, clamp(frostLight, 0.0, 1.0), province);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 ter = sampleTerrain(p);
  float hC = ter.x;
  float frostY = ter.y;

  // 柔和限幅切线梯度的冰岩微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.4) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.85);

  // 高频雪霜粒面仅调反照率
  float fineFrost = (n3(p * 85.0) - 0.5) * 0.12;
  frostY = sat(frostY + fineFrost);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float litSun = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.10, mu);
  float lambert = spow(litSun, 0.78);

  vec3 darkBasalt = srgbToLin(vec3(0.022, 0.034, 0.060));
  vec3 rockTint = uTint * 0.68;
  vec3 rock = mix(darkBasalt, rockTint, frostY);
  vec3 frostAlbedo = mix(rock, srgbToLin(vec3(0.79, 0.87, 0.92)), spow(frostY, 2.04));

  vec3 reflected = frostAlbedo * (0.015 + lambert * 1.42);
  float viewN = sat(dot(N, toEye));
  reflected += srgbToLin(vec3(0.04, 0.07, 0.12)) * spow(1.0 - viewN, 3.8) * (0.2 + 0.6 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(reflected, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-D2 (vegad-ii) 原生 07/09 真身球体 */
export function createVegaD2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaD2OrbitGlobe: invalid radius ${radius}`);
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
      uTint: { value: new THREE.Color(0x8ea4b8) },
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uEyelet: { value: directionVec(THREE, -27, 22) },
      uOld: { value: directionVec(THREE, 122, -20) },
      uNoiseTex: { value: noiseTex },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vegad-ii-native-globe';
  mesh.userData = {
    vegaD2NativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
