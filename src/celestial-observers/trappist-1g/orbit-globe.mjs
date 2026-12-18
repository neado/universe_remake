/**
 * TRAPPIST-1g（trappist-1g · 全球冰洋厚大气超级地球 / Glacies 近轨母星背景）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（-75 °C 全球冰洋厚大气、#7ac3d4）设定：
 * - 半透明多层青银冰雾环流云带与剪切冰晶高云涡旋（体现冰巨星级厚大气层）
 * - 云带稀疏窗口下隐约透出底层冻结的暗青深海冰壳与几何冰缝纹理，与卫星 Glacies (t1g-i) 形成呼应
 * - 厚密水青色散射大气临边与 M8V 超冷红矮星微暖照耀下的柔和昼夜过渡
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1g';
const ROUTE_ID = 'atlas-orbit:trappist-1g';
const NOISE_SIZE = 256;

function createRng(seed = 0x7ac3d4) {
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
  const rand = createRng(0x7ac3d4);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1g（包括作为 Glacies 卫星近轨母星背景）。
 */
export function isTrappist1gOrbit(target, state) {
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

float field3(vec3 p) {
  float t = 0.0;
  float s = 0.51;
  for (int i = 0; i < 4; i++) {
    t += (n3(p) - 0.5) * s;
    p = p * 2.05 + vec3(12.3, 8.7, 15.1);
    s *= 0.51;
  }
  return t;
}

mat2 spin2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

// 底层冻结暗青冰壳与半透明青银环流云带混合评估
vec3 evalIceGiantShell(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));

  // 底层暗青冰壳纹理（仅在云隙窗口中隐约显露）
  float crustNoise = field3(p * 4.2 + vec3(1.1, 2.3, 0.7));
  float seamField = abs(field3(p * 8.4 + vec3(crustNoise * 1.4)));
  float iceCrack = 1.0 - smoothstep(0.015, 0.055, seamField);
  vec3 deepOceanIce = srgbToLin(vec3(0.06, 0.24, 0.34));
  vec3 iceShellTint = srgbToLin(vec3(0.32, 0.62, 0.72));
  vec3 underCrust = mix(iceShellTint, deepOceanIce, iceCrack * 0.85 + sat(-crustNoise) * 0.45);

  // 上层青银厚大气环流与冷气旋涡旋（lon ≈ 0.62, lat ≈ -0.22）
  vec3 vCenter = vec3(cos(-0.22) * cos(0.62), sin(-0.22), cos(-0.22) * sin(0.62));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vCenter));
  vec3 northAxis = cross(vCenter, eastAxis);
  vec3 delta = p - vCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.85);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.36, 0.74, dot(p, vCenter));
  float vStrength = exp(-sq(6.2 * vRad)) * vMask;
  vec2 vCurled = spin2(4.2 * vStrength) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.85 * northAxis) * 0.46);

  vec3 drift = vec3(uWeatherTime * 0.013, 0.0, -uWeatherTime * 0.010);
  vec3 qCoord = vec3(pFlow.x * 2.5, lat * 2.8, pFlow.z * 2.5) + drift;
  float a = field3(qCoord * vec3(2.4, 4.6, 2.4));
  float b = field3(qCoord * vec3(5.4, 13.0, 5.4) + a * 2.1);
  float c = field3(qCoord * vec3(16.0, 34.0, 16.0) + b * 1.9 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.048 + b * 0.022 + c * 0.008;
  float jets = 0.54
    + 0.18 * sin(w * 26.0 + 1.5 * cos(8.0 * w))
    + 0.11 * sin(w * 52.0 - 1.7)
    + 0.07 * sin(118.0 * w + 3.5 * b)
    + 0.18 * (b + c);

  // 高频冰晶薄雾粒仅调制云带反照率
  float fineMist = n3(pFlow * 68.0 + drift * 1.6) - 0.5;

  vec3 midTealCloud = srgbToLin(vec3(0.32, 0.65, 0.76));
  vec3 silverCloud = srgbToLin(vec3(0.78, 0.92, 0.96));
  vec3 cloudBand = mix(midTealCloud, silverCloud, smoothstep(0.28, 0.96, jets + 0.14 * fineMist));

  // 涡旋中心略显深邃暗青
  cloudBand = mix(cloudBand, srgbToLin(vec3(0.18, 0.44, 0.58)) + 0.16 * b, 0.65 * vStrength);
  float eyeRing = exp(-sq((vRad - 0.10 - 0.014 * c) / 0.025)) * smoothstep(0.45, 0.82, dot(p, vCenter));
  cloudBand += silverCloud * eyeRing * 0.35;

  // 云窗透明混合（高纬及亮带云层更厚，低谷带隐约透出暗青冰缝底壳）
  float cloudOpacity = sat(0.56 + 0.34 * jets + 0.22 * smoothstep(0.55, 1.25, abs(w)));
  return mix(underCrust, cloudBand, cloudOpacity);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec3 tint = evalIceGiantShell(p);

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 2.9);
  float diffuse = spow(max(mu, 0.0), 0.58) * (0.66 + 0.34 * spow(limb, 0.36));

  // M8V 超冷红矮星微暖照耀 + 厚冰云水青瑞利补光
  vec3 m8Star = srgbToLin(vec3(1.08, 0.86, 0.74));
  vec3 nightTint = srgbToLin(vec3(0.020, 0.052, 0.088));

  vec3 col = tint * (nightTint + m8Star * diffuse);
  col += srgbToLin(vec3(0.022, 0.058, 0.078)) * (0.5 + 0.5 * mu);

  // 水青色厚大气散射临边（作为 Glacies 近轨母星背景极具层次感）
  col += srgbToLin(vec3(0.40, 0.84, 0.90)) * scattered * (0.16 + 0.84 * smoothstep(-0.38, 0.42, mu)) * 0.62;
  col += srgbToLin(vec3(0.84, 0.96, 0.98)) * spow(1.0 - limb, 16.0) * smoothstep(-0.24, 0.36, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1g 原生 07/09 真身球体 */
export function createTrappist1gOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1gOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'trappist-1g-native-globe';
  mesh.userData = {
    trappist1gNativeOrbit: true,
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
