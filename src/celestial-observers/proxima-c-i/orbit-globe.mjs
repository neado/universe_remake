/**
 * Boreas（proxima-c-i · Proxima c 虚构冰壳卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/proxima-c-i/index.mjs` 的冰壳地貌与光学配方：
 * - 6 座标志性撞击盆地（BASINS）与 3 条主扩张冰裂谷（RIFTS）及多尺度 3D 陨坑群
 * - 冰霜高地台地（frost）、深邃暗靛冰隙（fissure）与高挑明亮坑缘（rim）
 * - 冷银青白冰面散射（rgb 215, 218, 219）与微青绿极微反射临边，256×256 (37, 17) 3D 切片对齐噪声
 */

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'proxima-c';
const BODY_ID = 'proxima-c-i';
const ROUTE_ID = 'atlas-orbit:proxima-c-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x424f5245) {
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
  const rand = createRng(0x424f5245);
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
 * 判断当前 07/09 目标是否为 Proxima c 的卫星 Boreas（proxima-c-i）。
 */
export function isBoreasOrbit(target, state) {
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

// 评估单一 Boreas 标志性撞击盆地（对应 index.mjs BASINS）
vec2 evalBoreasBasin(vec3 p, vec3 axis, float size, float grain) {
  float denom = max(1.0 - cos(size), 1e-4);
  float d = (1.0 - dot(p, normalize(axis))) / denom;
  if (d > 2.15) return vec2(0.0);
  float rim = exp(-sq((d - 1.0) / 0.27)) * (0.7 + 0.3 * grain);
  float basin = 1.0 - smoothstep(0.11, 0.83, d);
  return vec2(rim, basin);
}

// 评估 Boreas 宏观地貌（height, albedo, fissure, frost）——高频微噪点不入高度场
vec4 sampleTerrain(vec3 p) {
  float broad = n3(p * 3.7 + vec3(9.3, 4.2, 0.0));
  float medium = n3(p * 11.7 + vec3(0.0, 4.1, 2.3));
  float grain = n3(p * 27.0 + vec3(0.9, 0.0, 5.0));

  vec2 rb = vec2(0.0);
  rb += evalBoreasBasin(p, vec3(-0.53, 0.32, 0.84), 0.22, grain);
  rb += evalBoreasBasin(p, vec3(0.39, -0.43, 0.64), 0.15, grain);
  rb += evalBoreasBasin(p, vec3(-0.71, -0.29, 0.62), 0.105, grain);
  rb += evalBoreasBasin(p, vec3(0.18, 0.69, 0.67), 0.12, grain);
  rb += evalBoreasBasin(p, vec3(0.56, 0.25, 0.67), 0.07, grain);
  rb += evalBoreasBasin(p, vec3(-0.14, -0.70, 0.60), 0.07, grain);

  // 小尺度 3D 球面次级冰坑补充近景清晰度
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 9.5 : 22.0;
    float wt = oct == 0 ? 0.28 : 0.14;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.44) {
      vec3 cOff = vec3(fract(rv * 17.1), fract(rv * 39.7), fract(rv * 83.3)) * 0.46 + 0.27;
      float u = length(cf - cOff) / (0.15 + 0.12 * fract(rv * 23.1));
      if (u < 1.35) {
        float rimSub = exp(-sq((u - 1.0) / 0.25)) * wt;
        float dishSub = (1.0 - smoothstep(0.12, 0.86, u)) * wt;
        rb.x += rimSub;
        rb.y += dishSub;
      }
    }
  }

  float rim = rb.x;
  float basin = rb.y;

  // 3 条受冰壳应力控制的裂谷断裂带（对应 index.mjs RIFTS）
  float gate = smoothstep(0.16, 0.50, medium) * smoothstep(0.12, 0.53, broad + p.y * 0.13);
  float d0 = abs(dot(p, normalize(vec3(0.27, 0.88, -0.16))) + (broad - 0.5) * 0.24 + sin(p.x * 7.0 + p.z * 4.0) * 0.043);
  float d1 = abs(dot(p, normalize(vec3(-0.48, 0.76, 0.38))) + (broad - 0.5) * 0.24 + sin(p.x * 10.0 + p.z * 4.0 + 1.0) * 0.043);
  float d2 = abs(dot(p, normalize(vec3(0.54, 0.80, -0.37))) + (broad - 0.5) * 0.24 + sin(p.x * 13.0 + p.z * 4.0 + 2.0) * 0.043);

  float f0 = (1.0 - smoothstep(0.0030, 0.012, d0)) * gate;
  float f1 = (1.0 - smoothstep(0.0035, 0.014, d1)) * gate;
  float f2 = (1.0 - smoothstep(0.0040, 0.016, d2)) * gate;
  float fissure = max(f0, max(f1, f2));

  float h = 0.055 * broad + 0.032 * medium + 0.012 * grain + 0.045 * rim - 0.055 * basin - 0.085 * fissure;
  float albedo = sat(0.62 + broad * 0.22 + medium * 0.14 + grain * 0.09 + rim * 0.24 - basin * 0.14 - fissure * 0.56);
  float frost = smoothstep(0.42, 0.90, broad + 0.17 * p.y);

  return vec4(h, albedo, fissure, frost);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 ter = sampleTerrain(p);
  float hC = ter.x;
  float albedo = ter.y;
  float fissure = ter.z;
  float frost = ter.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.65);

  // 高频晶体细砾仅调制反照率
  float fineIce = (n3(p * 78.0) - 0.5) * 0.065;
  albedo = sat(albedo + fineIce);

  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float inc = mix(smoothInc, rawInc, 0.72);
  float horizon = smoothstep(-0.08, 0.08, mu);
  float light = 0.09 + 0.94 * spow(inc * horizon, 0.79);

  float viewZ = sat(dot(N, toEye));
  float rim = 1.0 - smoothstep(0.03, 0.40, viewZ);

  // 严格对应 index.mjs shade() L87-91 冰冷银青白与暗夜靛蓝反差
  float ice = albedo * light;
  vec3 nightBase = srgbToLin(vec3(9.0, 14.0, 26.0) / 255.0);
  vec3 iceCol = srgbToLin(vec3(215.0, 218.0, 219.0) / 255.0) * ice;
  vec3 sunWarm = srgbToLin(vec3(16.0 / 255.0, 0.0, 0.0)) * inc * horizon;
  vec3 frostTint = srgbToLin(vec3(0.0, 10.0 / 255.0, 13.0 / 255.0)) * frost;
  vec3 rimReflected = srgbToLin(vec3(7.0, 7.0, 13.3) / 255.0) * rim + srgbToLin(vec3(4.0, 4.0, 7.6) / 255.0) * frost * 0.25;

  // 冰裂隙内壁折射青蓝幽光
  vec3 riftBlue = srgbToLin(vec3(0.05, 0.24, 0.36)) * fissure * (0.25 + 0.75 * horizon);
  vec3 col = nightBase + iceCol + sunWarm + frostTint + rimReflected + riftBlue;

  // 柔和低掠角月缘星辉（近似 0.04 极微弱冰尘散射）
  float graze = spow(1.0 - viewZ, 4.0);
  col += graze * srgbToLin(vec3(0.14, 0.32, 0.46)) * (0.12 + 0.65 * max(0.0, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Boreas (proxima-c-i) 原生 07+09 真身球体 */
export function createBoreasOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBoreasOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'proxima-c-i-native-globe';
  mesh.userData = {
    boreasNativeOrbit: true,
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
