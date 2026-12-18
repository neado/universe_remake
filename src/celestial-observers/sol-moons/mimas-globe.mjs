/**
 * 土卫一米玛斯（Mimas · id: 'mimas'）太阳系原生 07+09 真身球体模块
 *
 * 科学写实级土卫一「死星」地貌：
 * - 招牌巨型「赫歇尔（Herschel）」撞击盆地：占球体约 1/3 直径，拥有深凹碗底、清晰阶梯内壁、高耸中央峰及抹平内部旧坑特征
 * - 全星饱和叠加的中大尺度冰岩撞击坑群，呈硬朗冷峻的银灰白色水冰表面
 * - 严守 6 条 GLSL 铁律，无保留字冲突、无片元 modelMatrix、无高频法线噪点
 */

const NOISE_SIZE = 256;

function createRng(seed = 0x31345001) {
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
  const rand = createRng(0x31345001);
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

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.54;
  for (int i = 0; i < 3; i++) {
    s += a * (n3(p) - 0.5);
    p = p * 2.04 + vec3(5.3, 11.7, 3.1);
    a *= 0.52;
  }
  return s;
}

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * sin(lon), sin(lat), cl * cos(lon));
}

// 评估饱和撞击坑网的独立大/中坑
float evalNamedCrater(vec3 p, float lonDeg, float latDeg, float rad, float peakScale) {
  vec3 c = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = clamp(dot(p, c), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 1.45))) return 0.0;
  float d = acos(cosA) / rad;
  float rim = exp(-sq((d - 1.0) / 0.14));
  float bowl = sat((0.96 - d) * 2.4);
  float pk = peakScale > 0.01 ? exp(-sq(d / 0.20)) * peakScale : 0.0;
  return rad * 0.45 * (0.42 * rim - 0.78 * bowl + pk);
}

// 评估赫歇尔巨型死星盆地及全星饱和坑面 (height, herschelRimAndPeak, troughShadow)
vec3 sampleMimasSurface(vec3 p) {
  float mid = fbm3(p * 4.5);
  float h = 0.024 * mid;
  float rimBoost = 0.0;
  float bowlDepth = 0.0;

  // 赫歇尔（Herschel）巨盆：放置于易观察正面 (+24° lon, +4° lat)，半径 ~0.56 rad（约占球直径 1/3）
  vec3 herschelC = dirFromLonLatDeg(24.0, 4.0);
  float cosH = clamp(dot(p, herschelC), -1.0, 1.0);
  float dH = acos(cosH) / 0.56;
  float insideHerschel = smoothstep(0.95, 1.18, dH); // 1 表示在赫歇尔外，0 表示坑内（抹平旧坑）

  // 1) 外部密布饱和中大撞击坑场（被赫歇尔抹平遮罩掩蔽）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 6.2 : 14.5;
    float wt = (oct == 0 ? 0.078 : 0.036) * insideHerschel;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 43758.5453);
    if (rv > 0.22) {
      vec3 off = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.1)) * 0.42 + 0.29;
      float d = length(cf - off) / (0.17 + 0.14 * fract(rv * 23.1));
      if (d < 1.38) {
        float rm = exp(-sq((d - 1.0) / 0.15));
        float bl = sat((0.95 - d) * 2.3);
        h += wt * (0.45 * rm - 0.80 * bl);
        rimBoost = max(rimBoost, rm * insideHerschel * 0.55);
      }
    }
  }

  // 数座著名伴生中型大坑（Arthur, Morgan, Palomides 位置分布参考）
  h += insideHerschel * evalNamedCrater(p, -45.0, -35.0, 0.19, 0.35);
  h += insideHerschel * evalNamedCrater(p, -108.0, 22.0, 0.21, 0.40);
  h += insideHerschel * evalNamedCrater(p, 138.0, -18.0, 0.18, 0.32);
  h += insideHerschel * evalNamedCrater(p, -28.0, 48.0, 0.15, 0.25);

  // 2) 叠加上核心特征「死星」赫歇尔巨盆（宽厚台阶壁 + 高耸中央峰）
  if (dH < 1.48) {
    vec3 up = abs(herschelC.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(up, herschelC));
    vec3 t2 = cross(herschelC, t1);
    vec3 rel = p - herschelC * cosH;
    float ang = atan(dot(rel, t2), dot(rel, t1));
    float uH = dH * (1.0 + 0.018 * sin(5.0 * ang) + 0.012 * cos(11.0 * ang + 1.2));

    float hRim = exp(-sq((uH - 1.0) / 0.12));
    float hBowl = sat((0.97 - uH) * 2.4);
    float hTerrace = 0.025 * sin(uH * 36.0) * exp(-sq((uH - 0.80) / 0.14));
    float hPeak = exp(-sq(uH / 0.18)) * 0.88;

    h = mix(h, 0.0, hBowl * 0.65);
    h += 0.22 * (0.48 * hRim - 0.85 * hBowl + hPeak + hTerrace);
    rimBoost = max(rimBoost, sat(hRim * 0.85 + hPeak * 0.72));
    bowlDepth = sat(hBowl * (1.0 - hPeak));
  }

  return vec3(h, sat(rimBoost), bowlDepth);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 mi = sampleMimasSurface(p);
  float hC = mi.x;
  float rimBoost = mi.y;
  float bowlDepth = mi.z;

  // 柔和限幅切线梯度的立体冰坑法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0044;
  float h1 = sampleMimasSurface(normalize(p + t1 * eps)).x;
  float h2 = sampleMimasSurface(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.56);

  // 高频霜石粉粒只调反照率
  float grit = (n3(p * 86.0) - 0.5) * 0.07;

  vec3 midIceGrey = srgbToLin(vec3(0.56, 0.58, 0.61));
  vec3 deepBowlGrey = srgbToLin(vec3(0.36, 0.38, 0.42));
  vec3 brightFrostRim = srgbToLin(vec3(0.84, 0.86, 0.88));

  vec3 albedo = mix(midIceGrey, deepBowlGrey, bowlDepth * 0.52);
  albedo *= clamp(0.95 + grit + 0.14 * (n3(p * 9.0) - 0.5), 0.78, 1.15);
  albedo = mix(albedo, brightFrostRim, sat(rimBoost * 0.65));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.09, 0.07, mu);

  // 卡西尼号冷清银白土卫光
  vec3 saturnSun = srgbToLin(vec3(1.00, 0.98, 0.95));
  vec3 nightIce = srgbToLin(vec3(0.022, 0.025, 0.032));
  vec3 col = albedo * (nightIce + saturnSun * 1.06 * spow(lit, 0.75));

  // 微弱土星冷蓝反照光补充暗面立体度
  float viewZ = sat(dot(N, toEye));
  col += srgbToLin(vec3(0.03, 0.04, 0.06)) * spow(1.0 - viewZ, 3.5);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建土卫一米玛斯 (mimas) 原生 07/09 真身球体 */
export function createSolarMimasGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarMimasGlobe: invalid radius ${radius}`);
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
  mesh.name = 'solar-mimas-native-globe';
  mesh.userData = {
    solarMimasNative: true,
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
