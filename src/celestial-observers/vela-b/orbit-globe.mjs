/**
 * Vela b（vela-b · 船帆脉冲星电离碳晶行星）原生 07+09 真身球体模块
 *
 * 结合 `src/celestial-observers/vela-b/index.js` 碳晶星远紫外与盘面意象，以及脉冲星风电离环境：
 * - 高压冷钢灰蓝到曜石黑碳晶板岩壳体，夹杂锐利的多面晶格断裂缝与微热紫青脉络
 * - 脉冲星高能风诱发的极区紫蓝/青电离碳 C II 极光雾与带电尘缕散射临边
 * - 纯 3D 球面 GLSL + 对齐偏移 256×256 DataTexture 噪声晶格，严守 5 条 GLSL 铁律
 */

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-b';
const ROUTE_ID = 'atlas-orbit:vela-b';
const NOISE_SIZE = 256;

function createRng(seed = 0x7e1ab2) {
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
  const rand = createRng(0x7e1ab2);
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
 * 判断当前 07/09 目标是否为船帆脉冲星系 Vela b（vela-b）。
 */
export function isVelaBOrbit(target, state) {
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
    p = p * 2.06 + vec3(9.7, 3.1, 14.3);
    a *= 0.52;
  }
  return s;
}

// 采样高压碳晶地壳与断裂沟谷 (height, facetTone, fissureGlow, hazeBand)
vec4 sampleCarbonSurface(vec3 p) {
  float macro = fbm4(p * 3.4);
  float plates = abs(fbm4(p * 6.8 + vec3(macro * 1.4, 2.1, -1.7)));
  float ridge = sat(1.0 - plates * 3.2);
  float riftNoise = abs(fbm4(p * 11.5 + vec3(plates * 1.8, 4.3, 0.9)));
  float fissure = exp(-sq(riftNoise / 0.042));

  // 中尺度撞击晶疤
  float craters = 0.0;
  vec3 gp = p * 7.5;
  vec3 cell = floor(gp);
  vec3 cf = fract(gp);
  float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  if (rv > 0.52) {
    vec3 off = vec3(fract(rv * 17.3), fract(rv * 41.1), fract(rv * 79.3)) * 0.44 + 0.28;
    float d = length(cf - off) / (0.14 + 0.12 * fract(rv * 23.7));
    if (d < 1.35) {
      float rim = exp(-sq((d - 1.0) / 0.14));
      float fl = sat((0.94 - d) * 2.4);
      craters += 0.06 * rim - 0.08 * fl;
    }
  }

  float h = 0.12 * macro + 0.08 * ridge - 0.045 * fissure + craters;
  float facet = sat(0.45 + 0.72 * macro + 0.42 * ridge);

  // 电离金属风带（index.js 波动曲线意象）
  float bandWave = sin(p.y * 16.0 + 1.8 * sin(p.x * 4.5 + p.z * 3.5) + macro * 5.0) * 0.5 + 0.5;
  return vec4(h, facet, fissure, bandWave);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 surf = sampleCarbonSurface(p);
  float hC = surf.x;
  float facet = surf.y;
  float fissure = surf.z;
  float bandWave = surf.w;

  // 柔和限幅切线梯度的碳晶棱脊微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0042;
  float h1 = sampleCarbonSurface(normalize(p + t1 * eps)).x;
  float h2 = sampleCarbonSurface(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.55);

  // 高频碳晶粒面仅调反照率
  float crystalSpark = n3(p * 86.0);

  // 对应 vela-b/index.js 碳晶色板 #070d24 -> #293957 -> #627fa4 -> #b2c9dc
  vec3 obsidian = srgbToLin(vec3(0.028, 0.051, 0.141));
  vec3 slateMid = srgbToLin(vec3(0.161, 0.224, 0.341));
  vec3 steelHigh = srgbToLin(vec3(0.384, 0.498, 0.643));
  vec3 frostRim = srgbToLin(vec3(0.698, 0.788, 0.863));

  vec3 rock = mix(obsidian, slateMid, smoothstep(0.15, 0.55, facet));
  rock = mix(rock, steelHigh, smoothstep(0.50, 0.88, facet));
  rock = mix(rock, frostRim, 0.35 * smoothstep(0.75, 0.98, facet) * smoothstep(0.55, 0.95, crystalSpark));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.12, 0.08, mu);

  float viewN = sat(dot(N, toEye));
  float spec = spow(sat(dot(nDetail, normalize(sun + toEye))), 34.0) * smoothstep(-0.05, 0.1, mu);

  // 脉冲星蓝青日照 + 420C 深裂缝紫青热/电离辉光
  vec3 pulsarSun = srgbToLin(vec3(0.78, 0.92, 1.08));
  vec3 nightAmbient = srgbToLin(vec3(0.032, 0.048, 0.105));
  vec3 col = rock * (nightAmbient + pulsarSun * 1.15 * spow(lit, 0.75));
  col += srgbToLin(vec3(0.58, 0.86, 1.0)) * (0.20 * spec * (0.4 + 0.6 * crystalSpark));

  // 电离碳 II 辉光（133 nm 伪彩对应的紫-天蓝脉冲极光带与晶缝深层热光）
  float pulse = 0.82 + 0.18 * sin(uWeatherTime * 1.4 + p.x * 4.0);
  float polarAuroral = smoothstep(0.52, 0.92, abs(p.y) + 0.14 * (bandWave - 0.5));
  vec3 ionViolet = srgbToLin(vec3(0.667, 0.569, 0.992)); // #aa91fd
  vec3 ionCyan = srgbToLin(vec3(0.459, 0.902, 1.0));     // #75e6ff
  col += mix(ionViolet, ionCyan, bandWave) * (0.14 * polarAuroral * pulse + 0.045 * fissure * pulse);
  col += srgbToLin(vec3(0.44, 0.22, 0.65)) * fissure * 0.12;

  // 带电离子大气外层稀薄晕环
  float fresnel = spow(1.0 - viewN, 3.2);
  col += mix(ionViolet, ionCyan, 0.55) * fresnel * (0.22 + 0.55 * smoothstep(-0.3, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vela b (vela-b) 原生 07/09 真身球体 */
export function createVelaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaBOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vela-b-native-globe';
  mesh.userData = {
    velaBNativeOrbit: true,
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
