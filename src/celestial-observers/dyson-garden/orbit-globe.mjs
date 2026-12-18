/**
 * 弧光生态花园星（dyson-garden · ELYSANTHEM 戴森阵列温润恒温生态圈行星）原生 07+09 真身球体模块
 *
 * 结合 `src/celestial-observers/dyson-garden/index.js`（56% 丰饶陆地海洋比例 + 植被红边绿意与矿物脊线对比）
 * 与 `src/data/star-systems-catalog.js`（温润人工恒温氮氧生态圈, color: 0x4ca8bc）：
 * - 丰盈青碧浅海陆架与深钴海洋（保留镜面太阳耀斑），56% 翡翠绿意大陆板块与金棕高地脊脉、南北极地冰冠
 * - 柔美旋转气旋风暴与层积云系（随 `uWeatherTime` 舒缓流动）
 * - 极区温控人工弧光极光环辉 + 清澈天青恒温氮氧大气瑞利散射临边
 */

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-garden';
const ROUTE_ID = 'atlas-orbit:dyson-garden';
const NOISE_SIZE = 256;

function createRng(seed = 0x44594741) {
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
  const rand = createRng(0x44594741);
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
 * 判断当前 07/09 目标是否为戴森阵列星系弧光生态花园星（dyson-garden）。
 */
export function isDysonGardenOrbit(target, state) {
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
    p = p * 2.05 + vec3(6.9, 13.7, 4.3);
    a *= 0.52;
  }
  return s;
}

vec3 n3Vec(vec3 p) {
  return vec3(
    n3(p),
    n3(p + vec3(19.3, 37.1, 13.9)),
    n3(p + vec3(43.7, 11.3, 29.1))
  ) - 0.5;
}

// 评估花园星中低频海陆板块与山地脊线（height, plateSignal, landMask, polarIce）
vec4 sampleGardenWorld(vec3 p) {
  vec3 warp = n3Vec(p * 2.9 + vec3(3.1, 5.2, 1.7)) * 0.24;
  vec3 pw = p + warp;

  float n1 = n3(pw * 2.45 + vec3(1.5, 2.2, 0.8));
  float n2 = n3(pw * 5.8 + vec3(4.1, 0.9, 3.3));
  float n3v = fbm4(pw * 15.5) + 0.5;
  float ridge = 1.0 - abs(2.0 * n3v - 1.0);

  // 对应 dyson-garden/index.js 56% 陆地 + 44% 海洋比例
  float plateSignal = 0.56 * n1 + 0.29 * n2 + 0.15 * n3v;
  float landMask = smoothstep(0.455, 0.505, plateSignal);
  float polarIce = smoothstep(0.84, 0.96, abs(p.y) + 0.16 * (n2 - 0.5));

  float landElev = max(0.0, plateSignal - 0.455) * (1.25 + 0.95 * ridge);
  float h = mix(0.0, landElev, landMask) + 0.024 * polarIce;

  return vec4(h, plateSignal, landMask, polarIce);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleGardenWorld(p);
  float hC = macro.x;
  float plate = macro.y;
  float landMask = macro.z;
  float polarIce = macro.w;

  // 柔和限幅切线梯度法线（仅陆地与冰冠凹凸，海洋平滑反光）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleGardenWorld(normalize(p + t1 * eps)).x;
  float h2 = sampleGardenWorld(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);

  float openSea = (1.0 - landMask) * (1.0 - polarIce);
  vec3 nDetail = normalize(N - clampedGrad * (0.44 * (1.0 - 0.90 * openSea)));

  // 高频生态植被冠层与山石纹理仅调反照率
  float grit = n3(p * 74.0) - 0.5;
  float canopy = n3(p * 168.0) - 0.5;

  // 1) 青碧海洋与珊瑚浅滩（0x4ca8bc 青碧色域）
  float shelf = smoothstep(0.39, 0.46, plate) * (1.0 - landMask);
  vec3 abyssSea = srgbToLin(vec3(0.012, 0.075, 0.165));
  vec3 midSea = srgbToLin(vec3(0.025, 0.220, 0.340));
  vec3 aquaShelf = srgbToLin(vec3(0.110, 0.540, 0.575));
  vec3 seaCol = mix(abyssSea, midSea, smoothstep(0.20, 0.44, plate));
  seaCol = mix(seaCol, aquaShelf, shelf * (0.65 + 0.25 * grit));

  // 2) 丰饶绿意植被群落 + 矿物高地山脊 + 极区银白冰冠
  vec3 lushForest = srgbToLin(vec3(0.075, 0.340, 0.195));
  vec3 meadowTeal = srgbToLin(vec3(0.185, 0.485, 0.315));
  vec3 warmHighland = srgbToLin(vec3(0.455, 0.365, 0.225));
  vec3 alpineSnow = srgbToLin(vec3(0.840, 0.930, 0.960));

  float highlandMix = smoothstep(0.57, 0.76, plate + 0.08 * grit);
  vec3 landCol = mix(lushForest, meadowTeal, sat(0.45 + 0.45 * sin(p.y * 8.0) + 0.30 * grit));
  landCol = mix(landCol, warmHighland, highlandMix);
  landCol *= 0.88 + 0.22 * grit + 0.12 * canopy;

  vec3 iceCol = alpineSnow * (0.90 + 0.14 * grit);
  vec3 albedo = mix(mix(seaCol, landCol, landMask), iceCol, polarIce);

  // 3) Helios-IX F2V 恒星暖白日光 + 海洋镜面耀斑
  float mu = dot(N, sun);
  float smoothNdl = max(0.0, mu);
  float detailNdl = max(0.0, dot(nDetail, sun));
  float lambert = mix(smoothNdl, detailNdl, 0.72);
  float day = smoothstep(-0.12, 0.20, mu);
  float direct = lambert * day;

  vec3 f2vSun = srgbToLin(vec3(1.06, 0.99, 0.88));
  vec3 nightSky = srgbToLin(vec3(0.010, 0.025, 0.052)) * (0.45 + 0.55 * polarIce);
  vec3 col = albedo * (nightSky + f2vSun * direct * 1.12);

  vec3 halfVec = normalize(sun + toEye);
  float specBase = sat(dot(nDetail, halfVec));
  float glint = (0.36 * spow(specBase, 110.0) + 0.055 * spow(specBase, 16.0)) * openSea * day;
  col += srgbToLin(vec3(1.0, 0.94, 0.82)) * glint;

  // 4) 旋涡气象风暴与环流白纱云带
  vec3 stormCenter = normalize(vec3(0.45, 0.38, 0.81));
  vec3 eastA = normalize(cross(vec3(0.0, 1.0, 0.0), stormCenter));
  vec3 northA = cross(stormCenter, eastA);
  vec2 sUV = vec2(dot(p, eastA), dot(p, northA));
  float sDist = length(sUV);
  float swirlA = 2.6 * exp(-sDist * 4.2) + uWeatherTime * 0.015;
  mat2 rot = mat2(cos(swirlA), sin(swirlA), -sin(swirlA), cos(swirlA));
  vec2 sw = rot * sUV;
  vec3 air = normalize(p + ((sw.x - sUV.x) * eastA + (sw.y - sUV.y) * northA) * 0.32) + vec3(uWeatherTime * 0.010, 0.0, 0.0);

  float cStream = n3(air * vec3(4.2, 7.6, 4.2));
  float cVeil = fbm4(air * vec3(11.0, 22.0, 11.0) + cStream * 2.2) + 0.5;
  float cBillow = n3(air * 32.0 + cVeil * 1.5);
  float spiral = (1.0 - smoothstep(0.14, 0.44, sDist)) * smoothstep(0.02, 0.055, sDist);
  float cloud = sat(smoothstep(0.52, 0.78, 0.54 * cStream + 0.32 * cVeil + 0.14 * cBillow) * 0.74 + spiral * 0.48);

  vec3 cloudCol = mix(srgbToLin(vec3(0.05, 0.09, 0.16)), srgbToLin(vec3(0.95, 0.97, 0.99)), smoothstep(-0.14, 0.34, mu));
  col = mix(col, cloudCol, cloud * 0.86);

  // 5) 人工弧光恒温极光环辉 + 清澈氮氧瑞利大气临边
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.0);
  float arcBand = exp(-sq((abs(p.y) - 0.74) / 0.065)) * (0.45 + 0.55 * n3(p * 12.0 + vec3(uWeatherTime * 0.04, 0.0, 0.0)));
  vec3 arcGlow = mix(srgbToLin(vec3(0.14, 0.88, 0.76)), srgbToLin(vec3(0.96, 0.82, 0.46)), 0.32);
  col += arcGlow * arcBand * (0.14 + 0.26 * (1.0 - smoothstep(-0.2, 0.3, mu)));
  col += srgbToLin(vec3(0.22, 0.72, 0.92)) * rim * (0.06 + 0.78 * smoothstep(-0.22, 0.48, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建弧光生态花园星 (dyson-garden) 原生 07+09 真身球体 */
export function createDysonGardenOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonGardenOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'dyson-garden-native-globe';
  mesh.userData = {
    dysonGardenNativeOrbit: true,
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
