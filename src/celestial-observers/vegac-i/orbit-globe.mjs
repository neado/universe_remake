/**
 * Vega-M1（vegac-i · Vega c 霜冠辐射坑与暗原卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/vegac-i/field.mjs` 与 `optics.mjs`：
 * - +Z 半球标志性「霜冠坑」（(-0.21, 0.17) 放射状长冰纹延展达 8 倍坑径）与 2 座古坑
 * - 东南方平滑暗原盆地（basin）与横切冰原平面的蜿蜒波状沟脊（band/ridge）
 * - 银青白高反照率风化冰原配色与温和耀斑漫反射
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-c';
const BODY_ID = 'vegac-i';
const ROUTE_ID = 'atlas-orbit:vegac-i';
const NOISE_SIZE = 256;

function createRng(seed = 53109) {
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
  const rand = createRng(53109);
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
 * 判断当前 07/09 目标是否为 Vega c 的卫星 Vega-M1（vegac-i）。
 */
export function isVegaM1Orbit(target, state) {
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

// 由原正射投影盘面 (ox, oy_down) 转换为 +Z 前半球单位球坐标（y 向下取反）
vec3 orthoCenter(float ox, float oyDown) {
  float x = ox;
  float y = -oyDown;
  float z = sqrt(max(0.0, 1.0 - x * x - y * y));
  return normalize(vec3(x, y, z));
}

// 单坑评估（含可选 8R 新鲜霜冠放射状溅射纹）
vec2 evalStamp(vec3 p, vec3 center, float rad, float fresh, float warpFine) {
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  float maxReach = rad * (fresh > 0.5 ? 8.2 : 1.75);
  if (cosA < cos(min(3.14159, maxReach))) return vec2(0.0);

  float raw = acos(cosA) / rad;
  float r = raw + 0.055 * warpFine;
  float dh = 0.0;
  float da = 0.0;

  if (r < 1.7) {
    float rimSlope = r < 1.0 ? 5.0 : 3.5;
    float rim = sat(1.0 - abs(r - 1.0) * rimSlope);
    float bowl = sat((0.97 - r) * 2.4);
    float peak = rad > 0.035 ? sat(1.0 - r * 3.5) : 0.0;
    dh += rad * (0.082 * sq(rim) - 0.118 * bowl + 0.079 * peak);
    da += 0.09 * rim - 0.046 * bowl;
  }

  if (fresh > 0.5 && r < 8.0) {
    vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(up, center));
    vec3 t2 = cross(center, t1);
    vec3 rel = p - center * cosA;
    float theta = atan(dot(rel, t2), dot(rel, t1));

    float scatter = 0.45 * sin(theta * 5.0 + 0.7)
      + 0.35 * cos(theta * 21.0 + sin(theta * 3.0))
      + 0.28 * sin(theta * 67.0 + r * 0.7)
      + 0.20 * warpFine;
    float streaks = sat(0.32 + 0.85 * scatter);
    float rays = spow(sat(1.0 - r / 8.0), 1.6) * streaks;
    float halo = sat(1.8 - abs(r - 1.0) * 1.5);
    float bowlMask = sat((0.97 - r) * 2.4);
    float iceMix = sat((0.83 * halo + 1.04 * rays) * (1.0 - 0.65 * bowlMask));
    da += iceMix * 0.52;
  }

  return vec2(dh, da);
}

// 宏观地形 (height, albedo)；注意不混入 >50 颗粒进入 height
vec2 sampleMacro(vec3 p) {
  float nA = n3(p * 5.0) - 0.5;
  float nB = n3(vec3(p.y * 5.0, p.z * 5.0, p.x * 3.0)) - 0.5;
  vec3 uw = p + vec3(nA * 0.095, nB * 0.092, (nA - nB) * 0.06);

  float drift = (n3(uw * 3.0) - 0.5) + 0.52 * (n3(uw * 8.0) - 0.5);
  float dust = (n3(p * 24.0) - 0.5) * 0.6;
  float plate = (n3(uw * 16.0) - 0.5) + dust * 0.52;

  // 东南暗原盆地（原 (0.45, 0.26) 且考虑全局三轴平滑延伸）
  vec3 basinCenter = orthoCenter(0.45, 0.26);
  vec3 bDelta = p - basinCenter;
  float basinDist = sq(bDelta.x) * 6.0 + sq(bDelta.y) * 10.0 + sq(bDelta.z) * 4.0;
  float basin = sat(1.0 - basinDist + plate * 0.18);

  // 蜿蜒横跨冰原的弯曲波状沟脊（+Z 面按 field.mjs，背面保留温和延续纹理）
  float bandCoord = (-p.y) + 0.48 * p.x - 0.23 * sin(3.0 * p.x - 0.7) + 0.032 * plate;
  float frontMask = smoothstep(-0.2, 0.4, p.z);
  float ridge = sat(1.0 - abs(bandCoord - 0.32) * 5.0) * sin(36.0 * bandCoord + drift * 4.0) * (0.45 + 0.55 * frontMask);

  float h = 0.013 * drift + 0.007 * plate + 0.0018 * ridge - 0.008 * basin;
  float a = 0.49 + 0.27 * drift + 0.14 * plate - 0.22 * basin + 0.044 * ridge;

  vec2 cAcc = vec2(0.0);
  // 霜冠坑与两座古坑（field.mjs L135-138）
  cAcc += evalStamp(p, orthoCenter(-0.21, -0.17), 0.095, 1.0, plate);
  cAcc += evalStamp(p, orthoCenter(0.47, 0.23), 0.155, 0.0, drift);
  cAcc += evalStamp(p, orthoCenter(-0.68, 0.34), 0.102, 0.0, plate);
  // 背面增加一处中型对称古坑以避免背半球过分平淡
  cAcc += evalStamp(p, normalize(vec3(-0.32, 0.28, -0.90)), 0.135, 0.35, plate);

  // 3D 多倍频中小陨坑群
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 9.0 : 21.0;
    float rBase = oct == 0 ? 0.045 : 0.021;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 f = fract(gp);
    float rv = fract(sin(dot(cell, vec3(73.1, 197.3, 311.7))) * 43758.5453);
    if (rv > 0.45) {
      vec3 off = vec3(fract(rv * 19.3), fract(rv * 43.1), fract(rv * 89.7)) * 0.46 + 0.27;
      float u = length(f - off) / (0.14 + 0.14 * fract(rv * 31.7));
      if (u < 1.35) {
        float rim = sat(1.0 - abs(u - 1.0) * 4.5);
        float bowl = sat((0.97 - u) * 2.4);
        cAcc.x += rBase * (0.082 * sq(rim) - 0.118 * bowl);
        cAcc.y += 0.09 * rim - 0.046 * bowl;
      }
    }
  }

  return vec2(h + cAcc.x, clamp(a + cAcc.y, 0.12, 0.90));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 macro = sampleMacro(p);
  float hC = macro.x;
  float albedo = macro.y;

  // 限幅柔和法线（不混入高频沙砾）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = sampleMacro(normalize(p + t1 * eps)).x;
  float h2 = sampleMacro(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.65);

  // 高频冰尘仅修饰反照率
  float grit = (n3(p * 78.0) - 0.5) * 0.065;
  albedo = clamp(albedo + grit, 0.12, 0.92);

  // 严格遵循 optics.mjs surface() 'visual' 通道公式
  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float mixedMu = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.08, mu);
  float lit = sqrt(clamp(mixedMu, 0.0, 1.0));
  float glint = spow(sat(1.0 - abs(mu)), 8.0) * sat(mu * 15.0);
  float lum = (0.052 + lit * 0.96 + glint * 0.12) * (0.29 + albedo * 0.95);

  vec3 srgbCol = vec3(
    (4.0 + 236.0 * lum) / 255.0,
    (9.0 + 255.0 * lum) / 255.0,
    (18.0 + 265.0 * lum) / 255.0
  );
  vec3 nightAmbient = srgbToLin(vec3(0.025, 0.045, 0.08)) * (0.35 + 0.65 * albedo);
  vec3 col = srgbToLin(max(vec3(0.0), srgbCol)) + nightAmbient * (1.0 - smoothstep(-0.15, 0.12, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-M1 (vegac-i) 原生 07/09 真身球体 */
export function createVegaM1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaM1OrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vegac-i-native-globe';
  mesh.userData = {
    vegaM1NativeOrbit: true,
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
