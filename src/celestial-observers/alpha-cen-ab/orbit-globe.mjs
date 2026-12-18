/**
 * Cen 外轨气巨星（alpha-cen-ab · 半人马座 α A/B 外轨虚构气态巨行星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/alpha-cen-ab/index.js` 的 3D 云带物理场：
 * - 4 座大型反气旋/气旋椭圆形风暴涡旋（(29°,-24°) 主风暴眼、(-81°,28°)、(123°,-37°)、(-147°,-14°)）
 * - 6 处低光深层云隙天窗（(-24°,11°) 北赤道云隙等）与 (45°,18°) 亮白高云堤
 * - 木星级奶油金白 (255,238,202) 到浓赤褐深带 (162,91,67) 的立体多层云流及温暖琥珀临边微晕
 * - 无环设定，严守 5 条 GLSL 铁律，全程无接缝 3D 球面坐标运算
 */

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'alpha-cen-ab';
const ROUTE_ID = 'atlas-orbit:alpha-cen-ab';
const NOISE_SIZE = 256;

function createRng(seed = 0xa1face) {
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
  const rand = createRng(0xa1face);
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
 * 判断当前 07/09 目标是否为半人马座预设巨行星 Cen 外轨气巨星（alpha-cen-ab）。
 */
export function isAlphaCenABOrbit(target, state) {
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

vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 切空间局部坐标投影（完全无经度接缝）
vec2 tangentDelta(vec3 p, float lonDeg, float latDeg) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = dot(p, center);
  if (cosA < 0.25) return vec2(99.0);
  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 east = normalize(cross(up, center));
  vec3 north = cross(center, east);
  vec3 d = p - center;
  return vec2(dot(d, east), dot(d, north));
}

// 单座风暴涡旋扭曲（对应 alpha-cen-ab/index.js swirls）
// 返回 vec4(warpX_dx, warpY_dy, eye, curl) 简化为球面位移与特征量
void applySwirl(
  vec3 p, float lonDeg, float latDeg, float wDeg, float hDeg, float strength, float ampl,
  inout vec3 pFlow, inout float eye, inout float curl
) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float cosA = dot(p, center);
  if (cosA < 0.3) return;
  vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 east = normalize(cross(up, center));
  vec3 north = cross(center, east);
  vec3 rel = p - center;
  float wRad = radians(wDeg);
  float hRad = radians(hDeg);
  float a = dot(rel, east) / wRad;
  float b = dot(rel, north) / hRad;
  float r2 = a * a + b * b;
  if (r2 > 10.0) return;

  float t = strength * exp(-r2 * 0.56);
  float ct = cos(t);
  float st = sin(t);
  float dx = (a * (ct - 1.0) - b * st) * wRad;
  float dy = (a * st + b * (ct - 1.0)) * hRad;
  pFlow = normalize(pFlow + dx * east + dy * north);

  float filament = 0.5 + 0.5 * sin(13.0 * sqrt(max(r2, 1e-6)) + 2.0 * atan(b, a) - 2.2 * t);
  eye = max(eye, ampl * exp(-r2 * 1.65));
  curl += ampl * (filament - 0.52) * exp(-r2 * 0.72);
}

float evalBlob(vec3 p, float lonDeg, float latDeg, float wxDeg, float wyDeg) {
  vec2 d = tangentDelta(p, lonDeg, latDeg);
  if (d.x > 50.0) return 0.0;
  float ux = d.x / radians(wxDeg);
  float uy = d.y / radians(wyDeg);
  return exp(-0.5 * (ux * ux + uy * uy));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 4 座木星级椭圆形涡旋（index.js L32）
  vec3 pFlow = p;
  float eye = 0.0;
  float curl = 0.0;
  applySwirl(p, 29.0, -24.0, 22.0, 9.0, 3.5, 1.0, pFlow, eye, curl);
  applySwirl(p, -81.0, 28.0, 18.0, 9.0, -3.1, 0.76, pFlow, eye, curl);
  applySwirl(p, 123.0, -37.0, 16.0, 8.0, 2.9, 0.66, pFlow, eye, curl);
  applySwirl(p, -147.0, -14.0, 18.0, 8.0, -2.9, 0.74, pFlow, eye, curl);

  vec3 flowSample = pFlow + vec3(uWeatherTime * 0.012, 0.0, 0.0);
  float b = n3(flowSample * vec3(5.0, 8.0, 5.0) + vec3(1.1, 3.7, 2.3));
  float n = n3(flowSample * vec3(14.0, 24.0, 14.0) + vec3(4.1, 0.7, 5.9));
  float fine = n3(flowSample * vec3(32.0, 48.0, 32.0) + vec3(7.3, 2.1, 9.1));

  float latFlow = asin(clamp(pFlow.y, -1.0, 1.0));
  float warped = latFlow + 0.043 * (b - 0.5) + 0.021 * (n - 0.5) + 0.004 * sin(pFlow.x * 9.0 + pFlow.z * 9.0);
  float phaseMix = pFlow.x * 4.0 + pFlow.z * 4.0;
  float ribbon = 0.51 * cos(warped * 19.4 + 0.31 * sin(phaseMix))
    + 0.31 * cos(warped * 30.3 + 0.47 * cos(phaseMix * 0.7))
    + 0.18 * cos(warped * 66.0 + 1.14 * sin(phaseMix * 1.7));

  float bank = evalBlob(p, 45.0, 18.0, 14.0, 7.0);
  float gap = sat(
    evalBlob(p, -24.0, 11.0, 8.0, 3.3) * 0.98
    + evalBlob(p, -40.0, 10.0, 11.0, 2.4) * 0.33
    + evalBlob(p, 63.0, -8.0, 12.0, 3.7) * 0.79
    + evalBlob(p, 102.0, 12.0, 8.0, 4.0) * 0.81
    + evalBlob(p, -74.0, -16.0, 8.0, 3.2) * 0.68
    + evalBlob(p, -131.0, 1.0, 10.0, 3.6) * 0.69
  );
  float gapFilaments = sat(gap * (0.94 + 0.16 * n + 0.13 * curl));

  float tau = clamp(
    (1.5 + 0.69 * ribbon + 0.63 * (b - 0.5) + 0.56 * (n - 0.5) + 0.23 * (fine - 0.5)
      + 0.86 * bank + 0.78 * eye + 0.66 * curl) * (1.0 - 0.96 * gapFilaments) + 0.045,
    0.04, 3.6
  );
  float pigment = sat(0.54 - 0.25 * ribbon - 0.31 * (n - 0.5) - 0.16 * (fine - 0.5) + 0.38 * eye + 0.19 * curl);
  float weather = sat(0.56 * b + 0.29 * n + 0.15 * fine + 0.22 * curl);

  // 严格移植 index.js L73-77 与 L128-133 可见反射云图与暖金着色
  float mu = dot(N, sun);
  float viewCos = sat(dot(N, toEye));
  float emitMu = clamp(viewCos, 0.18, 1.0);
  float cover = 1.0 - exp(-1.06 * tau / emitMu);
  float visible = 0.115 + 0.885 * cover;

  float lit = spow(sat((mu + 0.08) / 1.08), 0.72);
  float bright = visible * (0.71 + 0.29 * sqrt(viewCos)) * (0.84 + 0.18 * weather);
  float arc = 0.972 + 0.028 * (1.0 - viewCos);

  vec3 creamCloud = srgbToLin(vec3(1.0, 0.933, 0.792));    // (255,238,202)/255
  vec3 ochreBelt = srgbToLin(vec3(0.635, 0.357, 0.263));   // (162,91,67)/255
  vec3 cloudRgb = mix(creamCloud, ochreBelt, pigment) * bright;
  cloudRgb.r *= arc;

  float limb = 0.075 * spow(1.0 - viewCos, 3.0);
  vec3 limbWarm = srgbToLin(vec3(0.847, 0.671, 0.459));    // (216,171,117)/255
  cloudRgb = mix(cloudRgb, limbWarm, limb);

  // 4.7 um 深层热窗自云隙透出微弱琥珀深红余热（尤在暗面或深隙可见）
  float escape = exp(-tau / emitMu);
  vec3 deepThermal = srgbToLin(vec3(0.45, 0.11, 0.028)) * spow(escape, 0.65) * 0.28;

  vec3 nightAmbient = srgbToLin(vec3(0.032, 0.026, 0.042));
  vec3 alphaCenLight = srgbToLin(vec3(1.08, 0.98, 0.86));
  vec3 col = cloudRgb * (nightAmbient + alphaCenLight * (0.04 + 1.02 * lit)) + deepThermal;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cen 外轨气巨星 (alpha-cen-ab) 原生 07/09 真身球体 */
export function createAlphaCenABOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createAlphaCenABOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'alpha-cen-ab-native-globe';
  mesh.userData = {
    alphaCenABNativeOrbit: true,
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
