/**
 * Sirius IV（sirius-4 · 天狼星 A/B 双星系虚构冰巨星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/sirius-4/index.js`（`fields`、`renderDisk` 深蓝甲烷吸收与高空冰卷云模型）
 * 与 `star-systems-catalog.js`（#4f78c8 深蓝甲烷超临界层、-188 °C）设定：
 * - 深钴蓝至皇家蓝甲烷超临界对流底云（#173068 / #4f78c8）
 * - 南纬标志性大暗斑反气旋涡旋（Great Dark Vortex）及其伴生亮青白高空甲烷冰晶卷云斑块
 * - 极区高空亮青丝状云带与天狼星 A 蓝白主序星高反照瑞利甲烷散射临边
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-4';
const ROUTE_ID = 'atlas-orbit:sirius-4';
const NOISE_SIZE = 256;

function createRng(seed = 0x4f78c8) {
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
  const rand = createRng(0x4f78c8);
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
 * 判断当前 07/09 目标是否为天狼星系深蓝冰巨星 Sirius IV（sirius-4）。
 */
export function isSirius4Orbit(target, state) {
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
    p = p * 2.06 + vec3(14.3, 6.9, 11.1);
    s *= 0.50;
  }
  return t;
}

// 评估局地椭圆斑块（对应 sirius-4/index.js markCloud 弯曲伴生高空冰卷云与大暗斑）
float evalCirrusPatch(vec3 p, float lon, float lat, float sx, float sy, float tilt) {
  vec3 center = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
  float dotP = dot(p, center);
  if (dotP < 0.25) return 0.0;
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, center));
  vec3 northAxis = cross(center, eastAxis);
  vec3 delta = p - center;
  float m = dot(delta, eastAxis);
  float n = dot(delta, northAxis) + tilt * m + 0.36 * m * m;
  return exp(-(sq(m / sx) + sq(n / sy))) * smoothstep(0.25, 0.65, dotP);
}

// 3D 无接缝甲烷超临界云海 + 高空离散亮白冰卷云（移植自 sirius-4/index.js fields()）
vec2 sampleMethaneDeck(vec3 p) {
  vec3 drift = vec3(uWeatherTime * 0.014, 0.0, -uWeatherTime * 0.011);
  vec3 q = p + drift;

  float mild = field3(q * vec3(4.5, 9.5, 4.5));
  float warp = mild * 0.22 + field3(q * vec3(9.0, 18.0, 9.0)) * 0.08;
  float lat = asin(clamp(p.y, -1.0, 1.0)) + warp * 0.45 + 0.04 * sin(6.0 * p.x + 5.0 * p.y);

  float fibre = 0.43 * (n3(q * vec3(7.5, 22.0, 7.5)) - 0.5)
    + 0.36 * (n3(q * vec3(15.0, 48.0, 15.0)) - 0.5)
    + 0.21 * (n3(q * vec3(32.0, 86.0, 32.0)) - 0.5);
  float curl = 0.50 + 0.50 * sin(26.0 * lat + 6.5 * mild);

  // 南半球标志性深钴蓝大暗斑（shadow）
  float darkSpot = evalCirrusPatch(p, -0.55, -0.34, 0.26, 0.11, -0.32);
  float deck = sat(0.42 + curl * 0.22 + mild * 0.28 + fibre * 0.30 - 0.28 * darkSpot);

  // 高空离散亮白甲烷冰晶卷云斑块（patch / plume / polar / streak / tail）
  float threads = sat((fibre + 0.32) * 1.75);
  float patchA = evalCirrusPatch(p, -0.48, -0.22, 0.36, 0.068, -0.18);
  float plume = evalCirrusPatch(p, 0.72, 0.26, 0.30, 0.079, 0.23);
  float polar = evalCirrusPatch(p, 1.85, -0.64, 0.56, 0.085, -0.04);
  float streak = evalCirrusPatch(p, -2.05, 0.48, 0.48, 0.042, 0.06);
  float tail = evalCirrusPatch(p, 2.55, -0.18, 0.32, 0.044, 0.42);
  float polarRibbon = smoothstep(0.66, 0.94, abs(p.y)) * (0.45 + 0.55 * curl);

  float highCloud = sat((patchA * 0.94 + plume * 0.72 + polar * 0.70 + streak * 0.48 + tail * 0.44 + polarRibbon * 0.42)
    * (0.52 + 0.85 * threads) * (0.76 + 0.24 * mild));
  return vec2(deck, highCloud);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec2 clouds = sampleMethaneDeck(p);
  float deck = clouds.x;
  float highCov = clouds.y;

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);

  // 甲烷倾斜光程吸收（对应 sirius-4/index.js slant optical depth & renderDisk）
  float slant = 0.5 * (1.0 + 1.0 / max(0.28, limb));
  float methaneAtten = exp(-0.42 * slant * (1.0 - highCov * 0.72));

  // 深钴海蓝甲烷云海 -> 高空亮青白甲烷冰卷云
  vec3 deepMethane = srgbToLin(vec3(0.055, 0.135, 0.34));
  vec3 royalBlue = srgbToLin(vec3(0.26, 0.47, 0.80));
  vec3 iceCirrus = srgbToLin(vec3(0.82, 0.95, 1.0));

  vec3 deckCol = mix(deepMethane, royalBlue, smoothstep(0.14, 0.82, deck)) * methaneAtten;
  vec3 tint = mix(deckCol, iceCirrus, highCov * 0.88);

  float diffuse = spow(max(mu, 0.0), 0.62) * (0.66 + 0.34 * spow(limb, 0.40));
  vec3 siriusLight = srgbToLin(vec3(0.96, 1.04, 1.15));
  vec3 nightTint = srgbToLin(vec3(0.018, 0.036, 0.088));

  vec3 col = tint * (nightTint + siriusLight * diffuse);
  // 瑞利与甲烷散射冰蓝临边光晕
  float rim = spow(1.0 - limb, 3.0);
  col += srgbToLin(vec3(0.28, 0.62, 0.96)) * rim * (0.16 + 0.84 * smoothstep(-0.36, 0.42, mu));
  col += srgbToLin(vec3(0.70, 0.90, 1.0)) * spow(1.0 - limb, 14.0) * smoothstep(-0.22, 0.36, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Sirius IV (sirius-4) 原生 07/09 真身球体 */
export function createSirius4OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSirius4OrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'sirius-4-native-globe';
  mesh.userData = {
    sirius4NativeOrbit: true,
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
