/**
 * TRAPPIST-1c（trappist-1c · TRAPPIST-1 金星式厚云行星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（69 °C 高密度二氧化碳硫酸云层、#e0b278）设定：
 * - 高反照率金褐、琥珀沙金与奶油象牙二氧化碳硫酸厚云层
 * - 经典金星式超级旋转（Super-rotation）赤道向两极斜掠的 V 形暗紫外吸收云带与细丝涡流
 * - 厚密硫酸云霾极冠与 M8V 红矮星照耀下的暖金散射临边大气辉光
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1c';
const ROUTE_ID = 'atlas-orbit:trappist-1c';
const NOISE_SIZE = 256;

function createRng(seed = 0xe0b278) {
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
  const rand = createRng(0xe0b278);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1c。
 */
export function isTrappist1cOrbit(target, state) {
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

float field3(vec3 p) {
  float t = 0.0;
  float s = 0.51;
  for (int i = 0; i < 4; i++) {
    t += (n3(p) - 0.5) * s;
    p = p * 2.04 + vec3(11.7, 5.9, 17.3);
    s *= 0.51;
  }
  return t;
}

// 3D 无接缝金星式超级旋转 V 形云纹与硫酸浓云层
vec3 evalAcidClouds(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);

  // 超级旋转纬向剪切相移（赤道比两极更快，形成向极区后掠的 V 形暗纹波）
  float vPhase = lon - 1.55 * sq(lat) - uWeatherTime * 0.045;
  vec3 vVec = vec3(cos(lat) * cos(vPhase), sin(lat), cos(lat) * sin(vPhase));

  float macroFlow = field3(vVec * vec3(2.2, 3.8, 2.2));
  float midStreak = field3(vVec * vec3(4.8, 11.0, 4.8) + macroFlow * 1.9);
  float fineShear = field3(vVec * vec3(14.0, 30.0, 14.0) + midStreak * 1.6);

  // 经典金星 Y/V 形硫酸紫外吸收暗纹
  float chevron = 0.5 + 0.5 * sin(vPhase * 2.0 + macroFlow * 2.4);
  float eqBelt = exp(-sq(lat * 2.1));
  float darkStreak = sat(chevron * eqBelt * 0.72 + (0.45 - midStreak) * 0.42);

  float wisps = 0.54
    + 0.17 * sin(lat * 22.0 + macroFlow * 3.0)
    + 0.11 * cos(lat * 44.0 + vPhase * 2.0)
    + 0.24 * midStreak + 0.14 * fineShear;

  // 高频硫酸微雾纹理仅调制亮部，不进法线
  float fineMist = n3(vVec * 64.0) - 0.5;

  vec3 deepAmber = srgbToLin(vec3(0.56, 0.36, 0.19));
  vec3 goldAcid = srgbToLin(vec3(0.88, 0.70, 0.47));
  vec3 creamVeil = srgbToLin(vec3(0.98, 0.90, 0.76));

  vec3 col = mix(deepAmber, goldAcid, smoothstep(0.18, 0.78, wisps - darkStreak * 0.34));
  col = mix(col, creamVeil, smoothstep(0.62, 1.04, wisps + 0.14 * fineMist) * 0.80);

  // 极区明亮厚密硫酸冷雾极冠（Polar Collar & Bright Hood）
  float collar = exp(-sq((abs(lat) - 0.95) / 0.14));
  float polarHood = smoothstep(1.02, 1.44, abs(lat));
  col = mix(col, deepAmber * 0.82, collar * 0.36);
  col = mix(col, srgbToLin(vec3(0.99, 0.94, 0.85)), polarHood * 0.78);
  return col;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 tint = evalAcidClouds(p);

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 2.8);
  float diffuse = spow(max(mu, 0.0), 0.54) * (0.68 + 0.32 * spow(limb, 0.35));

  // M8V 红矮星微暖照耀 + 浓厚二氧化碳硫酸云层高散射
  vec3 starTint = srgbToLin(vec3(1.14, 0.84, 0.68));
  vec3 nightAmbient = srgbToLin(vec3(0.032, 0.025, 0.028));
  vec3 col = tint * (nightAmbient + starTint * diffuse);

  // 浓厚暖金硫酸云霞散射临边（晨昏线后仍保留厚大气延伸亮弧）
  vec3 acidRim = srgbToLin(vec3(0.98, 0.76, 0.48));
  col += acidRim * scattered * (0.18 + 0.82 * smoothstep(-0.42, 0.42, mu)) * 0.66;
  col += srgbToLin(vec3(1.0, 0.88, 0.68)) * spow(1.0 - limb, 15.0) * smoothstep(-0.28, 0.38, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1c 原生 07/09 真身球体 */
export function createTrappist1cOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1cOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'trappist-1c-native-globe';
  mesh.userData = {
    trappist1cNativeOrbit: true,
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
