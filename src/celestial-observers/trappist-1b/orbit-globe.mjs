/**
 * TRAPPIST-1b（trappist-1b · TRAPPIST-1 共振七星首星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（127 °C 火山硫尘热气层、#d96846）设定：
 * - 炽红玄武岩盾状火山高原与古老熔岩平原，叠加多尺度环形火山/撞击坑
 * - 沿断裂带分布的暗橙—炽红熔岩裂缝（随 uWeatherTime 呈现微弱热流呼吸）
 * - 飘浮的火山硫尘雾霾带与超冷红矮星 M8V 暗赤橙散射临边
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1b';
const ROUTE_ID = 'atlas-orbit:trappist-1b';
const NOISE_SIZE = 256;

function createRng(seed = 0xd96846) {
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
  const rand = createRng(0xd96846);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1b。
 */
export function isTrappist1bOrbit(target, state) {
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

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.51;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.05 + vec3(9.1, 14.7, 6.3);
    a *= 0.50;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

float evalCaldera(vec3 p, float lon, float lat, float rad, float fine) {
  vec3 center = dirFromLonLat(lon, lat);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 1.6))) return 0.0;
  float d = acos(cosA) / rad * (1.0 + 0.05 * fine);
  float bowl = 1.0 - smoothstep(0.45, 0.96, d);
  float rim = exp(-sq((d - 0.96) * 8.0));
  return rad * (0.24 * rim - 0.36 * bowl);
}

// 宏观玄武岩壳、火山口与暗橙熔岩裂缝网络（高频 >50 噪点不进此处，遵循铁律 4）
vec4 evalTerrain(vec3 p) {
  float crust = fbm3(p * 2.8 + vec3(1.2, 3.1, 0.7));
  float ridge = fbm3(p * 7.4 + vec3(crust * 1.5));
  float crag = 1.0 - abs(fbm3(p * 16.0) * 2.0);

  // 板块张裂熔岩缝网
  float crackFieldA = abs(fbm3(p * 5.2 + vec3(2.4, 0.8, 5.1)));
  float crackFieldB = abs(fbm3(p.yzx * 8.6 + vec3(4.1, 1.9, 2.7)));
  float seam = min(crackFieldA, crackFieldB * 1.15);
  float lavaCrack = exp(-sq(seam / 0.028)) * smoothstep(-0.12, 0.14, -crust + 0.06);

  float h = crust * 0.24 + ridge * 0.12 + crag * 0.06 - lavaCrack * 0.09;
  h += evalCaldera(p, 0.42, 0.16, 0.22, ridge);
  h += evalCaldera(p, -1.52, -0.24, 0.25, crust);
  h += evalCaldera(p, 2.34, 0.31, 0.18, ridge);

  // 3D 多尺度火山口/撞击坑
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 7.2 : 16.5;
    float wt = oct == 0 ? 0.105 : 0.045;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.46) {
      vec3 off = vec3(fract(rv * 17.1), fract(rv * 41.3), fract(rv * 83.9)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.11 * fract(rv * 27.3));
      if (u < 1.35) {
        float bowl = 1.0 - smoothstep(0.50, 0.96, u);
        float rim = exp(-sq((u - 0.96) * 8.2));
        h += wt * (0.20 * rim - 0.32 * bowl);
      }
    }
  }

  float sulfurPatch = sat(0.52 + ridge * 1.4 - crust * 0.6);
  return vec4(h, sat(0.5 + crust * 1.6), sat(lavaCrack), sulfurPatch);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = evalTerrain(p);
  float hC = ter.x;
  float basaltTone = ter.y;
  float lavaCrack = ter.z;
  float sulfurPatch = ter.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalTerrain(normalize(p + t1 * eps)).x;
  float h2 = evalTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频岩屑纹理仅作用于反照率
  float grit = n3(p * 82.0) - 0.5;

  // 炽红玄武岩壳、锈红高原与暗金火山硫沉积
  vec3 darkBasalt = srgbToLin(vec3(0.11, 0.055, 0.048));
  vec3 rustCrust = srgbToLin(vec3(0.68, 0.25, 0.14));
  vec3 sulfurDust = srgbToLin(vec3(0.86, 0.46, 0.20));

  vec3 albedo = mix(darkBasalt, rustCrust, smoothstep(0.16, 0.84, basaltTone + 0.14 * grit));
  albedo = mix(albedo, sulfurDust, sulfurPatch * 0.46);

  // 火山硫尘悬浮薄雾层（随 uWeatherTime 流动）
  vec3 hazeP = p * 3.4 + vec3(uWeatherTime * 0.016, 0.0, -uWeatherTime * 0.012);
  float sulfurHaze = sat((fbm3(hazeP) + 0.12) * 1.65) * 0.34;
  albedo = mix(albedo, srgbToLin(vec3(0.88, 0.54, 0.28)), sulfurHaze);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.09, 0.10, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.0);

  // M8V 超冷红矮星暖橙红直射光
  vec3 m8Star = srgbToLin(vec3(1.18, 0.68, 0.46));
  vec3 nightFloor = srgbToLin(vec3(0.032, 0.016, 0.022));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.62), 0.56, 1.0);

  vec3 col = albedo * (nightFloor + m8Star * 0.96 * spow(incidence, 0.70)) * ao;

  // 暗橙—炽红熔岩裂缝微辉（夜侧及裂隙深处清晰可见）
  float pulse = 0.85 + 0.15 * sin(uWeatherTime * 1.6 + p.x * 11.0 + p.z * 8.0);
  vec3 lavaCol = mix(srgbToLin(vec3(0.92, 0.24, 0.05)), srgbToLin(vec3(1.0, 0.62, 0.18)), lavaCrack);
  col += lavaCol * lavaCrack * (0.48 + 0.52 * pulse) * (0.72 + 0.28 * (1.0 - incidence));

  // 火山硫尘热气层临边散射
  vec3 rimGlow = srgbToLin(vec3(0.95, 0.42, 0.18));
  col += rimGlow * fresnel * (0.16 + 0.84 * smoothstep(-0.26, 0.42, mu)) * 0.54;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1b 原生 07/09 真身球体 */
export function createTrappist1bOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1bOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'trappist-1b-native-globe';
  mesh.userData = {
    trappist1bNativeOrbit: true,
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
