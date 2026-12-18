/**
 * Carina c（carina-c · 船底座峡谷红沙星）原生 07+09 真身球体模块
 *
 * 严格移植自 `src/celestial-observers/carina-c/model.js`（`sampleCarinaC` 峡谷、台地、岩层与暗沙海）
 * 与 `star-systems-catalog.js`（#c97b52 氧化铁风暴厚大气、240 °C）设定：
 * - 蜿蜒展宽的赤道主大峡谷（含局部分支、崖壁台地及水平沉积岩层露头）
 * - 低反照率黑红玄武暗沙海（Dark Sand Sea）与平行风成沙丘波脊
 * - B2IV 蓝白亚巨星照耀下的赤红氧化铁沙尘大气散射与缓慢流动尘羽
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-c';
const ROUTE_ID = 'atlas-orbit:carina-c';
const NOISE_SIZE = 256;

function createRng(seed = 0xc97b52) {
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
  const rand = createRng(0xc97b52);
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
 * 判断当前 07/09 目标是否为船底座蓝巨星系峡谷红沙星 Carina c（carina-c）。
 */
export function isCarinaCOrbit(target, state) {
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

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.50;
  for (int i = 0; i < 4; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.06 + vec3(11.3, 6.9, 15.7);
    a *= 0.51;
  }
  return s;
}

vec3 dirFromLonLat(float lon, float lat) {
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估大峡谷弧段：沿给定法面展开，局部展宽且含峡壁台地 bench（移植自 carina-c/model.js L33-45）
vec2 evalCanyonArc(vec3 p, vec3 planeN, vec3 centerDir, float arcSpan, float broad, float rock) {
  float arcDot = dot(p, centerDir);
  float spanMask = smoothstep(cos(arcSpan), cos(arcSpan * 0.65), arcDot);
  if (spanMask <= 0.001) return vec2(0.0);

  vec3 refUp = abs(planeN.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(refUp, planeN));
  vec3 t2 = cross(planeN, t1);
  float arc = atan(dot(p, t2), dot(p, t1));

  float centre = 0.072 * sin(3.0 * arc + 0.6) + 0.021 * sin(7.0 * arc);
  float ribs = sin(19.0 * arc + 2.4 * broad);
  float skew = 0.012 * ribs + 0.018 * rock;
  float dist = abs(dot(p, planeN) - centre + skew);

  float broadening = smoothstep(-0.3, 0.7, sin(arc * 1.3 + 0.4));
  float extent = 0.058 + 0.072 * broadening + 0.011 * sin(5.0 * arc);
  float gorge = (1.0 - smoothstep(0.31, 1.04, dist / extent)) * spanMask;

  // 峡谷旁侧台地阶梯（bench）
  float bench = (1.0 - smoothstep(0.03, 0.062, abs(dot(p, planeN) - centre + 0.048)))
    * smoothstep(0.48, 0.86, gorge) * smoothstep(0.1, 0.5, broadening);
  return vec2(gorge, bench);
}

// 宏观峡谷、台地、红砂高原与玄武暗沙海（遵循铁律 4：绝不把 freq > 50 细沙噪点入高度场）
vec4 sampleMacroTerrain(vec3 p) {
  float broad = fbm3(p * 3.1 + vec3(2.8, 1.4, 0.7));
  float rock = fbm3(p * 8.6 + vec3(broad * 1.5));

  float plateau = 0.52 + 0.16 * broad + 0.08 * rock;
  vec2 c1 = evalCanyonArc(p, normalize(vec3(0.22, 0.94, 0.25)), dirFromLonLat(0.55, 0.08), 1.45, broad, rock);
  vec2 c2 = evalCanyonArc(p, normalize(vec3(-0.48, 0.76, -0.44)), dirFromLonLat(-1.95, -0.18), 1.10, broad, rock);
  float gorge = max(c1.x, c2.x * 0.85);
  float bench = max(c1.y, c2.y * 0.85);

  float floorH = 0.08 * rock;
  float h = plateau - (0.36 - floorH) * gorge + 0.095 * bench;

  // 两处大面积低反照率玄武暗沙海（对应 model.js L46-47 sand）
  vec3 sandCenterA = dirFromLonLat(0.95, -0.32);
  vec3 sandCenterB = dirFromLonLat(-1.55, 0.26);
  float dSandA = length(p - sandCenterA) / 0.42 + 0.24 * rock;
  float dSandB = length(p - sandCenterB) / 0.34 + 0.22 * rock;
  float sand = max(1.0 - smoothstep(0.49, 1.14, dSandA), 1.0 - smoothstep(0.49, 1.14, dSandB));
  sand *= (1.0 - gorge * 0.72);

  // 高原古撞击坑
  for (int i = 0; i < 2; i++) {
    float sc = i == 0 ? 6.8 : 15.0;
    float wt = i == 0 ? 0.095 : 0.045;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.50) {
      vec3 off = vec3(fract(rv * 13.9), fract(rv * 37.3), fract(rv * 89.7)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.11 * fract(rv * 21.1));
      if (u < 1.35) {
        float bowl = 1.0 - smoothstep(0.55, 0.96, u);
        float rim = exp(-sq((u - 0.96) * 8.0));
        h += (1.0 - gorge) * (1.0 - sand * 0.8) * wt * (0.22 * rim - 0.34 * bowl);
      }
    }
  }

  return vec4(h, gorge, sand, rock);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleMacroTerrain(p);
  float hC = macro.x;
  float gorge = macro.y;
  float sand = macro.z;
  float rock = macro.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0040;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.52);

  // 高频砂砾与沙丘波纹仅调制反照率（遵循铁律 4）
  float grain = n3(p * 84.0) - 0.5;
  float dunes = sin((p.x * 72.0 + p.z * 26.0) + rock * 8.0) * 0.075 * sand;
  float strata = 0.5 + 0.5 * sin((hC * 16.0 + rock * 0.28) * 6.28318);

  // 对应 carina-c/model.js L125 & star-systems-catalog.js #c97b52 赤红沙岩与黑红暗沙海配色
  vec3 rustPlateau = srgbToLin(vec3(0.84, 0.48, 0.29));
  vec3 ochreStrata = srgbToLin(vec3(0.95, 0.67, 0.44));
  vec3 darkBasaltSand = srgbToLin(vec3(0.24, 0.14, 0.13));

  float reflectance = sat(0.64 + 0.16 * rock + 0.09 * grain + gorge * 0.18 * (strata - 0.5) - 0.38 * sand + dunes);
  vec3 groundCol = mix(rustPlateau, ochreStrata, smoothstep(0.55, 0.92, reflectance));
  groundCol = mix(groundCol, darkBasaltSand, sat(sand * 0.90 - dunes * 1.6));
  groundCol *= (0.62 + 0.58 * reflectance);

  // 氧化铁尘暴羽流与薄云（随 uWeatherTime 缓慢顺风漂移）
  vec3 windP = p * 3.8 + vec3(uWeatherTime * 0.015, 0.0, -uWeatherTime * 0.011);
  float dustWisp = sat((fbm3(windP) + 0.18) * 1.8) * sat(0.45 + 0.55 * abs(p.y));
  vec3 dustPlume = srgbToLin(vec3(0.94, 0.68, 0.46));
  groundCol = mix(groundCol, dustPlume, dustWisp * 0.32);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.10, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.0);

  // B2IV 蓝白亚巨星强光照 + 氧化铁厚大气散射
  vec3 bStarLight = srgbToLin(vec3(0.94, 1.02, 1.14));
  vec3 aeroFill = srgbToLin(vec3(0.11, 0.06, 0.06)) * (0.45 + 0.55 * sat(mu + 0.42));
  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.62), 0.55, 1.0);

  vec3 col = groundCol * (bStarLight * 0.95 * spow(incidence, 0.70) + aeroFill) * ao;

  // 厚重赤橙氧化铁沙尘大气临边 + 高空蓝巨星背散射微青边光
  vec3 dustRim = mix(srgbToLin(vec3(0.88, 0.44, 0.24)), srgbToLin(vec3(0.56, 0.74, 0.94)), 0.30);
  col += dustRim * fresnel * (0.14 + 0.86 * smoothstep(-0.28, 0.42, mu)) * 0.52;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina c (carina-c) 原生 07/09 真身球体 */
export function createCarinaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaCOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'carina-c-native-globe';
  mesh.userData = {
    carinaCNativeOrbit: true,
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
