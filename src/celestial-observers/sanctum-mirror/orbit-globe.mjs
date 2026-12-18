/**
 * 水镜圣殿海洋星（sanctum-mirror）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/sanctum-mirror/index.js`：
 * - 解析海洋与环礁岛屿高度场（wet < 1.12），深湛蓝静谧洋面搭配翠碧珊瑚浅滩环礁与翠绿岛陆
 * - 招牌静止水镜太阳高光耀斑（half-vector 镜面光泽响应），配极轻盈薄云缕与晴空蔚蓝瑞利散射临边
 * - 严守 6 条 GLSL 铁律，无保留字冲突、无片元 modelMatrix、无 DOM/外部贴图依赖
 */

const SYSTEM_ID = 'elysian-sanctum';
const BODY_ID = 'sanctum-mirror';
const ROUTE_ID = 'atlas-orbit:sanctum-mirror';
const NOISE_SIZE = 256;

function createRng(seed = 0x5ab8eb) {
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
  const rand = createRng(0x5ab8eb);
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
 * 判断当前 07/09 目标是否为水镜圣殿海洋星（sanctum-mirror）。
 */
export function isSanctumMirrorOrbit(target, state) {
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

// 严格对齐 sanctum-mirror/index.js L15-20 解析海陆函数 ocean(x,y,z)
float oceanField(vec3 p) {
  float a = sin(5.5 * p.x + 1.9 * p.z + 0.65 * sin(4.0 * p.y + 2.0 * p.z));
  float b = cos(8.0 * p.y - 3.0 * p.z + 1.6 * sin(3.0 * p.x));
  float twist = 0.6 * sin(7.0 * p.x - 5.0 * p.y) + 0.4 * cos(6.0 * p.y + 2.0 * p.z);
  return a + 0.77 * b
    + 0.32 * sin(14.0 * p.x + 11.0 * p.y + 8.0 * p.z + 2.0 * twist)
    + 0.22 * cos(20.0 * p.y - 16.0 * p.x + 3.0 * twist)
    + 0.06 * (n3(p * 26.0) - 0.5);
}

// 中低频海陆高差供柔和法线使用
float landReliefHeight(vec3 p) {
  float g = oceanField(p);
  float isLand = smoothstep(1.06, 1.24, g);
  float swirl = 1.4 * sin(7.0 * p.x + 5.0 * p.y) + 0.8 * cos(12.0 * p.y - 4.0 * p.z);
  float ridge = 0.50 + 0.29 * cos(19.0 * p.x - 22.0 * p.y + 10.0 * p.z + swirl);
  return isLand * (0.04 + 0.035 * ridge + 0.03 * (g - 1.12));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float g = oceanField(p);
  float isWet = step(g, 1.12);
  float coast = isWet * exp(-sq(g - 1.12) / 0.018);

  // 柔和限幅切线微法线，凸显海岛山脊与水镜微澜
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0045;
  float hC = landReliefHeight(p);
  float h1 = landReliefHeight(normalize(p + t1 * eps));
  float h2 = landReliefHeight(normalize(p + t2 * eps));
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.2) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.42);
  // 静止海洋保持近球面高光，仅混入 4% 柔和微浪
  vec3 nSea = normalize(mix(N, nDetail, 0.12));

  float swirl = 1.4 * sin(7.0 * p.x + 5.0 * p.y) + 0.8 * cos(12.0 * p.y - 4.0 * p.z);
  float mids = 0.50 + 0.26 * cos(15.0 * p.x + 20.0 * p.y + 8.0 * p.z + swirl)
    + 0.15 * cos(38.0 * p.y - 22.0 * p.x + swirl * 2.0);
  float ridge = 0.50 + 0.29 * cos(23.0 * p.x - 26.0 * p.y + 12.0 * p.z + swirl)
    + 0.21 * cos(48.0 * p.x + 42.0 * p.y + 2.0 * swirl);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(mix(nSea, nDetail, 1.0 - isWet), sun));
  float smoothNdl = max(0.0, mu);
  float nd = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.12, 0.08, mu);
  float tint = spow(nd, 0.73);
  float darkness = 0.09 + 0.91 * tint;

  float viewN = sat(dot(N, toEye));
  float edge = spow(1.0 - viewN, 3.6);

  // 高斯水镜太阳耀斑（对应 index.js specularLobe，roughness ~ 0.22）
  vec3 halfVec = normalize(sun + toEye);
  float cosDev = clamp(dot(nSea, halfVec), -1.0, 1.0);
  float sigma = 0.132; // ~(7.5°) 丝滑静止镜面闪光角半径
  float devAng = acos(cosDev);
  float gloss = isWet * step(0.0, mu) * exp(-0.5 * sq(devAng / sigma)) * 0.85 * sqrt(max(nd, 0.0));

  // 海面 / 浅礁 / 岛陆原色完全对应 sanctum-mirror/index.js L38-46
  vec3 seaCol = srgbToLin(vec3(
    (4.0 + 15.0 * mids + 7.0 * ridge) / 255.0,
    (34.0 + 28.0 * mids + 49.0 * coast) / 255.0,
    (74.0 + 42.0 * mids + 85.0 * coast) / 255.0
  ));
  vec3 landCol = srgbToLin(vec3(
    (31.0 + 29.0 * ridge) / 255.0,
    (70.0 + 32.0 * ridge) / 255.0,
    (54.0 + 32.0 * ridge) / 255.0
  ));

  vec3 surfaceCol = mix(landCol, seaCol, isWet) * darkness;
  vec3 glossCol = srgbToLin(vec3(228.0, 206.0, 171.0) / 255.0) * gloss;

  // 轻盈稀薄高空卷云缕（保持清晰镜面视野）
  vec3 cloudPos = p + vec3(uWeatherTime * 0.01, 0.0, 0.0);
  float cWave = n3(cloudPos * 5.0) * 0.65 + n3(cloudPos * 14.0 + vec3(2.1, 4.7, 1.3)) * 0.35;
  float thinCloud = smoothstep(0.58, 0.86, cWave) * 0.28 * (0.15 + 0.85 * tint);
  vec3 col = mix(surfaceCol, srgbToLin(vec3(0.95, 0.98, 1.0)), thinCloud) + glossCol;

  // 清澈蔚蓝大气临边瑞利散射
  vec3 atmoSea = srgbToLin(vec3(12.0, 41.0, 77.0) / 255.0);
  vec3 atmoLand = srgbToLin(vec3(11.0, 37.0, 50.0) / 255.0);
  col += mix(atmoLand, atmoSea, isWet) * edge * (0.35 + 1.25 * smoothstep(-0.25, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建水镜圣殿海洋星 (sanctum-mirror) 原生 07/09 真身球体 */
export function createSanctumMirrorOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSanctumMirrorOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'sanctum-mirror-native-globe';
  mesh.userData = {
    sanctumMirrorNativeOrbit: true,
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
