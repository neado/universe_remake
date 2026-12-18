/**
 * Lyra I（vegab-i · Vega b 炽岸熔岩湖暗岩卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/vegab-i/model.mjs` 与 `render.mjs`：
 * - +Z 半球标志性双熔岩盆地（赤道主湖与偏北副湖），含浮动冷却暗壳碎片与全天候自发光橙黄热岸
 * - 硅酸盐暗岩原、深色岩脉裂隙与多尺度 3D 陨石坑，搭配极微弱炽热临边散射
 * - 纯 3D 球面 GLSL + 对齐偏移 256×256 DataTexture 噪声晶格，无外部贴图或 DOM 依赖
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-b';
const BODY_ID = 'vegab-i';
const ROUTE_ID = 'atlas-orbit:vegab-i';
const NOISE_SIZE = 256;

function createRng(seed = 733177) {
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
  const rand = createRng(733177);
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
 * 判断当前 07/09 目标是否为 Vega b 的卫星 Lyra I（vegab-i）。
 */
export function isLyraIOrbit(target, state) {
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

// 3D 多尺度陨石坑场（不随经度接缝）
float craters3D(vec3 p, float scale) {
  vec3 gp = p * scale;
  vec3 cell = floor(gp);
  vec3 f = fract(gp);
  float rv = fract(sin(dot(cell, vec3(91.3, 271.7, 157.1))) * 43758.5453);
  if (rv < 0.42) return 0.0;
  float r = 0.08 + fract(rv * 17.3) * 0.22;
  vec3 off = vec3(fract(rv * 31.1), fract(rv * 59.7), fract(rv * 83.9)) * 0.42 + 0.29;
  float t = length(f - off) / r;
  if (t > 1.3) return 0.0;
  return (0.64 * smoothstep(0.66, 1.0, t) - 0.39) * (1.0 - smoothstep(1.0, 1.3, t)) * r;
}

// 返回 vec4(reliefHeight, lake, shore, island+wallPack)
// 注意：遵循铁律 4，不把 >50 高频沙粒放入 height
vec4 sampleSurface(vec3 p) {
  float x = p.x;
  float y = p.y;
  float z = p.z;

  float region = n3(p * 5.0);
  float b = n3(p * 17.0 + vec3(region, 0.0, 0.0));
  float m = n3(p * 32.0 + vec3(0.0, b, 0.0));
  float veins = abs(n3(p * 24.0 + vec3(m * 0.48, b * 0.84, 0.0)) - 0.5);

  float plain = 0.10 * region + 0.029 * b + 0.012 * m
    + 0.05 * craters3D(p, 7.0) + 0.022 * craters3D(p, 19.0)
    - 0.004 * (1.0 - smoothstep(0.002, 0.04, veins));

  float lake = 0.0;
  float shore = 0.0;
  float wall = 0.0;
  float island = 0.0;

  if (z > 0.52) {
    bool north = y > 0.26;
    float dx = north ? (x + 0.395) / 0.109 : x / 0.21;
    float dy = north ? (y - 0.473) / 0.076 : y / 0.145;
    float skew = north ? -0.43 : 0.32;
    float d = sqrt(sq(dx) + sq(dy - skew * dx));
    float lobeWarp = north ? 0.23 * dx * dy : 0.28 * sq(dx) * dy;
    float dist = d + 0.31 * (b - 0.5) + 0.16 * (m - 0.5) + lobeWarp * (1.0 - smoothstep(0.83, 1.64, d));
    if (dist < 1.58) {
      lake = 1.0 - smoothstep(0.972, 1.03, dist);
      float cracks = n3(p * 35.0 + vec3(5.0, 0.0, 0.0)) * 0.73 + 0.27 * m;
      island = smoothstep(0.62, 0.75, cracks) * lake;
      float gap = north ? (0.03 + 0.97 * smoothstep(0.29, 0.64, cracks)) : (0.58 + 0.42 * cracks);
      shore = (1.0 - smoothstep(0.008, 0.094, abs(dist - 0.976))) * gap;
      wall = smoothstep(1.0, 1.09, dist) * (1.0 - smoothstep(1.09, 1.31, dist));
    }
  }

  float relief = plain * (1.0 - lake) + lake * (0.061 + island * 0.006) + wall * 0.008;
  // 把 island 和 wall 打包编码进第 4 通道 (0..0.5 为 wall，其余编码可分别采样，但在片元直接重算更精确)
  return vec4(relief, lake, shore, island * 0.6 + wall * 0.4);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float region = n3(p * 5.0);
  float b = n3(p * 17.0 + vec3(region, 0.0, 0.0));
  float m = n3(p * 32.0 + vec3(0.0, b, 0.0));
  float veins = abs(n3(p * 24.0 + vec3(m * 0.48, b * 0.84, 0.0)) - 0.5);
  // 细粒微表面只影响反照率，不进入法线求导
  float fine = n3(p * 88.0);
  float grain = n3(p * 190.0);

  vec4 s = sampleSurface(p);
  float hC = s.x;
  float lake = s.y;
  float shore = s.z;
  float island = 0.0;
  float wall = 0.0;
  if (p.z > 0.52) {
    bool north = p.y > 0.26;
    float dx = north ? (p.x + 0.395) / 0.109 : p.x / 0.21;
    float dy = north ? (p.y - 0.473) / 0.076 : p.y / 0.145;
    float skew = north ? -0.43 : 0.32;
    float d = sqrt(sq(dx) + sq(dy - skew * dx));
    float lobeWarp = north ? 0.23 * dx * dy : 0.28 * sq(dx) * dy;
    float dist = d + 0.31 * (b - 0.5) + 0.16 * (m - 0.5) + lobeWarp * (1.0 - smoothstep(0.83, 1.64, d));
    if (dist < 1.58) {
      float cracks = n3(p * 35.0 + vec3(5.0, 0.0, 0.0)) * 0.73 + 0.27 * m;
      island = smoothstep(0.62, 0.75, cracks) * lake;
      wall = smoothstep(1.0, 1.09, dist) * (1.0 - smoothstep(1.09, 1.31, dist));
    }
  }

  // 柔和限幅切线微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = sampleSurface(normalize(p + t1 * eps)).x;
  float h2 = sampleSurface(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.2) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.52);

  float rough = 0.52 * region + 0.22 * b + 0.18 * m + 0.08 * fine;
  float albedo = sat(0.28 + 0.53 * rough + 0.37 * (m - 0.5) + 0.25 * (fine - 0.5) + 0.12 * (grain - 0.5) - 0.27 * veins);
  float rock = albedo + 0.065 * wall;
  float material = 1.0 - 0.77 * lake + 0.30 * island;

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72);
  float side = sat(0.35 + mu * 3.0);
  float shade = 0.115 + side * (0.09 + 0.83 * sqrt(lit));
  float reflected = (0.085 + 0.915 * side) * shade * material;

  float viewN = sat(dot(N, toEye));
  float rim = spow(1.0 - viewN, 4.0) * (0.17 + side * 0.80);

  vec3 baseDark = srgbToLin(vec3(12.0, 16.0, 26.0) / 255.0);
  vec3 rockCol = srgbToLin(vec3(
    (92.0 + 238.0 * rock) / 255.0,
    (44.0 + 219.0 * rock) / 255.0,
    (23.0 + 155.0 * rock) / 255.0
  ));
  float fire = min(1.0, shore * 1.35);
  vec3 fireGlow = srgbToLin(vec3(
    287.0 * spow(fire, 0.55) / 255.0,
    181.0 * spow(fire, 1.51) / 255.0,
    62.0 * spow(fire, 3.0) / 255.0
  ));
  // 湖内极窄余热微弱辉光（避免过曝）
  fireGlow += srgbToLin(vec3(0.42, 0.09, 0.015)) * lake * (1.0 - island) * 0.35;
  vec3 hazeRim = srgbToLin(vec3(136.0, 118.0, 96.0) / 255.0) * rim;

  vec3 col = baseDark + rockCol * reflected + fireGlow + hazeRim;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Lyra I (vegab-i) 原生 07/09 真身球体 */
export function createLyraIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createLyraIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vegab-i-native-globe';
  mesh.userData = {
    lyraINativeOrbit: true,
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
