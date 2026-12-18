/**
 * Carina e（carina-e · 船底座蓝巨星系深蓝冰巨星）原生 07+09 真身球体与青蓝极光冰环模块
 *
 * 结合 `src/celestial-observers/carina-e/index.js`（深午夜钴蓝到亮青甲烷色带 `#132949` -> `#85eeff`）
 * 与 `star-systems-catalog.js`（#4b89e6 极光甲烷涡旋层、hasRing: true、-145 °C）设定：
 * - 深海午夜蓝与电光青甲烷湍流涡旋云带，伴两处剪切极光反气旋涡旋与南北极椭圆极光环带
 * - 2048 级青蓝极光冰环光深剖面 DataTexture（1.28R–2.34R，多段冰晶主环、窄缝与外共振冰环）
 * - 球面与极光冰环同轴共面，共享 `uLight` 与 `uWeatherTime`，实现行星本影与环影双向精准投影
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-e';
const ROUTE_ID = 'atlas-orbit:carina-e';
const RING_INNER = 1.28;
const RING_OUTER = 2.34;
const DEPTH_LIMIT = 2.0;
const RING_TEX_WIDTH = 2048;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

// 青蓝极光冰环光深剖面（1.28R–2.34R）
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const zone = (a, b, e) => ramp(r, a, a + e) * (1 - ramp(r, b - e, b));
  const envelope = 0.24 * zone(1.28, 1.48, 0.03)
    + 1.05 * zone(1.50, 1.88, 0.015)
    + 0.62 * zone(1.94, 2.18, 0.014)
    + 0.38 * bell((r - 2.275) / 0.018);
  const gaps = (1 - 0.88 * bell((r - 1.665) / 0.012))
    * (1 - 0.92 * bell((r - 1.910) / 0.016))
    * (1 - 0.76 * bell((r - 2.072) / 0.009));
  const ripple = 0.88 + 0.08 * Math.sin(145 * r) + 0.05 * Math.cos(410 * r);
  return clamp(envelope * gaps * ripple, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x4b89e6) {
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
  const rand = createRng(0x4b89e6);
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

let cachedRingDepthBytes = null;
function getRingDepthBytes() {
  if (cachedRingDepthBytes) return cachedRingDepthBytes;
  const bytes = new Uint8Array(RING_TEX_WIDTH * 4);
  for (let i = 0; i < RING_TEX_WIDTH; i += 1) {
    const r = RING_INNER + ((i + 0.5) / RING_TEX_WIDTH) * (RING_OUTER - RING_INNER);
    const tau = ringOpticalDepth(r);
    const v = Math.round(clamp((tau / DEPTH_LIMIT) * 255, 0, 255));
    bytes[4 * i] = v;
    bytes[4 * i + 1] = v;
    bytes[4 * i + 2] = v;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

/**
 * 判断当前 07/09 目标是否为船底座蓝巨星系深蓝冰巨星 Carina e（carina-e）。
 */
export function isCarinaEOrbit(target, state) {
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

const SHARED_GLSL = /* glsl */ `
  const float CE_INNER = ${RING_INNER.toFixed(2)};
  const float CE_OUTER = ${RING_OUTER.toFixed(2)};
  const float CE_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};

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
      p = p * 2.05 + vec3(15.7, 9.1, 13.3);
      s *= 0.51;
    }
    return t;
  }

  float sampleOpticalDepth(float r) {
    if (r < CE_INNER || r > CE_OUTER) return 0.0;
    float u = (r - CE_INNER) / (CE_OUTER - CE_INNER);
    return CE_MAX_DEPTH * texture2D(uDepthTex, vec2(u, 0.5)).r;
  }
`;

const GLOBE_VERTEX_SHADER = /* glsl */ `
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

const GLOBE_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uDepthTex;
uniform float uWeatherTime;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

mat2 spin2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

// 3D 无接缝极光甲烷涡旋层：返回 vec4(albedoRGB, auroraGlowMask)
vec4 sampleAuroraMethane(vec3 p) {
  float lat = asin(clamp(p.y, -1.0, 1.0));

  // 甲烷涡旋风眼 (lon ≈ -1.18, lat ≈ 0.24)
  vec3 vCenter = vec3(cos(0.24) * cos(-1.18), sin(0.24), cos(0.24) * sin(-1.18));
  vec3 upAxis = vec3(0.0, 1.0, 0.0);
  vec3 eastAxis = normalize(cross(upAxis, vCenter));
  vec3 northAxis = cross(vCenter, eastAxis);
  vec3 delta = p - vCenter;
  vec2 vCoord = vec2(dot(delta, eastAxis), dot(delta, northAxis)) * vec2(1.0, 1.80);
  float vRad = length(vCoord);
  float vMask = smoothstep(0.35, 0.72, dot(p, vCenter));
  float vStrength = exp(-sq(6.1 * vRad)) * vMask;
  vec2 vCurled = spin2(4.6 * vStrength) * vCoord;
  vec3 pFlow = normalize(p + ((vCurled.x - vCoord.x) * eastAxis + (vCurled.y - vCoord.y) / 1.80 * northAxis) * 0.46);

  vec3 drift = vec3(uWeatherTime * 0.015, 0.0, -uWeatherTime * 0.012);
  vec3 qSample = vec3(pFlow.x * 2.4, lat * 2.8, pFlow.z * 2.4) + drift;
  float a = field3(qSample * vec3(2.5, 4.6, 2.5));
  float b = field3(qSample * vec3(5.6, 13.5, 5.6) + a * 2.2);
  float c = field3(qSample * vec3(16.0, 35.0, 16.0) + b * 2.0 + a);

  float w = asin(clamp(pFlow.y, -1.0, 1.0)) + a * 0.052 + b * 0.025 + c * 0.008;
  float jets = 0.52
    + 0.20 * sin(w * 23.0 + 1.5 * cos(8.0 * w))
    + 0.12 * sin(w * 46.0 - 1.8)
    + 0.08 * sin(110.0 * w + 3.5 * b)
    + 0.18 * (b + c);

  // 对应 carina-e/index.js #132949 -> #4b89e6 -> #85eeff 配色
  vec3 midnightBlue = srgbToLin(vec3(0.065, 0.14, 0.31));
  vec3 cobaltBlue = srgbToLin(vec3(0.28, 0.52, 0.89));
  vec3 electricCyan = srgbToLin(vec3(0.52, 0.93, 1.0));

  vec3 col = mix(midnightBlue, cobaltBlue, smoothstep(0.14, 0.72, jets));
  col = mix(col, electricCyan, smoothstep(0.68, 1.04, jets) * 0.78);
  col += srgbToLin(vec3(0.08, 0.14, 0.22)) * (0.85 * c + 0.45 * b);

  // 涡旋眼与白青环壁
  float eyeRing = exp(-sq((vRad - 0.105 - 0.015 * c) / 0.026)) * smoothstep(0.45, 0.82, dot(p, vCenter));
  col = mix(col, srgbToLin(vec3(0.10, 0.24, 0.54)) + 0.18 * b, 0.68 * vStrength);
  col += electricCyan * eyeRing * 0.48;

  // B2IV 亚巨星强烈恒星风激发的南北极极光卵带（Aurora Oval）
  float az = atan(p.z, p.x);
  float ovalLat = 1.24 + 0.065 * sin(2.0 * az + uWeatherTime * 0.12) + 0.08 * a;
  float auroraBand = exp(-sq((abs(lat) - ovalLat) / 0.075));
  float curtain = 0.55 + 0.45 * sin(az * 14.0 + b * 6.0 + uWeatherTime * 0.35);
  float auroraMask = sat(auroraBand * curtain * 1.15);

  return vec4(col, auroraMask);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  // 行星本影与穿过赤道极光冰环的光深透射率
  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float obscuration = sampleOpticalDepth(rho);
      trans = exp(-obscuration / abs(sun.y));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float scattered = spow(1.0 - limb, 3.0);
  float diffuse = spow(max(mu, 0.0), 0.54) * (0.68 + 0.32 * spow(limb, 0.38));

  vec4 res = sampleAuroraMethane(p);
  vec3 tint = res.rgb;
  float aurora = res.a;

  vec3 nightTint = srgbToLin(vec3(0.018, 0.038, 0.095));
  vec3 bStarLight = srgbToLin(vec3(0.95, 1.04, 1.18));
  vec3 col = tint * (nightTint + bStarLight * diffuse * (0.14 + 0.86 * trans));

  // 极光自发光（青碧 + 淡紫红高层电离，暗侧格外鲜明）
  vec3 auroraCol = mix(srgbToLin(vec3(0.28, 0.94, 0.96)), srgbToLin(vec3(0.58, 0.56, 1.0)), 0.34);
  col += auroraCol * aurora * (0.42 + 0.58 * (1.0 - smoothstep(-0.2, 0.4, mu))) * 0.72;

  // 瑞利甲烷电光蓝临边
  col += srgbToLin(vec3(0.30, 0.66, 1.0)) * scattered * (0.16 + 0.84 * smoothstep(-0.40, 0.40, mu));
  col += srgbToLin(vec3(0.68, 0.92, 1.0)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const RING_VERTEX_SHADER = /* glsl */ `
uniform float uPlanetRadius;
uniform vec3 uLight;
varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vLocalUnitPos = position / max(uPlanetRadius, 1e-5);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  float scale = length(modelMatrix[0].xyz);

  vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 eyeVec = cameraPosition - centerWorld;
  vLocalEye = vec3(dot(eyeVec, axisX), dot(eyeVec, axisY), dot(eyeVec, axisZ)) / max(scale * uPlanetRadius, 1e-5);

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const RING_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uDepthTex;
uniform float uWeatherTime;

varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

void main() {
  vec3 p = vLocalUnitPos;
  float r = length(p.xz);
  float footprint = fwidth(r);
  if (r < CE_INNER || r > CE_OUTER) discard;

  float tau = sampleOpticalDepth(r);
  float nearDetail = 1.0 + 0.055 * sin(250.0 * r) * (1.0 - smoothstep(0.004, 0.015, footprint));
  tau *= nearDetail;

  vec3 viewRay = normalize(vLocalEye - p);
  vec3 sun = normalize(vLocalSun);

  float viewCos = max(0.025, abs(viewRay.y));
  float sunCos = max(0.05, abs(sun.y));
  float alpha = 1.0 - exp(-tau / viewCos);
  if (alpha < 0.007) discard;

  // 行星本影投射
  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.986, 1.016, shadowDist);

  float phase = 0.5 + 0.5 * dot(-viewRay, sun);
  float opp = max(0.0, dot(viewRay, sun));
  float reflected = 0.94 * spow(sunCos, 0.35) * (0.76 + 0.34 * opp);
  float transmitted = 0.85 * spow(sunCos, 0.32) * exp(-0.72 * tau / max(0.09, sunCos));
  float intensity = (viewRay.y * sun.y > 0.0) ? reflected : transmitted;
  intensity += spow(phase, 14.0) * 1.24 * exp(-0.92 * tau);

  // 青蓝极光冰环色带
  vec3 deepIce = srgbToLin(vec3(0.32, 0.56, 0.88));
  vec3 auroraCyan = srgbToLin(vec3(0.64, 0.92, 1.0));
  vec3 ringTint = mix(deepIce, auroraCyan, smoothstep(0.08, 0.96, tau));

  vec3 col = ringTint * (0.050 + intensity * visible) * (0.84 + 0.28 * smoothstep(0.0, 1.5, tau));
  col += srgbToLin(vec3(0.015, 0.030, 0.062)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina e (carina-e) 原生 07/09 真身球体与青蓝极光冰环组 */
export function createCarinaEOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaEOrbitGlobe: invalid radius ${radius}`);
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

  const depthTex = new THREE.DataTexture(
    getRingDepthBytes().slice(),
    RING_TEX_WIDTH,
    1,
    THREE.RGBAFormat,
  );
  depthTex.wrapS = THREE.ClampToEdgeWrapping;
  depthTex.wrapT = THREE.ClampToEdgeWrapping;
  depthTex.minFilter = THREE.LinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.generateMipmaps = false;
  depthTex.needsUpdate = true;

  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'carina-e-native-globe';
  globe.userData = {
    carinaENativeOrbit: true,
    nativeTrueFormGlobe: true,
    skipBuiltinRings: true,
  };

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER, radius * RING_OUTER, 192, 4);
  ringGeo.rotateX(-Math.PI * 0.5);
  ringGeo.computeBoundingSphere();

  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTime: sharedWeatherTime,
      uPlanetRadius: { value: radius },
    },
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true },
  });

  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'carina-e-native-rings';
  ringMesh.userData = {
    carinaENativeRing: true,
    nativeTrueFormGlobe: true,
  };
  globe.add(ringMesh);

  let disposed = false;
  globeMat.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    ringGeo.dispose();
    ringMat.dispose();
    noiseTex.dispose();
    depthTex.dispose();
  });

  return globe;
}
