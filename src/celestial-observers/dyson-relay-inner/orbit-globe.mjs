/**
 * 聚能熔岩前哨星（dyson-relay-inner · ELYSANTHEM 戴森内轨炙烤熔岩前哨星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/dyson-relay-inner/index.js` 的折断黑曜岩与聚能熔岩模型：
 * - 三重交叉剪切折断带（major / fork / cross）与岩脉裂隙（dike）、热囊岩浆袋（pockets）
 * - 冷却破碎黑曜岩玻璃硬壳（高光泽反射 spec^22 + spec^114）与暗黑岩台阶地（terraces）
 * - 通道滚降金红高温熔岩自发光（e / e^2 / e^4 色温层次）与 Helios-IX F2V 强辐射金橙掠射晕
 */

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-relay-inner';
const ROUTE_ID = 'atlas-orbit:dyson-relay-inner';
const NOISE_SIZE = 256;

function createRng(seed = 0x44595249) {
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
  const rand = createRng(0x44595249);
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
 * 判断当前 07/09 目标是否为戴森阵列星系聚能熔岩前哨星（dyson-relay-inner）。
 */
export function isDysonRelayInnerOrbit(target, state) {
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

float folds(vec3 p) {
  float value = 0.0;
  float amp = 0.58;
  for (int i = 0; i < 4; i++) {
    value += (n3(p) - 0.5) * 2.0 * amp;
    amp *= 0.52;
    p = vec3(0.62 * p.x - 0.82 * p.y + 3.22, p.z * 2.06, 0.82 * p.x + 0.62 * p.y + 5.1);
  }
  return value;
}

// 评估聚能熔岩前哨星中低频断层构造（relief, heatBase, albedo, halo）；freq > 50 不进高度场
vec4 sampleRelayWorld(vec3 p) {
  float continent = folds(2.8 * p + vec3(11.0, 0.0, 0.0));
  float shear = folds(6.0 * p + vec3(0.0, 0.0, 2.0));
  float scar = folds(16.0 * p + vec3(4.0, 0.0, 0.0));

  vec3 q = vec3(
    p.x + 0.23 * continent + 0.065 * shear + 0.015 * scar,
    p.y + 0.133 * shear + 0.061 * scar,
    p.z + 0.26 * shear + 0.036 * scar
  );

  // 三条相互交错的折断大裂谷（对应 dyson-relay-inner/index.js L80-83）
  float major = abs(q.y - 0.34 * q.x - 0.13 * q.z + 0.10 + 0.03 * shear);
  float fork = abs(0.57 * q.y + 0.83 * q.x - 0.38 * q.z - 0.14 + 0.078 * scar);
  float crossV = abs(0.18 * q.y + 0.40 * q.x + 0.87 * q.z + 0.284 + 0.026 * scar + 0.045 * shear);
  float trunk = min(major, min(fork * 1.7 + 0.003, crossV * 1.3));

  float plates = n3(q * 6.3 + vec3(1.0, 0.0, 0.0)) * 2.0 - 1.0;
  float little = abs(shear + 0.20 * scar - 0.025);
  float lava = sat(0.56 + 0.80 * continent + 0.74 * shear + 0.57 * scar);
  float activity = sat(0.62 + 0.80 * plates + 0.39 * scar);
  float width = 0.008 + 0.035 * sq(lava);

  float scarHeat = (1.0 - smoothstep(0.24, 1.10, trunk / width)) * (0.23 + 0.77 * activity);
  float dike = (1.0 - smoothstep(0.0, 0.078, little)) * smoothstep(-0.04, 0.38, continent + 0.23 * scar) * (0.36 + 0.63 * activity);
  float flank = 1.0 - smoothstep(0.006, 0.097, trunk);
  float talus = 1.0 - smoothstep(0.03, 0.39, abs(plates));
  float pockets = smoothstep(0.215, 0.67, shear + 0.35 * scar);

  float heatBase = sat(max(scarHeat, max(dike, 0.89 * pockets * flank)) * (0.90 + 0.34 * scar));
  float terraces = 0.48 + 0.35 * continent + 0.28 * shear + 0.13 * scar;
  float relief = sat(terraces + 0.14 * talus - 0.17 * flank - 0.11 * heatBase - 0.062 * (1.0 - smoothstep(0.0, 0.18, little)));
  float albedo = sat(0.40 + 0.23 * continent - 0.24 * plates + 0.25 * scar + 0.05 * talus);
  float halo = sat(flank * (0.36 + 0.60 * activity) + 0.19 * talus * lava);

  return vec4(relief, heatBase, albedo, halo);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleRelayWorld(p);
  float reliefC = macro.x;
  float heatBase = macro.y;
  float albedo = macro.z;
  float halo = macro.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float r1 = sampleRelayWorld(normalize(p + t1 * eps)).x;
  float r2 = sampleRelayWorld(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (r1 - reliefC) + t2 * (r2 - reliefC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.50);

  // 高频破碎黑曜岩碎壳纹理仅调反照率与冷却裂壳遮罩
  float rubble = n3(p * 64.0) - 0.5;
  float micro = n3(p * 176.0) - 0.5;
  albedo = sat(albedo + 0.14 * rubble + 0.07 * micro);
  float crustMask = smoothstep(0.22, 0.66, 0.5 + rubble * 0.85 + 0.25 * (albedo - 0.4));

  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float lambert = mix(smoothInc, rawInc, 0.72);
  float mask = smoothstep(-0.11, 0.16, mu);
  float lit = lambert * mask;

  // 黑曜岩玻璃壳体受 Helios-IX F2V 强辐射的高光与漫反射（对应 index.js L174-183）
  float contrast = clamp(0.74 + 0.36 * (2.0 * reliefC - r1 - r2), 0.35, 1.25);
  float facet = lit * (0.53 + 0.92 * albedo) * (0.83 + 0.31 * reliefC) * contrast;
  vec3 halfVec = normalize(sun + toEye);
  float spec = sat(dot(nDetail, halfVec));
  float reflected = mask * (0.47 + 0.56 * albedo) * (0.63 * spow(spec, 22.0) + 0.48 * spow(spec, 114.0));
  float ambient = contrast * (0.28 + 0.78 * albedo + 0.48 * reliefC) * 0.32;

  vec3 rockBase = srgbToLin(vec3(0.045, 0.052, 0.072)) * ambient
    + srgbToLin(vec3(0.76, 0.54, 0.40)) * facet
    + srgbToLin(vec3(0.95, 0.86, 0.78)) * reflected * 0.55;

  // 聚能金红熔岩与热晕（含随时间微幅呼吸脉动）
  float pulse = 0.93 + 0.07 * sin(uWeatherTime * 1.45 + albedo * 10.0);
  float e = sat(heatBase * (1.0 - 0.68 * crustMask) * (0.90 + 0.22 * rubble) * pulse);
  vec3 emberGlow = vec3(0.55, 0.14, 0.04) * halo * 0.45 * pulse;
  vec3 lavaCol = vec3(1.52 * e, 0.78 * sq(e), 0.28 * sq(sq(e))) * (1.15 + 0.35 * e);

  // 戴森光束折射炙热金橙边缘稀薄大气（streak）
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.5);
  vec3 streak = srgbToLin(vec3(0.96, 0.62, 0.34)) * rim * (0.08 + 0.78 * smoothstep(-0.22, 0.45, mu));

  vec3 col = rockBase + emberGlow + lavaCol + streak;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建聚能熔岩前哨星 (dyson-relay-inner) 原生 07+09 真身球体 */
export function createDysonRelayInnerOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonRelayInnerOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'dyson-relay-inner-native-globe';
  mesh.userData = {
    dysonRelayInnerNativeOrbit: true,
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
