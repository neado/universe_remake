/**
 * Aurelia（edmunds-i · 埃德蒙兹暖岩星虚构卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/edmunds-i/index.js` 的 9 座多瓣撞击坑群与阴影色彩配方：
 * - 9 座标志性撞击坑（含主坑 r=0.39 的高耸中央峰及多瓣花边唇缘）+ 多尺度 3D 球面陨坑群
 * - 暖沙棕褐高地与低反照月海基岩对比（18 + l * [240, 206, 166]），背光面与坑影带冷蓝偏移
 * - 3D 球面 256×256 (37, 17) 对齐切片噪声，柔和切线梯度法线，零外部贴图与 DOM 依赖
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-edmunds';
const BODY_ID = 'edmunds-i';
const ROUTE_ID = 'atlas-orbit:edmunds-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x41555245) {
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
  const rand = createRng(0x41555245);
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
 * 判断当前 07/09 目标是否为埃德蒙兹暖岩星的卫星 Aurelia（edmunds-i）。
 */
export function isAureliaOrbit(target, state) {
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

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估单座 Aurelia 标志性撞击坑（对应 edmunds-i/index.js craters）
vec2 evalAureliaCrater(vec3 p, float lonDeg, float latDeg, float r, float depth, float rimH, float phase) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  if (cosA < cos(min(3.14159, r * 1.48))) return vec2(0.0);

  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, center));
  vec3 t2 = cross(center, t1);
  vec3 rel = p - center * cosA;
  float ang = atan(dot(rel, t2), dot(rel, t1));

  float rawD = acos(cosA);
  float d = rawD / (r * (1.0 + 0.045 * cos(5.0 * ang + phase) + 0.03 * cos(9.0 * ang - phase)));
  float dh = rimH * exp(-sq(d - 0.94) / 0.026) - depth * spow(max(0.0, 1.0 - d * d), 1.12);
  float da = 0.24 * exp(-sq(d - 0.94) / 0.03) - 0.14 * max(0.0, 1.0 - d * d);

  if (r > 0.30) {
    float peakD = length(p - normalize(center + t1 * 0.04 - t2 * 0.04));
    dh += 0.075 * exp(-sq(peakD / 0.09));
    da += 0.18 * exp(-sq(peakD / 0.09));
  }
  return vec2(dh, da);
}

// 评估 Aurelia 宏观地貌 (height, albedo)；高频沙粒噪点不入 height
vec2 sampleTerrain(vec3 p) {
  float n1 = n3(p * 4.2 + vec3(1.3, 0.7, 2.1)) - 0.5;
  float n2 = n3(p * 11.0 + vec3(3.7, 2.1, 0.9)) - 0.5;
  float n3v = n3(p * 23.0 + vec3(5.2, 4.4, 1.8)) - 0.5;

  float h = 0.028 * n1 + 0.015 * n2 + 0.008 * n3v;
  float al = 0.46 + 0.22 * n1 + 0.14 * n2 + 0.08 * n3v;

  vec2 acc = vec2(0.0);
  // 9 座主要特征撞击坑分布于球面可见与背侧半球
  acc += evalAureliaCrater(p, -18.0, 7.0, 0.38, 0.115, 0.075, 0.1);
  acc += evalAureliaCrater(p, 58.0, -26.0, 0.20, 0.070, 0.052, 1.5);
  acc += evalAureliaCrater(p, -72.0, -43.0, 0.14, 0.080, 0.036, 3.0);
  acc += evalAureliaCrater(p, 45.0, 34.0, 0.22, 0.085, 0.044, 4.0);
  acc += evalAureliaCrater(p, -62.0, 37.0, 0.15, 0.045, 0.023, 1.0);
  acc += evalAureliaCrater(p, 118.0, -32.0, 0.17, 0.065, 0.034, 3.5);
  acc += evalAureliaCrater(p, 162.0, 28.0, 0.12, 0.040, 0.020, 2.8);
  acc += evalAureliaCrater(p, -135.0, -42.0, 0.14, 0.038, 0.024, 5.0);
  acc += evalAureliaCrater(p, -142.0, 44.0, 0.11, 0.034, 0.018, 2.0);

  // 多尺度 3D 球面陨石坑补足近轨表面丰富度
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 8.8 : 21.0;
    float dp = oct == 0 ? 0.028 : 0.012;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.40) {
      vec3 cOff = vec3(fract(rv * 17.1), fract(rv * 41.3), fract(rv * 89.7)) * 0.46 + 0.27;
      float d = length(cf - cOff) / (0.14 + 0.12 * fract(rv * 23.7));
      if (d < 1.38) {
        float rim = exp(-sq(d - 0.94) / 0.026);
        float bowl = spow(max(0.0, 1.0 - d * d), 1.12);
        acc.x += dp * (0.65 * rim - bowl);
        acc.y += 0.12 * rim - 0.08 * bowl;
      }
    }
  }

  return vec2(h + acc.x, sat(al + acc.y));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 ter = sampleTerrain(p);
  float hC = ter.x;
  float al = ter.y;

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
  vec3 nDetail = normalize(N - clampedGrad * 0.62);

  // 高频月尘砂砾仅调反照率
  float grains = (n3(p * 82.0) - 0.5) * 0.095;
  al = sat(al + grains);

  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float inc = mix(smoothInc, rawInc, 0.72);
  float horizon = smoothstep(-0.07, 0.07, mu);

  float viewZ = sat(dot(N, toEye));
  // 对应 edmunds-i/index.js map() L52-59 暖沙棕褐高地与冷微蓝暗影底
  float l = sat(al * (0.14 * (1.0 - horizon) + horizon * (0.18 + 1.15 * spow(inc, 0.85))));
  vec3 darkBase = srgbToLin(vec3(14.0, 17.0, 32.0) / 255.0);
  vec3 warmDust = srgbToLin(vec3(240.0, 206.0, 166.0) / 255.0);
  vec3 col = darkBase * (0.65 + 0.35 * (1.0 - viewZ)) + warmDust * l;

  // 微弱暖褐月缘高相位反射
  float limb = spow(1.0 - viewZ, 4.0);
  col += limb * srgbToLin(vec3(0.45, 0.36, 0.30)) * (0.08 + 0.32 * max(0.0, mu + 0.2));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Aurelia (edmunds-i) 原生 07+09 真身球体 */
export function createAureliaOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createAureliaOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'edmunds-i-native-globe';
  mesh.userData = {
    aureliaNativeOrbit: true,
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
