/**
 * Cygnus M2（cygd-ii · Cygnus d 冰崖陨坑卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/cygd-ii/index.mjs`（`moonGlobe` 与 `foreground` 冰崖模型）：
 * - 陡峭冰崖脊线（ridge）、断层裂隙（fracture）与多尺度幂律球面陨石坑群（带明亮碎冰溅射唇缘）
 * - 深邃冷暗海蓝夜底（rgb 7, 11, 18）与冷青蓝灰岩冰昼面（rgb 172, 189, 216 比例），
 *   配合高斜率陡崖锐光与极微青蓝散射边（edge * (71, 88, 85)）
 * - 3D 球面 256×256 (37, 17) 对齐切片噪声，柔和切线梯度微凹凸法线，零外部贴图与 DOM 依赖
 */

const SYSTEM_ID = 'cygnus-binary';
const PARENT_ID = 'cygnus-d';
const BODY_ID = 'cygd-ii';
const ROUTE_ID = 'atlas-orbit:cygd-ii';
const NOISE_SIZE = 256;

function createRng(seed = 0x43594d32) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x43594d32);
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
 * 判断当前 07/09 目标是否为 Cygnus d 的卫星 Cygnus M2（cygd-ii）。
 */
export function isCygnusM2Orbit(target, state) {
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

float fbm4(vec3 p) {
  float s = 0.0;
  float a = 0.55;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.09 + vec3(11.3, 5.7, 17.1);
    a *= 0.53;
  }
  return s;
}

float evalMajorCrater(vec3 p, vec3 center, float rad, float cliffs) {
  float d = length(p - normalize(center));
  if (d > rad * 1.45) return 0.0;
  float u = d / rad + cliffs * 0.11;
  return 0.29 * exp(-sq((u - 1.0) / 0.125)) - 0.39 * (1.0 - smoothstep(0.60, 0.98, u));
}

// 评估 Cygnus M2 冰崖、断层裂隙与球面陨坑高度（不混入 >50 噪点）
vec3 sampleTerrain(vec3 p) {
  float ridge = fbm4(p * 7.2 + vec3(1.4, 2.8, 0.7));
  float cliffs = fbm4(p * 19.5 + ridge * 1.25);

  // 断层裂隙：受剪切错动影响的冰崖断裂带
  float faultPlane = abs(dot(p, normalize(vec3(0.31, -0.68, 0.66))) + 0.18 * ridge + 0.06 * cliffs);
  float fracture = exp(-sq(faultPlane / 0.018));

  float rock = 0.40 * ridge + 0.20 * cliffs - 0.15 * fracture;

  // 几座显著冰壳古撞击盆地（模拟 index.mjs moonGlobe 45 坑中主盆地与幂律大小分布）
  rock += 0.28 * evalMajorCrater(p, vec3(-0.38, 0.41, 0.82), 0.24, cliffs);
  rock += 0.24 * evalMajorCrater(p, vec3(0.54, -0.22, 0.81), 0.19, cliffs);
  rock += 0.22 * evalMajorCrater(p, vec3(-0.66, -0.35, -0.66), 0.21, cliffs);
  rock += 0.20 * evalMajorCrater(p, vec3(0.28, 0.72, -0.63), 0.16, cliffs);

  // 多尺度 3D 球面撞击坑网格（幂律尺寸近似 0.016 + 0.15 * hash^4）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.8 : 19.5;
    float wt = oct == 0 ? 0.22 : 0.11;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.36) {
      vec3 cOff = vec3(fract(rv * 17.3), fract(rv * 43.1), fract(rv * 89.7)) * 0.44 + 0.28;
      float rSize = 0.08 + 0.20 * sq(sq(fract(rv * 19.9)));
      float u = length(cf - cOff) / rSize + cliffs * 0.09;
      if (u < 1.38) {
        rock += wt * (0.29 * exp(-sq((u - 1.0) / 0.125)) - 0.39 * (1.0 - smoothstep(0.60, 0.98, u)));
      }
    }
  }

  return vec3(rock, ridge, cliffs);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 ter = sampleTerrain(p);
  float rC = ter.x;
  float ridge = ter.y;
  float cliffs = ter.z;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float r1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float r2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (r1 - rC) + t2 * (r2 - rC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.68);

  // 高频碎冰微粒仅调制表面明暗
  float grit = (n3(p * 88.0) - 0.5) * 0.09;

  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float diffuse = mix(smoothInc, rawInc, 0.72) * smoothstep(-0.07, 0.07, mu);

  // 严格对应 index.mjs moonGlobe L188-192 的冰崖浮雕与冷幽蓝灰配色
  float relief = clamp(0.53 + 1.8 * ((rC - r1) + (r2 - rC)) + 0.16 * cliffs, 0.18, 1.28);
  float albedo = clamp(0.80 + rC + grit, 0.25, 1.35);
  float lum = diffuse * (0.29 + 0.71 * relief) * albedo + 0.07 * clamp(0.5 + rC, 0.0, 1.0);

  float viewZ = sat(dot(N, toEye));
  float edge = diffuse * spow(1.0 - viewZ, 3.0);

  vec3 baseDark = srgbToLin(vec3(7.0, 11.0, 18.0) / 255.0);
  vec3 iceBlue = srgbToLin(vec3(172.0, 189.0, 216.0) / 255.0);
  vec3 limbGlow = srgbToLin(vec3(71.0, 88.0, 85.0) / 255.0);

  vec3 col = baseDark + iceBlue * lum + limbGlow * edge;

  // 极微弱 Cygnus d 母星外环蓝紫散射照耀（暗面轮廓可辨而不抢主光）
  float limb = spow(1.0 - viewZ, 4.0);
  col += limb * srgbToLin(vec3(0.14, 0.28, 0.46)) * (0.08 + 0.28 * (0.5 + 0.5 * ridge));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cygnus M2 (cygd-ii) 原生 07+09 真身球体 */
export function createCygnusM2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusM2OrbitGlobe: invalid radius ${radius}`);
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
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cygd-ii-native-globe';
  mesh.userData = {
    cygnusM2NativeOrbit: true,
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
