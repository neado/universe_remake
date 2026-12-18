/**
 * 月球（Moon · id: 'moon'）太阳系原生 07+09 真身球体模块
 *
 * 科学写实级全程序化月球地貌：
 * - 正面标志性玄武岩月海群：风暴洋、雨海、澄海、静海、危海、丰富海、云海与湿海
 * - 背面崎岖明亮斜长岩高地 + 南极-艾特肯巨盆地（SPA）与东方海多环盆地
 * - 第谷（Tycho）、哥白尼（Copernicus）、开普勒、阿里斯塔克斯长放射纹年轻撞击坑与多尺度 3D 陨石坑群
 * - 无大气 Hapke/Lommel-Seeliger-like 清冷月面光学响应，严守 6 条 GLSL 铁律
 */

const NOISE_SIZE = 256;

function createRng(seed = 0x30041969) {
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
  const rand = createRng(0x30041969);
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
    s += a * (n3(p) - 0.5);
    p = p * 2.04 + vec3(7.1, 13.3, 5.9);
    a *= 0.52;
  }
  return s;
}

// 经度 0° 对齐正面中心 (+Z 朝外：lon=0 -> (0,0,1))
vec3 moonDir(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * sin(lon), sin(lat), cl * cos(lon));
}

// 计算月海盆地玄武岩覆盖遮罩（高填充低洼平地）
float mareBasin(vec3 p, float lonDeg, float latDeg, float rad, float warp, float edgeSharp) {
  vec3 c = moonDir(lonDeg, latDeg);
  float cosA = clamp(dot(p, c), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 1.45))) return 0.0;
  float ang = acos(cosA) + warp * rad;
  return 1.0 - smoothstep(rad * (1.0 - edgeSharp), rad * 1.06, ang);
}

// 计算带辐射亮纹的年轻标志性撞击坑 (deltaH, rayBright, floorDark)
vec3 evalRayCrater(vec3 p, float lonDeg, float latDeg, float rad, float rayReach, float rayAmp, float seed) {
  vec3 c = moonDir(lonDeg, latDeg);
  float cosA = clamp(dot(p, c), -1.0, 1.0);
  float maxAng = rad * rayReach;
  if (cosA < cos(min(3.14159, maxAng))) return vec3(0.0);

  vec3 up = abs(c.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, c));
  vec3 t2 = cross(c, t1);
  vec3 rel = p - c * cosA;
  float phi = atan(dot(rel, t2), dot(rel, t1)) + seed;

  float d = acos(cosA) / rad;
  float dh = 0.0;
  float ejecta = 0.0;
  float cFloor = 0.0;

  if (d < 1.65) {
    float rim = exp(-sq((d - 1.0) / 0.14));
    float bowl = sat((0.96 - d) * 2.4);
    float peak = exp(-sq(d / 0.18)) * 0.65;
    dh += rad * 1.6 * (0.42 * rim - 0.78 * bowl + peak);
    cFloor = bowl * 0.35;
    ejecta += 0.42 * rim + 0.25 * peak;
  }

  if (d > 0.90 && d < rayReach) {
    float lobes = spow(0.5 + 0.5 * sin(phi * 9.0 + 1.3 * sin(phi * 3.0) + seed), 2.5);
    float strands = spow(0.5 + 0.5 * cos(phi * 31.0 + 0.7 * sin(phi * 7.0)), 4.0);
    float reach = sat(1.0 - (d - 0.9) / (rayReach - 0.9));
    float falloff = spow(reach, 1.55);
    ejecta += rayAmp * falloff * (0.28 + 0.48 * lobes + 0.75 * strands);
  }

  return vec3(dh, ejecta, cFloor);
}

// 评估中低频月球地形 (height, mareMask, ejectaBright)
vec3 sampleLunarSurface(vec3 p) {
  float macro = fbm4(p * 3.2);
  float mid = fbm4(p * 9.5 + vec3(3.1, 1.7, 5.3));
  float warp = 0.22 * macro + 0.09 * mid;

  // 正面八大月海联合遮罩
  float m = 0.0;
  m = max(m, mareBasin(p, -42.0, 18.0, 0.52, warp, 0.35));      // 风暴洋北
  m = max(m, mareBasin(p, -34.0, -5.0, 0.36, warp * 0.9, 0.35)); // 风暴洋南/知海
  m = max(m, mareBasin(p, -16.0, 33.0, 0.33, warp * 0.6, 0.25)); // 雨海
  m = max(m, mareBasin(p, 18.0, 28.0, 0.21, warp * 0.5, 0.22));  // 澄海
  m = max(m, mareBasin(p, 31.0, 8.0, 0.24, warp * 0.7, 0.28));   // 静海
  m = max(m, mareBasin(p, 49.0, -4.0, 0.22, warp * 0.7, 0.28));  // 丰富海
  m = max(m, mareBasin(p, 34.0, -15.0, 0.14, warp * 0.5, 0.22)); // 酒海
  m = max(m, mareBasin(p, 59.0, 17.0, 0.135, warp * 0.35, 0.18));// 危海（独立深海）
  m = max(m, mareBasin(p, -16.0, -21.0, 0.19, warp * 0.6, 0.25));// 云海
  m = max(m, mareBasin(p, -38.0, -24.0, 0.14, warp * 0.4, 0.22));// 湿海
  // 背面东方海与南极-艾特肯深邃暗区
  m = max(m, mareBasin(p, -93.0, -19.0, 0.17, warp * 0.4, 0.20) * 0.78);
  m = max(m, mareBasin(p, 180.0, -53.0, 0.54, warp * 0.8, 0.42) * 0.58);

  // 月海低洼平坦（抑制中频高地起伏）
  float highlandH = 0.085 * macro + 0.038 * mid;
  float h = highlandH * (1.0 - 0.72 * m) - 0.055 * m;

  // 3D 多尺度陨石坑场（月海区坑密度与深浅自然较低）
  float craterBright = 0.0;
  float craterDensity = mix(1.0, 0.45, m);
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.5 : 19.0;
    float wt = (oct == 0 ? 0.095 : 0.042) * craterDensity;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.36) {
      vec3 off = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 71.9)) * 0.46 + 0.27;
      float d = length(cf - off) / (0.14 + 0.13 * fract(rv * 19.3));
      if (d < 1.38) {
        float rim = exp(-sq((d - 1.0) / 0.14));
        float bowl = sat((0.95 - d) * 2.4);
        h += wt * (0.42 * rim - 0.78 * bowl);
        craterBright += wt * 1.4 * rim;
      }
    }
  }

  // 4 座著名长放射纹年轻大坑：第谷、哥白尼、开普勒、阿里斯塔克斯
  vec3 tycho = evalRayCrater(p, -11.2, -43.3, 0.045, 16.0, 0.85, 0.8);
  vec3 copern = evalRayCrater(p, -20.0, 9.7, 0.050, 9.0, 0.78, 2.3);
  vec3 kepler = evalRayCrater(p, -38.0, 8.1, 0.025, 8.5, 0.65, 4.1);
  vec3 arist = evalRayCrater(p, -47.4, 23.7, 0.024, 6.0, 0.82, 5.4);

  h += tycho.x + copern.x + kepler.x + arist.x;
  float ejecta = sat(craterBright + tycho.y + copern.y + kepler.y + arist.y);
  return vec3(h, m, ejecta);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 surf = sampleLunarSurface(p);
  float hC = surf.x;
  float mare = surf.y;
  float ejecta = surf.z;

  // 柔和限幅切线梯度的陨坑与山脉微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.004;
  float h1 = sampleLunarSurface(normalize(p + t1 * eps)).x;
  float h2 = sampleLunarSurface(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.55);

  // 高频月壤粉尘颗粒只调反照率，不进入法线求导
  float regolith = (n3(p * 88.0) - 0.5) * 0.08 + (n3(p * 190.0) - 0.5) * 0.045;

  // 科学月表反照率对比：暗冷玄武月海 vs 明亮斜长高地 vs 鲜白溅射纹
  vec3 mareDark = srgbToLin(vec3(0.205, 0.215, 0.238));
  vec3 highlandBright = srgbToLin(vec3(0.715, 0.695, 0.665));
  vec3 freshEjecta = srgbToLin(vec3(0.94, 0.93, 0.90));

  vec3 albedo = mix(highlandBright, mareDark, sat(mare));
  albedo *= clamp(0.94 + regolith + 0.16 * (n3(p * 11.0) - 0.5), 0.72, 1.18);
  albedo = mix(albedo, freshEjecta, sat(ejecta * 0.88));

  // 无大气 Hapke/Lommel-Seeliger-like 柔和月表明暗与轻微冲日增强
  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.07, mu);

  float viewZ = sat(dot(N, toEye));
  float opp = spow(sat(0.5 + 0.5 * dot(sun, toEye)), 4.0);
  float lommel = 1.0 / max(0.42, viewZ + incidence * 0.85);

  vec3 sunWhite = srgbToLin(vec3(1.02, 1.00, 0.96));
  vec3 earthshineNight = srgbToLin(vec3(0.018, 0.024, 0.036));
  vec3 col = albedo * (earthshineNight + sunWhite * (1.06 + 0.24 * opp) * spow(incidence, 0.72) * mix(1.0, lommel, 0.35));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建太阳系月球 (moon) 原生 07/09 真身球体 */
export function createSolarMoonGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarMoonGlobe: invalid radius ${radius}`);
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
  mesh.name = 'solar-moon-native-globe';
  mesh.userData = {
    solarMoonNative: true,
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
