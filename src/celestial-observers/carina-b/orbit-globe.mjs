/**
 * Carina b（carina-b · 船底座 1420 °C 裂壳熔岩星）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（1420 °C, 岩浆蒸气, B2IV 蓝白亚巨星照耀）
 * 与 `src/scene/exoplanet-surfaces.js`（lava, variant=1 极热熔岩星设定）：
 * - 剧烈碎裂的暗黑曜玄武岩板块与错动断崖，纵横交错的宽阔炽裂裂谷与滚烫岩浆海盆
 * - 炽白—明黄—炽橙—暗红高沸温岩浆梯度与随 `uWeatherTime` 呼吸翻涌的岩浆热流
 * - Carina B2IV 蓝白亚巨星（#7dbbff）昼面强冷光与暗红炽热岩浆蒸气边缘薄晕
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-b';
const ROUTE_ID = 'atlas-orbit:carina-b';
const NOISE_SIZE = 256;

function createRng(seed = 0x43415242) {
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
  const rand = createRng(0x43415242);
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
 * 判断当前 07/09 目标是否为船底座星系裂壳熔岩星 Carina b。
 */
export function isCarinaBOrbit(target, state) {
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
    p = p * 2.07 + vec3(7.9, 14.3, 5.7);
    a *= 0.51;
  }
  return s;
}

vec3 n3Vec(vec3 p) {
  return vec3(
    n3(p),
    n3(p + vec3(19.7, 31.1, 13.3)),
    n3(p + vec3(41.3, 7.9, 29.7))
  ) - 0.5;
}

// 评估 Carina b 碎裂玄武岩板块与滚烫岩浆海裂隙（freq > 50 不入 height）
vec4 evalLavaCrust(vec3 p) {
  vec3 warp = n3Vec(p * 3.4) * 0.22 + n3Vec(p * 8.8) * 0.08;
  vec3 pw = p + warp;

  float province = n3(pw * 2.85 + vec3(1.4, 2.7, 0.8));
  float bend = fbm4(pw * 6.9) + 0.5;
  float ridge = fbm4(pw * 15.8) + 0.5;
  float scarp = 1.0 - abs(2.0 * ridge - 1.0);

  // 多组剧烈裂壳张裂带 + 十字剪切岩浆通道
  float veinA = abs(dot(pw, normalize(vec3(0.32, 0.74, 0.59))) + 0.18 * sin(4.8 * pw.x + 1.1) + 0.08 * (bend - 0.5));
  float veinB = abs(dot(pw, normalize(vec3(-0.78, 0.36, 0.51))) - 0.16 + 0.12 * sin(5.6 * pw.y + 0.4) + 0.06 * (ridge - 0.5));
  float fault = min(veinA, veinB + 0.012);
  float branch = abs(ridge - 0.52 + 0.24 * (province - 0.5));
  float chasm = 1.0 - smoothstep(0.014, 0.092, fault);

  // 1420 °C 灼热岩浆海洼地与裂壳板块凸起
  float magmaSea = smoothstep(0.62, 0.82, 0.52 * province + 0.48 * bend);
  float h = 0.28 * province + 0.14 * bend + 0.09 * scarp - 0.26 * chasm - 0.16 * magmaSea;

  float cinder = smoothstep(0.24, 0.74, 0.58 * province + 0.42 * bend);
  float feeder = (1.0 - smoothstep(0.002, 0.028, fault)) * (0.40 + 0.60 * cinder);
  float rivers = (1.0 - smoothstep(0.004, 0.056, branch)) * smoothstep(0.34, 0.72, province + 0.28 * bend);
  float pools = smoothstep(0.64, 0.84, 0.55 * province + 0.45 * ridge);

  float lavaVal = sat(max(feeder, max(rivers * 0.88, max(pools * 0.94, magmaSea * 0.86))));
  float haloVal = sat(0.48 * exp(-fault * 17.0) * (0.4 + 0.6 * cinder) + 0.18 * exp(-branch * 10.0) + 0.28 * magmaSea);

  return vec4(h, lavaVal, haloVal, scarp);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = evalLavaCrust(p);
  float hC = macro.x;
  float lavaRaw = macro.y;
  float haloVal = macro.z;
  float scarp = macro.w;

  // 柔和限幅切线梯度法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = evalLavaCrust(normalize(p + t1 * eps)).x;
  float h2 = evalLavaCrust(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.48);

  // 高频浮渣焦壳与裂纹仅调制反照率
  float grit = n3(p * 74.0) - 0.5;
  float micro = n3(p * 188.0) - 0.5;

  // 碎裂玄武岩板块：黑曜岩底到炽焦红灰岩肩
  vec3 darkBasalt = srgbToLin(vec3(0.024, 0.022, 0.032));
  vec3 scorchedAsh = srgbToLin(vec3(0.195, 0.098, 0.068));
  vec3 crust = mix(darkBasalt, scorchedAsh, sat(0.20 + 0.62 * scarp + 0.24 * grit));
  crust *= 0.64 + 0.46 * scarp + 0.24 * grit + 0.14 * micro;

  // Carina B2IV 蓝白亚巨星（#7dbbff）昼面照明
  float mu = dot(N, sun);
  float rawInc = max(0.0, dot(nDetail, sun));
  float smoothInc = max(0.0, mu);
  float lambert = mix(smoothInc, rawInc, 0.72) * smoothstep(-0.12, 0.18, mu);

  vec3 blueGiantSun = srgbToLin(vec3(0.62, 0.84, 1.12));
  vec3 spaceGlow = srgbToLin(vec3(0.028, 0.036, 0.056));
  vec3 col = crust * (spaceGlow + blueGiantSun * lambert * 1.10);

  // 玄武岩碎壳受蓝白巨星斜照的冷蓝高光
  vec3 halfVec = normalize(sun + toEye);
  float shellSpec = spow(sat(dot(nDetail, halfVec)), 32.0) * (1.0 - lavaRaw) * lambert;
  col += blueGiantSun * shellSpec * 0.28;

  // 1420 °C 滚烫岩浆海与裂谷自发光（炽白 -> 亮橙 -> 暗红热晕）
  float pulse = 0.93 + 0.07 * sin(uWeatherTime * 1.6 + scarp * 8.0 + grit * 5.0);
  float heat = sat(lavaRaw * (0.90 + 0.22 * grit) * pulse);
  vec3 emberRed = vec3(0.56, 0.032, 0.004);
  vec3 magmaOrange = vec3(1.92, 0.36, 0.020);
  vec3 whiteHot = vec3(2.85, 1.75, 0.58);

  vec3 melt = mix(emberRed, magmaOrange, smoothstep(0.16, 0.68, heat));
  melt = mix(melt, whiteHot, smoothstep(0.68, 0.99, heat));
  col += melt * heat + vec3(0.82, 0.088, 0.012) * haloVal * pulse;

  // 滚烫岩浆蒸气边缘薄晕 + B2IV 蓝白亚巨星散射临边
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.1);
  col += srgbToLin(vec3(0.98, 0.36, 0.12)) * rim * (0.08 + 0.42 * haloVal);
  col += srgbToLin(vec3(0.36, 0.64, 0.98)) * rim * (0.03 + 0.48 * smoothstep(-0.20, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina b (carina-b) 原生 07+09 真身球体 */
export function createCarinaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaBOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'carina-b-native-globe';
  mesh.userData = {
    carinaBNativeOrbit: true,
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
