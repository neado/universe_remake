/**
 * Glacies（t1g-i · TRAPPIST-1g 冰脊卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/t1g-i/ice.mjs` 与 `optics.mjs` 的冰壳地貌与光学算法，
 * 全程 3D 球面无接缝 GLSL + 偏移对齐 256×256 DataTexture 噪声晶格，无外部贴图与 DOM 依赖。
 */

const SYSTEM_ID = 'trappist-1';
const PARENT_ID = 'trappist-1g';
const BODY_ID = 't1g-i';
const ROUTE_ID = 'atlas-orbit:t1g-i';
const NOISE_SIZE = 256;

function createRng(seed = 453866) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(453866);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1g 的卫星 Glacies（t1g-i）。
 */
export function isGlaciesOrbit(target, state) {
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

float fbm3(vec3 p) {
  float a = 0.52;
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.07 + vec3(7.1, 13.3, 5.9);
    a *= 0.52;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 计算单座主要冰坑对 (高度, 反照率) 的贡献
vec2 evalSiteCrater(vec3 p, float lon, float lat, float rad, float strength, float spray, float fine) {
  vec3 center = dirFromLonLat(lon, lat);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  float maxReach = rad * (spray > 0.01 ? 2.66 : 1.45);
  if (cosA < cos(min(3.14159, maxReach))) return vec2(0.0);

  float raw = acos(cosA) / rad;
  float v = raw * (1.0 + 0.075 * fine);
  float dh = 0.0;
  float da = 0.0;

  if (v < 1.38) {
    float dish = sat((0.99 - v) * 3.75);
    float slope = 1.0 - dish * dish * (3.0 - 2.0 * dish);
    float rim = sat(1.0 - abs(1.0 - v) * 7.1);
    float central = sat((0.24 - v) * 4.0) * sat((rad - 0.06) * 4.0);
    float platform = sat((1.34 - v) * 2.94);
    float terraced = 0.09 * sat(1.0 - abs(0.86 - v) * 14.0);
    dh += 0.24 * strength * (slope - 1.0 + rim * 0.52 + central * 0.85 + 0.13 * platform + terraced);
    da += strength * (0.18 * rim + 0.064 * platform - 0.08 * dish + 0.12 * central);
  }

  if (spray > 0.01 && v > 0.88 && v < 2.66) {
    vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(up, center));
    vec3 t2 = cross(center, t1);
    vec3 rel = p - center * cosA;
    float phi = atan(dot(rel, t2), dot(rel, t1));
    float rayNoise = 0.5 + 0.5 * sin(phi * 17.0 + sin(phi * 5.0) * 1.4 + lon * 3.0);
    float rayFin = 0.5 + 0.5 * cos(phi * 41.0 + fine * 3.2);
    float fan = sat(0.32 + 0.56 * rayNoise + 0.34 * rayFin);
    float dish = sat((0.99 - v) * 3.75);
    da += spray * 0.31 * fan * fan * sat((2.66 - v) / 1.32) * (1.0 - 0.5 * dish);
  }

  return vec2(dh, da);
}

// 弧形编织主裂谷场：返回 max(ridgeProximity) 与主肩背距离
float evalRiftPlane(vec3 p, vec3 normal, float offset, float width, float warp) {
  float d = abs(dot(p, normal) + offset + warp);
  return sat(1.0 - d / width);
}

// 采样用于求法线的中低频宏观地形 (height, albedo, fractureMask, sublimationMask)
// 注意：遵循铁律 4，不把 > 50 的高频晶体微噪点放进 height 供法线求导
vec4 sampleMacroTerrain(vec3 p) {
  float w = n3(p * 3.2 + vec3(1.4, 2.2, 0.7)) - 0.5;
  float v = n3(p * 6.4 + vec3(5.1, 0.8, 3.3)) - 0.5;
  vec3 pWarp = p + vec3(w, v, w - v) * 0.14;
  float f = n3(pWarp * 1.8 + vec3(3.7)) - 0.5;
  float k = n3(pWarp * 12.0 + vec3(2.1, 4.7, 1.9)) - 0.5;
  float b = fbm3(pWarp * 22.0);

  float plain = sat(0.5 + 1.6 * f + 0.63 * w + 0.44 * k);
  float ridgeTerm = abs(k * 1.2 + b);
  float ridges = spow(sat(1.0 - ridgeTerm), 4.0);
  float polarFade = mix(1.0, 0.28, smoothstep(0.76, 0.96, abs(p.y)));

  float h = (0.28 * f + 0.11 * v + 0.21 * w + 0.06 * k + (0.14 * b + 0.04 * ridges) * (0.25 + 1.3 * plain)) * polarFade;
  float a = 0.626 + 0.32 * f + 0.175 * w + 0.114 * k + 0.08 * b + 0.061 * ridges;

  // 4 座 SITES 主撞击盆地（对应 ice.mjs SITES）
  vec2 cAcc = vec2(0.0);
  cAcc += evalSiteCrater(p, 0.29, 0.09, 0.235, 0.96, 1.0, b);    // Harrow Basin
  cAcc += evalSiteCrater(p, 1.39, 0.53, 0.148, 0.96, 0.45, k);   // Blue Crown
  cAcc += evalSiteCrater(p, 2.67, -0.06, 0.30, 0.96, 0.45, w);   // Far Rim

  // 3D 程序化中小型撞击坑（避免接缝且补充近景细节）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 10.5 : 23.0;
    float wt = oct == 0 ? 0.11 : 0.055;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.46) {
      vec3 cOff = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 91.1)) * 0.46 + 0.27;
      float u = length(cf - cOff) / (0.16 + 0.12 * fract(rv * 23.1));
      if (u < 1.32) {
        float dish = sat((0.98 - u) * 3.5);
        float cRim = sat(1.0 - abs(1.0 - u) * 6.5);
        cAcc.x += wt * ((1.0 - dish * dish * (3.0 - 2.0 * dish)) - 1.0 + 0.45 * cRim);
        cAcc.y += 0.12 * cRim - 0.06 * dish;
      }
    }
  }

  h += cAcc.x;
  a += cAcc.y;

  // 交织扩张裂谷（对应 ice.mjs Glass Meridian & 双扩展带）
  float warpA = w * 0.055 + k * 0.022 + b * 0.009;
  float r1 = evalRiftPlane(p, normalize(vec3(0.62, -0.71, 0.33)), 0.09, 0.048, warpA);
  float r2 = evalRiftPlane(p, normalize(vec3(-0.48, 0.56, 0.67)), -0.14, 0.036, -warpA * 0.85);
  float r3 = evalRiftPlane(p, normalize(vec3(0.21, 0.64, -0.74)), 0.21, 0.030, warpA * 0.7);
  float r4 = evalRiftPlane(p, normalize(vec3(-0.79, -0.25, 0.56)), -0.28, 0.024, k * 0.026);
  float r5 = evalRiftPlane(p, normalize(vec3(0.41, -0.35, -0.84)), 0.03, 0.020, -b * 0.018);

  float rf = max(max(r1, r2), max(r3, max(r4, r5)));
  float gouge = sat((rf - 0.62) * 2.63);
  float shoulders = sat(1.0 - abs(0.54 - rf) * 3.3);
  float ditch = sat(1.0 - abs(0.30 - rf) * 5.0);

  // 极区冰丘波纹过渡，防止高纬单调
  float sastrugiMask = smoothstep(0.76, 0.94, abs(p.y));
  float sastrugi = sin(p.x * 38.0 + p.z * 26.0 + w * 9.0) * 0.5 + 0.5;
  float faultH = (1.0 - sastrugiMask * 0.65) * (0.045 * shoulders - 0.145 * gouge - 0.018 * ditch);
  h += faultH + sastrugiMask * (0.028 * (sastrugi - 0.5));
  a = sat(a + (1.0 - sastrugiMask * 0.5) * (0.125 * shoulders - 0.52 * gouge - 0.14 * ditch - 0.12 * rf) + sastrugiMask * 0.10);

  // 升华冰隙露头遮罩
  float fractureMask = sat((0.54 - a) * 2.33) * sat(0.56 - 0.65 * h);
  float exposed = smoothstep(0.21, 0.89, a);
  float sublimationMask = sat(0.52 - 0.65 * h) * (0.14 + 0.86 * (1.0 - exposed));

  return vec4(h, a, fractureMask, sublimationMask);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleMacroTerrain(p);
  float hC = macro.x;
  float A = macro.y;
  float fracture = macro.z;
  float sublimation = macro.w;

  // 在无早退处评估切线梯度，并遵循铁律 4 对斜率做柔和限幅
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.45) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.28);

  // 高频晶体颗粒感仅加入反照率，不污染法线
  float fineGrit = n3(p * 68.0) - 0.5;
  A = sat(A + 0.045 * fineGrit);

  float exposed = smoothstep(0.21, 0.89, A);
  vec3 darkOcean = srgbToLin(vec3(0.05, 0.275, 0.39));
  vec3 brightIce = srgbToLin(vec3(0.97, 0.99, 1.0));
  vec3 ice = mix(darkOcean, brightIce, exposed);

  float cyan = sat(1.25 * fracture + 0.57 * sublimation);
  vec3 cyanIce = srgbToLin(vec3(0.024, 0.43, 0.56)) * (1.0 - 0.48 * fracture);
  ice = mix(ice, cyanIce, cyan * 0.51);
  ice *= max(0.56, 0.58 + A * 0.56);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lambert = mix(smoothNdl, rawNdl, 0.72);
  float horizonShadow = smoothstep(-0.12, 0.08, mu);
  float incidence = lambert * horizonShadow;

  float viewN = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewN, 3.0);

  vec3 lightCol = srgbToLin(vec3(1.0, 0.922, 0.808));
  vec3 fillCol = srgbToLin(vec3(0.28, 0.55, 0.76));
  vec3 daylight = lightCol * 0.908 * spow(incidence, 0.69);
  vec3 bounce = fillCol * (0.076 * sat(mu + 0.39) + 0.032 + 0.048 * sat(dot(nDetail, -sun)));

  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.65), 0.58, 1.0);
  vec3 tint = ice * (daylight + bounce) * ao;

  // 冰缝折射青蓝散射与晨昏微光
  tint += srgbToLin(vec3(0.016, 0.162, 0.22)) * cyan * sat(mu + 0.36) * ao;
  tint += srgbToLin(vec3(0.012, 0.052, 0.106)) * sat(mu + 0.72) * (1.0 - lambert);
  tint += srgbToLin(vec3(0.009, 0.054, 0.076)) * (1.0 - exposed) * sat(1.0 - abs(mu * 1.04)) * ao;

  float iceGlare = spow(sat(dot(nDetail, normalize(sun + toEye))), 31.0);
  tint += horizonShadow * iceGlare * lightCol * (0.084 + 0.21 * (1.0 - A));
  tint += fresnel * srgbToLin(vec3(0.13, 0.42, 0.64)) * (0.054 + 0.35 * sat(mu + 0.4)) * ao;
  tint += fresnel * srgbToLin(vec3(0.78, 0.44, 0.22)) * incidence;

  gl_FragColor = vec4(max(tint, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Glacies (t1g-i) 原生 07/09 真身球体 */
export function createGlaciesOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createGlaciesOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 't1g-i-native-globe';
  mesh.userData = {
    glaciesNativeOrbit: true,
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
