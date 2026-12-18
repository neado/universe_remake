/**
 * Gargantua Edmunds（gargantua-edmunds · 埃德蒙兹暖岩星）原生 07+09 真身球体模块
 *
 * 严格结合 `src/celestial-observers/gargantua-edmunds/index.js`、`star-systems-catalog.js`
 * 与 `src/scene/exoplanet-surfaces.js`（desert 暖岩荒漠星设定）：
 * - 深邃拉扯主峡谷（ravine）与分叉支谷（branch）、层状峡壁阶地（wall & stripe）
 * - 裸露赤铁岩台地（rgb 96, 59, 56）与暖赭金沙丘洼地（rgb 238, 171, 109）的质感反差
 * - 稀薄温暖氮氧大气、高空稀疏卷云缕与卡冈图雅暖金吸积盘光泽，冷蓝夜面基调
 */

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-edmunds';
const ROUTE_ID = 'atlas-orbit:gargantua-edmunds';
const NOISE_SIZE = 256;

function createRng(seed = 0x45444d55) {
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
  const rand = createRng(0x45444d55);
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
 * 判断当前 07/09 目标是否为黑洞星系埃德蒙兹暖岩星（gargantua-edmunds）。
 */
export function isEdmundsOrbit(target, state) {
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
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.06 + vec3(9.3, 14.7, 5.1);
    a *= 0.52;
  }
  return s;
}

float crater(vec3 p, vec3 c, float r) {
  float d = length(p - normalize(c)) / r;
  return 0.09 * exp(-sq((d - 0.94) * 8.0)) - 0.11 * (1.0 - smoothstep(0.55, 0.94, d));
}

// 评估埃德蒙兹暖岩星宏观地貌（height, dust, dunes, wall）；freq > 50 不进高度场
vec4 sampleDesertWorld(vec3 p) {
  float f = fbm4(p * 3.8 + vec3(1.4, 0.7, 2.2)) + 0.5;
  float g = fbm4(p * 8.4 + vec3(4.1, 2.3, 5.9)) + 0.5;
  float mid = n3(p * 19.0 + g * 1.4);

  // 主峡谷与分支交汇谷（对应 edmundsPatch ravine + branch）
  float channel = 0.11 * sin(p.y * 5.9 + 0.5) + 0.055 * sin(p.z * 11.4 + 1.6) + 0.075 * (g - 0.5);
  float mainDist = abs(dot(p, normalize(vec3(0.76, -0.34, 0.55))) - channel);
  float branchDist = abs(dot(p, normalize(vec3(-0.32, 0.81, 0.49))) + 0.18 - 0.06 * sin(p.x * 8.1) - 0.04 * (mid - 0.5));
  float width = 0.036 + 0.034 * n3(p * 6.4) + 0.016 * sq(sin((p.y + 0.08) * 9.0));

  float ravine = 1.0 - smoothstep(width * 0.70, width * 1.25, mainDist);
  float confluence = smoothstep(-0.35, 0.45, p.y) * (1.0 - smoothstep(0.032, 0.095, branchDist));
  float wall = exp(-sq((mainDist - width) * 32.0));

  // 裸岩台地与砂质洼地（对应 bedrock & dunes）
  float rockBlobA = exp(-sq(length(p - normalize(vec3(0.55, 0.25, 0.79))) / 0.42));
  float rockBlobB = exp(-sq(length(p - normalize(vec3(-0.48, -0.45, 0.75))) / 0.48));
  float bedrock = sat(0.42 + 0.46 * rockBlobA + 0.26 * rockBlobB + 0.22 * wall + 0.20 * (f - 0.5));
  float dunes = sat(0.75 * (1.0 - bedrock) + 0.25 * (mid - 0.3));

  // 层状峡壁阶地
  float stripe = sin(42.0 * (0.16 * f + 0.18 * wall + 0.09 * p.y));
  float h = 0.23 + 0.22 * f - 0.24 * ravine - 0.13 * confluence + 0.14 * bedrock + 0.025 * wall * stripe;
  h += crater(p, vec3(-0.36, 0.56, 0.74), 0.15);
  h += crater(p, vec3(0.64, -0.38, -0.66), 0.18);

  float dust = sat(1.02 - bedrock + 0.55 * dunes + 0.22 * ravine);
  return vec4(h, dust, dunes, wall);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleDesertWorld(p);
  float hC = macro.x;
  float dust = macro.y;
  float dunes = macro.z;
  float wall = macro.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleDesertWorld(normalize(p + t1 * eps)).x;
  float h2 = sampleDesertWorld(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.30) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.44);

  // 高频沙波与岩石颗粒仅调反照率，不污染法线
  float grit = n3(p * 78.0) - 0.5;
  float sandRipples = sin(p.x * 136.0 + p.z * 58.0 + 6.5 * dust) * 0.5 + 0.5;
  float strata = 1.0 - smoothstep(0.05, 0.22, abs(fract(hC * 26.0) - 0.5));

  // 严格对应 edmunds/index.js 裸岩 [96, 59, 56] 到金橙沙丘 [238, 171, 109]
  float dustColor = sat(0.24 + 0.68 * dust + 0.12 * dunes + 0.06 * sandRipples * dunes);
  vec3 bareRock = srgbToLin(vec3(96.0, 59.0, 56.0) / 255.0);
  vec3 warmSand = srgbToLin(vec3(238.0, 171.0, 109.0) / 255.0);
  vec3 polarFrost = srgbToLin(vec3(0.84, 0.78, 0.70));

  vec3 albedo = mix(bareRock, warmSand, dustColor);
  albedo *= 0.88 + 0.22 * grit - 0.09 * strata * wall;
  albedo = mix(albedo, polarFrost, smoothstep(0.90, 0.985, abs(p.y) + 0.07 * grit) * 0.62);

  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float inc = mix(smoothInc, rawInc, 0.72);
  float day = smoothstep(-0.10, 0.18, mu);
  float lambert = inc * day;

  // 卡冈图雅暖金吸积盘照耀 + 夜间冷蓝基调 [28, 39, 63]
  vec3 diskSun = srgbToLin(vec3(1.06, 0.88, 0.68));
  vec3 nightTint = srgbToLin(vec3(28.0, 39.0, 63.0) / 255.0) * 0.18;
  vec3 skyBounce = srgbToLin(vec3(0.14, 0.18, 0.26)) * (0.04 + 0.09 * smoothstep(-0.35, 0.45, mu));

  vec3 col = albedo * (nightTint + skyBounce + diskSun * lambert * 1.18);

  // 高空薄稀氮氧卷云丝缕（不遮蔽大峡谷主体地貌）
  vec3 cloudP = p * vec3(3.2, 6.2, 3.2) + vec3(uWeatherTime * 0.009, 0.0, -uWeatherTime * 0.007);
  float cFlow = fbm4(cloudP * 1.9 + n3(cloudP * 4.5) * 0.8) + 0.5;
  float cWisp = n3(cloudP * 9.5 + cFlow * 1.6);
  float cloudMask = smoothstep(0.62, 0.86, 0.58 * cFlow + 0.42 * cWisp) * 0.34;
  vec3 cloudCol = mix(srgbToLin(vec3(0.08, 0.11, 0.18)), srgbToLin(vec3(0.98, 0.88, 0.76)), smoothstep(-0.15, 0.35, mu));
  col = mix(col, cloudCol, cloudMask);

  // 稀薄暖岩氮氧大气边缘散射（轻薄不过糊）
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.4);
  col += srgbToLin(vec3(0.76, 0.52, 0.34)) * rim * (0.06 + 0.62 * smoothstep(-0.20, 0.45, mu));
  col += srgbToLin(vec3(0.32, 0.56, 0.86)) * rim * (0.03 + 0.22 * smoothstep(-0.15, 0.55, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建埃德蒙兹暖岩星 (gargantua-edmunds) 原生 07+09 真身球体 */
export function createEdmundsOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createEdmundsOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'gargantua-edmunds-native-globe';
  mesh.userData = {
    edmundsNativeOrbit: true,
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
