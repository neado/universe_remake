/**
 * 木卫二欧罗巴（Europa · id: 'europa'）太阳系原生 07+09 真身球体模块
 *
 * 科学写实级木卫二冰壳地貌：
 * - 高反照率乳白—淡青平滑水冰平原（极低大尺度起伏、极少年轻撞击坑含 Pwyll 暗红心亮环坑）
 * - 纵横交错的大圆/小圆红褐双脊线带（Lineae：中心红褐暗槽配两侧亮青白抬升双脊）
 * - 康纳马拉混沌（Conamara Chaos）及 Thera/Thrace 碎冰混沌基质斑块
 * - 严守 6 条 GLSL 铁律，无保留字冲突与高频法线噪点
 */

const NOISE_SIZE = 256;

function createRng(seed = 0xe404ba2) {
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
  const rand = createRng(0xe404ba2);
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
    p = p * 2.03 + vec3(9.1, 3.7, 15.3);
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

// 评估单条欧罗巴双脊线带：返回 vec2(高度隆起/凹槽, 红褐杂染色强度)
vec2 evalLinea(vec3 p, vec3 planeNormal, float offset, float width, float warp) {
  float d = abs(dot(p, planeNormal) + offset + warp);
  float u = d / width;
  if (u > 2.2) return vec2(0.0);
  // 中心暗沟 + 两侧对称双脊
  float trough = exp(-sq(u / 0.34));
  float ridgePair = exp(-sq((u - 0.72) / 0.32));
  float halo = exp(-sq(u / 1.45)) * 0.45;
  return vec2(0.018 * ridgePair - 0.012 * trough, sat(0.85 * trough + halo));
}

// 采样中低频欧罗巴冰壳地貌 (height, ochreLinea, chaosMatrix, brightIceMask)
vec4 sampleEuropaIce(vec3 p) {
  float warpLo = fbm4(p * 3.1) * 0.085;
  float warpMd = fbm4(p * 10.5 + vec3(2.3)) * 0.025;
  float w1 = warpLo + warpMd;
  float w2 = -warpLo * 0.75 + warpMd * 1.1;

  // 12 条大圆与小圆弧交织构造全球双脊网络 (Lineae)
  vec2 lAcc = vec2(0.0);
  vec2 l1 = evalLinea(p, normalize(vec3(0.42, 0.86, 0.29)), -0.05, 0.026, w1);
  vec2 l2 = evalLinea(p, normalize(vec3(-0.74, 0.62, 0.26)), 0.14, 0.024, w2);
  vec2 l3 = evalLinea(p, normalize(vec3(0.18, -0.58, 0.79)), -0.22, 0.022, w1 * 0.8);
  vec2 l4 = evalLinea(p, normalize(vec3(0.88, -0.31, -0.36)), 0.08, 0.025, w2 * 0.9);
  vec2 l5 = evalLinea(p, normalize(vec3(-0.35, -0.78, -0.52)), 0.28, 0.020, w1 * 0.7);
  vec2 l6 = evalLinea(p, normalize(vec3(0.61, 0.48, -0.63)), -0.31, 0.019, w2 * 0.85);
  vec2 l7 = evalLinea(p, normalize(vec3(-0.56, 0.16, 0.81)), 0.36, 0.018, warpMd);
  vec2 l8 = evalLinea(p, normalize(vec3(0.24, 0.43, -0.87)), 0.12, 0.017, w1 * 0.6);
  vec2 l9 = evalLinea(p, normalize(vec3(-0.86, -0.49, 0.14)), -0.18, 0.016, w2 * 0.7);
  vec2 l10 = evalLinea(p, normalize(vec3(0.12, -0.94, 0.31)), 0.44, 0.018, warpLo * 0.5);

  lAcc.x = l1.x + l2.x + l3.x + l4.x + l5.x + l6.x + l7.x + l8.x + l9.x + l10.x;
  lAcc.y = max(max(max(l1.y, l2.y), max(l3.y, l4.y)), max(max(l5.y, l6.y), max(max(l7.y, l8.y), max(l9.y, l10.y))));

  // 细小三波段带状交叉纹（Bands）
  float bandWave = exp(-sq((abs(fbm4(p * 6.5 + vec3(w1 * 3.0)) - 0.05) - 0.02) / 0.022));
  lAcc.y = max(lAcc.y, bandWave * 0.48);

  // 康纳马拉混沌区（Conamara Chaos）与 Thrace/Thera 斑块：红褐基质嵌漂浮碎冰块
  vec3 cConamara = dirFromLonLatDeg(-87.0, 9.0);
  vec3 cThera = dirFromLonLatDeg(42.0, -38.0);
  vec3 cThrace = dirFromLonLatDeg(172.0, -45.0);
  float mCon = 1.0 - smoothstep(0.08, 0.21, acos(clamp(dot(p, cConamara), -1.0, 1.0)) + w1 * 0.35);
  float mThe = 1.0 - smoothstep(0.06, 0.16, acos(clamp(dot(p, cThera), -1.0, 1.0)) + w2 * 0.3);
  float mThr = 1.0 - smoothstep(0.06, 0.15, acos(clamp(dot(p, cThrace), -1.0, 1.0)) + w1 * 0.25);
  float chaosZone = sat(max(mCon, max(mThe, mThr)));

  float iceRafts = smoothstep(0.32, 0.65, n3(p * 24.0 + vec3(warpLo * 4.0)));
  float chaosMatrix = chaosZone * (1.0 - 0.72 * iceRafts);

  // 唯一显眼的年轻放射撞击坑 Pwyll（中心暗红物质 + 亮白冰屑射线）
  vec3 pwyllC = dirFromLonLatDeg(-89.0, -25.0);
  float pwCos = clamp(dot(p, pwyllC), -1.0, 1.0);
  float pwD = acos(pwCos) / 0.042;
  float pwFloor = pwD < 1.0 ? sat((0.92 - pwD) * 2.5) : 0.0;
  float pwRay = (pwD > 0.9 && pwD < 6.5) ? spow(sat(1.0 - (pwD - 0.9) / 5.6), 1.6) * 0.65 : 0.0;

  float h = 0.012 * warpLo + 0.008 * warpMd + lAcc.x + chaosZone * (0.012 * iceRafts - 0.008) - 0.018 * pwFloor;
  float brightIce = sat(0.85 - 0.12 * chaosMatrix + pwRay);
  return vec4(h, sat(lAcc.y + 0.45 * pwFloor), chaosMatrix, brightIce);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 eu = sampleEuropaIce(p);
  float hC = eu.x;
  float lineaStr = eu.y;
  float chaosMat = eu.z;
  float brightIce = eu.w;

  // 柔和限幅切线梯度的双脊立体法线（欧罗巴整体极为平坦，微凸双脊细腻可见）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = sampleEuropaIce(normalize(p + t1 * eps)).x;
  float h2 = sampleEuropaIce(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.15) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.46);

  // 高频霜晶微粒仅调反照率
  float microFrost = (n3(p * 78.0) - 0.5) * 0.06;

  // 欧罗巴标志性纯净乳白淡青冰原 vs 赭红硫酸盐/卤水红褐双脊裂纹
  vec3 pureFrost = srgbToLin(vec3(0.91, 0.945, 0.955));
  vec3 paleCyanIce = srgbToLin(vec3(0.76, 0.87, 0.91));
  vec3 ochreLinea = srgbToLin(vec3(0.56, 0.34, 0.24));
  vec3 rustChaos = srgbToLin(vec3(0.45, 0.24, 0.16));

  vec3 iceBase = mix(paleCyanIce, pureFrost, sat(brightIce + microFrost));
  vec3 albedo = mix(iceBase, ochreLinea, sat(lineaStr * 0.78));
  albedo = mix(albedo, rustChaos, sat(chaosMat * 0.82));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.07, mu);

  float viewN = sat(dot(N, toEye));
  float iceGlint = spow(sat(dot(nDetail, normalize(sun + toEye))), 22.0) * 0.10 * (1.0 - chaosMat * 0.7);

  vec3 nightIce = srgbToLin(vec3(0.022, 0.032, 0.048));
  vec3 col = albedo * (nightIce + vec3(1.04) * spow(lit, 0.76)) + srgbToLin(vec3(0.86, 0.94, 1.0)) * iceGlint * lit;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫二欧罗巴 (europa) 原生 07/09 真身球体 */
export function createSolarEuropaGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarEuropaGlobe: invalid radius ${radius}`);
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
  mesh.name = 'solar-europa-native-globe';
  mesh.userData = {
    solarEuropaNative: true,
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
