/**
 * 曼恩极寒冰峰星（gargantua-mann · -124 °C 凝结氨冰云与陡峭冰川悬崖世界）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（-124 °C, 凝结氨冰云与稀薄氮气, color: 0xbcd8ee）
 * 与 `src/scene/exoplanet-surfaces.js`（frost 极寒世界设定）：
 * - 层状冻结氨冰云台地与锯齿冰川悬崖峭壁（terraced glacial escarpments）
 * - 深邃幽蓝冰渊断层裂缝（deep ice chasms）与受风雕刻的极寒冰峰棱脊
 * - 卡冈图雅远距微弱暖金光斜照冰脊、幽暗冷蓝冰缝阴影与氨冰晶极寒大气临边散射
 */

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-mann';
const ROUTE_ID = 'atlas-orbit:gargantua-mann';
const NOISE_SIZE = 256;

function createRng(seed = 0x4d414e4e) {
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
  const rand = createRng(0x4d414e4e);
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
 * 判断当前 07/09 目标是否为黑洞星系曼恩极寒冰峰星（gargantua-mann）。
 */
export function isMannOrbit(target, state) {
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
    p = p * 2.07 + vec3(6.3, 12.9, 18.1);
    a *= 0.52;
  }
  return s;
}

vec3 n3Vec(vec3 p) {
  return vec3(
    n3(p),
    n3(p + vec3(17.1, 29.3, 11.7)),
    n3(p + vec3(39.7, 9.1, 27.3))
  ) - 0.5;
}

// 评估曼恩星极寒冰峰、层状氨冰云悬崖与深蓝冰渊 (height, ridgeVal, chasmMask, shelfVal)
vec4 evalGlacialWorld(vec3 p) {
  vec3 warp = n3Vec(p * 3.1) * 0.18 + n3Vec(p * 8.2) * 0.06;
  vec3 pw = p + warp;

  float plateau = n3(pw * 2.9 + vec3(1.7, 3.2, 0.9));
  float bend = fbm4(pw * 6.8) + 0.5;
  float peakField = 1.0 - abs(2.0 * (fbm4(pw * 13.5) + 0.5) - 1.0);

  // 层状冻结氨冰云悬崖台阶（12 级锯齿冰阶）
  float band = (0.62 * plateau + 0.38 * bend) * 12.0;
  float terrace = (floor(band) + smoothstep(0.22, 0.78, fract(band))) / 12.0;

  // 2 条深邃弯曲冰渊断层裂缝
  float riftA = abs(dot(pw, normalize(vec3(0.58, -0.52, 0.63))) + 0.14 * sin(pw.y * 5.4) + 0.07 * (bend - 0.5));
  float riftB = abs(dot(pw, normalize(vec3(-0.46, 0.74, 0.49))) - 0.16 + 0.10 * sin(pw.x * 6.1) + 0.05 * (plateau - 0.5));
  float riftDist = min(riftA, riftB + 0.014);
  float chasm = 1.0 - smoothstep(0.008, 0.065, riftDist);
  float abyssSeam = 1.0 - smoothstep(0.002, 0.020, riftDist);

  float h = 0.44 * terrace + 0.24 * peakField + 0.12 * bend - 0.28 * chasm;
  return vec4(h, peakField, abyssSeam, terrace);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = evalGlacialWorld(p);
  float hC = macro.x;
  float peakVal = macro.y;
  float abyssSeam = macro.z;
  float terrace = macro.w;

  // 柔和限幅切线梯度法线（刻画陡峭冰川脊线与悬崖）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalGlacialWorld(normalize(p + t1 * eps)).x;
  float h2 = evalGlacialWorld(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.40) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.56);

  // 高频冰晶雪砾与氨霜微纹仅调制反照率
  float grit = n3(p * 78.0) - 0.5;
  float micro = n3(p * 186.0) - 0.5;

  // 深蓝冰渊 -> 青灰冰川壁 -> 苍白凝结氨冰峰（对应 #bcd8ee）
  vec3 iceAbyss = srgbToLin(vec3(0.048, 0.135, 0.245));
  vec3 glacierWall = srgbToLin(vec3(0.320, 0.550, 0.740));
  vec3 ammoniaFrost = srgbToLin(vec3(0.840, 0.915, 0.975));

  vec3 base = mix(iceAbyss, glacierWall, smoothstep(0.16, 0.58, terrace + 0.14 * peakVal));
  base = mix(base, ammoniaFrost, smoothstep(0.56, 0.92, terrace * 0.65 + peakVal * 0.45));
  base = mix(base, srgbToLin(vec3(0.025, 0.075, 0.165)), abyssSeam * 0.82);
  base *= 0.92 + 0.16 * grit + 0.08 * micro;

  // 卡冈图雅远距微暖斜照光 + 深邃冰蓝色高光
  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float inc = mix(smoothInc, rawInc, 0.72);
  float day = smoothstep(-0.10, 0.16, mu);

  vec3 diskSun = srgbToLin(vec3(1.04, 0.89, 0.74));
  vec3 coldNight = srgbToLin(vec3(0.024, 0.048, 0.095));
  vec3 col = base * (coldNight + diskSun * spow(inc * day, 0.76) * 1.05);

  // 冻结氨冰晶坡面高光
  vec3 halfVec = normalize(sun + toEye);
  float iceGlare = spow(sat(dot(nDetail, halfVec)), 32.0) * (0.45 + 0.55 * peakVal) * day;
  col += srgbToLin(vec3(0.82, 0.92, 1.00)) * iceGlare * 0.28;

  // 稀薄凝结氨冰薄云带（缓慢横飘高空卷雾）
  vec3 mistP = p * vec3(3.0, 6.4, 3.0) + vec3(uWeatherTime * 0.011, 0.0, -uWeatherTime * 0.008);
  float mA = n3(mistP * 2.2);
  float mB = fbm4(mistP * 6.8 + mA * 1.5) + 0.5;
  float mistMask = smoothstep(0.60, 0.86, 0.54 * mA + 0.46 * mB) * 0.38;
  vec3 mistCol = mix(srgbToLin(vec3(0.05, 0.09, 0.16)), srgbToLin(vec3(0.84, 0.92, 0.98)), smoothstep(-0.14, 0.34, mu));
  col = mix(col, mistCol, mistMask);

  // 冷冽极光与稀薄氮气边缘散射
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.2);
  float auroraBand = exp(-sq((abs(p.y) - 0.78) / 0.075)) * (0.4 + 0.6 * n3(p * 11.0 + vec3(uWeatherTime * 0.03, 0.0, 0.0)));
  col += srgbToLin(vec3(0.18, 0.62, 0.88)) * auroraBand * (0.10 + 0.20 * (1.0 - smoothstep(-0.2, 0.3, mu)));
  col += srgbToLin(vec3(0.38, 0.68, 0.94)) * rim * (0.06 + 0.58 * smoothstep(-0.22, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建曼恩极寒冰峰星 (gargantua-mann) 原生 07+09 真身球体 */
export function createMannOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createMannOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'gargantua-mann-native-globe';
  mesh.userData = {
    mannNativeOrbit: true,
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
