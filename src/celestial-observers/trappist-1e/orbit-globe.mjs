/**
 * TRAPPIST-1e（trappist-1e · 宜居带氮氧海洋眼球行星 & Eos 近轨母星背景）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（-22 °C 宜居带氮氧海洋大气、#458cd6）设定：
 * - 潮汐锁定眼球融冰结构：向日开阔深湛海洋（#0f3870 -> #207d92 浅水大陆架）、多座曲线群岛与陆弧
 * - 极地与背日银青厚海冰原（含潮汐碎冰边缘与冰裂深蓝海沟）
 * - 富氮氧大气向日气旋白云漩涡、海洋镜面太阳耀斑与清冽天蓝瑞利大气散射临边
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1e';
const ROUTE_ID = 'atlas-orbit:trappist-1e';
const NOISE_SIZE = 256;

function createRng(seed = 0x458cd6) {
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
  const rand = createRng(0x458cd6);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1e（包括作为 Eos 卫星近轨母星背景）。
 */
export function isTrappist1eOrbit(target, state) {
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
  float a = 0.51;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.05 + vec3(8.7, 13.1, 5.9);
    a *= 0.51;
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

// 宏观海洋、大陆岛弧与极地/背日海冰（高频 >50 噪点不入此处，遵循铁律 4）
vec4 evalWorld(vec3 p, vec3 sun) {
  vec3 q = p + vec3(0.45, -0.18, 0.27) * 2.8;
  vec3 warp = n3Vec(q * 3.1) * 0.24 + n3Vec(q * 7.8) * 0.08;
  vec3 pw = q + warp;

  float province = n3(pw * 2.65);
  float ridge = fbm4(pw * 8.2) + 0.5;
  float crag = abs(fbm4(pw * 20.0));
  float coast = n3(pw * 15.0) - 0.5;

  // 大陆岛弧分布：保留广袤深蓝海洋与弧形群岛
  float tectonic = 0.54 * province + 0.32 * ridge + 0.14 * (1.0 - crag * 2.0);
  float landMask = smoothstep(0.585, 0.640, tectonic + 0.03 * coast);
  float hill = max(0.0, tectonic - 0.585) * (1.25 + 0.75 * (1.0 - crag));

  // 眼球融冰边界 + 极地海冰扩展
  float mu = dot(p, sun);
  float lat = abs(p.y);
  float warmGyre = 0.06 * sin(p.y * 4.8 + province * 3.5) + 0.04 * (ridge - 0.5);
  float thawVal = mu - 0.12 - 0.24 * sq(lat) + 0.26 * (tectonic - 0.5) + warmGyre + 0.04 * coast;
  float waterZone = smoothstep(-0.03, 0.04, thawVal);
  float iceCap = 1.0 - waterZone;

  float seaIceRidge = 1.0 - smoothstep(0.01, 0.06, abs(fbm4(pw * 11.5 + vec3(1.8, 3.2, 0.6))));
  float landH = hill * 1.45;
  float iceH = 0.025 + 0.022 * ridge - 0.045 * seaIceRidge;
  float h = mix(mix(0.0, iceH, iceCap), landH, landMask);

  return vec4(h, tectonic, landMask, thawVal);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = evalWorld(p, sun);
  float hC = macro.x;
  float tectonic = macro.y;
  float landMask = macro.z;
  float thawVal = macro.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalWorld(normalize(p + t1 * eps), sun).x;
  float h2 = evalWorld(normalize(p + t2 * eps), sun).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);

  float waterZone = smoothstep(-0.03, 0.04, thawVal);
  float openOcean = waterZone * (1.0 - landMask);
  vec3 nDetail = normalize(N - clampedGrad * (0.42 * (1.0 - 0.92 * openOcean)));

  // 高频地表与波纹噪点仅调反照率
  float grit = n3(p * 78.0) - 0.5;
  float micro = n3(p * 176.0) - 0.5;

  // 1) 深湛海洋与青绿岛弧浅海陆架（#458cd6）
  float coastalShelf = smoothstep(0.51, 0.59, tectonic) * (1.0 - landMask);
  float iceEdgeShelf = 1.0 - smoothstep(0.0, 0.14, abs(thawVal));
  float shallowFactor = sat(max(coastalShelf * 0.85, iceEdgeShelf * 0.55));

  vec3 abyssBlue = srgbToLin(vec3(0.025, 0.115, 0.285));
  vec3 deepCobalt = srgbToLin(vec3(0.065, 0.285, 0.545));
  vec3 shelfAqua = srgbToLin(vec3(0.11, 0.53, 0.62));
  vec3 seaCol = mix(abyssBlue, deepCobalt, smoothstep(0.24, 0.62, tectonic));
  seaCol = mix(seaCol, shelfAqua, shallowFactor * (0.58 + 0.26 * grit));

  // 2) 大陆岛弧地貌（M8V 光合深青苔原海岸 + 赤褐玄武高地 + 霜雪峰顶）
  vec3 mossCoast = srgbToLin(vec3(0.14, 0.24, 0.19));
  vec3 basaltPeak = srgbToLin(vec3(0.42, 0.30, 0.24));
  vec3 snowCrest = srgbToLin(vec3(0.84, 0.90, 0.95));
  vec3 rockCol = mix(mossCoast, basaltPeak, smoothstep(0.60, 0.76, tectonic));
  rockCol = mix(rockCol, snowCrest, smoothstep(0.77, 0.92, tectonic));
  rockCol *= 0.92 + 0.16 * grit + 0.08 * micro;

  // 3) 极地与背日海冰原（冰裂深蓝缝隙 + 银白海冰）
  float iceCap = 1.0 - waterZone;
  float iceLead = 1.0 - smoothstep(0.01, 0.052, abs(fbm4(p * 11.5 + vec3(1.8, 3.2, 0.6))));
  vec3 glacierSilver = srgbToLin(vec3(0.84, 0.92, 0.97));
  vec3 glacierBlue = srgbToLin(vec3(0.24, 0.52, 0.70));
  vec3 darkLead = srgbToLin(vec3(0.05, 0.16, 0.30));
  vec3 iceCol = mix(glacierBlue, glacierSilver, sat(0.42 + 0.50 * tectonic + 0.14 * grit));
  iceCol = mix(iceCol, darkLead, iceLead * 0.72);

  vec3 surfaceAlbedo = mix(mix(seaCol, iceCol, iceCap), rockCol, landMask * (1.0 - iceCap * 0.40));

  float mu = dot(N, sun);
  float smoothNdl = max(0.0, mu);
  float detailNdl = max(0.0, dot(nDetail, sun));
  float lambert = mix(smoothNdl, detailNdl, 0.72);
  float dayMask = smoothstep(-0.14, 0.20, mu);

  // M8V 超冷红矮星微暖照耀 + 宜居氮氧大气蓝青补光
  vec3 m8Star = srgbToLin(vec3(1.12, 0.84, 0.68));
  vec3 skyFill = srgbToLin(vec3(0.18, 0.36, 0.56)) * (0.045 + 0.11 * smoothstep(-0.35, 0.45, mu));
  vec3 nightIceGlow = srgbToLin(vec3(0.018, 0.048, 0.098)) * (0.35 + 0.65 * iceCap);

  vec3 groundCol = surfaceAlbedo * (nightIceGlow + skyFill + m8Star * lambert * dayMask * 1.08);

  // 开阔深蓝海洋镜面太阳耀斑
  vec3 halfVec = normalize(sun + toEye);
  float specBase = sat(dot(nDetail, halfVec));
  float glint = (0.36 * spow(specBase, 92.0) + 0.07 * spow(specBase, 14.0)) * openOcean * dayMask;
  groundCol += srgbToLin(vec3(1.0, 0.80, 0.62)) * glint;

  // 4) 潮汐锁定氮氧大气旋涡白云与极地锋面云系
  vec3 upAxis = abs(sun.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 east = normalize(cross(upAxis, sun));
  vec3 north = cross(sun, east);
  vec2 subSolar = vec2(dot(p, east), dot(p, north));
  float rEye = length(subSolar);
  float swirlA = 2.6 * exp(-rEye * 3.6) + uWeatherTime * 0.013;
  mat2 rot = mat2(cos(swirlA), sin(swirlA), -sin(swirlA), cos(swirlA));
  vec2 swirled = rot * subSolar;
  vec3 cloudP = vec3(swirled.x * 4.0, swirled.y * 4.0, mu * 3.4) + vec3(uWeatherTime * 0.009, 0.0, 0.0);

  float cMacro = n3(cloudP * 1.9);
  float cMid = fbm4(cloudP * 4.8 + cMacro * 1.6) + 0.5;
  float cFine = n3(cloudP * 14.5 + cMid * 1.3);
  float eyeWall = smoothstep(0.06, 0.22, rEye) * (1.0 - smoothstep(0.46, 0.95, rEye));
  float cyclone = smoothstep(0.47, 0.78, 0.50 * cMacro + 0.35 * cMid + 0.15 * cFine) * (0.26 + 0.74 * eyeWall);
  float bands = smoothstep(0.54, 0.80, cMid * 0.65 + cFine * 0.35) * smoothstep(-0.25, 0.45, mu);
  float cloudCov = sat(max(cyclone * 0.88, bands * 0.55) * (0.38 + 0.62 * waterZone));

  vec3 cloudLit = srgbToLin(vec3(0.98, 0.93, 0.88)) * (0.08 + 1.04 * smoothstep(-0.14, 0.62, mu));
  vec3 cloudShadow = srgbToLin(vec3(0.06, 0.12, 0.22));
  vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(-0.18, 0.32, mu));
  groundCol = mix(groundCol, cloudCol, cloudCov * 0.85);

  // 5) 氮氧大气天青瑞利散射临边 + 红矮星晨昏微霞
  float viewZ = sat(dot(N, toEye));
  float rim = 1.0 - viewZ;
  float rimPow = spow(rim, 3.0);
  vec3 limbBlue = srgbToLin(vec3(0.24, 0.62, 0.96));
  vec3 termCoral = srgbToLin(vec3(0.92, 0.48, 0.28));
  float termBand = exp(-sq(mu * 4.8));

  groundCol += limbBlue * rimPow * (0.08 + 0.78 * smoothstep(-0.24, 0.50, mu));
  groundCol += termCoral * termBand * (0.12 + 0.50 * sq(rim));

  gl_FragColor = vec4(max(groundCol, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1e 原生 07/09 真身球体 */
export function createTrappist1eOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1eOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'trappist-1e-native-globe';
  mesh.userData = {
    trappist1eNativeOrbit: true,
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
