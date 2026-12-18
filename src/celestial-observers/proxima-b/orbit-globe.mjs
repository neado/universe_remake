/**
 * Proxima b（proxima-b · 半人马座比邻星潮汐锁定眼球海洋行星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`、`src/scene/exoplanet-surfaces.js`（eyeball, variant=0.37）
 * 与 `src/celestial-observers/proxima-b/index.js` 设定：
 * - 潮汐锁定昼夜分界：向日半球暖阳熔融深海、珊瑚/玄武岩岛弧群岛与渐变陆架，
 *   沿晨昏带过渡为裂冰冰架与冰原台地，背日半球封冻为暗蓝冰盖与深海冰隙
 * - 比邻星（M5.5Ve 红矮星 3042K）暖橙红恒星照耀、海面镜面耀斑与对流风暴气旋云系
 * - 3D 球面无接缝 256×256 (37, 17) 对齐切片噪声，柔和切线梯度法线，零外部贴图与 DOM 依赖
 */

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'proxima-b';
const ROUTE_ID = 'atlas-orbit:proxima-b';
const NOISE_SIZE = 256;

function createRng(seed = 0x50524f58) {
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
  const rand = createRng(0x50524f58);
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
 * 判断当前 07/09 目标是否为半人马座比邻星行星 Proxima b。
 */
export function isProximaBOrbit(target, state) {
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
    p = p * 2.05 + vec3(7.3, 13.9, 5.1);
    a *= 0.52;
  }
  return s;
}

vec3 n3Vec(vec3 p) {
  return vec3(
    n3(p),
    n3(p + vec3(19.7, 31.3, 11.9)),
    n3(p + vec3(41.1, 7.3, 23.7))
  ) - 0.5;
}

// 评估中低频地貌高程、板块分布、冰脊裂隙（不混入 >50 高频纹理以遵守铁律 4）
vec4 sampleMacroWorld(vec3 p, vec3 sun) {
  vec3 q = p + vec3(0.37, 0.21, -0.19) * 3.1;
  vec3 warp = n3Vec(q * 3.4) * 0.26 + n3Vec(q * 8.2) * 0.09;
  vec3 pw = q + warp;

  float province = n3(pw * 2.75);
  float ridge = fbm4(pw * 7.8) + 0.5;
  float crag = abs(fbm4(pw * 19.5));
  float coastNoise = n3(pw * 14.0) - 0.5;

  // 大陆板块、岛弧隆起与海底盆地
  float tectonic = 0.56 * province + 0.30 * ridge + 0.14 * (1.0 - crag * 2.0);
  float landMask = smoothstep(0.565, 0.625, tectonic + 0.03 * coastNoise);
  float hill = max(0.0, tectonic - 0.565) * (1.2 + 0.8 * (1.0 - crag));

  // 潮汐锁定眼球融冰边界（variant = 0.37 围绕向日点呈略偏不对称暖流融化带）
  float mu = dot(p, sun);
  float warmCurrent = 0.065 * sin(p.y * 5.2 + province * 4.0) + 0.045 * (ridge - 0.5);
  float thawVal = mu - 0.21 + 0.34 * (tectonic - 0.5) + warmCurrent + 0.045 * coastNoise;
  float waterZone = smoothstep(-0.025, 0.035, thawVal);
  float iceCap = 1.0 - waterZone;

  // 冰原上的潮汐剪应力裂谷与压强冰脊
  float seamField = abs(fbm4(pw * 10.5 + vec3(2.4, 0.8, 4.1)));
  float iceRift = (1.0 - smoothstep(0.012, 0.048, seamField)) * iceCap * (1.0 - landMask * 0.65);
  float iceRidge = (1.0 - smoothstep(0.0, 0.085, abs(seamField - 0.052))) * iceCap;

  float seaLevel = 0.0;
  float landHeight = hill * 1.45;
  float iceHeight = 0.032 + 0.028 * ridge + 0.026 * iceRidge - 0.055 * iceRift;
  float h = mix(mix(seaLevel, iceHeight, iceCap), landHeight, landMask);

  return vec4(h, tectonic, landMask, thawVal);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleMacroWorld(p, sun);
  float hC = macro.x;
  float tectonic = macro.y;
  float landMask = macro.z;
  float thawVal = macro.w;

  // 切线空间微凹凸法线（温和限幅 + 与几何法线混合）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleMacroWorld(normalize(p + t1 * eps), sun).x;
  float h2 = sampleMacroWorld(normalize(p + t2 * eps), sun).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);

  // 仅陆地与冰原有固体凹凸，开阔海洋保持液面光滑
  float waterZone = smoothstep(-0.025, 0.035, thawVal);
  float openOcean = waterZone * (1.0 - landMask);
  vec3 nDetail = normalize(N - clampedGrad * (0.42 * (1.0 - 0.92 * openOcean)));

  // 高频地表/浪花微结构仅调制反照率（不入法线）
  float grit = n3(p * 74.0) - 0.5;
  float micro = n3(p * 188.0) - 0.5;

  // 1) 深海与浅滩渐变（向日眼眸暖蓝绿浅水礁盘 -> 深钴蓝海盆）
  float shelf = 1.0 - smoothstep(0.0, 0.16, abs(thawVal)) * 0.45;
  float coastalShelf = smoothstep(0.49, 0.57, tectonic) * (1.0 - landMask);
  float shallowFactor = sat(max(coastalShelf * 0.85, (1.0 - smoothstep(0.0, 0.12, abs(thawVal))) * 0.65));

  vec3 deepOcean = srgbToLin(vec3(0.015, 0.068, 0.165));
  vec3 midOcean = srgbToLin(vec3(0.024, 0.175, 0.305));
  vec3 turquoiseShelf = srgbToLin(vec3(0.055, 0.455, 0.490));
  vec3 seaCol = mix(deepOcean, midOcean, smoothstep(0.28, 0.62, tectonic));
  seaCol = mix(seaCol, turquoiseShelf, shallowFactor * (0.58 + 0.28 * grit));

  // 2) 潮汐锁定岛弧岩石（近红矮星强风化褐橄榄玄武岩 -> 高地锈褐岩峰）
  vec3 coastalBasalt = srgbToLin(vec3(0.115, 0.165, 0.110));
  vec3 rustHighland = srgbToLin(vec3(0.395, 0.225, 0.135));
  vec3 frostPeak = srgbToLin(vec3(0.680, 0.720, 0.770));
  vec3 rockCol = mix(coastalBasalt, rustHighland, smoothstep(0.58, 0.74, tectonic));
  rockCol = mix(rockCol, frostPeak, smoothstep(0.75, 0.90, tectonic) * (1.0 - smoothstep(0.25, 0.75, dot(N, sun))));
  rockCol *= 0.92 + 0.18 * grit + 0.10 * micro;

  // 3) 冰盖、浮冰碎带与背日面深海冰裂缝
  float iceCap = 1.0 - waterZone;
  float iceCrevasse = 1.0 - smoothstep(0.01, 0.055, abs(fbm4(p * 11.2 + vec3(2.4, 0.8, 4.1))));
  vec3 glacierWhite = srgbToLin(vec3(0.79, 0.88, 0.94));
  vec3 glacierCyan = srgbToLin(vec3(0.19, 0.44, 0.58));
  vec3 darkIce = srgbToLin(vec3(0.06, 0.14, 0.25));
  vec3 iceCol = mix(glacierCyan, glacierWhite, sat(0.38 + 0.55 * tectonic + 0.16 * grit));
  iceCol = mix(iceCol, darkIce, iceCrevasse * 0.74);

  // 组合地表反照率
  vec3 surfaceAlbedo = mix(mix(seaCol, iceCol, iceCap), rockCol, landMask * (1.0 - iceCap * 0.45));

  // 4) 比邻星（红矮星）照射光场与海洋镜面太阳耀斑
  float mu = dot(N, sun);
  float smoothNdl = max(0.0, mu);
  float detailNdl = max(0.0, dot(nDetail, sun));
  float lambert = mix(smoothNdl, detailNdl, 0.72);
  float dayMask = smoothstep(-0.14, 0.20, mu);
  float directLight = lambert * dayMask;

  // M 矮星偏暖橙红直射光 + 富氮大气天青补光
  vec3 mStarTint = srgbToLin(vec3(1.16, 0.76, 0.54));
  vec3 skyFill = srgbToLin(vec3(0.16, 0.28, 0.42)) * (0.04 + 0.10 * smoothstep(-0.35, 0.45, mu));
  vec3 nightIceGlow = srgbToLin(vec3(0.016, 0.042, 0.088)) * (0.35 + 0.65 * iceCap) * (1.0 + 0.7 * iceCrevasse);

  vec3 groundCol = surfaceAlbedo * (nightIceGlow + skyFill + mStarTint * directLight * 1.12);

  // 海洋水波镜面耀斑 (Specularity on open water)
  vec3 halfVec = normalize(sun + toEye);
  float specBase = sat(dot(nDetail, halfVec));
  float glint = (0.34 * spow(specBase, 96.0) + 0.065 * spow(specBase, 14.0)) * openOcean * dayMask;
  groundCol += srgbToLin(vec3(1.0, 0.72, 0.48)) * glint;

  // 5) 潮汐锁定对流云盖与向日气旋风暴（围绕向日轴旋转聚拢 + 高纬环流卷云）
  vec3 upAxis = abs(sun.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 east = normalize(cross(upAxis, sun));
  vec3 north = cross(sun, east);
  vec2 subSolar = vec2(dot(p, east), dot(p, north));
  float rEye = length(subSolar);
  float swirlA = 2.4 * exp(-rEye * 3.8) + uWeatherTime * 0.014;
  mat2 rot = mat2(cos(swirlA), sin(swirlA), -sin(swirlA), cos(swirlA));
  vec2 swirled = rot * subSolar;
  vec3 cloudP = vec3(swirled.x * 4.2, swirled.y * 4.2, mu * 3.6) + vec3(uWeatherTime * 0.008, 0.0, 0.0);

  float cMacro = n3(cloudP * 1.85);
  float cMid = fbm4(cloudP * 4.6 + cMacro * 1.7) + 0.5;
  float cFine = n3(cloudP * 14.0 + cMid * 1.4);
  float eyeWall = smoothstep(0.08, 0.24, rEye) * (1.0 - smoothstep(0.45, 0.92, rEye));
  float convectiveRing = smoothstep(0.48, 0.79, 0.52 * cMacro + 0.34 * cMid + 0.14 * cFine) * (0.28 + 0.72 * eyeWall);
  float cirrusBands = smoothstep(0.56, 0.82, cMid * 0.65 + cFine * 0.35) * smoothstep(-0.25, 0.45, mu);
  float cloudCov = sat(max(convectiveRing * 0.88, cirrusBands * 0.52) * (0.35 + 0.65 * waterZone));

  vec3 cloudLit = srgbToLin(vec3(0.98, 0.84, 0.72)) * (0.08 + 1.02 * smoothstep(-0.12, 0.65, mu));
  vec3 cloudShadow = srgbToLin(vec3(0.06, 0.10, 0.17));
  vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(-0.18, 0.32, mu));
  groundCol = mix(groundCol, cloudCol, cloudCov * 0.84);

  // 6) 富氮湿润大气边缘散射与红矮星晨昏橙霞带
  float viewZ = sat(dot(N, toEye));
  float rim = 1.0 - viewZ;
  float rimPow = spow(rim, 3.0);
  vec3 limbBlue = srgbToLin(vec3(0.18, 0.52, 0.86));
  vec3 terminatorOrange = srgbToLin(vec3(0.94, 0.42, 0.21));
  float termBand = exp(-sq(mu * 4.8));

  groundCol += limbBlue * rimPow * (0.06 + 0.74 * smoothstep(-0.22, 0.52, mu));
  groundCol += terminatorOrange * termBand * (0.14 + 0.56 * sq(rim));

  gl_FragColor = vec4(max(groundCol, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Proxima b 原生 07+09 真身球体 */
export function createProximaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createProximaBOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'proxima-b-native-globe';
  mesh.userData = {
    proximaBNativeOrbit: true,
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
