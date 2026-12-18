/**
 * TRAPPIST-1f（trappist-1f · 深海冰壳水汽世界）原生 07+09 真身球体模块
 *
 * 结合 `src/data/star-systems-catalog.js`（-54 °C 深海冰壳水汽、#6ba7cf）设定：
 * - 全球冰封深海：银白与苍蓝冰盖板块被纵横交错的深钴青破裂水道（Ice Leads / Open Ocean Cracks）撕裂
 * - 向日区冰壳较薄、出现较宽深蓝破裂洋面裂隙与水汽薄雾；高纬与背日区覆满厚重压冰脊与冰原
 * - M8V 超冷红矮星低照度冷暖对比 + 稀薄水汽冰雾散射临边
 */

const SYSTEM_ID = 'trappist-1';
const BODY_ID = 'trappist-1f';
const ROUTE_ID = 'atlas-orbit:trappist-1f';
const NOISE_SIZE = 256;

function createRng(seed = 0x6ba7cf) {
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
  const rand = createRng(0x6ba7cf);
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
 * 判断当前 07/09 目标是否为 TRAPPIST-1f。
 */
export function isTrappist1fOrbit(target, state) {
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
  float a = 0.51;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.05 + vec3(6.3, 14.9, 9.7);
    a *= 0.50;
  }
  return s;
}

// 评估 3D 海冰板块裂缝水道网络（返回 vec2(冰脊高度贡献, 水道开裂遮罩)）
vec2 evalIceLead(vec3 p, vec3 planeN, float offset, float width, float warp) {
  float dist = abs(dot(p, planeN) + offset + warp);
  float lead = 1.0 - smoothstep(width * 0.45, width, dist);
  float ridge = exp(-sq((dist - width * 1.15) / (width * 0.65)));
  return vec2(ridge * 0.065 - lead * 0.12, lead);
}

// 宏观深海冰壳与破裂水道地貌（高频 >50 噪点不入此处，遵循铁律 4）
vec4 evalIceWorld(vec3 p, vec3 sun) {
  float warp = fbm4(p * 3.4 + vec3(1.5, 2.8, 0.9)) * 0.12;
  float mid = fbm4(p * 8.8 + vec3(warp * 2.1));
  float pressure = 1.0 - abs(fbm4(p * 17.0 + vec3(mid)) * 2.0);

  // 多组斜交破裂海冰水道
  vec2 l1 = evalIceLead(p, normalize(vec3(0.45, 0.82, 0.34)), 0.08, 0.036, warp);
  vec2 l2 = evalIceLead(p, normalize(vec3(-0.64, 0.52, 0.56)), -0.18, 0.030, -warp * 0.85);
  vec2 l3 = evalIceLead(p, normalize(vec3(0.28, -0.58, 0.76)), 0.24, 0.026, warp * 0.7 + mid * 0.03);
  vec2 l4 = evalIceLead(p, normalize(vec3(-0.78, -0.32, -0.54)), -0.06, 0.024, mid * 0.04);

  // 局部细碎网状破裂缝
  float microLeadField = abs(fbm4(p * 7.5 + vec3(4.1, 1.7, 3.3)));
  float netLead = (1.0 - smoothstep(0.012, 0.042, microLeadField)) * 0.82;

  float mu = dot(p, sun);
  float lat = abs(p.y);
  // 向日区且低纬处冰壳更薄、水道更开阔；高纬与背日冻成厚重雪原
  float thinIce = smoothstep(-0.15, 0.65, mu) * (1.0 - 0.55 * sq(lat));
  float leadMask = sat(max(max(l1.y, l2.y), max(l3.y, l4.y)) * (0.45 + 0.65 * thinIce) + netLead * thinIce);
  float h = 0.08 * mid + 0.04 * pressure + l1.x + l2.x + l3.x + l4.x;

  float snowCover = sat(0.48 + 0.38 * (1.0 - thinIce) + 0.24 * mid);
  return vec4(h, leadMask, snowCover, pressure);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = evalIceWorld(p, sun);
  float hC = macro.x;
  float leadMask = macro.y;
  float snowCover = macro.z;
  float pressure = macro.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = evalIceWorld(normalize(p + t1 * eps), sun).x;
  float h2 = evalIceWorld(normalize(p + t2 * eps), sun).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  // 开裂洋面水缝表面保持平滑
  vec3 nDetail = normalize(N - clampedGrad * (0.42 * (1.0 - 0.85 * leadMask)));

  // 高频霜晶微粒仅调反照率
  float frost = n3(p * 78.0) - 0.5;

  // 对应 #6ba7cf 深海冰壳水汽世界配色
  vec3 deepLead = srgbToLin(vec3(0.035, 0.145, 0.30));
  vec3 translucentIce = srgbToLin(vec3(0.32, 0.59, 0.77));
  vec3 thickSnow = srgbToLin(vec3(0.84, 0.92, 0.97));

  vec3 iceBase = mix(translucentIce, thickSnow, smoothstep(0.24, 0.86, snowCover + 0.14 * pressure + 0.10 * frost));
  vec3 albedo = mix(iceBase, deepLead, leadMask * 0.92);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.09, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.0);

  // M8V 红矮星微暖照耀 + 冰洋天青反射补光
  vec3 m8Star = srgbToLin(vec3(1.10, 0.84, 0.70));
  vec3 nightAmbient = srgbToLin(vec3(0.022, 0.052, 0.098));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.62), 0.60, 1.0);

  vec3 col = albedo * (nightAmbient + m8Star * 0.95 * spow(incidence, 0.68)) * ao;

  // 开裂水道液面弱镜面耀斑
  vec3 halfVec = normalize(sun + toEye);
  float spec = spow(sat(dot(nDetail, halfVec)), 54.0) * leadMask * smoothstep(-0.06, 0.16, mu);
  col += srgbToLin(vec3(1.0, 0.82, 0.68)) * spec * 0.42;

  // 冰缝处升腾的稀疏水汽薄雾丝（随 uWeatherTime 缓慢漂移）
  vec3 mistP = p * 4.5 + vec3(uWeatherTime * 0.011, 0.0, -uWeatherTime * 0.008);
  float mist = smoothstep(0.10, 0.36, fbm4(mistP)) * smoothstep(-0.18, 0.45, mu);
  col = mix(col, srgbToLin(vec3(0.76, 0.89, 0.96)), mist * 0.38);

  // 苍青水汽薄大气临边
  col += srgbToLin(vec3(0.34, 0.68, 0.92)) * fresnel * (0.14 + 0.86 * smoothstep(-0.28, 0.42, mu)) * 0.48;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 TRAPPIST-1f 原生 07/09 真身球体 */
export function createTrappist1fOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTrappist1fOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'trappist-1f-native-globe';
  mesh.userData = {
    trappist1fNativeOrbit: true,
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
