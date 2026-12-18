/**
 * Vega b（vega-b · 织女星碎屑盘系虚构热巨行星）原生 07+09 真身球体模块
 *
 * 结合 `src/celestial-observers/vega-b/model.js`、`index.js`（WASP-17 b 8.6 μm 石英颗粒云与硅酸盐边缘散射类比）
 * 与 `star-systems-catalog.js`（#e6a66c 灼热硅酸盐与铁雾云带、1180 °C）设定：
 * - 灼热硅酸盐（亮金/石英白）与深紫褐铁雾（#26141d）的超旋转湍流喷流云带
 * - 焦橙—炽红深层热辐射云隙，在暗面与晨昏线处透出深层赤红热辉（Nightside Thermal Glow）
 * - 昼侧织女星 A0V 蓝白强光与暖金石英颗粒薄大气边缘散射
 */

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-b';
const ROUTE_ID = 'atlas-orbit:vega-b';
const NOISE_SIZE = 256;

function createRng(seed = 0xe6a66c) {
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
  const rand = createRng(0xe6a66c);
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
 * 判断当前 07/09 目标是否为织女星系热巨行星 Vega b（vega-b）。
 */
export function isVegaBOrbit(target, state) {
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
  float s = 0.52;
  for (int i = 0; i < 4; i++) {
    t += (n3(p) - 0.5) * s;
    p = p * 2.04 + vec3(13.7, 7.1, 19.3);
    s *= 0.51;
  }
  return t;
}

mat2 spin2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

// 3D 无接缝热巨行星超旋转云带：返回 vec4(albedoRGB, thermalGapFactor)
vec4 sampleHotClouds(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));

  // 赤道附近高速平流切变与大型热气旋涡旋 (lon ≈ 0.88, lat ≈ -0.19)
  vec3 vCenter = vec3(cos(-0.19) * cos(0.88), sin(-0.19), cos(-0.19) * sin(0.88));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vCenter));
  vec3 northAxis = cross(vCenter, eastAxis);
  vec3 delta = p - vCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.72);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.32, 0.72, dot(p, vCenter));
  float eddy = exp(-sq(5.8 * vRad)) * vMask;
  vec2 vCurled = spin2(4.4 * eddy) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.72 * northAxis) * 0.48);

  vec3 drift = vec3(uWeatherTime * 0.022, 0.0, -uWeatherTime * 0.017);
  vec3 qSample = vec3(pFlow.x * 2.3, lat * 2.6, pFlow.z * 2.3) + drift;
  float a = field3(qSample * vec3(2.2, 4.0, 2.2));
  float b = field3(qSample * vec3(5.0, 11.5, 5.0) + a * 2.3);
  float c = field3(qSample * vec3(15.0, 32.0, 15.0) + b * 2.1 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.055 + b * 0.026 + c * 0.009;
  float jets = 0.52
    + 0.21 * sin(w * 20.0 + 1.5 * cos(7.0 * w))
    + 0.13 * sin(w * 42.0 - 1.8)
    + 0.08 * sin(104.0 * w + 3.6 * b)
    + 0.04 * sin(w * 260.0 + 5.0 * a)
    + 0.22 * (b + c);

  // 高频硅酸盐微晶云絮仅调制云纹，不进法线
  float fineMist = n3(pFlow * 66.0 + drift * 2.0) - 0.5;

  vec3 ironCloud = srgbToLin(vec3(0.16, 0.10, 0.13));
  vec3 amberRust = srgbToLin(vec3(0.86, 0.50, 0.27));
  vec3 quartzCream = srgbToLin(vec3(0.99, 0.87, 0.69));

  vec3 col = mix(ironCloud, amberRust, smoothstep(0.14, 0.68, jets));
  col = mix(col, quartzCream, smoothstep(0.62, 1.05, jets + 0.18 * fineMist) * 0.85);
  col += srgbToLin(vec3(0.16, 0.11, 0.08)) * (0.75 * c + 0.45 * b);

  // 热风暴眼：外圈明亮石英云壁，内部透出铁雾与灼热深层辐射
  float eyeRing = exp(-sq((vRad - 0.12 - 0.016 * c) / 0.032)) * smoothstep(0.45, 0.82, dot(p, vCenter));
  col = mix(col, srgbToLin(vec3(0.45, 0.14, 0.09)) + 0.20 * b, 0.66 * eddy);
  col += srgbToLin(vec3(0.24, 0.16, 0.10)) * eyeRing;

  // 高纬较暗冷靛蓝铁雾极盖
  float polar = smoothstep(0.68, 1.35, abs(w));
  vec3 polarMist = srgbToLin(vec3(0.15, 0.22, 0.31)) * (0.55 + 0.65 * jets);
  col = mix(col, polarMist, polar * 0.82);

  // 云层缝隙热透射遮罩（越薄处、越靠近赤道热区与涡旋核心，暗面辐射越亮）
  float eqHeat = 0.55 + 0.45 * exp(-sq(w * 2.2));
  float gapMask = sat((0.52 - jets) * 2.1 + eddy * 0.72) * eqHeat;
  return vec4(col, gapMask);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 cloud = sampleHotClouds(p);
  vec3 tint = cloud.rgb;
  float thermalGap = cloud.a;

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 3.2);
  float diffuse = spow(max(mu, 0.0), 0.56) * (0.70 + 0.30 * spow(limb, 0.36));

  // Vega A0V 蓝白主序星强直射光
  vec3 starTint = srgbToLin(vec3(1.06, 1.11, 1.18));
  vec3 nightAmbient = srgbToLin(vec3(0.024, 0.020, 0.032));
  vec3 col = tint * (nightAmbient + starTint * diffuse);

  // 1180 °C 深层硅酸盐与铁雾热辐射（夜侧及晨昏暗区可见炽红橙余晖）
  float nightWeight = 1.0 - smoothstep(-0.28, 0.35, mu);
  vec3 deepThermal = mix(srgbToLin(vec3(0.68, 0.14, 0.04)), srgbToLin(vec3(1.0, 0.46, 0.14)), thermalGap);
  col += deepThermal * thermalGap * (0.16 + 0.84 * nightWeight) * 0.62;

  // 昼侧石英边缘大气散射（呼应 vega-b/index.js 琥珀金至冷青散射）
  vec3 rimDay = mix(srgbToLin(vec3(0.42, 0.68, 0.78)), srgbToLin(vec3(1.0, 0.72, 0.45)), 0.58);
  col += rimDay * scattered * (0.16 + 0.84 * smoothstep(-0.35, 0.40, mu));
  col += srgbToLin(vec3(1.0, 0.78, 0.52)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega b (vega-b) 原生 07/09 真身球体 */
export function createVegaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaBOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vega-b-native-globe';
  mesh.userData = {
    vegaBNativeOrbit: true,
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
