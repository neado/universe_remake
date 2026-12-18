/**
 * Taurus I（cfrost-i · 蟹状星云冰晶环星的卫星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/cfrost-i/model.js`（`surfaceHeight` 双冰脊形貌）
 * 与 `render.js`（`drawSurface` 冰原基岩、双脊中央沟槽与粉青高光配色）：
 * - 贯穿球面的蜿蜒平行「双冰脊 + 中央暗沟槽（Double Ridges）」及交叉次级双脊线
 * - 深蓝灰裂隙与亮青银白冰盖对比，脊峰泛出淡玫瑰矿物霜纹，受蟹状星云氧 III 青绿微光映射
 * - 全程 3D 球面无接缝 GLSL + (37, 17) Z 切片对齐 256×256 DataTexture 噪声晶格，无外部贴图或 DOM 依赖
 */

const SYSTEM_ID = 'crab-nebula';
const PARENT_ID = 'crab-frost';
const BODY_ID = 'cfrost-i';
const ROUTE_ID = 'atlas-orbit:cfrost-i';
const NOISE_SIZE = 256;

function createRng(seed = 0xc2f0ec) {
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
  const rand = createRng(0xc2f0ec);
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
 * 判断当前 07/09 目标是否为蟹状星云星云冰晶环星的卫星 Taurus I（cfrost-i）。
 */
export function isTaurusIOrbit(target, state) {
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
float bell(float x) { return exp(-x * x); }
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

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.04 + vec3(6.7, 14.3, 9.1);
    a *= 0.52;
  }
  return s;
}

// 评估一道木卫二式「双冰脊 + 中央暗沟槽」大圆蛇形曲线（移植自 cfrost-i/model.js surfaceHeight）
vec3 evalDoubleRidge(vec3 p, vec3 planeN, float offset, float widthScale, float meander) {
  vec3 refUp = abs(planeN.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(refUp, planeN));
  vec3 t2 = cross(planeN, t1);
  float arc = atan(dot(p, t2), dot(p, t1));

  float axis = (0.14 * sin(3.0 * arc + meander) + 0.055 * sin(9.0 * arc)) * widthScale;
  float pulse = 0.88 + 0.12 * sin(8.0 * arc + 0.6);
  float dist = (dot(p, planeN) - offset - axis) / widthScale;

  float first = 0.19 * bell((dist + 0.057) / 0.021);
  float second = 0.22 * bell((dist - 0.053) / 0.023);
  float trough = 0.042 * bell((dist + 0.004) / 0.024);
  float ridgeH = (first + second) * pulse - trough;
  float crestMask = sat((first + second) * 3.8);
  float grooveMask = sat(trough * 26.0);
  return vec3(ridgeH, crestMask, grooveMask);
}

// 宏观冰壳地貌 (height, crestPeak, stripeMask, bedChaos)
// 遵循铁律 4：freq > 50 的细微表面霜纹只调反照率，不入切线求导高度场
vec4 sampleMacroTerrain(vec3 p) {
  float bed = 0.036 * fbm3(p * 4.5 + vec3(1.2, 2.7, 0.5))
    + 0.022 * fbm3(p * 14.0 + vec3(5.3, 0.9, 3.1))
    + 0.011 * (n3(p * 34.0) - 0.5);

  vec3 rMain = evalDoubleRidge(p, normalize(vec3(0.24, 0.94, 0.23)), 0.05, 1.0, 0.0);
  vec3 rCross = evalDoubleRidge(p, normalize(vec3(-0.68, 0.52, 0.51)), -0.16, 0.82, 1.4);
  vec3 rSouth = evalDoubleRidge(p, normalize(vec3(0.54, -0.49, -0.68)), 0.26, 0.72, -0.8);
  vec3 rPolar = evalDoubleRidge(p, normalize(vec3(-0.28, -0.78, 0.56)), -0.34, 0.65, 2.2);

  float ridgeH = rMain.x + rCross.x * 0.85 + rSouth.x * 0.72 + rPolar.x * 0.60;
  float crestPeak = sat(max(max(rMain.y, rCross.y * 0.88), max(rSouth.y * 0.78, rPolar.y * 0.70)));
  float grooveMask = sat(max(max(rMain.z, rCross.z), max(rSouth.z, rPolar.z)));

  // 零星年轻冰面小坑
  float pit = 0.0;
  vec3 gp = p * 9.5;
  vec3 cell = floor(gp);
  vec3 cf = fract(gp);
  float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  if (rv > 0.68) {
    vec3 off = vec3(fract(rv * 19.7), fract(rv * 43.3), fract(rv * 89.9)) * 0.46 + 0.27;
    float u = length(cf - off) / (0.15 + 0.09 * fract(rv * 29.3));
    if (u < 1.32) {
      float bowl = sat((0.95 - u) * 3.2);
      float rim = sat(1.0 - abs(1.0 - u) * 6.5);
      pit = 0.045 * (-0.52 * bowl + 0.34 * rim);
    }
  }

  float h = bed + ridgeH + pit;
  return vec4(h, crestPeak, grooveMask, sat(0.5 + bed * 12.0));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleMacroTerrain(p);
  float hC = macro.x;
  float crestPeak = macro.y;
  float grooveMask = macro.z;
  float bedChaos = macro.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.40) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.58);

  // 高频霜晶颗粒只作用于反照率（对应 render.js L16 & L20 frost + ripple）
  float frostMicro = 0.5 + 0.35 * (n3(p * 64.0) - 0.5) + 0.25 * (n3(p * 112.0) - 0.5);

  // 对应 render.js L22-23 深海蓝灰基岩 -> 亮青银白冰盖 + 淡玫瑰脊顶矿物霜
  vec3 deepBase = srgbToLin(vec3(0.071, 0.122, 0.239));
  vec3 cyanIce = srgbToLin(vec3(0.761, 0.941, 0.925));
  vec3 crestPink = srgbToLin(vec3(0.95, 0.85, 0.88));

  float iceTone = sat(0.42 + 0.34 * bedChaos + 0.22 * frostMicro + 0.24 * crestPeak - 0.42 * grooveMask);
  vec3 albedo = mix(deepBase, cyanIce, smoothstep(0.14, 0.88, iceTone));
  albedo = mix(albedo, crestPink, crestPeak * 0.48);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.08, 0.08, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.2);

  // 蟹状星云氧 III 青绿星云环境光与脉冲星微冷直射光
  vec3 pulsarLight = srgbToLin(vec3(0.92, 1.06, 1.08));
  vec3 nebulaFill = srgbToLin(vec3(0.14, 0.46, 0.50)) * (0.095 * sat(mu + 0.45) + 0.036);
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.65), 0.60, 1.0);

  vec3 col = albedo * (pulsarLight * 0.92 * spow(incidence, 0.68) + nebulaFill) * ao;
  col += srgbToLin(vec3(0.03, 0.16, 0.22)) * (1.0 - grooveMask * 0.6) * sat(mu + 0.5) * 0.18;
  float iceGlare = spow(sat(dot(nDetail, normalize(sun + toEye))), 28.0);
  col += iceGlare * pulsarLight * (0.10 + 0.18 * crestPeak) * smoothstep(-0.06, 0.10, mu);
  col += fresnel * srgbToLin(vec3(0.32, 0.76, 0.78)) * (0.09 + 0.40 * sat(mu + 0.45));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Taurus I (cfrost-i) 原生 07/09 真身球体 */
export function createTaurusIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTaurusIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'cfrost-i-native-globe';
  mesh.userData = {
    taurusINativeOrbit: true,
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
