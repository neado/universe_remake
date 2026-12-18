/**
 * 米勒潮汐冰洋星（gargantua-miller · 卡冈图雅强引力潮汐全球深蓝浅海世界）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（强引力潮汐水汽与冰晶海雾, -8 °C, 1.30 G）
 * 与 `src/scene/exoplanet-surfaces.js`（ocean 全球深蓝海洋设定）：
 * - 无大陆全球洋世界：深海远洋蔚蓝盆地（deep cobalt）、强潮汐冲刷浅滩翡翠冷青水色
 * - 围绕球面推进的千米级超级潮汐巨浪脊线（wave crests）+ 迎风波峰翻涌白沫锋面与波后镜面回水带
 * - 卡冈图雅暖金黑洞吸积盘光（#ff9d52）在平缓回水海面折射出灿烂金蓝双色镜面耀斑，低空拉丝潮汐水汽云带
 */

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-miller';
const ROUTE_ID = 'atlas-orbit:gargantua-miller';
const NOISE_SIZE = 256;

function createRng(seed = 0x4d494c4c) {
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
  const rand = createRng(0x4d494c4c);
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
 * 判断当前 07/09 目标是否为黑洞星系米勒潮汐冰洋星（gargantua-miller）。
 */
export function isMillerOrbit(target, state) {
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
    p = p * 2.06 + vec3(8.7, 15.3, 4.1);
    a *= 0.52;
  }
  return s;
}

// 评估强引力潮汐巨浪场与海底浅滩深浅 (waveH, crestFoam, shoalDepth, chop)
vec4 evalTidalOcean(vec3 p, float tDrift) {
  float basin = n3(p * 2.6 + vec3(1.2, 3.4, 2.1));
  float swellBase = fbm4(p * 5.4 + vec3(tDrift * 0.25, 0.0, -tDrift * 0.18)) + 0.5;

  // 2 组横扫全球浅海的环绕潮汐巨浪锋面（极强潮汐孤立波墙）
  float lon = atan(p.z, p.x);
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float phaseA = lon * 3.0 + 1.35 * sin(lat * 2.2 + 0.5) + 0.45 * (swellBase - 0.5) - tDrift * 0.35;
  float phaseB = lon * 5.0 - 1.15 * cos(lat * 3.1) + 0.38 * (basin - 0.5) + tDrift * 0.22;

  float ridgeA = spow(0.5 + 0.5 * sin(phaseA), 6.0);
  float ridgeB = spow(0.5 + 0.5 * sin(phaseB), 5.0) * 0.65;
  float latMask = 1.0 - smoothstep(0.76, 0.98, abs(p.y));
  float megaWave = max(ridgeA, ridgeB) * latMask;

  float chop = fbm4(p * 18.0 + vec3(tDrift * 0.6, 0.0, 0.0)) + 0.5;
  float waveH = 0.032 * megaWave + 0.008 * chop * (0.3 + 0.7 * megaWave);
  float crestFoam = smoothstep(0.58, 0.92, megaWave + 0.18 * (chop - 0.5));
  float shoalDepth = sat(0.25 + 0.55 * basin + 0.20 * swellBase);

  return vec4(waveH, crestFoam, shoalDepth, chop);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float tDrift = uWeatherTime * 0.14;
  vec4 ocean = evalTidalOcean(p, tDrift);
  float hC = ocean.x;
  float crestFoam = ocean.y;
  float shoalDepth = ocean.z;

  // 柔和限幅切线梯度法线（表现千米级巨浪斜坡反光）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalTidalOcean(normalize(p + t1 * eps), tDrift).x;
  float h2 = evalTidalOcean(normalize(p + t2 * eps), tDrift).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.15) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.55);

  // 高频水波涟漪仅调反照率
  float ripple = n3(p * 82.0 + vec3(tDrift * 0.9, 0.0, 0.0)) - 0.5;

  // 深蓝海洋 + 浅滩冷青 + 巨浪波峰白沫锋面
  vec3 deepOcean = srgbToLin(vec3(0.012, 0.056, 0.165));
  vec3 midBlue = srgbToLin(vec3(0.025, 0.185, 0.345));
  vec3 shoalAqua = srgbToLin(vec3(0.075, 0.420, 0.495));
  vec3 foamWhite = srgbToLin(vec3(0.840, 0.925, 0.970));

  vec3 seaCol = mix(deepOcean, midBlue, smoothstep(0.18, 0.65, shoalDepth));
  seaCol = mix(seaCol, shoalAqua, smoothstep(0.62, 0.94, shoalDepth) * 0.58);
  seaCol *= 0.95 + 0.12 * ripple;
  seaCol = mix(seaCol, foamWhite, sat(crestFoam * (0.78 + 0.25 * ripple)));

  // 卡冈图雅暖金黑洞吸积盘光照 + 极锐利水波镜面耀斑
  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float lambert = mix(smoothInc, rawInc, 0.72) * smoothstep(-0.12, 0.20, mu);

  vec3 diskSun = srgbToLin(vec3(1.06, 0.88, 0.68));
  vec3 nightDeep = srgbToLin(vec3(0.010, 0.024, 0.055));
  vec3 col = seaCol * (nightDeep + diskSun * lambert * 1.08);

  // 镜面高光（平缓回水区域形成锐利暖金吸积盘闪耀）
  vec3 halfVec = normalize(sun + toEye);
  float specBase = sat(dot(nDetail, halfVec));
  float calmMask = 1.0 - crestFoam * 0.82;
  float glint = (0.48 * spow(specBase, 128.0) + 0.075 * spow(specBase, 18.0)) * calmMask * smoothstep(-0.08, 0.22, mu);
  col += srgbToLin(vec3(1.00, 0.84, 0.62)) * glint;

  // 低空强引力潮汐水汽与冰晶海雾（拉丝快速流动的稀疏丝云）
  vec3 mistP = p * vec3(3.4, 7.2, 3.4) + vec3(uWeatherTime * 0.018, 0.0, -uWeatherTime * 0.012);
  float mA = n3(mistP * 2.1);
  float mB = fbm4(mistP * 6.2 + mA * 1.8) + 0.5;
  float mistCov = smoothstep(0.56, 0.82, 0.55 * mA + 0.45 * mB) * 0.48;
  vec3 mistCol = mix(srgbToLin(vec3(0.04, 0.08, 0.15)), srgbToLin(vec3(0.88, 0.92, 0.96)), smoothstep(-0.15, 0.35, mu));
  col = mix(col, mistCol, mistCov);

  // 清澈天青瑞利水汽大气临边 + 微弱吸积盘暖金余晕
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.0);
  col += srgbToLin(vec3(0.24, 0.62, 0.94)) * rim * (0.06 + 0.78 * smoothstep(-0.22, 0.48, mu));
  col += srgbToLin(vec3(0.95, 0.64, 0.38)) * spow(1.0 - viewZ, 10.0) * smoothstep(-0.15, 0.40, mu) * 0.45;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建米勒潮汐冰洋星 (gargantua-miller) 原生 07+09 真身球体 */
export function createMillerOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createMillerOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'gargantua-miller-native-globe';
  mesh.userData = {
    millerNativeOrbit: true,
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
