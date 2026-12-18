/**
 * Sirius B（sirius-b-dwarf · 天狼星 B 25,200 K 致密氢大气白矮星伴星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（25200 °C, 350000 G, 白矮星氢大气）
 * 与 `src/scene/outer-worlds.js`（uType == 12 白矮星着色模型）：
 * - 全角度高亮度自发光光球（不随单侧太阳方向变暗成夜面）：致密氢大气高密度对流米粒组织与等离子丝缕
 * - 物理临边昏暗（limb darkening）：球心耀眼炽蓝白（vec3(1.52, 1.80, 2.38)）平滑过渡至致密钴蓝边缘
 * - 边缘电离氢电晕辉光（蓝紫高能电晕晕边），256×256 (37, 17) 对齐切片噪声与 `uWeatherTime` 缓慢翻涌
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-b-dwarf';
const ROUTE_ID = 'atlas-orbit:sirius-b-dwarf';
const NOISE_SIZE = 256;

function createRng(seed = 0x53495242) {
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
  const rand = createRng(0x53495242);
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
 * 判断当前 07/09 目标是否为天狼星伴星 Sirius B 白矮星（sirius-b-dwarf）。
 */
export function isSiriusBDwarfOrbit(target, state) {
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
    p = p * 2.07 + vec3(13.1, 7.3, 19.7);
    a *= 0.52;
  }
  return s;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 toEye = normalize(vLocalToEye);
  vec3 sun = normalize(vLocalSun);

  float facing = sat(dot(N, toEye));
  float tClock = uWeatherTime * 0.022;

  // 25,200 K 致密氢大气白矮星等离子光球对流米粒与磁流丝带
  float macroFlow = fbm4(p * 6.5 + vec3(tClock, -tClock * 0.7, tClock * 0.4)) + 0.5;
  float granules = n3(p * 38.0 + macroFlow * 1.8 + vec3(tClock * 1.4));
  float fineCells = n3(p * 96.0 + granules * 0.75 - vec3(tClock * 2.1));
  float veil = n3(p * 18.0 + fineCells * 0.45 + vec3(-tClock * 0.8));

  // 致密氢对流胞亮斑（中心偏炙亮等离子流）
  float convection = sat(0.58 + 0.36 * veil + 0.28 * granules + 0.14 * fineCells);
  float hotCore = smoothstep(0.68, 0.96, convection);

  // 强物理临边昏暗（25,000 K 中心耀眼蓝白 -> 边缘深邃钴蓝）
  float limbDark = spow(facing, 0.62);
  vec3 edgeCobalt = vec3(0.088, 0.265, 0.720);
  vec3 midAzure = vec3(0.520, 0.840, 1.380);
  vec3 centerWhite = vec3(1.540, 1.820, 2.380);

  vec3 photosphere = mix(edgeCobalt, midAzure, smoothstep(0.0, 0.52, limbDark));
  photosphere = mix(photosphere, centerWhite, smoothstep(0.42, 1.0, limbDark));
  photosphere *= convection;
  photosphere += vec3(0.45, 0.65, 0.98) * hotCore * (0.45 + 0.55 * limbDark);

  // 致密氢大气电离紫蓝电晕边缘辉光（始终全角度自发光，不因背光熄灭）
  float rim = 1.0 - facing;
  float coronaRim = spow(rim, 3.2);
  float outerHalo = spow(rim, 8.0);
  vec3 ionizedViolet = vec3(0.32, 0.48, 1.42);
  vec3 hydrogenGlow = vec3(0.74, 0.92, 1.85);

  // 叠加极微弱天狼星 A 伴星散射偏色（不破坏全角度自发光主体）
  float companionHue = 0.04 * max(0.0, dot(N, sun));
  vec3 col = photosphere
    + ionizedViolet * coronaRim * (0.68 + 0.32 * veil)
    + hydrogenGlow * outerHalo * 0.55
    + vec3(0.18, 0.32, 0.65) * companionHue;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Sirius B 白矮星伴星 (sirius-b-dwarf) 原生 07+09 真身球体 */
export function createSiriusBDwarfOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSiriusBDwarfOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'sirius-b-dwarf-native-globe';
  mesh.userData = {
    siriusBDwarfNativeOrbit: true,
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
