/**
 * Carina f（carina-f · 船底座边疆极寒长周期冰巨星）原生 07+09 真身球体模块
 *
 * 严格依据 `src/celestial-observers/carina-f/index.js`（#e7f7ff -> #80b8de -> #204c82）
 * 与星表设定（-205 °C 极寒氨氮冰层）：
 * - 淡银蓝、冰青白静谧高压纬向氨氮云带与柔和卷云纹理
 * - 高纬深钴极地暗冰涡与极微弱冷青边缘散射晕
 * - 严守 6 条 GLSL 铁律，无外部贴图与 DOM 依赖
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-f';
const ROUTE_ID = 'atlas-orbit:carina-f';
const NOISE_SIZE = 256;

function createRng(seed = 0xca41f6) {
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
  const rand = createRng(0xca41f6);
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
 * 判断当前 07/09 目标是否为船底座预设行星 Carina f（carina-f）。
 */
export function isCarinaFOrbit(target, state) {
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
    p = p * 2.03 + vec3(7.3, 13.1, 4.7);
    a *= 0.52;
  }
  return s;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 drift = vec3(uWeatherTime * 0.008, 0.0, -uWeatherTime * 0.006);
  float fold = fbm4(p * 3.4 + drift);
  float shear = fbm4(p * 8.6 + vec3(fold * 1.4, 2.3, 1.7));
  float y = p.y + 0.045 * fold + 0.018 * shear;

  // 静谧平滑的高寒氨氮冰云带
  float bandWave = 0.5 + 0.28 * sin(y * 16.0 + fold * 3.2) + 0.14 * cos(y * 34.0 - shear * 4.0) + 0.22 * shear;
  float wisps = smoothstep(0.45, 0.85, 0.5 + fbm4(vec3(p.x * 5.2, y * 20.0, p.z * 5.2) + drift));

  // 极区暗冰漩涡：随高纬加深钴蓝漩涡
  float absLat = abs(p.y);
  float polarAngle = atan(p.z, p.x);
  float polarSwirl = n3(vec3(cos(polarAngle + absLat * 3.5), absLat * 4.0, sin(polarAngle + absLat * 3.5)) * 3.2);
  float polarMask = smoothstep(0.66, 0.94, absLat + 0.06 * (fold));

  // 对齐 carina-f/index.js 冰蓝梯度 #204c82 -> #80b8de -> #e7f7ff
  vec3 deepOceanBlue = srgbToLin(vec3(0.125, 0.298, 0.510)); // #204c82
  vec3 midIceBlue = srgbToLin(vec3(0.502, 0.722, 0.871));    // #80b8de
  vec3 brightFrost = srgbToLin(vec3(0.906, 0.969, 1.0));     // #e7f7ff
  vec3 polarVortex = srgbToLin(vec3(0.082, 0.195, 0.365));

  vec3 cloud = mix(deepOceanBlue, midIceBlue, smoothstep(0.18, 0.62, bandWave));
  cloud = mix(cloud, brightFrost, smoothstep(0.56, 0.94, bandWave) * 0.82);
  cloud += srgbToLin(vec3(0.12, 0.18, 0.24)) * wisps * (1.0 - polarMask);
  cloud = mix(cloud, mix(polarVortex, midIceBlue, 0.38 * polarSwirl), polarMask * 0.78);

  float mu = dot(N, sun);
  float lit = spow(sat((mu + 0.09) / 1.09), 0.72);
  float viewCos = sat(dot(N, toEye));
  float limb = spow(1.0 - viewCos, 3.0);

  vec3 nightIce = srgbToLin(vec3(0.035, 0.058, 0.108));
  vec3 carinaLight = srgbToLin(vec3(0.96, 0.99, 1.04));
  vec3 col = cloud * (nightIce + carinaLight * (0.04 + 1.04 * lit));
  col += srgbToLin(vec3(0.45, 0.76, 0.96)) * limb * (0.20 + 0.68 * smoothstep(-0.3, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina f (carina-f) 原生 07/09 真身球体 */
export function createCarinaFOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaFOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'carina-f-native-globe';
  mesh.userData = {
    carinaFNativeOrbit: true,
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
