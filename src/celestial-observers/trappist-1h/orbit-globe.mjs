/**
 * TRAPPIST-1h（trappist-1h · 极寒稀薄氮霜岩冰小行星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（-104 °C, 极寒稀薄氮霜, color: 0x9aaab8）
 * 与 `src/scene/exoplanet-surfaces.js`（frost 地貌设定）：
 * - 银灰氮霜高原与风化灰蓝冰岩盆地、交错深邃的暗蓝冰壳裂隙带
 * - 多尺度 3D 球面撞击坑群（击穿浅色氮霜表层露出底层幽蓝水冰）
 * - 远距 TRAPPIST-1 红矮星微暖红橙斜照 + 极稀薄氮霜淡青微光边缘散射
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1h';
const ROUTE_ID = 'atlas-orbit:trappist-1h';
const NOISE_SIZE = 256;

function createRng(seed = 0x54314800) {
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
  const rand = createRng(0x54314800);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1 星系最外侧行星 TRAPPIST-1h。
 */
export function isTrappist1hOrbit(target, state) {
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
    p = p * 2.06 + vec3(6.1, 13.7, 9.3);
    a *= 0.52;
  }
  return s;
}

vec2 evalBasin(vec3 p, vec3 center, float rad, float rough) {
  float cosA = clamp(dot(p, normalize(center)), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 1.48))) return vec2(0.0);
  float u = acos(cosA) / rad * (1.0 + 0.05 * rough);
  float rim = exp(-sq((u - 1.0) / 0.14));
  float dish = sat((0.97 - u) * 2.8);
  return vec2(0.11 * rim - 0.16 * dish, 0.22 * rim - 0.26 * dish);
}

// 评估 TRAPPIST-1h 宏观冰原与撞击坑地形 (height, frostAlbedo, seamMask, iceExposure)
vec4 evalFrostTerrain(vec3 p) {
  float broad = n3(p * 2.9 + vec3(2.1, 4.3, 1.1));
  float bend = fbm4(p * 6.8 + broad * 1.3) + 0.5;
  float ridge = fbm4(p * 16.5 + bend * 1.1) + 0.5;

  // 2 条交错冰壳深裂谷（对应 frost kind==1 rift + seam）
  float riftA = abs(p.y + 0.24 * p.x + 0.16 * sin(p.z * 4.3 + 2.1) + 0.16 * (bend - 0.5));
  float riftB = abs(dot(p, normalize(vec3(0.66, -0.38, 0.64))) - 0.14 + 0.09 * sin(p.x * 5.2) + 0.05 * (ridge - 0.5));
  float riftMin = min(riftA, riftB + 0.012);
  float valley = (1.0 - smoothstep(0.007, 0.048, riftMin)) * smoothstep(0.20, 0.68, broad);
  float seam = (1.0 - smoothstep(0.002, 0.016, riftMin)) * (0.45 + 0.55 * ridge);

  float h = 0.24 * broad + 0.16 * bend + 0.07 * ridge - 0.18 * valley;
  float frost = sat(0.45 + 0.36 * broad + 0.22 * bend - 0.28 * valley);
  float iceExp = seam * 0.85;

  vec2 cAcc = vec2(0.0);
  cAcc += evalBasin(p, vec3(-0.42, 0.38, 0.82), 0.24, bend - 0.5);
  cAcc += evalBasin(p, vec3(0.56, -0.26, 0.79), 0.19, ridge - 0.5);
  cAcc += evalBasin(p, vec3(-0.18, -0.68, -0.71), 0.22, broad - 0.5);
  cAcc += evalBasin(p, vec3(0.48, 0.64, -0.60), 0.15, ridge - 0.5);

  // 3D 球面撞击坑群
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.6 : 21.0;
    float wt = oct == 0 ? 0.065 : 0.032;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.38) {
      vec3 cOff = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.1)) * 0.46 + 0.27;
      float u = length(cf - cOff) / (0.14 + 0.12 * fract(rv * 23.3));
      if (u < 1.38) {
        float rim = exp(-sq((u - 1.0) / 0.14));
        float dish = sat((0.97 - u) * 2.8);
        cAcc.x += wt * (0.34 * rim - 0.72 * dish);
        cAcc.y += 0.14 * rim - 0.20 * dish;
        iceExp = max(iceExp, dish * 0.62);
      }
    }
  }

  return vec4(h + cAcc.x, sat(frost + cAcc.y), seam, sat(iceExp));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = evalFrostTerrain(p);
  float hC = macro.x;
  float frost = macro.y;
  float seam = macro.z;
  float iceExp = macro.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalFrostTerrain(normalize(p + t1 * eps)).x;
  float h2 = evalFrostTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.56);

  // 高频氮霜晶粒与裂纹仅调制反照率
  float grit = n3(p * 78.0) - 0.5;
  float micro = n3(p * 184.0) - 0.5;

  // 银灰氮霜高原 -> 风化暗岩盆地 -> 幽蓝冰底露头
  vec3 darkRegolith = srgbToLin(vec3(0.114, 0.165, 0.240));
  vec3 slateFrost = srgbToLin(vec3(0.460, 0.545, 0.625));
  vec3 brightNitrogen = srgbToLin(vec3(0.815, 0.875, 0.915));
  vec3 deepWaterIce = srgbToLin(vec3(0.062, 0.220, 0.340));

  vec3 base = mix(darkRegolith, slateFrost, smoothstep(0.18, 0.55, frost));
  base = mix(base, brightNitrogen, smoothstep(0.50, 0.86, frost));
  base = mix(base, deepWaterIce, iceExp * 0.72);
  base *= 0.92 + 0.18 * grit + 0.10 * micro - 0.20 * seam;

  // TRAPPIST-1 超冷红矮星远轨弱红橙光照 + 深空冷暗底
  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float inc = mix(smoothInc, rawInc, 0.72);
  float day = smoothstep(-0.08, 0.12, mu);

  vec3 mStarTint = srgbToLin(vec3(1.12, 0.68, 0.48));
  vec3 nightAmbient = srgbToLin(vec3(0.022, 0.036, 0.062));
  vec3 col = base * (nightAmbient + mStarTint * spow(inc * day, 0.78) * 0.98);

  // 稀薄氮霜气层极微弱边缘散射
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.6);
  col += srgbToLin(vec3(0.24, 0.46, 0.68)) * rim * (0.04 + 0.26 * smoothstep(-0.20, 0.45, mu));
  col += srgbToLin(vec3(0.68, 0.38, 0.24)) * rim * (0.03 + 0.22 * max(0.0, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1h 原生 07+09 真身球体 */
export function createTrappist1hOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1hOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'trappist-1h-native-globe';
  mesh.userData = {
    trappist1hNativeOrbit: true,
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
