/**
 * Cygnus b（cygnus-b · 天鹅座双星系虚构双影熔岩星）原生 07+09 真身球体模块
 *
 * 结合 `src/celestial-observers/cygnus-b/model.js`、`index.js`、`star-systems-catalog.js`
 * 与 `src/scene/exoplanet-surfaces.js`（lava 熔岩行星设定）：
 * - 冷蓝超巨星（#8cdfff）与暖橙伴星（#ffba7e）双星照明：玄武岩褶皱崖壁呈现双色温冷暖交错边光
 * - 黑曜岩玄武岩硬壳、褶皱脊与火山撞击坑，纵贯球面的灼热熔岩裂谷网、支流岩浆脉与脉动火山湖
 * - 红蓝双星电离硅酸蒸气薄晕，3D 球面 256×256 (37, 17) 对齐切片噪声，柔和切线梯度法线
 */

const SYSTEM_ID = 'cygnus-binary';
const BODY_ID = 'cygnus-b';
const ROUTE_ID = 'atlas-orbit:cygnus-b';
const NOISE_SIZE = 256;

function createRng(seed = 0x43594742) {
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
  const rand = createRng(0x43594742);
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
 * 判断当前 07/09 目标是否为天鹅座双星系行星 Cygnus b。
 */
export function isCygnusBOrbit(target, state) {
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
    p = p * 2.07 + vec3(8.3, 15.1, 4.7);
    a *= 0.51;
  }
  return s;
}

vec3 n3Vec(vec3 p) {
  return vec3(
    n3(p),
    n3(p + vec3(17.3, 29.1, 13.7)),
    n3(p + vec3(37.7, 11.3, 43.9))
  ) - 0.5;
}

float caldera(vec3 p, vec3 c, float r) {
  float d = length(p - normalize(c)) / r;
  return 0.16 * exp(-sq((d - 0.96) * 8.0)) - 0.21 * (1.0 - smoothstep(0.45, 0.92, d));
}

// 评估中低频玄武岩壳体高度、主熔岩裂谷、蛛网支脉与破火山口（不混入 >50 噪点）
vec4 sampleLavaWorld(vec3 p) {
  vec3 warp = n3Vec(p * 3.8) * 0.20 + n3Vec(p * 9.5) * 0.07;
  vec3 pw = p + warp;

  float plate = n3(pw * 3.1);
  float bend = fbm4(pw * 6.8) + 0.5;
  float ridge = fbm4(pw * 15.4) + 0.5;
  float scarp = 1.0 - abs(2.0 * ridge - 1.0);

  // 主断裂裂谷带 + 分叉熔岩通道
  float veinA = dot(pw, normalize(vec3(0.26, 0.71, 0.47))) + 0.16 * sin(4.7 * pw.x + 1.2) + 0.06 * (bend - 0.5);
  float faultA = abs(veinA);
  float faultB = abs(dot(pw, normalize(vec3(-0.62, 0.42, 0.66))) - 0.14 + 0.11 * sin(5.5 * pw.y + 0.7) + 0.05 * (ridge - 0.5));
  float fault = min(faultA, faultB + 0.015);

  float branch = abs(ridge - 0.52 + 0.22 * (plate - 0.5));
  float valley = 1.0 - smoothstep(0.015, 0.085, fault);

  float h = 0.26 * plate + 0.14 * bend + 0.08 * scarp - 0.22 * valley;
  h += caldera(p, vec3(-0.42, 0.36, 0.83), 0.16);
  h += caldera(p, vec3(0.58, -0.25, 0.77), 0.13);
  h += caldera(p, vec3(0.12, 0.74, -0.66), 0.19);
  h += caldera(p, vec3(-0.68, -0.52, -0.51), 0.15);

  // 岩浆主脉、支流与破口热湖遮罩
  float ash = smoothstep(0.28, 0.72, 0.60 * plate + 0.40 * bend);
  float feeder = (1.0 - smoothstep(0.002, 0.022, fault)) * (0.35 + 0.65 * ash);
  float rivers = (1.0 - smoothstep(0.003, 0.048, branch)) * smoothstep(0.38, 0.74, plate + 0.25 * bend);
  float vents = smoothstep(0.65, 0.85, 0.55 * plate + 0.45 * ridge);
  float lavaRaw = sat(max(feeder, max(rivers * 0.86, vents * 0.92)));
  float halo = 0.44 * exp(-fault * 20.0) * (0.4 + 0.6 * ash) + 0.14 * exp(-branch * 11.0) * ash;

  return vec4(h, lavaRaw, sat(halo), scarp);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sunB = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 双星副光源（暖橙伴星 A，相对蓝超巨星 B 产生约 32° 双影偏角并随轨道缓慢微摆）
  float orbitYaw = 0.56 + 0.18 * sin(uWeatherTime * 0.12);
  float cY = cos(orbitYaw);
  float sY = sin(orbitYaw);
  vec3 sunA = normalize(vec3(
    sunB.x * cY - sunB.z * sY,
    clamp(sunB.y + 0.16, -0.95, 0.95),
    sunB.x * sY + sunB.z * cY
  ));

  vec4 macro = sampleLavaWorld(p);
  float hC = macro.x;
  float lavaRaw = macro.y;
  float halo = macro.z;
  float scarp = macro.w;

  // 柔和限幅切线梯度法线（严格遵守铁律 4）
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleLavaWorld(normalize(p + t1 * eps)).x;
  float h2 = sampleLavaWorld(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.45);

  // 高频黑曜岩/火山灰粒仅调制反照率与岩浆细丝
  float grit = n3(p * 68.0) - 0.5;
  float micro = n3(p * 184.0) - 0.5;

  // 玄武岩硬壳色调：冷黑曜石 -> 深灰棕赭火山岩台地
  vec3 obsidian = srgbToLin(vec3(0.036, 0.034, 0.052));
  vec3 scorchedBasalt = srgbToLin(vec3(0.185, 0.118, 0.095));
  vec3 crust = mix(obsidian, scorchedBasalt, sat(0.25 + 0.58 * scarp + 0.24 * grit));
  crust *= 0.66 + 0.44 * scarp + 0.20 * grit + 0.12 * micro;

  // 双星光照（对应 cygnus-b/model.js A 星暖橙 #ffba7e, B 星冷蓝 #8cdfff）
  float muB = dot(N, sunB);
  float lamB = mix(max(0.0, muB), max(0.0, dot(nDetail, sunB)), 0.72) * smoothstep(-0.12, 0.16, muB);
  float muA = dot(N, sunA);
  float lamA = mix(max(0.0, muA), max(0.0, dot(nDetail, sunA)), 0.72) * smoothstep(-0.12, 0.16, muA);

  vec3 starBCol = srgbToLin(vec3(0.55, 0.87, 1.00)) * 1.08;
  vec3 starACol = srgbToLin(vec3(1.00, 0.73, 0.49)) * 0.76;
  vec3 ambientCol = srgbToLin(vec3(0.038, 0.042, 0.068));

  vec3 col = crust * (ambientCol + starBCol * lamB + starACol * lamA);

  // 玄武岩矿脉高光微闪
  vec3 halfB = normalize(sunB + toEye);
  float obsidianGlint = spow(sat(dot(nDetail, halfB)), 36.0) * (1.0 - lavaRaw) * 0.16 * lamB;
  col += starBCol * obsidianGlint;

  // 灼热熔岩裂谷网与呼吸脉动
  float pulse = 0.94 + 0.06 * sin(uWeatherTime * 1.4 + scarp * 9.0 + grit * 4.0);
  float heat = sat(lavaRaw * (0.90 + 0.18 * grit) * pulse);
  vec3 deepMagma = vec3(0.45, 0.024, 0.004);
  vec3 brightLava = vec3(1.68, 0.30, 0.018);
  vec3 corePlasma = vec3(2.45, 1.15, 0.24);

  vec3 melt = mix(deepMagma, brightLava, smoothstep(0.20, 0.72, heat));
  melt = mix(melt, corePlasma, smoothstep(0.72, 0.99, heat));
  col += melt * heat + vec3(0.68, 0.065, 0.008) * halo * pulse;

  // 电离硅酸蒸气双色大气临边
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 3.0);
  float dayB = smoothstep(-0.20, 0.45, muB);
  float dayA = smoothstep(-0.20, 0.45, muA);
  col += srgbToLin(vec3(0.32, 0.68, 0.96)) * rim * (0.04 + 0.46 * dayB);
  col += srgbToLin(vec3(0.95, 0.45, 0.18)) * rim * (0.05 + 0.38 * dayA);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cygnus b 原生 07+09 真身球体 */
export function createCygnusBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCygnusBOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'cygnus-b-native-globe';
  mesh.userData = {
    cygnusBNativeOrbit: true,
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
