/**
 * Vega-M2（vegac-ii · Vega c 深青暗冰脊卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/vegac-ii/renderer.js` 中标志性 dark Vega-M2 shelf 视觉：
 * - 深海蓝黑到冷钢青的起伏冰脊高地，切穿锐利黑色冰隙裂纹（crack）
 * - 极区波状冰架梯度、柔和限幅法线光照与清冽冰蓝脊线高光
 * - 纯 3D 球面 GLSL + 对齐偏移 256×256 DataTexture 噪声晶格，无外部贴图或 DOM 依赖
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-c';
const BODY_ID = 'vegac-ii';
const ROUTE_ID = 'atlas-orbit:vegac-ii';
const NOISE_SIZE = 256;

function createRng(seed = 0x98b2bc) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x98b2bc);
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
 * 判断当前 07/09 目标是否为 Vega c 的卫星 Vega-M2（vegac-ii）。
 */
export function isVegaM2Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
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
  float s = (n3(p) - 0.5);
  s += 0.51 * (n3(p * 2.05 + vec3(-4.7, 3.1, 1.7)) - 0.5);
  s += 0.28 * (n3(p * 4.18 + vec3(2.3, -9.2, 5.1)) - 0.5);
  s += 0.14 * (n3(p * 8.45 + vec3(6.1, 1.9, -3.4)) - 0.5);
  return s;
}

// 采样暗冰脊高地 (height, fold, crack, latitudeDepth)
vec4 sampleIceShelf(vec3 p) {
  float fold = fbm4(p * 4.2 + vec3(5.8, 1.4, 2.9));
  float fissure = abs(fbm4(p * 7.6 + vec3(0.0, fold * 1.15, fold * 0.72)));
  float crack = exp(-abs(fissure - 0.042) * 34.0);

  // 倾斜弧状冰脊褶皱帯
  float ridgeArc = sin(p.y * 19.0 + p.x * 7.0 + fold * 4.6) * 0.5 + 0.5;
  float signal = 0.52 * fold + 0.34 * fissure - 0.12 * crack + 0.16 * (ridgeArc - 0.5);

  // 稀疏老冰坑与低脊谷地（中低频以保护法线稳定性）
  float craters = 0.0;
  vec3 gp = p * 9.5;
  vec3 cell = floor(gp);
  vec3 cf = fract(gp);
  float rv = fract(sin(dot(cell, vec3(67.1, 193.7, 251.3))) * 29791.37);
  if (rv > 0.58) {
    vec3 cOff = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 73.9)) * 0.44 + 0.28;
    float u = length(cf - cOff) / (0.15 + 0.10 * fract(rv * 23.1));
    if (u < 1.25) {
      float dish = sat((0.96 - u) * 2.8);
      float rim = sat(1.0 - abs(1.0 - u) * 5.2);
      craters += 0.055 * rim - 0.085 * dish;
    }
  }

  float h = 0.28 * signal + 0.045 * (n3(p * 18.0) - 0.5) + craters;
  float polarDepth = 0.22 + 0.78 * smoothstep(0.05, 0.92, abs(p.y));
  return vec4(h, fold, crack, polarDepth);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 shelf = sampleIceShelf(p);
  float hC = shelf.x;
  float fold = shelf.y;
  float crack = shelf.z;
  float polarDepth = shelf.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0045;
  float h1 = sampleIceShelf(normalize(p + t1 * eps)).x;
  float h2 = sampleIceShelf(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.42);

  // 高频霜粒只调制色彩微粒，不进法线
  float grit = 0.92 + 0.16 * n3(p * 74.0);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lambert = mix(smoothNdl, rawNdl, 0.72);
  float horizonMask = smoothstep(-0.15, 0.08, mu);

  // 严格对应 renderer.js ice() L158-165 的深钢青底 + 冰脊亮白高光
  float ridgeRelief = sat(0.24 + 0.86 * lambert * (0.35 + 0.65 * horizonMask));
  float glint = ridgeRelief * (1.0 - crack * 0.48) * clamp(0.78 + 0.24 * fold + 0.16 * (1.0 - polarDepth), 0.35, 1.15);

  float spec = spow(sat(dot(nDetail, normalize(sun + toEye))), 26.0) * horizonMask * (1.0 - crack * 0.7);
  vec3 baseNight = srgbToLin(vec3(5.0, 12.0, 19.0) / 255.0);
  vec3 steelBlue = srgbToLin(vec3(21.0, 35.0, 53.0) / 255.0) * (0.45 + 0.55 * polarDepth);
  vec3 iceRidge = srgbToLin(vec3(164.0, 192.0, 198.0) / 255.0) * glint;

  vec3 col = baseNight + (steelBlue + iceRidge) * grit;
  col += srgbToLin(vec3(0.45, 0.72, 0.88)) * (0.14 * spec);

  // Vega c 巨行星冷青边缘微光
  float fresnel = spow(1.0 - sat(dot(N, toEye)), 4.2);
  col += srgbToLin(vec3(0.06, 0.16, 0.26)) * fresnel * (0.25 + 0.75 * smoothstep(-0.3, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-M2 (vegac-ii) 原生 07/09 真身球体 */
export function createVegaM2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaM2OrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vegac-ii-native-globe';
  mesh.userData = {
    vegaM2NativeOrbit: true,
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
