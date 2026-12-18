/**
 * Proxima d（proxima-d · 半人马座比邻星 d 近轨炽岩行星）原生 07+09 真身球体模块
 *
 * 严格契合比邻星目录与 `src/celestial-observers/proxima-d/index.js` 暖红橙光谱语境：
 * - 比邻星近轨潮汐炽烤的赭红氧化铁岩原与深焦玄武低原盆地（目录色 0xd46b45, ~87°C）
 * - 多尺度 3D 陨石坑、风化褶皱高地与地堑干涸裂谷（裂底保留轻微焦红余温反照）
 * - 稀薄暖橙硅酸盐尘雾微弱临边散射，严守 5 条 GLSL 铁律
 */

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'proxima-d';
const ROUTE_ID = 'atlas-orbit:proxima-d';
const NOISE_SIZE = 256;

function createRng(seed = 0xd46b45) {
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
  const rand = createRng(0xd46b45);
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
 * 判断当前 07/09 目标是否为半人马座预设行星 Proxima d（proxima-d）。
 */
export function isProximaDOrbit(target, state) {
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
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * (n3(p) - 0.5);
    p = p * 2.05 + vec3(7.1, 13.3, 5.9);
    a *= 0.53;
  }
  return s;
}

// 采样中低频赭岩高地、玄武低原与裂谷地堑 (height, highlandMask, riftWarmth)
vec3 sampleProximaRock(vec3 p) {
  float continent = fbm4(p * 2.6 + vec3(1.9, 3.3, 0.7));
  float ridges = abs(fbm4(p * 7.2 + vec3(continent * 1.3)));
  float ridgePeak = sat(1.0 - ridges * 2.9);

  // 标志性赤道/斜向裂谷地堑
  float valleyCoord = dot(p, normalize(vec3(0.45, 0.72, -0.53))) + 0.14 * continent;
  float graben = exp(-sq(valleyCoord / 0.065));
  float subRift = exp(-sq((dot(p, normalize(vec3(-0.68, 0.34, 0.65))) + 0.22 + 0.11 * ridges) / 0.042));
  float rifts = sat(max(graben, subRift * 0.75));

  // 中尺度多倍频 3D 陨石坑场
  float craters = 0.0;
  float rimBright = 0.0;
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 5.8 : 14.5;
    float wt = oct == 0 ? 1.0 : 0.48;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.38) {
      vec3 off = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 71.9)) * 0.46 + 0.27;
      float d = length(cf - off) / (0.14 + 0.14 * fract(rv * 19.3));
      if (d < 1.35) {
        float fl = sat((0.94 - d) * 2.3);
        float rm = exp(-sq((d - 1.0) / 0.14));
        craters += wt * (0.046 * rm - 0.072 * fl);
        rimBright = max(rimBright, rm * wt * 0.55);
      }
    }
  }

  float h = 0.15 * continent + 0.075 * ridgePeak - 0.062 * rifts + craters;
  float highland = sat(0.52 + 1.45 * continent + 0.42 * ridgePeak - 0.48 * rifts + 0.35 * rimBright);
  return vec3(h, highland, rifts);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 ter = sampleProximaRock(p);
  float hC = ter.x;
  float highland = ter.y;
  float rifts = ter.z;

  // 柔和限幅切线梯度的微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0044;
  float h1 = sampleProximaRock(normalize(p + t1 * eps)).x;
  float h2 = sampleProximaRock(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.3) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.52);

  // 高频铁硅酸岩砂仅调反照率
  float sand = (n3(p * 84.0) - 0.5) * 0.08;
  float tone = sat(highland + sand);

  // 色板契合 Proxima d 目录色 0xd46b45 与近轨红矮星暖照 (#d8a777 / #713f43 / #ffb47f)
  vec3 basaltLow = srgbToLin(vec3(0.24, 0.145, 0.135));     // 玄武暗盆
  vec3 rustPlain = srgbToLin(vec3(0.68, 0.34, 0.22));       // 赭红岩原 (#d46b45 主调)
  vec3 dustHigh = srgbToLin(vec3(0.86, 0.62, 0.45));        // 浅暖砂岩高地 (#d8a777)

  vec3 rock = mix(basaltLow, rustPlain, smoothstep(0.16, 0.62, tone));
  rock = mix(rock, dustHigh, smoothstep(0.58, 0.94, tone));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.08, mu);

  float viewN = sat(dot(N, toEye));
  float limb = spow(1.0 - viewN, 3.4);

  // M 型红矮星略暖偏红的照射光源
  vec3 mStarLight = srgbToLin(vec3(1.08, 0.86, 0.74));
  vec3 nightRock = srgbToLin(vec3(0.055, 0.032, 0.038));

  vec3 col = rock * (nightRock + mStarLight * (0.04 + 1.06 * spow(lit, 0.78)));
  // 干涸地堑深缝保留微量 87°C 温热反照余辉
  col += srgbToLin(vec3(0.42, 0.12, 0.05)) * rifts * (0.08 + 0.12 * (1.0 - smoothstep(-0.2, 0.4, mu)));
  // 稀薄硅酸盐蒸气暖橙临边薄雾
  col += srgbToLin(vec3(0.75, 0.44, 0.26)) * limb * (0.14 + 0.65 * smoothstep(-0.25, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Proxima d (proxima-d) 原生 07/09 真身球体 */
export function createProximaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createProximaDOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'proxima-d-native-globe';
  mesh.userData = {
    proximaDNativeOrbit: true,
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
