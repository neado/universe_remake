/**
 * Cygnus c（cygnus-c · 天鹅座密近双星虚构双辉潮汐海星）原生 07+09 真身球体模块
 *
 * 严格依据 `src/data/star-systems-catalog.js` Cygnus c 设定（0x5292d4 / 26°C / 双日交替高湿氮氧云海）：
 * - 辽阔湛蓝深海潮汐洋面搭配弧形群岛礁盘与泡沫碎浪带
 * - 高湿旋涡热带气旋与半透明双层氮氧云系，配合大洋镜面波光耀斑
 * - 双日交替双辉效果（蓝白主照 + 暮线微暖吸积绯橙伴照），严守 6 条 GLSL 铁律
 */

const SYSTEM_ID = 'cygnus-binary';
const BODY_ID = 'cygnus-c';
const ROUTE_ID = 'atlas-orbit:cygnus-c';
const NOISE_SIZE = 256;

function createRng(seed = 0xc76c03) {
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
  const rand = createRng(0xc76c03);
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
 * 判断当前 07/09 目标是否为天鹅座预设行星 Cygnus c（cygnus-c）。
 */
export function isCygnusCOrbit(target, state) {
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
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * (n3(p) - 0.5);
    p = p * 2.05 + vec3(7.1, 13.3, 5.9);
    a *= 0.52;
  }
  return s;
}

// 评估潮汐群岛陆地地形高度
float islandHeight(vec3 p) {
  float plate = fbm4(p * 2.9 + vec3(3.1, 1.7, 5.3));
  float ridge = fbm4(p * 9.5 + vec3(plate * 1.8));
  float elev = plate * 1.35 + 0.45 * ridge;
  return max(0.0, elev - 0.14);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float hC = islandHeight(p);
  float isLand = smoothstep(0.01, 0.04, hC);
  float shallow = exp(-sq((hC - 0.005) / 0.038)) * (1.0 - isLand);

  // 潮汐碎浪带（绕赤道与岛礁周围的泡沫条纹）
  float tideBand = exp(-sq(p.y / 0.42)) * (0.5 + 0.5 * sin(p.x * 14.0 + p.z * 14.0 + fbm4(p * 5.0) * 6.0));
  float foam = sat(shallow * 0.8 + 0.25 * tideBand * smoothstep(0.35, 0.72, 0.5 + fbm4(p * 18.0)));

  // 柔和限幅切线微法线（只针对陆地与浅海低频起伏）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0045;
  float h1 = islandHeight(normalize(p + t1 * eps));
  float h2 = islandHeight(normalize(p + t2 * eps));
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  vec3 nLand = normalize(N - clampedGrad * 0.55);
  vec3 nSea = normalize(mix(N, nLand, 0.08));

  // 海色与岛屿色（对齐目录 0x5292d4 湛蓝潮汐海）
  vec3 abyssSea = srgbToLin(vec3(0.042, 0.145, 0.34));
  vec3 midOcean = srgbToLin(vec3(0.115, 0.365, 0.625));
  vec3 shoalAqua = srgbToLin(vec3(0.24, 0.72, 0.80));
  vec3 foamWhite = srgbToLin(vec3(0.84, 0.94, 0.98));

  float seaDepth = sat(0.5 + fbm4(p * 5.2));
  vec3 seaCol = mix(abyssSea, midOcean, seaDepth);
  seaCol = mix(seaCol, shoalAqua, shallow * 0.85);
  seaCol = mix(seaCol, foamWhite, foam * 0.36);

  vec3 landGreen = mix(
    srgbToLin(vec3(0.13, 0.30, 0.24)),
    srgbToLin(vec3(0.42, 0.48, 0.35)),
    sat(hC * 4.2)
  );
  vec3 ground = mix(seaCol, landGreen, isLand);

  // 高湿氮氧双旋气旋云系
  vec3 drift = vec3(uWeatherTime * 0.015, 0.0, -uWeatherTime * 0.01);
  float cFold = fbm4(p * 3.6 + drift);
  float cWisp = fbm4(vec3(p.x * 8.0 + cFold * 2.5, p.y * 14.0, p.z * 8.0) + drift * 1.4);
  float clouds = smoothstep(0.06, 0.38, cFold * 0.6 + cWisp * 0.7 + 0.14 * abs(p.y));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(mix(nSea, nLand, isLand), sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.08, mu);

  // 伴星暖红辉光从相对偏侧方向微弱映照晨昏边缘（双日交替特性）
  vec3 companionDir = normalize(cross(sun, vec3(0.0, 1.0, 0.0)) + vec3(0.2, 0.3, -0.4));
  float compMu = max(0.0, dot(N, companionDir));
  float compSide = smoothstep(0.1, 0.85, compMu) * (1.0 - smoothstep(-0.1, 0.45, mu));

  float viewN = sat(dot(N, toEye));
  vec3 halfVec = normalize(sun + toEye);
  float oceanGloss = (1.0 - isLand) * (1.0 - clouds * 0.8) * spow(sat(dot(nSea, halfVec)), 48.0) * smoothstep(-0.05, 0.15, mu);

  vec3 primaryLight = srgbToLin(vec3(0.92, 0.98, 1.08));
  vec3 companionTint = srgbToLin(vec3(0.95, 0.42, 0.25));
  vec3 cloudTint = srgbToLin(vec3(0.94, 0.97, 1.0));

  vec3 surf = mix(ground, cloudTint, clouds * 0.82);
  vec3 col = surf * (srgbToLin(vec3(0.035, 0.065, 0.13)) + primaryLight * (0.04 + 1.05 * lit) + companionTint * (0.28 * compSide));
  col += primaryLight * (0.35 * oceanGloss);

  // 潮湿大气晴蓝 + 双辉边晕
  float rim = spow(1.0 - viewN, 3.2);
  vec3 atmoBlue = srgbToLin(vec3(0.24, 0.62, 0.96));
  col += mix(atmoBlue, companionTint, 0.35 * compSide) * rim * (0.22 + 0.72 * smoothstep(-0.3, 0.45, max(mu, compMu * 0.6)));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cygnus c (cygnus-c) 原生 07/09 真身球体 */
export function createCygnusCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusCOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'cygnus-c-native-globe';
  mesh.userData = {
    cygnusCNativeOrbit: true,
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
