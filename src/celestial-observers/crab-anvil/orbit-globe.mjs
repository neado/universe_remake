/**
 * 铁砧星 · 重元素熔炉（crab-anvil · 蟹状星云 M1 虚构熔岩行星）原生 07+09 真身球体模块
 *
 * 结合 `src/celestial-observers/crab-anvil/index.js`（K 富集余烬高地、Th 富集铁辉裂谷、暗壳盆地）、
 * `star-systems-catalog.js`（超新星冲击波电离硫铁蒸气, 1120°C）与 `exoplanet-surfaces.js`（lava）：
 * - 重元素铁镍黑曜冷却硬壳（K 暗红金高地纹理 vs Th 暗靛金属裂谷）
 * - 纵贯“铁辉裂谷”的炽烈熔岩沟、熔融金属热核湖与随时间脉动的火山弧喷口
 * - 蟹状星云 M1 青绿氧 III 强电离恒星光照与金属壳冷青反光，与橙红自发光熔岩网强烈碰撞
 */

const SYSTEM_ID = 'crab-nebula';
const BODY_ID = 'crab-anvil';
const ROUTE_ID = 'atlas-orbit:crab-anvil';
const NOISE_SIZE = 256;

function createRng(seed = 0x414e5649) {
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
  const rand = createRng(0x414e5649);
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
 * 判断当前 07/09 目标是否为蟹状星云铁砧星（crab-anvil）。
 */
export function isCrabAnvilOrbit(target, state) {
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

float fbm4(vec3 p) {
  float s = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.08 + vec3(6.3, 12.1, 19.7);
    a *= 0.51;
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

float impactBasin(vec3 p, vec3 c, float r) {
  float d = length(p - normalize(c)) / r;
  return 0.14 * exp(-sq((d - 0.96) * 8.0)) - 0.19 * (1.0 - smoothstep(0.42, 0.92, d));
}

// 评估铁砧星重元素地貌（height, lava, halo, metalness）；freq > 50 不入 height
vec4 sampleAnvilWorld(vec3 p) {
  vec3 warp = n3Vec(p * 3.5) * 0.19 + n3Vec(p * 9.0) * 0.06;
  vec3 pw = p + warp;

  float kField = n3(pw * 2.9 + vec3(1.1, 2.3, 0.5));
  float thField = fbm4(pw * 6.4 + vec3(4.2, 0.8, 3.3)) + 0.5;
  float ridge = fbm4(pw * 16.0) + 0.5;
  float scarp = 1.0 - abs(2.0 * ridge - 1.0);

  // 铁辉主裂谷与垂直剪切熔沟
  float riftA = abs(dot(pw, normalize(vec3(0.42, -0.68, 0.60))) + 0.14 * sin(pw.y * 6.2 + 0.9) + 0.06 * (thField - 0.5));
  float riftB = abs(dot(pw, normalize(vec3(-0.74, 0.32, 0.59))) - 0.12 + 0.10 * sin(pw.x * 5.0) + 0.05 * (ridge - 0.5));
  float fault = min(riftA, riftB + 0.014);
  float branch = abs(ridge - 0.51 + 0.20 * (kField - 0.5));
  float canyon = 1.0 - smoothstep(0.012, 0.078, fault);

  float h = 0.25 * kField + 0.15 * thField + 0.09 * scarp - 0.24 * canyon;
  h += impactBasin(p, vec3(0.18, -0.58, 0.79), 0.22); // 暗壳盆地
  h += impactBasin(p, vec3(-0.56, 0.44, 0.70), 0.16);
  h += impactBasin(p, vec3(0.62, 0.52, -0.59), 0.18);

  float activity = smoothstep(0.26, 0.74, 0.52 * kField + 0.48 * thField);
  float primaryFlow = (1.0 - smoothstep(0.002, 0.024, fault)) * (0.36 + 0.64 * activity);
  float branchFlow = (1.0 - smoothstep(0.003, 0.044, branch)) * smoothstep(0.36, 0.76, kField + 0.24 * thField);
  float forgePool = smoothstep(0.66, 0.86, 0.45 * kField + 0.55 * ridge);

  float lava = sat(max(primaryFlow, max(branchFlow * 0.84, forgePool * 0.90)));
  float halo = sat(0.46 * exp(-fault * 19.0) * (0.4 + 0.6 * activity) + 0.16 * exp(-branch * 11.0));
  float metal = sat(0.32 + 0.46 * scarp + 0.25 * thField - 0.25 * kField);

  return vec4(h, lava, halo, metal);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleAnvilWorld(p);
  float hC = macro.x;
  float lavaRaw = macro.y;
  float halo = macro.z;
  float metal = macro.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleAnvilWorld(normalize(p + t1 * eps)).x;
  float h2 = sampleAnvilWorld(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频重金属颗粒与硫灰尘埃仅调反照率
  float grit = n3(p * 74.0) - 0.5;
  float micro = n3(p * 190.0) - 0.5;

  // 铁镍黑曜外壳（带 K 暖赭矿区与 Th 冷靛铁辉区）
  vec3 ironShell = srgbToLin(vec3(0.052, 0.056, 0.078));
  vec3 kHighland = srgbToLin(vec3(0.245, 0.135, 0.092));
  vec3 thAlloy = srgbToLin(vec3(0.115, 0.165, 0.220));
  vec3 crust = mix(ironShell, kHighland, sat(0.24 + 0.56 * (1.0 - metal) + 0.20 * grit));
  crust = mix(crust, thAlloy, sat((metal - 0.42) * 1.45));
  crust *= 0.72 + 0.36 * metal + 0.18 * grit + 0.10 * micro;

  // 蟹状星云脉冲中子星 + 氧 III 丝网青绿照明 (#6ef0d8)
  float mu = dot(N, sun);
  float lambert = mix(max(0.0, mu), max(0.0, dot(nDetail, sun)), 0.72) * smoothstep(-0.12, 0.18, mu);
  vec3 crabLight = srgbToLin(vec3(0.46, 0.96, 0.86)) * 1.12;
  vec3 nebulaFill = srgbToLin(vec3(0.042, 0.068, 0.088)) * (0.45 + 0.55 * smoothstep(-0.4, 0.5, mu));

  vec3 col = crust * (nebulaFill + crabLight * lambert);

  // 重金属外壳冷青镜面反光
  vec3 halfVec = normalize(sun + toEye);
  float metallicSpec = spow(sat(dot(nDetail, halfVec)), 28.0) * (0.35 + 0.65 * metal) * (1.0 - lavaRaw) * lambert;
  col += srgbToLin(vec3(0.55, 0.95, 0.88)) * metallicSpec * 0.42;

  // 炽烈熔岩沟壑（超新星熔炉脉动核心）
  float pulse = 0.93 + 0.07 * sin(uWeatherTime * 1.5 + metal * 10.0 + grit * 4.0);
  float heat = sat(lavaRaw * (0.88 + 0.20 * grit) * pulse);
  vec3 slagRed = vec3(0.52, 0.028, 0.004);
  vec3 forgeOrange = vec3(1.85, 0.36, 0.024);
  vec3 coreGold = vec3(2.60, 1.32, 0.32);

  vec3 melt = mix(slagRed, forgeOrange, smoothstep(0.18, 0.72, heat));
  melt = mix(melt, coreGold, smoothstep(0.72, 0.99, heat));
  col += melt * heat + vec3(0.75, 0.082, 0.012) * halo * pulse;

  // 超新星冲击波电离硫铁蒸气薄晕（青绿氧 III + 炽橙散射）
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.0);
  col += srgbToLin(vec3(0.24, 0.84, 0.74)) * rim * (0.05 + 0.55 * smoothstep(-0.22, 0.45, mu));
  col += srgbToLin(vec3(0.95, 0.38, 0.14)) * rim * (0.04 + 0.28 * (halo + 0.2));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建铁砧星 (crab-anvil) 原生 07+09 真身球体 */
export function createCrabAnvilOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCrabAnvilOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'crab-anvil-native-globe';
  mesh.userData = {
    crabAnvilNativeOrbit: true,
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
